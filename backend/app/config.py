"""One configuration boundary; never log or expose SecretStr values."""

import os
from pathlib import Path

from dotenv import load_dotenv
from pydantic import BaseModel, ConfigDict, Field, SecretStr

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = BACKEND_DIR.parent


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    gemini_api_key: SecretStr = SecretStr("")
    gemini_chat_model: str = Field(default="gemini-3.8-flash", min_length=1)
    gemini_embedding_model: str = Field(default="gemini-embedding-001", min_length=1)
    chroma_path: Path = BACKEND_DIR / ".chroma"
    max_iterations: int = Field(default=4, gt=0)
    max_tool_calls: int = Field(default=6, gt=0)
    max_provider_retries: int = Field(default=1, ge=0, le=2)
    max_input_tokens: int = Field(default=16000, gt=0)
    max_output_tokens: int = Field(default=2048, gt=0)
    request_token_budget: int = Field(default=48000, gt=0)
    session_token_budget: int = Field(default=300000, gt=0)
    request_timeout_s: float = Field(default=30, gt=0)
    rate_limit_per_min: int = Field(default=20, gt=0)
    temperature: float = Field(default=0.2, ge=0, le=2)


def load_settings(*, read_dotenv: bool = True) -> Settings:
    if read_dotenv:
        # Existing shell settings take precedence over a local, gitignored file.
        load_dotenv(BACKEND_DIR / ".env", override=False)
    raw: dict[str, object] = {
        name: os.environ[name.upper()]
        for name in Settings.model_fields
        if name.upper() in os.environ
    }
    if "chroma_path" in raw:
        path = Path(str(raw["chroma_path"])).expanduser()
        raw["chroma_path"] = path if path.is_absolute() else BACKEND_DIR / path
    return Settings.model_validate(raw)
