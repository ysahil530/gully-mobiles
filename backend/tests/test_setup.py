import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import TypeAdapter, ValidationError

from app.config import Settings, load_settings
from app.data import KNOWLEDGE_FILE, PRODUCTS_FILE, load_catalogue
from app.main import app
from app.rag import RagIndex
from app.schemas import Product


def test_catalogue_shape_assets_and_references() -> None:
    products, knowledge = load_catalogue()
    assert len(products) == 24
    assert len(knowledge) == 40
    assert [
        sum(p.category == category for p in products)
        for category in ("phones", "cameras", "accessories")
    ] == [14, 6, 4]
    assert {entry.type for entry in knowledge} == {"review", "buying_guide", "policy"}
    assert len({entry.product_id for entry in knowledge if entry.type == "review"}) == 12
    public = PRODUCTS_FILE.parent.parent / "frontend" / "public"
    for product in products:
        assert (public / product.image.lstrip("/")).is_file()
    phones = [p.price_inr for p in products if p.category == "phones"]
    assert min(phones) >= 8000
    assert max(phones) <= 90000


def test_health_and_openapi_do_not_need_gemini(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex
) -> None:
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setattr("app.main.open_index", lambda settings: fake_index)
    with TestClient(app) as client:
        response = client.get("/api/health")
        assert response.status_code == 200
        assert response.json() == {
            "status": "ok",
            "phase": 6,
            "products": 24,
            "knowledge_entries": 40,
        }
        assert "/api/health" in client.get("/openapi.json").json()["paths"]


def test_committed_openapi_matches_application() -> None:
    schema_file = Path(__file__).resolve().parents[1] / "openapi.json"
    assert json.loads(schema_file.read_text(encoding="utf-8")) == app.openapi()
    assert app.openapi()["info"]["title"] == "GullyMobiles API"


def test_config_defaults_environment_and_secret_redaction(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in Settings.model_fields:
        monkeypatch.delenv(name.upper(), raising=False)
    defaults = load_settings(read_dotenv=False)
    assert defaults.gemini_chat_model == "gemini-3.8-flash"
    assert defaults.max_iterations == 4
    assert defaults.max_input_tokens == 16000
    assert defaults.max_output_tokens == 2048
    assert defaults.request_token_budget == 48000
    assert defaults.session_token_budget == 300000
    assert defaults.max_provider_retries == 1
    monkeypatch.setenv("MAX_ITERATIONS", "2")
    monkeypatch.setenv("GEMINI_API_KEY", "dummy-test-key-not-a-real-secret")
    monkeypatch.setenv("CHROMA_PATH", "test-index")
    settings = load_settings(read_dotenv=False)
    assert settings.max_iterations == 2
    assert settings.chroma_path.is_absolute()
    assert "dummy-test-key" not in repr(settings)
    assert "dummy-test-key" not in settings.model_dump_json()
    monkeypatch.setenv("MAX_ITERATIONS", "0")
    with pytest.raises(ValidationError):
        load_settings(read_dotenv=False)


@pytest.mark.parametrize("value", [-1, 3])
def test_provider_retries_are_bounded(value: int) -> None:
    with pytest.raises(ValidationError):
        Settings(max_provider_retries=value)


@pytest.mark.parametrize(
    "changes",
    [
        {"mrp_inr": 1},
        {"emi_available": False, "no_cost_emi_months": [3]},
        {"no_cost_emi_months": [3, 3]},
        {"stock": -1},
        {"specs": {}},
        {"invented_price": 5},
    ],
)
def test_invalid_products_fail_loudly(changes: dict[str, object]) -> None:
    raw = json.loads(PRODUCTS_FILE.read_text(encoding="utf-8"))[0]
    with pytest.raises(ValidationError):
        TypeAdapter(list[Product]).validate_python([{**raw, **changes}])


@pytest.mark.parametrize(
    "case",
    [
        "duplicate_id",
        "duplicate_slug",
        "missing_product",
        "duplicate_knowledge",
        "empty_products",
        "short_passage",
    ],
)
def test_bad_catalogue_rejected(tmp_path: Path, case: str) -> None:
    products = json.loads(PRODUCTS_FILE.read_text(encoding="utf-8"))
    knowledge = json.loads(KNOWLEDGE_FILE.read_text(encoding="utf-8"))
    if case == "duplicate_id":
        products[1]["id"] = products[0]["id"]
    elif case == "duplicate_slug":
        products[1]["slug"] = products[0]["slug"]
    elif case == "missing_product":
        knowledge[0]["product_id"] = "ph-99"
    elif case == "duplicate_knowledge":
        knowledge[1]["id"] = knowledge[0]["id"]
    elif case == "empty_products":
        products = []
        knowledge = []
    else:
        knowledge[0]["text"] = "Too short."
    products_file = tmp_path / "products.json"
    knowledge_file = tmp_path / "knowledge.json"
    products_file.write_text(json.dumps(products), encoding="utf-8")
    knowledge_file.write_text(json.dumps(knowledge), encoding="utf-8")
    with pytest.raises(ValueError):
        load_catalogue(products_file, knowledge_file)
