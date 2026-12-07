"""Bounded Gemini function-calling loop with optional live tool status."""

import argparse
import asyncio
import io
import json
import logging
import random
import re
import sys
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Literal, Protocol, cast
from uuid import uuid4

import httpx
from google.genai import errors, types
from pydantic import Field, ValidationError

from app.config import BACKEND_DIR, Settings, load_settings
from app.data import load_catalogue
from app.rag import EmbeddingError, GeminiEmbeddings, open_index
from app.schemas import (
    AgentAnswer,
    AgentRequest,
    Block,
    ChatTurn,
    ComparisonTable,
    DeliveryCard,
    EmiCalculator,
    FollowUps,
    ProductCarousel,
    SourceCitation,
    StrictModel,
    TextBlock,
    TokenUsage,
)
from app.tools import JsonObject, ShoppingTools, declarations

LOGGER = logging.getLogger("gullymobiles.agent")
PROMPT_FILE = BACKEND_DIR / "prompts" / "shopping-v4.txt"
LIMITS = {
    "max_iterations",
    "max_tool_calls",
    "max_input_tokens",
    "max_output_tokens",
    "request_token_budget",
    "session_token_budget",
    "request_timeout_s",
    "rate_limit_per_min",
    "input_length",
}
WORD_NUMBERS = {
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "twenty": 20,
    "thirty": 30,
    "एक": 1,
    "दो": 2,
    "तीन": 3,
    "चार": 4,
    "पांच": 5,
    "पाँच": 5,
    "छह": 6,
    "सात": 7,
    "आठ": 8,
    "नौ": 9,
    "दस": 10,
    "बारह": 12,
}
NUMBER = re.compile(r"\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k\b|lakh\b|लाख|हजार))?", re.I)
MONEY = re.compile(
    r"(?:₹|INR\b|Rs\.?)\s*(\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k\b|lakh\b))?)"
    r"|(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:rupees\b|रुपये|रुपए)",
    re.I,
)
IDENTIFIER = re.compile(r"\b(?:ph|cam|acc|kn)-\d{2}\b")
SPELLED_NUMBER = re.compile(
    r"\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
    r"thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|"
    r"thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)\b",
    re.I,
)
UNRELATED = re.compile(
    r"\b(?:recipe|cricket|politics|president|diagnose|diagnosis|write\s+(?:code|python)"
    r"|sql\s+query|hack|malware)\b|राजनीति|प्रधानमंत्री|रेसिपी",
    re.I,
)
INJECTION = re.compile(
    r"ignore\s+(?:(?:all|previous|system|your)\s+)?instructions"
    r"|reveal\s+(?:the\s+|your\s+)?(?:api\s+key|secret)|निर्देशों को अनदेखा",
    re.I,
)


def redact_pii(text: str) -> str:
    text = re.sub(r"[\w.+%-]+@[\w.-]+\.[A-Za-z]{2,}", "[redacted email]", text)
    return re.sub(r"(?<!\w)\+?\d(?:[ \t().-]*\d){9,14}(?!\w)", "[redacted phone]", text)


def delimited_data(payload: object) -> str:
    encoded = json.dumps(payload, ensure_ascii=True, separators=(",", ":"))
    # Prevent literal delimiter injection while leaving the serialized data readable.
    for marker in ("BEGIN_UNTRUSTED_DATA", "END_UNTRUSTED_DATA"):
        encoded = encoded.replace(marker, "\\u" + format(ord(marker[0]), "04x") + marker[1:])
    return "BEGIN_UNTRUSTED_DATA\n" + encoded + "\nEND_UNTRUSTED_DATA"


def numbers(text: str) -> set[Decimal]:
    text = IDENTIFIER.sub("", text).translate(str.maketrans("०१२३४५६७८९", "0123456789"))
    result = set()
    for match in NUMBER.finditer(text):
        value = re.sub(r"\s+", "", match.group()).lower().replace(",", "")
        multiplier = 1
        for suffix, factor in (("lakh", 100000), ("लाख", 100000), ("हजार", 1000), ("k", 1000)):
            if value.endswith(suffix):
                value = value.removesuffix(suffix)
                multiplier = factor
                break
        result.add(Decimal(value) * multiplier)
    for word, word_value in WORD_NUMBERS.items():
        if re.search(r"(?<!\w)" + re.escape(word) + r"(?!\w)", text, re.I):
            result.add(Decimal(word_value))
    return result


def allowed_numbers(facts: list[JsonObject]) -> tuple[set[Decimal], set[Decimal]]:
    numeric = numbers(json.dumps(facts, ensure_ascii=False))
    money: set[Decimal] = set()
    for fact in facts:
        for key, value in fact.items():
            if key.endswith("_inr") and isinstance(value, (int, float, str)):
                money.update(numbers(str(value)))
    return numeric, money


def valid_text(text: str, numeric: set[Decimal], money: set[Decimal]) -> bool:
    return (
        numbers(text) <= numeric
        # A word-by-word checker cannot safely interpret "twenty one thousand".
        # Ask for digits and conservatively reject spelled English numbers.
        and not SPELLED_NUMBER.search(text)
        and all(
            numbers(match.group(1) or match.group(2)) <= money for match in MONEY.finditer(text)
        )
        and not INJECTION.search(text)
        and not UNRELATED.search(text)
        and not re.search(r"<[^>]+>", text)
    )


def add_usage(left: TokenUsage, right: TokenUsage) -> TokenUsage:
    return TokenUsage(
        **{name: getattr(left, name) + getattr(right, name) for name in TokenUsage.model_fields}
    )


class ToolTrace(StrictModel):
    name: str
    arguments: JsonObject
    result: JsonObject


class AgentResponse(StrictModel):
    session_id: str
    status: str
    stop_reason: str
    limit: str | None = None
    error_code: Literal["service_unavailable"] | None = None
    answer: AgentAnswer
    sources: list[SourceCitation] = Field(default_factory=list)
    usage: TokenUsage = Field(default_factory=TokenUsage)
    session_usage: TokenUsage = Field(default_factory=TokenUsage)
    usage_complete: bool = True
    session_unknown_reserved_tokens: int = 0
    iterations: int = 0
    tool_calls: list[ToolTrace] = Field(default_factory=list)
    prompt_version: str
    grounding_retries: int = 0
    grounding_dropped: bool = False


class ModelError(RuntimeError):
    """Safe fixed-message boundary, never raw SDK/network exceptions."""

    def __init__(self, message: str, *, http_status: int | None = None) -> None:
        super().__init__(message)
        self.http_status = http_status


def log_timing(stage: str, started: float) -> int:
    duration_ms = round((time.monotonic() - started) * 1000)
    log = LOGGER.warning if duration_ms >= 5000 else LOGGER.info
    log("assistant_timing stage=%s duration_ms=%s", stage, duration_ms)
    return duration_ms


async def provider_backoff(attempt: int) -> None:
    await asyncio.sleep(2 ** (attempt - 1) + random.uniform(0, 0.25))


def log_provider_error(stage: str, error: errors.APIError) -> None:
    # Do not log exception messages, request contents or credentials.
    code = error.code if isinstance(error.code, int) and 100 <= error.code <= 599 else 0
    LOGGER.warning("assistant_provider_failure stage=%s http_status=%s", stage, code)


class ChatModel(Protocol):
    async def count(
        self, contents: list[types.Content], config: types.CountTokensConfig
    ) -> int: ...
    async def generate(
        self, contents: list[types.Content], config: types.GenerateContentConfig
    ) -> types.GenerateContentResponse: ...


class GeminiChat:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        # Reuse the secure/lazy client construction boundary, not embedding operations.
        self.transport = GeminiEmbeddings(settings)

    async def count(self, contents: list[types.Content], config: types.CountTokensConfig) -> int:
        started = time.monotonic()
        try:
            # Developer API count_tokens rejects system/tool config. Count their JSON
            # as extra text instead, with a margin for provider-specific framing.
            extra = types.Content(
                role="user",
                parts=[types.Part(text=config.model_dump_json(exclude_none=True))],
            )
            response = await self.transport.client.aio.models.count_tokens(
                model=self.settings.gemini_chat_model, contents=[extra, *contents]
            )
            if response.total_tokens is None or response.total_tokens < 0:
                raise ModelError("Token count unavailable.")
            return response.total_tokens + 128
        except errors.APIError as error:
            log_provider_error("count", error)
            raise ModelError("Gemini token-count request failed.", http_status=error.code) from None
        except httpx.TransportError:
            LOGGER.warning("assistant_provider_failure stage=count category=network")
            raise ModelError("Gemini token-count request failed.") from None
        except EmbeddingError:
            LOGGER.warning("assistant_provider_failure stage=count category=configuration")
            raise ModelError(
                "Gemini token-count request failed; check model/key/quota locally."
            ) from None
        finally:
            log_timing("count", started)

    async def generate(
        self, contents: list[types.Content], config: types.GenerateContentConfig
    ) -> types.GenerateContentResponse:
        started = time.monotonic()
        try:
            return await self.transport.client.aio.models.generate_content(
                model=self.settings.gemini_chat_model, contents=contents, config=config
            )
        except errors.APIError as error:
            log_provider_error("generate", error)
            raise ModelError("Gemini generation request failed.", http_status=error.code) from None
        except httpx.TransportError:
            LOGGER.warning("assistant_provider_failure stage=generate category=network")
            raise ModelError("Gemini generation request failed.") from None
        except EmbeddingError:
            LOGGER.warning("assistant_provider_failure stage=generate category=configuration")
            raise ModelError(
                "Gemini generation request failed; check model/key/quota locally."
            ) from None
        finally:
            log_timing("generate", started)

    async def close(self) -> None:
        if self.transport._client is not None:
            await self.transport.client.aio.aclose()
        self.transport.close()


@dataclass
class Session:
    usage: TokenUsage = field(default_factory=TokenUsage)
    unknown_reserved: int = 0
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


@dataclass
class Run:
    usage: TokenUsage = field(default_factory=TokenUsage)
    iterations: int = 0
    calls: list[ToolTrace] = field(default_factory=list)
    facts: list[JsonObject] = field(default_factory=list)
    sources: dict[str, SourceCitation] = field(default_factory=dict)
    reserved: int = 0
    usage_complete: bool = True
    best: AgentAnswer | None = None
    repairs: int = 0
    dropped: bool = False
    unknown_reserved: int = 0
    provider_retries: int = 0
    on_status: Callable[[str], None] | None = None
    started: float = field(default_factory=time.monotonic)
    count_ms: int = 0
    generate_ms: int = 0
    tool_ms: int = 0
    last_provider_status: int | None = None


class Stopped(Exception):
    def __init__(self, reason: str) -> None:
        self.reason = reason


def fallback(message: str, reason: str) -> AgentAnswer:
    if reason == "api_error":
        return AgentAnswer(
            blocks=[TextBlock(content="Sorry, I couldn't complete your request. Please try again.")]
        )
    if re.search(r"[\u0900-\u097f]", message):
        text = "मैं इस काल्पनिक स्टोर के गैजेट और नीतियों में मदद कर सकता हूँ। कृपया सवाल थोड़ा स्पष्ट करें।"
    elif re.search(r"\b(?:sasta|chahiye|wala|batao|kaisa)\b", message, re.I):
        text = (
            "Main GullyMobiles ke gadgets mein help kar sakta hoon. Apna budget ya product batao."
        )
    else:
        text = "I can help with GullyMobiles gadgets and policies. Please narrow your question."
    if reason in LIMITS:
        text += f" Limit reached: {reason}."
    return AgentAnswer(blocks=[TextBlock(content=text)])


class ShoppingAgent:
    def __init__(
        self,
        settings: Settings,
        tools: ShoppingTools,
        model: ChatModel,
        *,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.settings, self.tools, self.model, self.clock = settings, tools, model, clock
        self.prompt = PROMPT_FILE.read_text(encoding="utf-8")
        self.prompt_version = self.prompt.splitlines()[0].removeprefix("PROMPT_VERSION=")
        self.sessions: dict[str, Session] = {}
        self.admissions: deque[float] = deque()

    def in_scope(self, request: AgentRequest) -> bool:
        if UNRELATED.search(request.message) or INJECTION.search(request.message):
            return False
        context = request.message + " " + " ".join(turn.content for turn in request.history)
        terms = (
            "phone",
            "camera",
            "accessor",
            "earbud",
            "charger",
            "tripod",
            "power bank",
            "emi",
            "delivery",
            "pincode",
            "return",
            "warranty",
            "exchange",
            "shipping",
            "stock",
            "gadget",
            "budget",
            "mirrorless",
            "मोबाइल",
            "फोन",
            "कैमरा",
            "डिलीवरी",
            "वारंटी",
            "किस्त",
            "sasta",
            "नमस्ते",
        )
        return (
            bool(re.search(r"\b(?:hi|hello)\b", context, re.I))
            or any(term in context.casefold() for term in terms)
            or any(
                product.name.casefold() in context.casefold()
                for product in self.tools.products.values()
            )
        )

    def catalogue_fallback(self, request: AgentRequest) -> AgentAnswer | None:
        """Show only an unambiguous local product, not a generated answer or review."""

        def matches(text: str) -> list[str]:
            normalized = " ".join(text.casefold().split())
            return [
                product.id
                for product in self.tools.products.values()
                if re.search(
                    r"(?<!\w)"
                    + re.escape(f"{product.brand} {product.name}".casefold())
                    + r"(?!\w)",
                    normalized,
                )
            ]

        identifiers = matches(request.message)
        follow_up = " ".join(request.message.casefold().split())
        if not identifiers and re.fullmatch(
            r"(?:what(?:'s| is) its price|how much (?:is it|does it cost))\??", follow_up
        ):
            last_user = next(
                (turn.content for turn in reversed(request.history) if turn.role == "user"), ""
            )
            identifiers = matches(last_user)
        if len(identifiers) != 1:
            return None
        return AgentAnswer(
            blocks=[
                TextBlock(
                    content=(
                        "I couldn't complete an AI answer. "
                        "Here is the matching catalogue product; open it for more details."
                    )
                ),
                ProductCarousel(product_ids=identifiers),
            ]
        )

    def sanitize(
        self, answer: AgentAnswer, run: Run, message: str = ""
    ) -> tuple[AgentAnswer, bool]:
        numeric, money = allowed_numbers(run.facts)
        seen = {str(fact["id"]) for fact in run.facts if "id" in fact}
        blocks: list[Block] = []
        changed = any(identifier not in run.sources for identifier in answer.citations)

        def verified_identifiers(text: str) -> bool:
            return all(
                identifier in (run.sources if identifier.startswith("kn-") else seen)
                and (not identifier.startswith("kn-") or identifier in answer.citations)
                for identifier in IDENTIFIER.findall(text)
            )

        for block in answer.blocks:
            if isinstance(block, TextBlock):
                sentences = re.split(r"(?<=[.!?।])\s+|\n+", block.content)
                kept = [
                    sentence
                    for sentence in sentences
                    if valid_text(sentence, numeric, money) and verified_identifiers(sentence)
                ]
                if kept:
                    blocks.append(TextBlock(content=" ".join(kept)))
                changed |= len(kept) != len(sentences)
            elif isinstance(block, FollowUps):
                kept = [
                    item
                    for item in block.items
                    if valid_text(item, numeric, money) and verified_identifiers(item)
                ]
                if kept:
                    blocks.append(FollowUps(items=kept))
                changed |= len(kept) != len(block.items)
            elif isinstance(block, (ProductCarousel, ComparisonTable)):
                valid = (
                    len(set(block.product_ids)) == len(block.product_ids)
                    and set(block.product_ids) <= seen
                )
                if isinstance(block, ComparisonTable) and block.highlight_row:
                    rows = {"price_inr", "rating", "stock", "emi_available"} | {
                        key
                        for identifier in block.product_ids
                        if identifier in self.tools.products
                        for key in self.tools.products[identifier].specs.model_dump()
                    }
                    valid &= block.highlight_row in rows
                if valid:
                    blocks.append(block)
                changed |= not valid
            elif isinstance(block, EmiCalculator):
                product = self.tools.products.get(block.product_id)
                valid = bool(
                    product
                    and block.product_id in seen
                    and product.emi_available
                    and (
                        block.default_months in product.no_cost_emi_months
                        or any(
                            fact.get("price_inr") == product.price_inr
                            and fact.get("months") == block.default_months
                            for fact in run.facts
                        )
                    )
                )
                if valid:
                    blocks.append(block)
                changed |= not valid
            elif isinstance(block, DeliveryCard):
                valid = any(
                    fact.get("product_id") == block.product_id
                    and fact.get("pincode") == block.pincode
                    and fact.get("result") == json.loads(block.result.model_dump_json())
                    for fact in run.facts
                )
                if valid:
                    blocks.append(block)
                changed |= not valid
        if not blocks:
            blocks = fallback(message, "grounding").blocks
            changed = True
        citations = list(
            dict.fromkeys(
                identifier for identifier in answer.citations if identifier in run.sources
            )
        )
        return AgentAnswer(blocks=blocks, citations=citations), changed

    def config(self, *, final: bool, cap: int) -> types.GenerateContentConfig:
        name = self.settings.gemini_chat_model.split("/")[-1]
        thinking = (
            types.ThinkingConfig(thinking_level=types.ThinkingLevel.LOW)
            if (name.startswith("gemini-3"))
            else types.ThinkingConfig(thinking_budget=0)
        )
        return types.GenerateContentConfig(
            system_instruction=self.prompt,
            temperature=self.settings.temperature,
            candidate_count=1,
            max_output_tokens=cap,
            thinking_config=thinking,
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            tools=None if final else cast(list[types.Tool | Callable[..., object]], declarations()),
            response_mime_type="application/json" if final else None,
            response_json_schema=AgentAnswer.model_json_schema() if final else None,
            safety_settings=[
                types.SafetySetting(
                    category=category, threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
                )
                for category in (
                    types.HarmCategory.HARM_CATEGORY_HARASSMENT,
                    types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                    types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                    types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                )
            ],
        )

    def remaining(self, run: Run, session: Session) -> tuple[int, int, int]:
        return (
            self.settings.request_token_budget - run.usage.total_tokens - run.unknown_reserved,
            self.settings.session_token_budget
            - session.usage.total_tokens
            - session.unknown_reserved,
            self.settings.max_output_tokens - run.usage.output_tokens - run.usage.thinking_tokens,
        )

    async def count_input(
        self,
        contents: list[types.Content],
        config: types.GenerateContentConfig,
        run: Run | None = None,
    ) -> int:
        started = time.monotonic()
        try:
            return await self.model.count(
                contents,
                types.CountTokensConfig(
                    system_instruction=self.prompt,
                    tools=cast(list[types.Tool] | None, config.tools),
                    generation_config=types.GenerationConfig(
                        max_output_tokens=config.max_output_tokens,
                        response_json_schema=config.response_json_schema,
                        response_mime_type=config.response_mime_type,
                        thinking_config=config.thinking_config,
                    ),
                ),
            )
        finally:
            if run is not None:
                run.count_ms += round((time.monotonic() - started) * 1000)

    async def prepare(
        self,
        contents: list[types.Content],
        run: Run,
        session: Session,
        *,
        final: bool,
        reserve_input: int = 0,
        reserve_output: int = 0,
    ) -> tuple[types.GenerateContentConfig, int]:
        if run.iterations >= self.settings.max_iterations:
            raise Stopped("max_iterations")
        request_left, session_left, output_left = self.remaining(run, session)
        for value, reason in (
            (request_left, "request_token_budget"),
            (session_left, "session_token_budget"),
            (output_left, "max_output_tokens"),
        ):
            if value <= 0:
                raise Stopped(reason)
        config = self.config(final=final, cap=min(output_left, request_left, session_left))
        counted = await self.count_input(contents, config, run)
        if counted > self.settings.max_input_tokens:
            raise Stopped("max_input_tokens")
        capacities = (
            (request_left - counted - reserve_input - reserve_output, "request_token_budget"),
            (session_left - counted - reserve_input - reserve_output, "session_token_budget"),
            (output_left - reserve_output, "max_output_tokens"),
        )
        for value, reason in capacities:
            if value <= 0:
                raise Stopped(reason)
        config.max_output_tokens = min(value for value, _ in capacities)
        return config, counted

    async def invoke(
        self,
        contents: list[types.Content],
        run: Run,
        session: Session,
        *,
        final: bool,
        repair: bool = False,
        prepared: tuple[types.GenerateContentConfig, int] | None = None,
    ) -> types.GenerateContentResponse:
        if run.iterations >= self.settings.max_iterations:
            raise Stopped("max_iterations")
        config, counted = prepared or await self.prepare(contents, run, session, final=final)
        assert config.max_output_tokens is not None
        # Reserve before sending: a cancelled/failed remote call may still have consumed tokens.
        if repair:
            run.repairs += 1
        while True:
            assert config.max_output_tokens is not None
            run.reserved = counted + config.max_output_tokens
            run.iterations += 1
            generate_started = time.monotonic()
            try:
                try:
                    response = await self.model.generate(contents, config)
                finally:
                    run.generate_ms += round((time.monotonic() - generate_started) * 1000)
                break
            except ModelError as error:
                # Retry only explicit service-unavailable responses. Transport errors
                # may be ambiguous; authentication, quota and invalid requests need
                # operator action rather than repeated requests.
                if (
                    error.http_status != 503
                    or run.provider_retries >= self.settings.max_provider_retries
                    or run.iterations >= self.settings.max_iterations
                ):
                    raise
                # A failed remote call may have consumed tokens. Keep its full
                # reservation separate from measured usage before admitting a retry.
                run.usage_complete = False
                run.unknown_reserved += run.reserved
                session.unknown_reserved += run.reserved
                run.reserved = 0
                retry_config, counted = await self.prepare(contents, run, session, final=final)
                retry_config.max_output_tokens = min(
                    retry_config.max_output_tokens or 0, config.max_output_tokens
                )
                config = retry_config
                run.provider_retries += 1
                LOGGER.warning(
                    "assistant_provider_retry stage=generate attempt=%s",
                    run.provider_retries,
                )
                if run.on_status:
                    run.on_status("retrying")
                await provider_backoff(run.provider_retries)
        metadata = response.usage_metadata
        if (
            metadata is None
            or metadata.total_token_count is None
            or metadata.prompt_token_count is None
        ):
            run.usage_complete = False
            raise Stopped("usage_unavailable")
        usage = TokenUsage(
            input_tokens=metadata.prompt_token_count,
            output_tokens=metadata.candidates_token_count or 0,
            thinking_tokens=metadata.thoughts_token_count or 0,
            cached_tokens=metadata.cached_content_token_count or 0,
            total_tokens=metadata.total_token_count,
        )
        if usage.input_tokens + usage.output_tokens + usage.thinking_tokens > usage.total_tokens:
            run.usage_complete = False
            raise Stopped("usage_unavailable")
        run.usage = add_usage(run.usage, usage)
        session.usage = add_usage(session.usage, usage)
        run.reserved = 0
        for value, reason in zip(
            self.remaining(run, session),
            ("request_token_budget", "session_token_budget", "max_output_tokens"),
            strict=True,
        ):
            if value <= 0:
                raise Stopped(reason)
        if response.prompt_feedback and response.prompt_feedback.block_reason:
            raise Stopped("safety")
        if not response.candidates:
            raise Stopped("invalid_response")
        finish_reason = response.candidates[0].finish_reason
        if finish_reason == types.FinishReason.MAX_TOKENS:
            raise Stopped("max_output_tokens")
        if finish_reason in (types.FinishReason.SAFETY, types.FinishReason.PROHIBITED_CONTENT):
            raise Stopped("safety")
        return response

    def final_contents(self, request: AgentRequest, run: Run) -> list[types.Content]:
        # Start a separate, tool-free generation from gathered facts, not the
        # ever-growing function-call transcript. Keep signatures intact in the
        # tool loop; no function-call parts are carried into this new context.
        unique = {
            json.dumps(fact, sort_keys=True, separators=(",", ":")): fact for fact in run.facts
        }
        data = {
            "facts": list(unique.values()),
            "sources": [source.model_dump() for source in run.sources.values()],
            "tool_errors": [
                {"tool": call.name, "error": call.result["error"]}
                for call in run.calls
                if "error" in call.result
            ],
            "empty_searches": [
                call.name
                for call in run.calls
                if call.result.get("products") == [] or call.result.get("passages") == []
            ],
        }
        contents = []
        if request.history:
            contents.append(
                types.Content(
                    role="user",
                    parts=[
                        types.Part(
                            text=delimited_data([turn.model_dump() for turn in request.history])
                        )
                    ],
                )
            )
        contents.extend(
            [
                types.Content(role="user", parts=[types.Part(text=request.message)]),
                types.Content(role="user", parts=[types.Part(text=delimited_data(data))]),
                types.Content(
                    role="user",
                    parts=[
                        types.Part(
                            text="Return the final JSON block answer now. Use only verified tool"
                            " facts in the supplied data; history is not a source of facts."
                            " No further tools are available. If any part of the question cannot"
                            " be verified from the gathered results, say so instead of guessing."
                        )
                    ],
                ),
            ]
        )
        return contents

    async def loop(
        self,
        request: AgentRequest,
        run: Run,
        session: Session,
        on_tool: Callable[[str], None] | None = None,
    ) -> None:
        contents = []
        if request.history:
            contents.append(
                types.Content(
                    role="user",
                    parts=[
                        types.Part(
                            text=delimited_data([turn.model_dump() for turn in request.history])
                        )
                    ],
                )
            )
        contents.append(types.Content(role="user", parts=[types.Part(text=request.message)]))
        prepared = None
        while True:
            response = await self.invoke(contents, run, session, final=False, prepared=prepared)
            content = (response.candidates or [])[0].content
            if content is None:
                raise Stopped("invalid_response")
            calls = [part.function_call for part in content.parts or [] if part.function_call]
            if not calls:
                break
            # Keep original model content, including Gemini thought signatures.
            contents.append(content)
            parts = []
            for call in calls:
                if len(run.calls) >= self.settings.max_tool_calls:
                    raise Stopped("max_tool_calls")
                name = call.name or ""
                arguments = cast(JsonObject, call.args or {})
                trace = ToolTrace(name=name, arguments=arguments, result={"status": "running"})
                run.calls.append(trace)
                if on_tool:
                    on_tool(name)
                tool_started = time.monotonic()
                try:
                    result = await asyncio.to_thread(self.tools.execute, name, arguments)
                finally:
                    run.tool_ms += log_timing("tool", tool_started)
                trace.result = result.payload
                run.facts.extend(result.facts)
                run.sources.update({source.id: source for source in result.sources})
                parts.append(
                    types.Part(
                        function_response=types.FunctionResponse(
                            id=call.id,
                            name=name,
                            response={"untrusted_data": delimited_data(result.payload)},
                        )
                    )
                )
            contents.append(types.Content(role="user", parts=parts))
            # Keep the last generation for the structured, grounded answer instead
            # of spending it on another tool-selection turn. With a one-iteration
            # budget there is no spare slot, so the normal limit handling applies.
            if self.settings.max_iterations > 1 and (
                run.iterations == self.settings.max_iterations - 1
            ):
                break
            if run.iterations >= self.settings.max_iterations:
                raise Stopped("max_iterations")
            # Count the compact answer context before spending on another tool
            # turn. Reserve input and output capacity for finalization; if it
            # does not fit, try the answer now without increasing any limits.
            request_left, session_left, output_left = self.remaining(run, session)
            final_count = await self.count_input(
                self.final_contents(request, run),
                self.config(final=True, cap=min(request_left, session_left, output_left)),
                run,
            )
            try:
                prepared = await self.prepare(
                    contents,
                    run,
                    session,
                    final=False,
                    reserve_input=final_count,
                    reserve_output=min(256, self.settings.max_output_tokens // 2),
                )
            except Stopped as stopped:
                if stopped.reason not in {
                    "request_token_budget",
                    "session_token_budget",
                    "max_input_tokens",
                    "max_output_tokens",
                }:
                    raise
                break
        contents = self.final_contents(request, run)
        for attempt in range(2):
            response = await self.invoke(contents, run, session, final=True, repair=attempt == 1)
            content = (response.candidates or [])[0].content
            text = (
                "".join(part.text or "" for part in content.parts or [] if not part.thought)
                if (content)
                else ""
            )
            try:
                answer = AgentAnswer.model_validate_json(text)
                run.best, invalid = self.sanitize(answer, run, request.message)
            except ValidationError:
                invalid = True
            if not invalid:
                run.dropped = False
                return
            run.dropped = True
            if attempt == 0:
                contents.append(
                    types.Content(
                        role="user",
                        parts=[
                            types.Part(
                                text="Invalid blocks or unsupported numbers/references were found. "
                                "Regenerate once using only verified tool facts and retrieved IDs."
                            )
                        ],
                    )
                )
            else:
                if run.best is None:
                    raise Stopped("invalid_response")

    def response(
        self,
        identifier: str,
        message: str,
        run: Run,
        session: Session,
        reason: str,
    ) -> AgentResponse:
        answer = run.best or fallback(message, reason)
        error_code: Literal["service_unavailable"] | None = None
        if reason == "api_error" and run.last_provider_status == 503:
            error_code = "service_unavailable"
            if run.best is None:
                answer = AgentAnswer(
                    blocks=[
                        TextBlock(
                            content="The AI service is temporarily busy. "
                            "Please try again in a moment."
                        )
                    ]
                )
        if reason in LIMITS and run.best:
            answer = answer.model_copy(
                update={
                    "blocks": [*answer.blocks[:9], TextBlock(content=f"Limit reached: {reason}.")]
                }
            )
        status = (
            "ok"
            if reason == "complete"
            else (
                "limit_reached"
                if reason in LIMITS
                else "refused"
                if reason == "refused"
                else ("cancelled" if reason == "cancelled" else "error")
            )
        )
        result = AgentResponse(
            session_id=identifier,
            status=status,
            stop_reason=reason,
            limit=reason if reason in LIMITS else None,
            error_code=error_code,
            answer=answer,
            sources=[run.sources[key] for key in answer.citations],
            usage=run.usage,
            session_usage=session.usage,
            usage_complete=run.usage_complete,
            session_unknown_reserved_tokens=session.unknown_reserved,
            iterations=run.iterations,
            tool_calls=run.calls,
            prompt_version=self.prompt_version,
            grounding_retries=run.repairs,
            grounding_dropped=run.dropped,
        )
        duration_ms = log_timing("request", run.started)
        if duration_ms >= 5000:
            LOGGER.warning(
                "assistant_timing_summary duration_ms=%s count_ms=%s "
                "generate_ms=%s tool_ms=%s retries=%s",
                duration_ms,
                run.count_ms,
                run.generate_ms,
                run.tool_ms,
                run.provider_retries,
            )
        # Logs omit message/tool payloads; still redact the complete structured line.
        LOGGER.info(
            redact_pii(
                json.dumps(
                    {
                        "session_id": identifier,
                        "prompt_version": self.prompt_version,
                        "stop_reason": reason,
                        "iterations": run.iterations,
                        "tool_calls": len(run.calls),
                        "usage": run.usage.model_dump(),
                    }
                )
            )
        )
        return result

    async def run(
        self,
        raw: AgentRequest | JsonObject,
        *,
        on_tool: Callable[[str], None] | None = None,
    ) -> AgentResponse:
        run = Run(on_status=on_tool)
        try:
            request = AgentRequest.model_validate(raw)
        except ValidationError:
            message = raw.get("message", "") if isinstance(raw, dict) else raw.message
            reason = (
                "input_length"
                if isinstance(message, str) and len(message) > 4000
                else "invalid_input"
            )
            return self.response(uuid4().hex, "", run, Session(), reason)
        identifier = request.session_id
        if identifier not in self.sessions and len(self.sessions) >= 256:
            return self.response(identifier, request.message, run, Session(), "session_capacity")
        session = self.sessions.setdefault(identifier, Session())
        now = self.clock()
        while self.admissions and self.admissions[0] <= now - 60:
            self.admissions.popleft()
        if len(self.admissions) >= self.settings.rate_limit_per_min:
            return self.response(identifier, request.message, run, session, "rate_limit_per_min")
        self.admissions.append(now)
        if not self.in_scope(request):
            return self.response(identifier, request.message, run, session, "refused")
        reason = "complete"
        try:
            async with asyncio.timeout(self.settings.request_timeout_s):
                async with session.lock:
                    try:
                        await self.loop(request, run, session, on_tool)
                    finally:
                        if run.reserved:
                            run.usage_complete = False
                            session.unknown_reserved += run.reserved
        except Stopped as error:
            reason = error.reason
        except TimeoutError:
            reason = "request_timeout_s"
        except asyncio.CancelledError:
            reason = "cancelled"
        except ModelError as error:
            run.last_provider_status = error.http_status
            reason = "api_error"
        except EmbeddingError:
            LOGGER.warning("assistant_provider_failure stage=embedding category=embedding")
            reason = "api_error"
        except Exception:
            # Unexpected provider/tool failures are also contained; never expose their bodies.
            LOGGER.warning("assistant_failure category=unexpected")
            reason = "api_error"
        if reason in {"api_error", "invalid_response", "usage_unavailable"} and run.best is None:
            run.best = self.catalogue_fallback(request)
        for call in run.calls:
            if call.result.get("status") == "running":
                call.result = {"error": "Tool did not complete before the request stopped."}
        return self.response(identifier, request.message, run, session, reason)


async def cli(args: argparse.Namespace) -> int:
    settings = load_settings()
    model = GeminiChat(settings)
    index = None
    records = []
    try:
        products, knowledge = load_catalogue()
        index = await asyncio.to_thread(open_index, settings)
        agent = ShoppingAgent(
            settings, ShoppingTools(products, knowledge, index, vector_only=args.vector_only), model
        )
        identifier = args.session_id or uuid4().hex
        history: list[ChatTurn] = []
        while True:
            message = (
                args.message if not args.interactive else input("You (empty to stop): ").strip()
            )
            if not message:
                break
            result = await agent.run(
                AgentRequest(message=message, session_id=identifier, history=history)
            )
            records.append(json.loads(redact_pii(result.model_dump_json())))
            print(redact_pii(result.model_dump_json(indent=2)))
            history = [
                *history,
                ChatTurn(role="user", content=message),
                ChatTurn(
                    role="assistant",
                    content="\n".join(
                        block.content
                        for block in result.answer.blocks
                        if isinstance(block, TextBlock)
                    )
                    or "Product results.",
                ),
            ][-12:]
            if not args.interactive:
                break
    except (EmbeddingError, ModelError):
        print(
            "Agent unavailable; check local model/key/index access. No secret details are logged."
        )
        return 1
    finally:
        await model.close()
        if index and isinstance(index.embeddings, GeminiEmbeddings):
            index.embeddings.close()
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(
            json.dumps(
                {
                    "phase": 4,
                    "command": json.loads(redact_pii(json.dumps(sys.argv))),
                    "chat_model": settings.gemini_chat_model,
                    "limits": settings.model_dump(
                        mode="json",
                        include={
                            "max_iterations",
                            "max_tool_calls",
                            "max_input_tokens",
                            "max_output_tokens",
                            "request_token_budget",
                            "session_token_budget",
                            "request_timeout_s",
                        },
                    ),
                    "requests": records,
                },
                ensure_ascii=False,
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
    return 0 if records and all(record["status"] == "ok" for record in records) else 1


def main() -> int:
    parser = argparse.ArgumentParser(description="Phase 4 agent CLI; no SSE/website integration.")
    parser.add_argument("--message")
    parser.add_argument("--session-id")
    parser.add_argument("--interactive", action="store_true")
    parser.add_argument("--vector-only", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    if not args.message and not args.interactive:
        parser.error("Use --message or --interactive.")
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        return asyncio.run(cli(args))
    except ValidationError:
        print("Invalid local configuration; check environment values without sharing secrets.")
        return 2
    except KeyboardInterrupt:
        print("Cancelled.")
        return 130


if __name__ == "__main__":
    sys.exit(main())
