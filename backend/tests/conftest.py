"""All backend tests are offline. Real Chroma uses isolated temporary directories."""

import asyncio
import hashlib
from pathlib import Path

import pytest
from google.genai import types
from google.genai.models import AsyncModels, Models

from app.data import load_catalogue
from app.rag import EmbeddingError, RagIndex, build_chunks, tokenize
from app.schemas import AgentAnswer
from app.tools import JsonObject, ShoppingTools


class FakeEmbeddings:
    """Deterministic token hashing for plumbing tests, NOT a substitute for Gemini."""

    model = "offline-test-embedding"
    dimensions = 32

    def __init__(self) -> None:
        self.document_batches: list[list[str]] = []
        self.queries: list[str] = []
        self.fail = False
        self.closed = False

    def vector(self, text: str) -> list[float]:
        vector = [0.0] * self.dimensions
        for token in tokenize(text):
            slot = int(hashlib.sha256(token.encode()).hexdigest(), 16) % self.dimensions
            vector[slot] += 1
        return vector

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        self.document_batches.append(texts)
        if self.fail:
            raise EmbeddingError("Simulated offline failure.")
        return [self.vector(text) for text in texts]

    def embed_query(self, text: str) -> list[float]:
        self.queries.append(text)
        return self.vector(text)

    def close(self) -> None:
        self.closed = True


@pytest.fixture(autouse=True)
def forbid_live_embeddings(monkeypatch: pytest.MonkeyPatch) -> None:
    # Offline tests must not read the developer's private backend environment file.
    monkeypatch.setattr("app.config.load_dotenv", lambda *args, **kwargs: False)

    def forbidden(*args: object, **kwargs: object) -> None:
        raise AssertionError("Tests must never call live Gemini.")

    monkeypatch.setattr(Models, "embed_content", forbidden)
    for model_class in (Models, AsyncModels):
        monkeypatch.setattr(model_class, "generate_content", forbidden)
        monkeypatch.setattr(model_class, "count_tokens", forbidden)


@pytest.fixture
def fake_embeddings() -> FakeEmbeddings:
    return FakeEmbeddings()


@pytest.fixture
def fake_index(tmp_path: Path, fake_embeddings: FakeEmbeddings) -> RagIndex:
    index = RagIndex(tmp_path / "chroma", fake_embeddings)
    index.sync(build_chunks(*load_catalogue()))
    return index


@pytest.fixture
def shopping_tools(fake_index: RagIndex) -> ShoppingTools:
    products, knowledge = load_catalogue()
    return ShoppingTools(products, knowledge, fake_index)


def model_reply(
    text: str | AgentAnswer = "Ready to finish.",
    *,
    calls: list[tuple[str, JsonObject]] | None = None,
    input_tokens: int = 100,
    output_tokens: int = 10,
    thinking_tokens: int = 0,
    finish: types.FinishReason = types.FinishReason.STOP,
) -> types.GenerateContentResponse:
    parts = [
        types.Part(function_call=types.FunctionCall(name=name, args=arguments))
        for name, arguments in calls or []
    ] or [types.Part(text=text.model_dump_json() if isinstance(text, AgentAnswer) else text)]
    return types.GenerateContentResponse(
        candidates=[
            types.Candidate(content=types.Content(role="model", parts=parts), finish_reason=finish)
        ],
        usage_metadata=types.GenerateContentResponseUsageMetadata(
            prompt_token_count=input_tokens,
            candidates_token_count=output_tokens,
            thoughts_token_count=thinking_tokens,
            total_token_count=input_tokens + output_tokens + thinking_tokens,
        ),
    )


class FakeChat:
    """Explicit fake usage, never emitted as live token/quality evidence."""

    def __init__(self, responses: list[types.GenerateContentResponse]) -> None:
        self.responses = list(responses)
        self.input_count = 100
        self.count_delay = 0.0
        self.generate_delay = 0.0
        self.counts: list[types.CountTokensConfig] = []
        self.generations: list[tuple[list[types.Content], types.GenerateContentConfig]] = []
        self.started = asyncio.Event()
        self.error: Exception | None = None

    async def count(self, contents: list[types.Content], config: types.CountTokensConfig) -> int:
        self.counts.append(config)
        await asyncio.sleep(self.count_delay)
        return self.input_count

    async def generate(
        self, contents: list[types.Content], config: types.GenerateContentConfig
    ) -> types.GenerateContentResponse:
        self.generations.append((list(contents), config))
        self.started.set()
        await asyncio.sleep(self.generate_delay)
        if self.error:
            raise self.error
        if not self.responses:
            raise AssertionError("Unexpected model generation in offline test.")
        return self.responses.pop(0)
