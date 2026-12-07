"""Direct, small RAG pipeline. No agent, query rewriting or framework magic."""

import argparse
import hashlib
import io
import json
import logging
import math
import re
import sys
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Protocol, cast

import chromadb
import httpx
from chromadb.api.types import Where
from chromadb.config import Settings as ChromaSettings
from chromadb.errors import NotFoundError
from google import genai
from google.genai import errors, types
from rank_bm25 import BM25Okapi  # type: ignore[import-untyped]
from tenacity import Retrying, retry_if_exception, stop_after_attempt, wait_random_exponential

from app.config import PROJECT_DIR, Settings, load_settings
from app.data import load_catalogue
from app.schemas import KnowledgeEntry, Product

COLLECTION = "gullymobiles"
# Needed only to migrate existing indexes in place without re-embedding.
LEGACY_COLLECTION = "gadget-galli"
CHUNK_VERSION = 1
DIMENSIONS = 768
LOGGER = logging.getLogger("gullymobiles.agent")
ChunkMetadata = dict[str, str | int | float | bool]


@dataclass(frozen=True)
class Chunk:
    id: str
    text: str
    metadata: ChunkMetadata

    @property
    def digest(self) -> str:
        # Metadata changes (including price filters) must invalidate the embedding too.
        payload = json.dumps([CHUNK_VERSION, self.text, self.metadata], sort_keys=True)
        return hashlib.sha256(payload.encode()).hexdigest()


def build_chunks(products: Sequence[Product], knowledge: Sequence[KnowledgeEntry]) -> list[Chunk]:
    by_id = {product.id: product for product in products}
    chunks = []
    for product in products:
        title = f"{product.brand} {product.name}"
        metadata: ChunkMetadata = {
            "type": "product",
            "product_id": product.id,
            "category": product.category,
            "brand": product.brand,
            "price_inr": product.price_inr,
            "source_id": product.id,
            "title": title,
        }
        overview = (
            f"{title} — overview and specs\nCategory: {product.category}. "
            f"Price: INR {product.price_inr}. Rating: {product.rating}/5.\n"
            + "\n".join(product.highlights)
            + "\n"
            + "\n".join(
                f"{key.replace('_', ' ')}: {value}"
                for key, value in product.specs.model_dump(exclude_none=True).items()
            )
            + f"\nColors: {', '.join(product.colors)}."
        )
        offers = (
            f"{title} — offers and stock\nPrice: INR {product.price_inr}. "
            f"MRP: INR {product.mrp_inr}. Stock: {product.stock} units. "
            f"EMI available: {'yes' if product.emi_available else 'no'}. "
            f"No-cost EMI months: {product.no_cost_emi_months or 'none'}. "
            f"Exchange bonus: INR {product.exchange_bonus_inr}."
        )
        chunks.extend(
            [
                Chunk(f"{product.id}:overview", overview, dict(metadata)),
                Chunk(f"{product.id}:offers", offers, dict(metadata)),
            ]
        )
    for entry in knowledge:
        linked_product = by_id.get(entry.product_id or "")
        title = entry.title
        if linked_product:
            title = f"{linked_product.brand} {linked_product.name} — {title}"
        # Chroma does not accept null metadata. -1 means no applicable product price.
        metadata = {
            "type": entry.type,
            "product_id": entry.product_id or "",
            "category": linked_product.category if linked_product else "",
            "brand": linked_product.brand if linked_product else "",
            "price_inr": linked_product.price_inr if linked_product else -1,
            "source_id": entry.id,
            "title": title,
        }
        words = entry.text.split()
        for offset in range(0, len(words), 200):
            chunks.append(
                Chunk(
                    f"{entry.id}:{offset // 200}",
                    title + "\n" + " ".join(words[offset : offset + 200]),
                    dict(metadata),
                )
            )
    return chunks


class Embeddings(Protocol):
    model: str
    dimensions: int

    def embed_documents(self, texts: list[str]) -> list[list[float]]: ...
    def embed_query(self, text: str) -> list[float]: ...


class EmbeddingError(RuntimeError):
    """Only safe, fixed messages; SDK exceptions may contain sensitive request details."""


def validated_vectors(
    vectors: Sequence[Sequence[float]], count: int, dimensions: int
) -> list[list[float]]:
    if len(vectors) != count:
        raise EmbeddingError("Embedding response count differs from the input count.")
    result = []
    for vector in vectors:
        if len(vector) != dimensions or not all(math.isfinite(value) for value in vector):
            raise EmbeddingError("Embedding has invalid dimensions or non-finite values.")
        norm = math.sqrt(sum(value * value for value in vector))
        if not norm or not math.isfinite(norm):
            raise EmbeddingError("Embedding has an invalid norm.")
        # Reduced Gemini vectors need normalization; cosine also makes magnitude irrelevant.
        result.append([value / norm for value in vector])
    return result


def transient_embedding_error(error: BaseException) -> bool:
    return isinstance(error, httpx.TransportError) or (
        isinstance(error, errors.APIError) and (error.code == 429 or 500 <= error.code < 600)
    )


class GeminiEmbeddings:
    dimensions = DIMENSIONS

    def __init__(self, settings: Settings, *, batch_size: int = 32) -> None:
        if not 1 <= batch_size <= 100:
            raise ValueError("Embedding batch size must be between 1 and 100.")
        self.model = settings.gemini_embedding_model
        self.settings = settings
        self.batch_size = batch_size
        self._client: genai.Client | None = None

    @property
    def client(self) -> genai.Client:
        # Loading an existing index and serving health should not need a key or network.
        if self._client is None:
            key = self.settings.gemini_api_key.get_secret_value()
            if not key:
                raise EmbeddingError("Set GEMINI_API_KEY locally before embedding.")
            self._client = genai.Client(
                api_key=key,
                http_options=types.HttpOptions(
                    timeout=int(self.settings.request_timeout_s * 1000),
                    retry_options=types.HttpRetryOptions(attempts=1),
                ),
            )
        return self._client

    def _embed(self, texts: list[str], task: str) -> list[list[float]]:
        result: list[list[float]] = []
        for offset in range(0, len(texts), self.batch_size):
            batch = texts[offset : offset + self.batch_size]
            try:
                # Retry only transient transport/quota/server errors, not invalid keys/models.
                for attempt in Retrying(
                    stop=stop_after_attempt(3),
                    wait=wait_random_exponential(multiplier=0.5, max=4),
                    retry=retry_if_exception(transient_embedding_error),
                    reraise=True,
                ):
                    with attempt:
                        response = self.client.models.embed_content(
                            model=self.model,
                            contents=batch,
                            config=types.EmbedContentConfig(
                                task_type=task, output_dimensionality=self.dimensions
                            ),
                        )
                vectors = [embedding.values or [] for embedding in response.embeddings or []]
                result.extend(validated_vectors(vectors, len(batch), self.dimensions))
            except errors.APIError as error:
                code = error.code if isinstance(error.code, int) and 100 <= error.code <= 599 else 0
                LOGGER.warning("assistant_provider_failure stage=embedding http_status=%s", code)
                raise EmbeddingError(
                    f"Gemini embedding request failed (HTTP {code}); "
                    "check model availability, credentials and quota locally."
                ) from None
            except httpx.TransportError:
                LOGGER.warning("assistant_provider_failure stage=embedding category=network")
                raise EmbeddingError("Gemini embedding transport failed after retries.") from None
        return result

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return self._embed(texts, "RETRIEVAL_DOCUMENT")

    def embed_query(self, text: str) -> list[float]:
        return self._embed([text], "RETRIEVAL_QUERY")[0]

    def close(self) -> None:
        if self._client is not None:
            self._client.close()


def tokenize(text: str) -> list[str]:
    # Keep Devanagari vowel marks together; ordinary \w drops combining marks.
    return re.findall(r"[\w\u0900-\u097f]+", text.lower().replace("_", " "))


def reciprocal_rank_fusion(*rankings: Sequence[str]) -> dict[str, float]:
    scores: dict[str, float] = {}
    for ranking in rankings:
        for rank, identifier in enumerate(dict.fromkeys(ranking), start=1):
            scores[identifier] = scores.get(identifier, 0.0) + 1 / (60 + rank)
    return scores


@dataclass(frozen=True)
class RetrievalFilters:
    category: str | None = None
    brand: str | None = None
    max_price: int | None = None
    min_price: int | None = None
    product_id: str | None = None
    types: tuple[str, ...] = ()

    def where(self) -> Where | None:
        clauses: list[Where] = []
        for key, value in (
            ("category", self.category),
            ("brand", self.brand),
            ("product_id", self.product_id),
        ):
            if value is not None:
                clauses.append({key: value})
        if self.max_price is not None:
            if self.max_price < 0:
                raise ValueError("Maximum price cannot be negative.")
            # Chroma's recursive Where union needs a cast for nested operator dictionaries.
            clauses.extend(
                [
                    cast(Where, {"price_inr": {"$gte": 0}}),
                    cast(Where, {"price_inr": {"$lte": self.max_price}}),
                ]
            )
        if self.min_price is not None:
            if self.min_price < 0:
                raise ValueError("Minimum price cannot be negative.")
            clauses.append(cast(Where, {"price_inr": {"$gte": self.min_price}}))
        if self.types:
            clauses.append(cast(Where, {"type": {"$in": list(self.types)}}))
        return {"$and": clauses} if len(clauses) > 1 else clauses[0] if clauses else None


@dataclass(frozen=True)
class SearchHit:
    chunk: Chunk
    score: float
    vector_rank: int | None
    bm25_rank: int | None


@dataclass(frozen=True)
class IndexReport:
    total: int
    embedded: int
    deleted: int
    rebuilt: bool


class RagIndex:
    def __init__(self, path: Path, embeddings: Embeddings, *, rebuild: bool = False) -> None:
        self.embeddings = embeddings
        # Our config module owns dotenv loading; don't load it again per Chroma client.
        chroma_settings = ChromaSettings(
            anonymized_telemetry=False,
            _env_file=None,  # type: ignore[call-arg]
        )
        self.client = chromadb.PersistentClient(path=str(path), settings=chroma_settings)
        self._rebuild = rebuild
        try:
            self.collection = self.client.get_collection(COLLECTION, embedding_function=None)
        except NotFoundError:
            try:
                legacy = self.client.get_collection(LEGACY_COLLECTION, embedding_function=None)
            except NotFoundError:
                self.collection = self.client.get_or_create_collection(
                    COLLECTION,
                    embedding_function=None,  # Never download Chroma's default embedding model.
                    metadata=self._metadata(),
                    configuration={"hnsw": {"space": "cosine"}},
                )
            else:
                # Check compatibility before renaming so an incompatible index is untouched.
                legacy_metadata = legacy.metadata or {}
                incompatible_legacy = any(
                    legacy_metadata.get(key) != value
                    for key, value in self._metadata().items()
                    if key != "index_complete"
                )
                if incompatible_legacy and not rebuild:
                    raise ValueError(
                        "Index model/dimensions/chunk version changed. Run --rebuild explicitly."
                    )
                legacy.modify(name=COLLECTION)
                self.collection = self.client.get_collection(COLLECTION, embedding_function=None)
        metadata = self.collection.metadata or {}
        incompatible = any(
            metadata.get(key) != value
            for key, value in self._metadata().items()
            if key != "index_complete"
        )
        if incompatible and not rebuild:
            raise ValueError(
                "Index model/dimensions/chunk version changed. Run --rebuild explicitly."
            )
        self.chunks: dict[str, Chunk] = {}
        self.bm25: BM25Okapi | None = None
        if not rebuild:
            self._refresh()

    def _metadata(self) -> ChunkMetadata:
        return {
            "embedding_model": self.embeddings.model,
            "embedding_dimensions": self.embeddings.dimensions,
            "chunk_version": CHUNK_VERSION,
            "index_complete": False,
        }

    def _refresh(self) -> None:
        stored = self.collection.get(include=["documents", "metadatas"])
        self.chunks = {}
        for identifier, document, metadata in zip(
            stored["ids"], stored["documents"] or [], stored["metadatas"] or [], strict=True
        ):
            clean_metadata: ChunkMetadata = {}
            for key, value in metadata.items():
                if key == "chunk_hash":
                    continue
                if not isinstance(value, (str, int, float, bool)):
                    raise ValueError("Stored chunk has unsupported metadata; run --rebuild.")
                clean_metadata[key] = value
            self.chunks[identifier] = Chunk(identifier, document, clean_metadata)
        self.chunks = dict(sorted(self.chunks.items()))
        self.bm25 = (
            BM25Okapi([tokenize(chunk.text) for chunk in self.chunks.values()])
            if (self.chunks)
            else None
        )

    def sync(self, chunks: Sequence[Chunk], *, force: bool = False) -> IndexReport:
        if not chunks or len({chunk.id for chunk in chunks}) != len(chunks):
            raise ValueError("Index needs nonempty chunks with unique IDs.")
        force = force or self._rebuild
        existing = self.collection.get(include=["metadatas"])
        hashes = {
            identifier: metadata.get("chunk_hash")
            for identifier, metadata in zip(
                existing["ids"], existing["metadatas"] or [], strict=True
            )
        }
        changed = [chunk for chunk in chunks if force or hashes.get(chunk.id) != chunk.digest]
        removed = sorted(set(existing["ids"]) - {chunk.id for chunk in chunks})
        # Validate all new vectors before mutating the working index or deleting an old model.
        vectors = validated_vectors(
            self.embeddings.embed_documents([chunk.text for chunk in changed]) if changed else [],
            len(changed),
            self.embeddings.dimensions,
        )
        if force:
            self.client.delete_collection(COLLECTION)
            self.collection = self.client.create_collection(
                COLLECTION,
                embedding_function=None,
                metadata=self._metadata(),
                configuration={"hnsw": {"space": "cosine"}},
            )
        elif changed or removed:
            self.collection.modify(metadata={**self._metadata(), "index_complete": False})
        for offset in range(0, len(changed), 100):
            batch = changed[offset : offset + 100]
            self.collection.upsert(
                ids=[chunk.id for chunk in batch],
                documents=[chunk.text for chunk in batch],
                metadatas=[{**chunk.metadata, "chunk_hash": chunk.digest} for chunk in batch],
                embeddings=cast(
                    list[Sequence[float] | Sequence[int]], vectors[offset : offset + 100]
                ),
            )
        if removed and not force:
            self.collection.delete(ids=removed)
        self.collection.modify(metadata={**self._metadata(), "index_complete": True})
        self._rebuild = False
        self._refresh()
        return IndexReport(len(chunks), len(changed), len(removed), force)

    def search(
        self,
        query: str,
        *,
        filters: RetrievalFilters | None = None,
        k: int = 5,
        vector_only: bool = False,
    ) -> list[SearchHit]:
        if k < 1:
            raise ValueError("Result count must be positive.")
        if not query.strip():
            raise ValueError("Query cannot be blank.")
        if not (self.collection.metadata or {}).get("index_complete") or self._rebuild:
            raise ValueError("Index is incomplete; synchronize before searching.")
        where = (filters or RetrievalFilters()).where()
        # Apply identical eligibility before either ranking, not after truncating top results.
        eligible = set(self.collection.get(where=where, include=[])["ids"])
        if not eligible:
            return []
        vector = validated_vectors(
            [self.embeddings.embed_query(query)], 1, self.embeddings.dimensions
        )[0]
        candidate_count = min(len(eligible), max(20, k * 4))
        result = self.collection.query(
            query_embeddings=vector, n_results=candidate_count, where=where, include=[]
        )
        vector_ids = result["ids"][0]
        lexical_ids: list[str] = []
        if not vector_only and self.bm25 is not None:
            scores = {
                identifier: float(score)
                for identifier, score in zip(
                    self.chunks, self.bm25.get_scores(tokenize(query)), strict=True
                )
            }
            lexical_ids = sorted(
                (
                    identifier
                    for identifier, score in scores.items()
                    if identifier in eligible and score > 0
                ),
                key=lambda identifier: (-scores[identifier], identifier),
            )[:candidate_count]
        fused = reciprocal_rank_fusion(vector_ids, lexical_ids)
        ranked = vector_ids if vector_only else sorted(fused, key=lambda key: (-fused[key], key))
        vector_ranks = {key: rank for rank, key in enumerate(vector_ids, 1)}
        lexical_ranks = {key: rank for rank, key in enumerate(lexical_ids, 1)}
        return [
            SearchHit(self.chunks[key], fused[key], vector_ranks.get(key), lexical_ranks.get(key))
            for key in ranked[:k]
        ]


def open_index(settings: Settings) -> RagIndex:
    products, knowledge = load_catalogue()
    embeddings = GeminiEmbeddings(settings)
    try:
        index = RagIndex(settings.chroma_path, embeddings)
        # Later starts catch JSON edits without re-embedding unchanged chunks.
        index.sync(build_chunks(products, knowledge))
    except Exception:
        embeddings.close()
        raise
    return index


def main() -> int:
    parser = argparse.ArgumentParser(description="Build or demonstrate the Phase 3 RAG index.")
    parser.add_argument(
        "--rebuild", action="store_true", help="Explicitly replace this local index."
    )
    parser.add_argument("--query")
    parser.add_argument("--category")
    parser.add_argument("--brand")
    parser.add_argument("--max-price", type=int)
    parser.add_argument("--vector-only", action="store_true")
    parser.add_argument("--demo", action="store_true", help="Run ten checked sample queries.")
    parser.add_argument(
        "--report", type=Path, help="Save genuine index/retrieval evidence as JSON."
    )
    args = parser.parse_args()
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    settings = load_settings()
    embeddings = GeminiEmbeddings(settings)
    report: dict[str, object] = {
        "phase": 3,
        "command": ["python", "-m", "app.rag", *sys.argv[1:]],
        "measured_at": datetime.now(UTC).isoformat(),
        "embedding_model": embeddings.model,
        "embedding_dimensions": embeddings.dimensions,
        "vector_only": args.vector_only,
    }
    exit_code = 0
    try:
        products, knowledge = load_catalogue()
        index = RagIndex(settings.chroma_path, embeddings, rebuild=args.rebuild)
        report["index"] = asdict(index.sync(build_chunks(products, knowledge)))
        samples = []
        if args.demo:
            samples = json.loads(
                (PROJECT_DIR / "eval" / "retrieval-samples.json").read_text(encoding="utf-8")
            )
        elif args.query:
            samples = [
                {
                    "query": args.query,
                    "filters": {
                        "category": args.category,
                        "brand": args.brand,
                        "max_price": args.max_price,
                    },
                }
            ]
        runs = []
        for sample in samples:
            hits = index.search(
                sample["query"],
                filters=RetrievalFilters(**sample.get("filters", {})),
                vector_only=args.vector_only,
            )
            expected = set(sample.get("expected_source_ids", []))
            sensible = bool(expected & {hit.chunk.metadata["source_id"] for hit in hits})
            run = {
                "query": sample["query"],
                "filters": sample.get("filters", {}),
                "expected_source_ids": sorted(expected),
                "expected_found_at_5": sensible if expected else None,
                "hits": [
                    {
                        "chunk_id": hit.chunk.id,
                        "source_id": hit.chunk.metadata["source_id"],
                        "text": hit.chunk.text,
                        "metadata": hit.chunk.metadata,
                        "rrf_score": hit.score,
                        "vector_rank": hit.vector_rank,
                        "bm25_rank": hit.bm25_rank,
                    }
                    for hit in hits
                ],
            }
            runs.append(run)
            print(f"\n{sample['query']}")
            for hit in hits:
                print(f"  {hit.chunk.id}: {hit.chunk.text[:180].replace(chr(10), ' ')}")
            if expected and not sensible:
                exit_code = 1
        report["queries"] = runs
        report["status"] = "passed" if exit_code == 0 else "sample_miss"
        print(f"\nIndex: {report['index']}; status: {report['status']}")
    except (EmbeddingError, ValueError) as error:
        # Never stringify an arbitrary SDK/network exception here.
        report["status"] = "blocked"
        report["error"] = str(error)
        print(f"RAG unavailable: {error}")
        exit_code = 1
    finally:
        embeddings.close()
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(
            json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
