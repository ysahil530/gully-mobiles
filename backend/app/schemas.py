"""Runtime contracts mirror frontend/src/lib/schemas.ts; facts stay in JSON."""

from typing import Annotated, Literal, Self
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

Label = Annotated[str, Field(min_length=1)]
PositiveInt = Annotated[int, Field(gt=0)]
ProductId = Annotated[str, Field(pattern=r"^(ph|cam|acc)-[0-9]{2}$")]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)


class PhoneSpecs(StrictModel):
    display: Label
    chipset: Label
    ram_gb: PositiveInt
    storage_gb: PositiveInt
    battery_mah: PositiveInt
    charging_w: PositiveInt
    main_camera: Label
    front_camera: Label
    os: Label


class CameraSpecs(StrictModel):
    sensor: Label
    lens_mount: Label
    video: Label
    weight_g: PositiveInt


class AccessorySpecs(StrictModel):
    kind: Literal["earbuds", "power_bank", "charger", "tripod"]
    connection: Label
    weight_g: PositiveInt
    battery_mah: PositiveInt | None = None
    charging_w: PositiveInt | None = None
    playback_hours: PositiveInt | None = None
    max_load_kg: Annotated[float, Field(gt=0)] | None = None


class ProductBase(StrictModel):
    id: ProductId
    slug: Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    brand: Label
    name: Label
    price_inr: PositiveInt
    mrp_inr: PositiveInt
    rating: Annotated[float, Field(ge=0, le=5)]
    stock: Annotated[int, Field(ge=0)]
    emi_available: bool
    no_cost_emi_months: list[PositiveInt]
    exchange_bonus_inr: Annotated[int, Field(ge=0)]
    highlights: Annotated[list[Label], Field(min_length=2)]
    colors: Annotated[list[Label], Field(min_length=1)]
    image: Annotated[str, Field(pattern=r"^/products/[a-z0-9-]+\.svg$")]

    @model_validator(mode="after")
    def consistent_offers(self) -> Self:
        if self.mrp_inr < self.price_inr:
            raise ValueError("MRP must cover the sale price.")
        if self.no_cost_emi_months and not self.emi_available:
            raise ValueError("No-cost EMI terms require EMI availability.")
        if len(set(self.no_cost_emi_months)) != len(self.no_cost_emi_months):
            raise ValueError("No-cost EMI terms must be unique.")
        return self


class Phone(ProductBase):
    category: Literal["phones"]
    specs: PhoneSpecs


class Camera(ProductBase):
    category: Literal["cameras"]
    specs: CameraSpecs


class Accessory(ProductBase):
    category: Literal["accessories"]
    specs: AccessorySpecs


Product = Annotated[Phone | Camera | Accessory, Field(discriminator="category")]


class KnowledgeEntry(StrictModel):
    id: Annotated[str, Field(pattern=r"^kn-[0-9]{2}$")]
    type: Literal["review", "buying_guide", "policy"]
    title: Label
    product_id: ProductId | None = None
    text: Label

    @model_validator(mode="after")
    def word_range(self) -> Self:
        if not 60 <= len(self.text.split()) <= 150:
            raise ValueError("Knowledge entries must contain 60–150 words.")
        return self


class HealthResponse(StrictModel):
    status: Literal["ok"]
    phase: Literal[6]
    products: int
    knowledge_entries: int


# ID-only blocks keep display facts in the catalogue, never in generated markup.
class TextBlock(StrictModel):
    type: Literal["text"] = "text"
    content: Annotated[str, Field(min_length=1, max_length=4000)]


class ProductCarousel(StrictModel):
    type: Literal["product_carousel"] = "product_carousel"
    product_ids: Annotated[list[ProductId], Field(min_length=1, max_length=6)]


class ComparisonTable(StrictModel):
    type: Literal["comparison_table"] = "comparison_table"
    product_ids: Annotated[list[ProductId], Field(min_length=2, max_length=3)]
    highlight_row: Annotated[str, Field(min_length=1, max_length=60)] | None = None


class EmiCalculator(StrictModel):
    type: Literal["emi_calculator"] = "emi_calculator"
    product_id: ProductId
    default_months: Annotated[int, Field(ge=1, le=60)]


class DeliveryResult(StrictModel):
    status: Literal["available", "unavailable", "out_of_stock", "invalid"]
    days: Annotated[int, Field(ge=1, le=30)] | None = None
    message: Annotated[str, Field(min_length=1, max_length=300)]

    @model_validator(mode="after")
    def consistent_days(self) -> Self:
        if (self.status == "available") != (self.days is not None):
            raise ValueError("Only available delivery has an estimate.")
        return self


class DeliveryCard(StrictModel):
    type: Literal["delivery_card"] = "delivery_card"
    product_id: ProductId
    pincode: Annotated[str, Field(min_length=1, max_length=16)]
    result: DeliveryResult


class FollowUps(StrictModel):
    type: Literal["follow_ups"] = "follow_ups"
    items: Annotated[
        list[Annotated[str, Field(min_length=1, max_length=160)]], Field(min_length=1, max_length=4)
    ]


Block = Annotated[
    TextBlock | ProductCarousel | ComparisonTable | EmiCalculator | DeliveryCard | FollowUps,
    Field(discriminator="type"),
]
KnowledgeId = Annotated[str, Field(pattern=r"^kn-[0-9]{2}$")]


class AgentAnswer(StrictModel):
    blocks: Annotated[list[Block], Field(min_length=1, max_length=10)]
    citations: Annotated[list[KnowledgeId], Field(max_length=10)] = Field(default_factory=list)


class ChatTurn(StrictModel):
    role: Literal["user", "assistant"]
    content: Annotated[str, Field(min_length=1, max_length=4000)]


class AgentRequest(StrictModel):
    message: Annotated[str, Field(min_length=1, max_length=4000)]
    session_id: Annotated[str, Field(pattern=r"^[a-f0-9]{32}$")] = Field(
        default_factory=lambda: uuid4().hex
    )
    history: Annotated[list[ChatTurn], Field(max_length=12)] = Field(default_factory=list)


class TokenUsage(StrictModel):
    input_tokens: Annotated[int, Field(ge=0)] = 0
    output_tokens: Annotated[int, Field(ge=0)] = 0
    thinking_tokens: Annotated[int, Field(ge=0)] = 0
    cached_tokens: Annotated[int, Field(ge=0)] = 0
    total_tokens: Annotated[int, Field(ge=0)] = 0


class SourceCitation(StrictModel):
    id: KnowledgeId
    title: Label
    text: Label
    product_id: ProductId | None = None
