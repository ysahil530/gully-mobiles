"""FastAPI health and validated shopping-agent server-sent events."""

import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from sse_starlette.sse import EventSourceResponse
from starlette.concurrency import run_in_threadpool

from app.agent import GeminiChat, ShoppingAgent
from app.config import load_settings
from app.data import load_catalogue
from app.rag import GeminiEmbeddings, open_index
from app.schemas import AgentRequest, HealthResponse, TextBlock
from app.tools import ShoppingTools


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.settings = load_settings()
    app.state.products, app.state.knowledge = load_catalogue()
    # Chroma and the embedding SDK are synchronous; don't block the ASGI event loop.
    app.state.rag = await run_in_threadpool(open_index, app.state.settings)
    app.state.chat_model = GeminiChat(app.state.settings)
    app.state.agent = ShoppingAgent(
        app.state.settings,
        ShoppingTools(app.state.products, app.state.knowledge, app.state.rag),
        app.state.chat_model,
    )
    try:
        yield
    finally:
        await app.state.chat_model.close()
        if isinstance(app.state.rag.embeddings, GeminiEmbeddings):
            app.state.rag.embeddings.close()


app = FastAPI(
    title="GullyMobiles API",
    version="0.6.0",
    description="Fictional shopping demo with a bounded shopping-agent SSE stream.",
    lifespan=lifespan,
)


@app.get("/api/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok",
        phase=6,
        products=len(request.app.state.products),
        knowledge_entries=len(request.app.state.knowledge),
    )


@app.post(
    "/api/chat",
    response_class=EventSourceResponse,
    responses={200: {"content": {"text/event-stream": {}}}},
)
async def chat(body: AgentRequest, request: Request) -> EventSourceResponse:
    async def events() -> AsyncIterator[dict[str, str]]:
        queue: asyncio.Queue[str] = asyncio.Queue()
        agent: ShoppingAgent = request.app.state.agent
        task = asyncio.create_task(agent.run(body, on_tool=queue.put_nowait))

        def event(name: str, data: object) -> dict[str, str]:
            return {"event": name, "data": json.dumps(data, ensure_ascii=False)}

        try:
            yield event("status", {"step": "thinking"})
            while not task.done() or not queue.empty():
                try:
                    name = await asyncio.wait_for(queue.get(), timeout=0.1)
                    yield event("status", {"step": name})
                except TimeoutError:
                    continue
            result = await task
            # Do not stream unvalidated model text: emit only the sanitized answer.
            for block in result.answer.blocks:
                if isinstance(block, TextBlock):
                    yield event("token", {"text": block.content})
            yield event(
                "blocks",
                {
                    "blocks": [block.model_dump(mode="json") for block in result.answer.blocks],
                    "citations": result.answer.citations,
                    "sources": [source.model_dump(mode="json") for source in result.sources],
                },
            )
            yield event(
                "usage",
                {
                    "usage": result.usage.model_dump(),
                    "session_usage": result.session_usage.model_dump(),
                    "usage_complete": result.usage_complete,
                    "session_unknown_reserved_tokens": result.session_unknown_reserved_tokens,
                },
            )
            if result.status == "error":
                yield event(
                    "error",
                    {
                        "message": "The assistant is unavailable. Please retry.",
                        "code": result.error_code,
                    },
                )
            yield event(
                "done",
                {
                    "status": result.status,
                    "stop_reason": result.stop_reason,
                    "limit": result.limit,
                    "error_code": result.error_code,
                    "iterations": result.iterations,
                    "tool_calls": [call.model_dump(mode="json") for call in result.tool_calls],
                },
            )
        finally:
            if not task.done():
                task.cancel()
                await task

    return EventSourceResponse(events(), headers={"Cache-Control": "no-cache, no-transform"})
