"""Validate the single-source catalogue before serving any requests."""

import json
from pathlib import Path

from pydantic import TypeAdapter

from app.config import PROJECT_DIR
from app.schemas import KnowledgeEntry, Product

PRODUCTS_FILE = PROJECT_DIR / "data" / "products.json"
KNOWLEDGE_FILE = PROJECT_DIR / "data" / "knowledge.json"


def load_catalogue(
    products_file: Path = PRODUCTS_FILE,
    knowledge_file: Path = KNOWLEDGE_FILE,
) -> tuple[list[Product], list[KnowledgeEntry]]:
    products = TypeAdapter(list[Product]).validate_python(
        json.loads(products_file.read_text(encoding="utf-8"))
    )
    knowledge = TypeAdapter(list[KnowledgeEntry]).validate_python(
        json.loads(knowledge_file.read_text(encoding="utf-8"))
    )
    for field in ("id", "slug"):
        values = [getattr(product, field) for product in products]
        if len(values) != len(set(values)):
            raise ValueError(f"Product {field}s must be unique.")
    product_ids = {product.id for product in products}
    if len({entry.id for entry in knowledge}) != len(knowledge):
        raise ValueError("Knowledge IDs must be unique.")
    for entry in knowledge:
        if entry.product_id is not None and entry.product_id not in product_ids:
            raise ValueError(f"{entry.id} references missing product {entry.product_id}.")
    if not products:
        raise ValueError("Catalogue must not be empty.")
    return products, knowledge
