"""Phase 1 health-only API; deliberately no Gemini calls or index build yet."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request

from app.config import load_settings
from app.data import load_catalogue
from app.schemas import HealthResponse


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.settings = load_settings()
    app.state.products, app.state.knowledge = load_catalogue()
    yield


app = FastAPI(
    title="Gadget Galli API",
    version="0.1.0",
    description="Fictional shopping demo. Phase 1 exposes only health; chat arrives in Phase 5.",
    lifespan=lifespan,
)


@app.get("/api/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok",
        phase=1,
        products=len(request.app.state.products),
        knowledge_entries=len(request.app.state.knowledge),
    )
