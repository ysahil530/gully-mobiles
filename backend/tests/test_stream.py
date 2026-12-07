import asyncio
import json
from collections.abc import AsyncGenerator
from typing import cast
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from google.genai import types
from starlette.requests import Request

from app.agent import ModelError, ShoppingAgent
from app.config import Settings
from app.data import load_catalogue
from app.main import app, chat
from app.rag import RagIndex
from app.schemas import AgentAnswer, AgentRequest, TextBlock
from app.tools import ShoppingTools
from tests.conftest import FakeChat, model_reply


def parse_events(body: str) -> list[tuple[str, dict[str, object]]]:
    events = []
    for frame in body.replace("\r\n", "\n").split("\n\n"):
        name = ""
        data = ""
        for line in frame.split("\n"):
            if line.startswith("event: "):
                name = line[7:]
            if line.startswith("data: "):
                data = line[6:]
        if name and data:
            events.append((name, json.loads(data)))
    return events


def test_chat_stream_has_real_tool_status_validated_blocks_and_usage(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)
    with TestClient(app) as client:
        agent: ShoppingAgent = app.state.agent
        agent.model = FakeChat(
            [
                model_reply(calls=[("search_products", {"query": "phone"})]),
                model_reply(),
                model_reply(AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")])),
            ]
        )
        response = client.post("/api/chat", json={"message": "phone", "session_id": "a" * 32})
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        events = parse_events(response.text)
        assert [name for name, _ in events] == [
            "status",
            "status",
            "token",
            "blocks",
            "usage",
            "done",
        ]
        assert events[1][1]["step"] == "search_products"
        assert events[2][1]["text"] == "Please choose a phone."
        assert events[-1][1]["status"] == "ok"
        assert events[-2][1]["usage"] == {
            "input_tokens": 300,
            "output_tokens": 30,
            "thinking_tokens": 0,
            "cached_tokens": 0,
            "total_tokens": 330,
        }
        assert client.post("/api/chat", json={"message": ""}).status_code == 422


def test_stream_reports_retry_progress_without_provider_details(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)

    async def no_wait(attempt: int) -> None:
        return None

    monkeypatch.setattr("app.agent.provider_backoff", no_wait)
    with TestClient(app) as client:
        agent: ShoppingAgent = app.state.agent
        model = FakeChat(
            [
                model_reply(),
                model_reply(AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")])),
            ]
        )
        original = model.generate
        attempts = 0

        async def transient(
            contents: list[types.Content], config: types.GenerateContentConfig
        ) -> types.GenerateContentResponse:
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise ModelError("SECRET provider detail", http_status=503)
            return await original(contents, config)

        model.generate = transient  # type: ignore[method-assign]
        agent.model = model
        response = client.post("/api/chat", json={"message": "phone"})
        events = parse_events(response.text)
        assert ("status", {"step": "retrying"}) in events
        assert events[-1][1]["status"] == "ok"
        assert "SECRET" not in response.text


def test_stream_returns_local_product_card_on_persistent_503(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)
    with TestClient(app) as client:
        agent: ShoppingAgent = app.state.agent
        agent.settings = Settings(max_provider_retries=0)
        model = FakeChat([])
        model.error = ModelError("SECRET response", http_status=503)
        agent.model = model
        response = client.post("/api/chat", json={"message": "Tell me about Nivaanq Saathi"})
        events = parse_events(response.text)
        blocks = next(data["blocks"] for name, data in events if name == "blocks")
        assert isinstance(blocks, list)
        assert {"type": "product_carousel", "product_ids": ["ph-02"]} in blocks
        assert (
            next(data for name, data in events if name == "error")["code"] == "service_unavailable"
        )
        assert events[-1][1]["status"] == "error"
        assert "SECRET" not in response.text


def test_chat_stream_finalizes_after_three_tool_rounds(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)
    with TestClient(app) as client:
        agent: ShoppingAgent = app.state.agent
        agent.settings = Settings(max_iterations=4)
        agent.model = FakeChat(
            [
                model_reply(calls=[("search_products", {"query": "phone"})]),
                model_reply(calls=[("search_products", {"query": "phone"})]),
                model_reply(calls=[("search_products", {"query": "phone"})]),
                model_reply(AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")])),
            ]
        )
        response = client.post("/api/chat", json={"message": "phone", "session_id": "d" * 32})
        events = parse_events(response.text)
        assert [data["step"] for name, data in events if name == "status"] == [
            "thinking",
            "search_products",
            "search_products",
            "search_products",
        ]
        assert any(
            name == "token" and data["text"] == "Please choose a phone." for name, data in events
        )
        assert events[-1][1]["status"] == "ok"
        assert not any(name == "error" for name, _ in events)


def test_chat_stream_finalizes_when_another_tool_turn_would_spend_answer_budget(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)
    with TestClient(app) as client:
        agent: ShoppingAgent = app.state.agent
        agent.settings = Settings(request_token_budget=2000)
        model = FakeChat(
            [
                model_reply(calls=[("search_products", {"query": "phone"})], input_tokens=400),
                model_reply(
                    AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")]),
                    input_tokens=400,
                ),
            ]
        )

        async def growing_count(
            contents: list[types.Content], config: types.CountTokensConfig
        ) -> int:
            return 1200 if config.tools and len(contents) > 1 else 400

        model.count = growing_count  # type: ignore[method-assign]
        agent.model = model
        response = client.post("/api/chat", json={"message": "phone", "session_id": "e" * 32})
        events = parse_events(response.text)
        assert events[-1][1]["status"] == "ok"
        assert events[-1][1]["iterations"] == 2
        assert events[-1][1]["limit"] is None
        usage = next(data for name, data in events if name == "usage")
        assert usage["usage"] == {
            "input_tokens": 800,
            "output_tokens": 20,
            "thinking_tokens": 0,
            "cached_tokens": 0,
            "total_tokens": 820,
        }
        assert any(
            name == "token" and data["text"] == "Please choose a phone." for name, data in events
        )


def test_invalid_final_content_is_never_emitted() -> None:
    products, knowledge = load_catalogue()
    model = FakeChat(
        [
            model_reply(),
            model_reply(AgentAnswer(blocks=[TextBlock(content="This phone costs ₹1.")])),
            model_reply(AgentAnswer(blocks=[TextBlock(content="This phone costs ₹1.")])),
        ]
    )
    agent = ShoppingAgent(Settings(), ShoppingTools(products, knowledge, MagicMock()), model)
    app.state.agent = agent

    async def scenario() -> None:
        request = Request(
            {"type": "http", "method": "POST", "path": "/api/chat", "headers": [], "app": app}
        )
        response = await chat(AgentRequest(message="phone", session_id="b" * 32), request)
        frames = [frame async for frame in response.body_iterator]
        assert "₹1" not in json.dumps(frames, ensure_ascii=False)
        assert any(isinstance(frame, dict) and frame.get("event") == "blocks" for frame in frames)

    asyncio.run(scenario())


def test_disconnect_cancels_model_and_reserves_unknown_usage() -> None:
    products, knowledge = load_catalogue()
    model = FakeChat([])
    model.generate_delay = 10
    agent = ShoppingAgent(Settings(), ShoppingTools(products, knowledge, MagicMock()), model)
    app.state.agent = agent

    async def scenario() -> None:
        request = Request(
            {"type": "http", "method": "POST", "path": "/api/chat", "headers": [], "app": app}
        )
        response = await chat(AgentRequest(message="phone", session_id="c" * 32), request)
        iterator = cast(AsyncGenerator[dict[str, str]], response.body_iterator)
        await anext(iterator)
        await model.started.wait()
        await iterator.aclose()
        assert agent.sessions["c" * 32].unknown_reserved == 100 + agent.settings.max_output_tokens

    asyncio.run(scenario())
