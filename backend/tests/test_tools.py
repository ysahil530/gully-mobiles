import json
from decimal import Decimal
from pathlib import Path
from unittest.mock import MagicMock

import pytest
from pydantic import ValidationError

from app.data import load_catalogue
from app.rag import RetrievalFilters
from app.schemas import AgentAnswer, DeliveryResult
from app.tools import JsonObject, ShoppingTools, calculate_emi, check_delivery, declarations


def test_zero_interest_emi() -> None:
    result = calculate_emi(12000, 6, 0.0)
    assert result["monthly_inr"] == "2000.00"
    assert result["total_inr"] == "12000.00"


def test_interest_emi_matches_hand_calculation() -> None:
    result = calculate_emi(100000, 12, 12.0)
    assert result["monthly_inr"] == "8884.88"
    assert result["total_inr"] == "106618.55"
    assert Decimal(str(result["total_inr"])) > Decimal(100000)


@pytest.mark.parametrize(
    "price,months,rate",
    [
        (0, 6, 0.0),
        (-1, 6, 0.0),
        (12000, 0, 0.0),
        (12000, 61, 0.0),
        (12000, 6, -1.0),
        (12000, 6, float("nan")),
        (12000, 6, 101.0),
    ],
)
def test_emi_bounds(price: int, months: int, rate: float) -> None:
    with pytest.raises(ValidationError):
        calculate_emi(price, months, rate)


@pytest.mark.parametrize("pincode,days", [("110001", 3), ("400001", 4), ("700001", 5)])
def test_delivery_regions(pincode: str, days: int) -> None:
    product = load_catalogue()[0][5]
    result = check_delivery(pincode, product)
    assert result.status == "available" and result.days == days


@pytest.mark.parametrize("pincode", ["", "123", "012345", "1234567", "ABCDEF", "11000१"])
def test_invalid_pincodes(pincode: str) -> None:
    result = check_delivery(pincode, load_catalogue()[0][5])
    assert result.status == "invalid" and result.days is None


def test_delivery_unavailable_and_out_of_stock() -> None:
    products, _ = load_catalogue()
    assert check_delivery("900001", products[5]).status == "unavailable"
    assert check_delivery("110001", products[12]).status == "out_of_stock"
    assert check_delivery("123", products[12]).status == "invalid"
    with pytest.raises(ValidationError):
        DeliveryResult(status="unavailable", days=3, message="Invalid state.")


def test_product_search_canonical_facts_and_same_price_filters(
    shopping_tools: ShoppingTools,
) -> None:
    result = shopping_tools.execute(
        "search_products",
        {
            "query": "camera phone",
            "category": "phones",
            "brand": "aarvya",
            "min_price": 20000,
            "max_price": 25000,
        },
    )
    assert len(result.facts) == 1 and result.facts[0]["id"] == "ph-06"
    assert result.facts[0]["price_inr"] == 23999
    assert result.facts[0]["stock"] == 17
    assert result.facts[0]["specs"] == shopping_tools.products["ph-06"].specs.model_dump()
    assert set(
        shopping_tools.index.collection.get(
            where=RetrievalFilters(
                min_price=20000, max_price=25000, brand="Aarvya", types=("product",)
            ).where()
        )["ids"]
    ) == {"ph-06:offers", "ph-06:overview"}


def test_product_search_groups_duplicate_chunks(shopping_tools: ShoppingTools) -> None:
    result = shopping_tools.execute("search_products", {"query": "phone"})
    ids = [str(fact["id"]) for fact in result.facts]
    assert len(ids) <= 5 and len(ids) == len(set(ids))


def test_reviews_have_citations_and_canonical_linked_facts(shopping_tools: ShoppingTools) -> None:
    result = shopping_tools.execute(
        "search_knowledge", {"query": "camera review", "product_id": "ph-06"}
    )
    assert {source.id for source in result.sources} == {"kn-04"}
    assert result.facts[0]["price_inr"] == 23999
    assert "text" not in result.facts[0]


def test_policy_number_provenance(shopping_tools: ShoppingTools) -> None:
    result = shopping_tools.execute("search_knowledge", {"query": "returns replacement warranty"})
    assert any("policy_text" in fact for fact in result.facts)


def test_compare_normalizes_union_of_specs(shopping_tools: ShoppingTools) -> None:
    result = shopping_tools.execute("compare_products", {"product_ids": ["ph-06", "cam-01"]})
    rows = result.payload["rows"]
    assert isinstance(rows, dict)
    assert rows["price_inr"] == [23999, 42999]
    assert rows["battery_mah"] == [5000, None]
    assert rows["lens_mount"][0] is None  # type: ignore[index]


@pytest.mark.parametrize(
    "name,arguments",
    [
        ("compare_products", {"product_ids": ["ph-06", "ph-06"]}),
        ("compare_products", {"product_ids": ["ph-06", "ph-99"]}),
        ("check_delivery", {"product_id": "ph-99", "pincode": "110001"}),
        ("search_products", {"query": "phone", "min_price": 25000, "max_price": 10000}),
        ("search_products", {"query": "phone", "extra": "secret"}),
        ("search_products", {"query": "phone", "max_price": "25000"}),
        ("calculate_emi", {"price_inr": 1, "months": 6, "annual_interest_percent": 0.0}),
        ("calculate_emi", {"price_inr": 23999, "months": 60, "annual_interest_percent": 0.0}),
        ("run_shell", {"command": "not executed"}),
    ],
)
def test_tool_errors_are_clear_and_do_not_execute_arbitrary_actions(
    shopping_tools: ShoppingTools,
    name: str,
    arguments: JsonObject,
) -> None:
    result = shopping_tools.execute(name, arguments)
    assert "error" in result.payload
    assert result.facts == [] and result.sources == []
    assert "secret" not in json.dumps(result.payload)


def test_eligible_no_cost_emi(shopping_tools: ShoppingTools) -> None:
    result = shopping_tools.execute(
        "calculate_emi",
        {
            "price_inr": 23999,
            "months": 6,
            "annual_interest_percent": 0.0,
        },
    )
    assert result.payload["monthly_inr"] == "3999.83"


def test_vector_only_forwarding(
    shopping_tools: ShoppingTools, monkeypatch: pytest.MonkeyPatch
) -> None:
    shopping_tools.vector_only = True
    search = MagicMock(return_value=[])
    monkeypatch.setattr(shopping_tools.index, "search", search)
    shopping_tools.execute("search_products", {"query": "phone"})
    assert search.call_args.kwargs["vector_only"]


def test_tool_declarations_are_explicit_and_validated() -> None:
    functions = declarations()[0].function_declarations or []
    assert {function.name for function in functions} == {
        "search_products",
        "search_knowledge",
        "compare_products",
        "calculate_emi",
        "check_delivery",
    }
    assert all(function.description and function.parameters_json_schema for function in functions)


def test_shared_backend_frontend_contracts() -> None:
    fixtures = json.loads(
        (Path(__file__).parent / "block-contracts.json").read_text(encoding="utf-8")
    )
    for value in fixtures["valid"]:
        AgentAnswer.model_validate(value)
    for value in fixtures["invalid"]:
        with pytest.raises(ValidationError):
            AgentAnswer.model_validate(value)
