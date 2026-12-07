from __future__ import annotations

import json
import math
from dataclasses import replace
from pathlib import Path
from typing import TYPE_CHECKING, cast
from unittest.mock import MagicMock

import httpx
import pytest
from google import genai
from google.genai import errors, types
from tenacity import wait_none

from app import rag
from app.config import Settings
from app.data import load_catalogue
from app.rag import (
    DIMENSIONS,
    Chunk,
    EmbeddingError,
    GeminiEmbeddings,
    RagIndex,
    RetrievalFilters,
    build_chunks,
    reciprocal_rank_fusion,
    tokenize,
    validated_vectors,
)
from app.schemas import KnowledgeEntry

if TYPE_CHECKING:
    from tests.conftest import FakeEmbeddings


def test_chunks_standalone_counts_facts_metadata_and_hashes() -> None:
    products, knowledge = load_catalogue()
    chunks = build_chunks(products, knowledge)
    assert len(chunks) == 88
    assert len({chunk.id for chunk in chunks}) == 88
    assert chunks == build_chunks(products, knowledge)
    for product in products:
        matching = [chunk for chunk in chunks if chunk.metadata["source_id"] == product.id]
        assert len(matching) == 2
        overview, offers = matching
        for chunk in matching:
            assert chunk.text.startswith(f"{product.brand} {product.name}")
            assert chunk.metadata["price_inr"] == product.price_inr
            assert chunk.metadata["type"] == "product"
            assert chunk.metadata["category"] == product.category
            assert chunk.metadata["brand"] == product.brand
        assert f"Stock: {product.stock} units" in offers.text
        for value in product.specs.model_dump(exclude_none=True).values():
            assert str(value) in overview.text
        assert overview.digest != offers.digest
        assert replace(overview, metadata={**overview.metadata, "price_inr": 1}).digest != (
            overview.digest
        )
    for entry in knowledge:
        matching = [chunk for chunk in chunks if chunk.metadata["source_id"] == entry.id]
        assert len(matching) == 1
        assert entry.title in matching[0].text
        assert " ".join(entry.text.split()) in matching[0].text
        if entry.product_id:
            assert matching[0].metadata["product_id"] == entry.product_id
        else:
            assert matching[0].metadata["price_inr"] == -1
            assert matching[0].metadata["category"] == ""


def test_future_long_passage_split_at_200_words() -> None:
    # Approved data stays at 60–150 words; don't weaken validation to test future splitting.
    passage = KnowledgeEntry.model_construct(
        id="kn-99", type="buying_guide", title="Standalone guide", text="word " * 450
    )
    chunks = build_chunks([], [passage])
    assert [chunk.id for chunk in chunks] == ["kn-99:0", "kn-99:1", "kn-99:2"]
    assert [len(chunk.text.splitlines()[1].split()) for chunk in chunks] == [200, 200, 50]
    assert all(chunk.text.startswith("Standalone guide\n") for chunk in chunks)


def test_rrf_one_based_duplicate_safe_and_empty() -> None:
    scores = reciprocal_rank_fusion(["a", "b", "a"], ["b", "c"])
    assert scores["a"] == pytest.approx(1 / 61)
    assert scores["b"] == pytest.approx(1 / 62 + 1 / 61)
    assert scores["c"] == pytest.approx(1 / 62)
    assert reciprocal_rank_fusion([], []) == {}


def test_unicode_tokenization() -> None:
    assert tokenize("RAM_gb Aarvya कैमरा वाला फोन EMI") == [
        "ram",
        "gb",
        "aarvya",
        "कैमरा",
        "वाला",
        "फोन",
        "emi",
    ]


def test_vector_validation_and_normalization() -> None:
    assert validated_vectors([[3.0, 4.0]], 1, 2) == [[0.6, 0.8]]
    assert validated_vectors([], 0, 2) == []


@pytest.mark.parametrize(
    ("vectors", "count", "dimensions"),
    [
        ([], 1, 2),
        ([[1.0]], 1, 2),
        ([[0.0, 0.0]], 1, 2),
        ([[math.nan, 1.0]], 1, 2),
        ([[math.inf, 1.0]], 1, 2),
    ],
)
def test_invalid_vectors_rejected(vectors: list[list[float]], count: int, dimensions: int) -> None:
    with pytest.raises(EmbeddingError):
        validated_vectors(vectors, count, dimensions)


def mock_gemini(
    monkeypatch: pytest.MonkeyPatch, *, batch_size: int = 2
) -> tuple[GeminiEmbeddings, MagicMock]:
    embeddings = GeminiEmbeddings(Settings(), batch_size=batch_size)
    client = MagicMock()
    client.models.embed_content.side_effect = lambda **kwargs: types.EmbedContentResponse(
        embeddings=[types.ContentEmbedding(values=[1.0] * DIMENSIONS) for _ in kwargs["contents"]]
    )
    embeddings._client = cast(genai.Client, client)
    monkeypatch.setattr(rag, "wait_random_exponential", lambda **kwargs: wait_none())
    return embeddings, client


def test_gemini_batches_tasks_dimensions_and_close(monkeypatch: pytest.MonkeyPatch) -> None:
    embeddings, client = mock_gemini(monkeypatch)
    vectors = embeddings.embed_documents(["one", "two", "three", "four", "five"])
    assert len(vectors) == 5
    assert len(embeddings.embed_query("question")) == DIMENSIONS
    calls = client.models.embed_content.call_args_list
    assert [len(call.kwargs["contents"]) for call in calls] == [2, 2, 1, 1]
    assert [call.kwargs["config"].task_type for call in calls] == [
        "RETRIEVAL_DOCUMENT",
        "RETRIEVAL_DOCUMENT",
        "RETRIEVAL_DOCUMENT",
        "RETRIEVAL_QUERY",
    ]
    assert all(call.kwargs["config"].output_dimensionality == DIMENSIONS for call in calls)
    assert all(call.kwargs["model"] == "gemini-embedding-001" for call in calls)
    embeddings.close()
    client.close.assert_called_once()
    assert embeddings.embed_documents([]) == []


@pytest.mark.parametrize("code", [429, 500, 503])
def test_gemini_retries_transient_errors(monkeypatch: pytest.MonkeyPatch, code: int) -> None:
    embeddings, client = mock_gemini(monkeypatch)
    response = types.EmbedContentResponse(
        embeddings=[types.ContentEmbedding(values=[1.0] * DIMENSIONS)]
    )
    client.models.embed_content.side_effect = [
        errors.ServerError(code, {"error": {"message": "private request detail"}}),
        response,
    ]
    assert len(embeddings.embed_query("query")) == DIMENSIONS
    assert client.models.embed_content.call_count == 2


@pytest.mark.parametrize("code", [400, 401, 403, 404, 429, 503])
def test_gemini_final_error_redacted(
    monkeypatch: pytest.MonkeyPatch, code: int, caplog: pytest.LogCaptureFixture
) -> None:
    embeddings, client = mock_gemini(monkeypatch)
    client.models.embed_content.side_effect = errors.ClientError(
        code, {"error": {"message": "SECRET-key-in-server-message"}}
    )
    with pytest.raises(EmbeddingError) as caught:
        embeddings.embed_query("query")
    assert "SECRET" not in str(caught.value)
    assert "SECRET" not in caplog.text
    assert f"stage=embedding http_status={code}" in caplog.text
    assert caught.value.__suppress_context__
    assert f"HTTP {code}" in str(caught.value)
    assert client.models.embed_content.call_count == (3 if code in (429, 503) else 1)


def test_transport_retries_are_bounded_and_safe(monkeypatch: pytest.MonkeyPatch) -> None:
    embeddings, client = mock_gemini(monkeypatch)
    client.models.embed_content.side_effect = httpx.ConnectError("SECRET-request")
    with pytest.raises(EmbeddingError, match="transport failed") as caught:
        embeddings.embed_query("query")
    assert client.models.embed_content.call_count == 3
    assert "SECRET" not in str(caught.value)


def test_missing_key_and_invalid_batch_sizes() -> None:
    with pytest.raises(EmbeddingError, match="GEMINI_API_KEY"):
        GeminiEmbeddings(Settings()).embed_query("query")
    for size in (0, 101):
        with pytest.raises(ValueError, match="batch size"):
            GeminiEmbeddings(Settings(), batch_size=size)


def test_incremental_sync_update_delete_persistence(
    tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    chunks = build_chunks(*load_catalogue())
    index = RagIndex(tmp_path, fake_embeddings)
    first = index.sync(chunks)
    assert first.total == first.embedded == 88
    assert first.deleted == 0
    assert not first.rebuilt
    hnsw = index.collection.configuration["hnsw"]
    assert hnsw is not None and hnsw["space"] == "cosine"
    assert index.sync(chunks).embedded == 0
    assert len(fake_embeddings.document_batches) == 1
    updated = [replace(chunks[0], text=chunks[0].text + "\nUpdated review."), *chunks[1:-1]]
    report = index.sync(updated)
    assert (report.total, report.embedded, report.deleted) == (87, 1, 1)
    assert len(fake_embeddings.document_batches[-1]) == 1
    reopened = RagIndex(tmp_path, fake_embeddings)
    assert reopened.chunks == index.chunks
    assert reopened.collection.metadata["embedding_model"] == fake_embeddings.model
    assert reopened.sync(updated).embedded == 0
    assert reopened.bm25 is not None
    assert len(reopened.bm25.doc_len) == reopened.collection.count() == 87


def test_legacy_collection_migrates_without_reembedding(
    tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    chunks = build_chunks(*load_catalogue())
    original = RagIndex(tmp_path, fake_embeddings)
    original.sync(chunks)
    before = original.collection.get(include=["documents", "metadatas", "embeddings"])
    original.collection.modify(name=rag.LEGACY_COLLECTION)
    fake_embeddings.fail = True
    migrated = RagIndex(tmp_path, fake_embeddings)
    assert migrated.collection.name == rag.COLLECTION == "gullymobiles"
    assert migrated.sync(chunks).embedded == 0
    after = migrated.collection.get(include=["documents", "metadatas", "embeddings"])
    assert before["ids"] == after["ids"]
    assert before["documents"] == after["documents"]
    assert before["metadatas"] == after["metadatas"]
    before_vectors, after_vectors = before["embeddings"], after["embeddings"]
    assert before_vectors is not None and after_vectors is not None
    assert all(
        list(left) == list(right) for left, right in zip(before_vectors, after_vectors, strict=True)
    )
    assert len(fake_embeddings.document_batches) == 1
    assert {collection.name for collection in migrated.client.list_collections()} == {
        "gullymobiles"
    }


def test_incompatible_legacy_index_is_not_renamed(
    tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    index = RagIndex(tmp_path, fake_embeddings)
    index.sync(build_chunks(*load_catalogue()))
    index.collection.modify(name=rag.LEGACY_COLLECTION)
    fake_embeddings.model = "different-model"
    with pytest.raises(ValueError, match="--rebuild"):
        RagIndex(tmp_path, fake_embeddings)
    assert {collection.name for collection in index.client.list_collections()} == {
        rag.LEGACY_COLLECTION
    }


def test_existing_rebranded_collection_does_not_delete_legacy_collection(
    tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    index = RagIndex(tmp_path, fake_embeddings)
    index.sync(build_chunks(*load_catalogue()))
    index.client.create_collection(rag.LEGACY_COLLECTION, embedding_function=None)
    assert RagIndex(tmp_path, fake_embeddings).collection.name == rag.COLLECTION
    assert {collection.name for collection in index.client.list_collections()} == {
        rag.COLLECTION,
        rag.LEGACY_COLLECTION,
    }


@pytest.mark.parametrize("change", ["model", "dimensions", "chunk_version"])
def test_mismatch_fails_without_explicit_rebuild(
    tmp_path: Path, fake_embeddings: FakeEmbeddings, change: str
) -> None:
    chunks = build_chunks(*load_catalogue())
    index = RagIndex(tmp_path, fake_embeddings)
    index.sync(chunks)
    if change == "model":
        fake_embeddings.model = "new-offline-model"
    elif change == "dimensions":
        fake_embeddings.dimensions = 16
    else:
        index.collection.modify(metadata={**index.collection.metadata, "chunk_version": 99})
    with pytest.raises(ValueError, match="--rebuild"):
        RagIndex(tmp_path, fake_embeddings)
    rebuilt = RagIndex(tmp_path, fake_embeddings, rebuild=True)
    report = rebuilt.sync(chunks)
    assert report.rebuilt and report.embedded == 88
    assert rebuilt.collection.metadata["embedding_dimensions"] == fake_embeddings.dimensions
    assert rebuilt.search("phone")


def test_failed_update_and_rebuild_preserve_existing_vectors(
    fake_index: RagIndex, fake_embeddings: FakeEmbeddings, tmp_path: Path
) -> None:
    before = fake_index.collection.get(include=["documents", "metadatas", "embeddings"])
    fake_embeddings.fail = True
    chunks = build_chunks(*load_catalogue())
    chunks[0] = replace(chunks[0], text="new text")
    with pytest.raises(EmbeddingError):
        fake_index.sync(chunks)
    assert fake_index.collection.get()["documents"] == before["documents"]
    rebuild = RagIndex(tmp_path / "chroma", fake_embeddings, rebuild=True)
    with pytest.raises(EmbeddingError):
        rebuild.sync(chunks)
    assert rebuild.collection.count() == 88
    assert fake_index.collection.metadata["index_complete"]


def test_sync_rejects_empty_duplicate_and_incomplete_search(
    tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    index = RagIndex(tmp_path, fake_embeddings)
    with pytest.raises(ValueError, match="incomplete"):
        index.search("phone")
    with pytest.raises(ValueError, match="nonempty"):
        index.sync([])
    chunk = build_chunks(*load_catalogue())[0]
    with pytest.raises(ValueError, match="unique"):
        index.sync([chunk, chunk])
    index.sync([chunk])
    index.collection.modify(metadata={**index.collection.metadata, "index_complete": False})
    with pytest.raises(ValueError, match="incomplete"):
        index.search("phone")
    assert index.sync([chunk]).embedded == 0
    assert index.search("phone")


@pytest.mark.parametrize(
    "filters",
    [
        RetrievalFilters(category="phones"),
        RetrievalFilters(brand="Taarq"),
        RetrievalFilters(max_price=15000),
        RetrievalFilters(category="phones", brand="Aarvya", max_price=25000),
        RetrievalFilters(types=("review", "policy")),
        RetrievalFilters(product_id="ph-06"),
    ],
)
def test_same_filters_for_vector_and_bm25(fake_index: RagIndex, filters: RetrievalFilters) -> None:
    eligible = set(fake_index.collection.get(where=filters.where(), include=[])["ids"])
    for vector_only in (False, True):
        hits = fake_index.search(
            "camera phone EMI review", filters=filters, k=88, vector_only=vector_only
        )
        assert {hit.chunk.id for hit in hits} <= eligible
        assert len(hits) == len(eligible)
        if vector_only:
            assert all(hit.bm25_rank is None for hit in hits)
        else:
            assert any(hit.bm25_rank is not None for hit in hits)
        for hit in hits:
            if filters.max_price is not None:
                price = hit.chunk.metadata["price_inr"]
                assert isinstance(price, int) and 0 <= price <= filters.max_price


def test_empty_filters_skip_query_embedding(
    fake_index: RagIndex, fake_embeddings: FakeEmbeddings
) -> None:
    before = len(fake_embeddings.queries)
    assert fake_index.search("camera", filters=RetrievalFilters(brand="unknown")) == []
    assert fake_index.search("phone", filters=RetrievalFilters(max_price=0)) == []
    assert len(fake_embeddings.queries) == before
    with pytest.raises(ValueError, match="negative"):
        fake_index.search("phone", filters=RetrievalFilters(max_price=-1))
    for query, k in (("", 5), ("  ", 5), ("phone", 0)):
        with pytest.raises(ValueError):
            fake_index.search(query, k=k)


def test_hybrid_rrf_exact_and_vector_only_skips_bm25(
    fake_index: RagIndex, monkeypatch: pytest.MonkeyPatch
) -> None:
    hits = fake_index.search("Aarvya Roshni main camera")
    for hit in hits:
        expected = sum(1 / (60 + rank) for rank in (hit.vector_rank, hit.bm25_rank) if rank)
        assert hit.score == pytest.approx(expected)
    assert [hit.score for hit in hits] == sorted([hit.score for hit in hits], reverse=True)
    assert fake_index.bm25 is not None
    monkeypatch.setattr(
        fake_index.bm25, "get_scores", MagicMock(side_effect=AssertionError("BM25 must be skipped"))
    )
    assert all(hit.bm25_rank is None for hit in fake_index.search("phone", vector_only=True))


def test_no_lexical_matches_does_not_fabricate_bm25_ranks(fake_index: RagIndex) -> None:
    hits = fake_index.search("unseenwordabcdefghijkl")
    assert hits
    assert all(hit.bm25_rank is None for hit in hits)


def test_bm25_can_recover_exact_match_outside_vector_candidates(
    tmp_path: Path, fake_embeddings: FakeEmbeddings, monkeypatch: pytest.MonkeyPatch
) -> None:
    chunks = [
        Chunk(f"{number:03}", f"generic text {number}", {"type": "product"}) for number in range(25)
    ]
    chunks[-1] = replace(chunks[-1], text="uniqueidentifier exact match")
    index = RagIndex(tmp_path, fake_embeddings)
    index.sync(chunks)
    mock = MagicMock(return_value={"ids": [[chunk.id for chunk in chunks[:20]]]})
    monkeypatch.setattr(index.collection, "query", mock)
    hits = index.search("uniqueidentifier")
    recovered = next(hit for hit in hits if hit.chunk.id == chunks[-1].id)
    assert recovered.bm25_rank == 1 and recovered.vector_rank is None


def test_ten_demo_samples_are_grounded_in_approved_ids() -> None:
    products, knowledge = load_catalogue()
    ids = {product.id for product in products} | {entry.id for entry in knowledge}
    samples = json.loads(
        (Path(__file__).resolve().parents[2] / "eval" / "retrieval-samples.json").read_text(
            encoding="utf-8"
        )
    )
    assert len(samples) == 10
    assert len({sample["query"] for sample in samples}) == 10
    for sample in samples:
        assert set(sample["expected_source_ids"]) <= ids
        assert sample["expected_source_ids"]


def test_startup_builds_then_reuses_index_without_embedding(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    monkeypatch.setattr(rag, "GeminiEmbeddings", MagicMock(return_value=fake_embeddings))
    settings = Settings(chroma_path=tmp_path)
    assert rag.open_index(settings).collection.count() == 88
    fake_embeddings.fail = True
    assert rag.open_index(settings).collection.count() == 88
    assert len(fake_embeddings.document_batches) == 1


def test_startup_closes_embedding_client_on_failure(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    fake_embeddings.fail = True
    monkeypatch.setattr(rag, "GeminiEmbeddings", MagicMock(return_value=fake_embeddings))
    with pytest.raises(EmbeddingError):
        rag.open_index(Settings(chroma_path=tmp_path))
    assert fake_embeddings.closed


def test_cli_records_missing_key_without_claiming_retrieval(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    report_path = tmp_path / "report.json"
    monkeypatch.setattr(rag, "load_settings", lambda: Settings(chroma_path=tmp_path / "index"))
    monkeypatch.setattr("sys.argv", ["rag", "--demo", "--report", str(report_path)])
    assert rag.main() == 1
    report = json.loads(report_path.read_text(encoding="utf-8"))
    assert report["status"] == "blocked"
    assert "GEMINI_API_KEY" in report["error"]
    assert "queries" not in report
    assert "RAG unavailable" in capsys.readouterr().out


def test_cli_vector_only_serializes_actual_results(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, fake_embeddings: FakeEmbeddings
) -> None:
    report_path = tmp_path / "report.json"
    monkeypatch.setattr(rag, "load_settings", lambda: Settings(chroma_path=tmp_path / "index"))
    monkeypatch.setattr(rag, "GeminiEmbeddings", MagicMock(return_value=fake_embeddings))
    monkeypatch.setattr(
        "sys.argv",
        [
            "rag",
            "--query",
            "phone",
            "--category",
            "phones",
            "--max-price",
            "15000",
            "--vector-only",
            "--report",
            str(report_path),
        ],
    )
    assert rag.main() == 0
    report = json.loads(report_path.read_text(encoding="utf-8"))
    assert report["embedding_model"] == "offline-test-embedding"
    assert report["vector_only"]
    hits = report["queries"][0]["hits"]
    assert hits and all(hit["bm25_rank"] is None for hit in hits)
    assert all(hit["metadata"]["category"] == "phones" for hit in hits)
    assert all(hit["metadata"]["price_inr"] <= 15000 for hit in hits)
    assert fake_embeddings.closed
