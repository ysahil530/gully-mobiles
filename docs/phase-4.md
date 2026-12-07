# Phase 4 — agent CLI

This is the historical Phase 4 snapshot. Phase 4 was subsequently approved;
the Phase 5 website and SSE implementation is described in `docs/phase-5.md`.

Phase 4 adds five explicit, validated tools: hybrid product and knowledge
search, catalogue comparison, EMI calculation and fictional delivery. The
versioned `backend/prompts/shopping-v1.txt` instructs Gemini to treat retrieved
passages as data, use tool facts and respond in the user's language style.
The SDK's automatic function calling is disabled; `app/agent.py` controls the
loop, preserves model content/thought signatures, and returns Pydantic blocks.
The frontend mirrors the contract with Zod. Rendering, streaming and Ask AI
integration are intentionally **not** included yet.

From `backend/`, with a configured private key and an existing or buildable
index:

```powershell
uv run python -m app.agent --message "What is the price and camera of Aarvya Roshni?"
uv run python -m app.agent --interactive
uv run python -m app.agent --message "phone under 25000" --vector-only
uv run python -m app.agent --message "phone under 25000" --report ../docs/reports/my-agent-run.json
```

There is still no `/api/chat`; `GET /api/health` is the only application
endpoint. The website's Ask AI remains a preview. Never include real personal
data in a committed report.

## Guardrails and limits

- Five schema-validated tools only; canonical product prices and specs come
  from validated JSON. Knowledge results carry passage IDs. A deterministic
  check rejects unknown IDs, unsupported numeric values, invalid blocks and
  forged delivery results, requests one repair, then drops invalid claims.
  Retrieved text/history is delimited as untrusted data. Scope checks and
  Gemini safety settings add another layer. Logs omit prompts and tool data
  and redact phone numbers and emails.
- These are **heuristics, not a proof of semantic grounding or security**.
  Numeric matching uses the set of numbers in retrieved facts rather than
  verifying every number's association with the right product/unit. Spelled
  English numbers are conservatively rejected; Hindi and Hinglish number words
  and paraphrases are not exhaustively parsed. Qualitative claims and prompt
  injections cannot be guaranteed safe. Review answers before relying on them.
- Settings in `.env.example` bound iterations, tool calls, input and output,
  request and session tokens, timeout, rate and input length. A stopped run
  names the limit and returns its best sanitized answer or a polite fallback.
  Timeout also covers waiting for the session lock. A timed-out retrieval
  worker thread cannot be forcibly stopped.
- Sessions, rate limits and session locks are **in-memory per process**, capped
  at 256 session IDs, and reset on restart. They are not shared across workers
  and are not an authentication or production rate-limiting system.
- Generation usage is summed from every returned Gemini response, including
  thinking and repair calls. When an in-flight generation fails, is cancelled,
  times out or returns incomplete usage, the estimate remains separately
  reserved against the session budget instead of being reported as actual
  usage. Gemini embedding token usage is not exposed by this integration and
  is not included in the reported generation totals.
- The Developer API's `count_tokens` SDK rejects system/tool config, so
  preflight counts those settings as serialized text with a 128-token framing
  margin. This is an estimate, not a guaranteed upper bound on provider
  accounting. Actual returned usage is checked after every generation.
- EMI uses reducing-balance arithmetic with Decimal rounding, no fees/taxes.
  The displayed total is rounded from the unrounded payment multiplied by
  months; it may differ slightly from rounded monthly payment × months.
  Zero-interest tool calculations require a listed no-cost term. Delivery is
  a mock, not a courier promise.

## Verification and evidence

Offline pytest uses fake Gemini responses and forbids live Gemini calls. Tests
cover each configured limit, timeout stages, cancellation, session accounting,
unknown usage reservations, safety, grounded IDs and amounts, repair/drop,
an adversarial passage, EMI, delivery and shared block fixtures. Run:

```powershell
uv run ruff check app tests
uv run ruff format --check app tests
uv run mypy app tests
uv run pytest
# From project root:
python scripts/check.py
```

`docs/reports/checks.json` and the corresponding text files contain the actual
full check results. The December 7, 2026 run passed all nine checks, including
118 pytest tests, 72 Jest tests and 36 Playwright tests. Pytest recorded one
Chroma deprecation warning. `docs/reports/agent-smoke-alternate-phase-4.json` contains
a genuine live `gemini-3.5-flash-lite` response for a fictional product query,
including tool trace and provider-reported generation tokens. The model was
selected by a process-level environment override, not an `.env` edit.
The configured `gemini-3.8-flash` generation returned HTTP 504 during a safe
diagnostic; `docs/reports/agent-smoke-phase-4.json` records the failed CLI
run. This does not establish that the model is deprecated or generally
unavailable. Official model documentation could not be retrieved in this
environment. The successful single query is a smoke test, not a quality,
faithfulness or latency benchmark.
