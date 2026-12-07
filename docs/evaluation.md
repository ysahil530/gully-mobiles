# Evaluation — Phase 6

## Run deliberately: this uses the private Gemini account

From `backend/`, with the key already configured privately:

```bash
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite \
MAX_ITERATIONS=4 MAX_OUTPUT_TOKENS=800 REQUEST_TOKEN_BUDGET=12000 \
SESSION_TOKEN_BUDGET=60000 REQUEST_TIMEOUT_S=30 \
uv run python -m scripts.evaluate --output ../eval/results/my-run
```

This process-local override does not edit `.env`. Pick a model available to
your account; a previous smoke-test success is not a promise of availability.
The complete run attempts 40 agent requests and up to 36 judge requests.
Embedding and token-count API calls are additional. There is no currency-cost
estimate: account pricing, quota and unreported usage were not measured.

For retrieval alone, use `--retrieval-only`. For agent runs without judging,
use `--no-judge`. `--limit 2` selects a labelled subset, not a full evaluation;
`--judge-model MODEL` can use a different account-accessible judge. Choose a
new `--output` directory to preserve previous failures.

## What is measured

`eval/questions.jsonl` has 20 manually labelled cases: specs, budget shopping,
comparisons, EMI, delivery, policies, reviews, English/Hindi/Hinglish, scope
refusals and an adversarial request. Expected IDs are accepted alternatives,
not a requirement that every listed ID appear in the response.

- Fixed-query retrieval uses the same prepared query embedding for vector
  and hybrid modes. Filters come from the labels, not the agent. Hit@5 means
  any accepted source appears in five **chunks**. MRR@5 is reciprocal first
  accepted chunk rank; a second chunk of the same product can occupy a slot.
- Agent mode order alternates per question. Sessions are fresh, but model,
  index, network and provider quota are shared. Agent tool queries use real,
  uncached query embeddings, unlike the fixed retrieval comparison.
- Refusal accuracy counts correct out-of-scope refusals and successful
  in-scope completions; limits/errors count wrong. It measures routing and
  completion, not factual correctness.
- A tool-free, strict-JSON LLM judge sees the final blocks and saved tool
  evidence. Faithfulness is `faithful / (faithful + unsupported)` among
  successfully judged factual answers. No-claim answers and failed/missing
  judgments are excluded and reported separately. The same-model judge can
  be biased; it is not proof of correctness.
- p50/p95 are interpolated percentiles of agent wall time, including
  tool/retrieval/network work but **excluding judging**. Failed runs remain
  in the distribution; these are not successful-answer latency estimates.
- Actual reported agent tokens are distinct from judge usage. Missing usage,
  conservative reservations, limits and errors remain in JSON. Embedding
  tokens are not included. A mean with incomplete usage is not total cost.

Output: `results.json`, a Markdown table, and `manual-sample.json` with saved
tool evidence and **pending** reviewer status. Reports redact strings before
JSON serialization so phone/email redaction cannot corrupt numeric metrics.
Checkpoints are written after agent/judge operations. Exit zero means the
measurement run finished, **not that answer quality passed**.

## Measured December 7, 2026

See [`../eval/results/phase-6/results.md`](../eval/results/phase-6/results.md)
and its raw JSON. With `gemini-3.5-flash-lite`, both modes retrieved an
accepted ID for 18/18 in-scope fixed queries. MRR@5 was 0.944 vector and
0.926 hybrid. This dataset therefore does **not** demonstrate hybrid superiority.

Each mode had only 1/20 `ok` answers, 1 request-token-budget stop, 16 API
errors, and 2 expected refusals. Refusal/completion accuracy was 0.150.
The apparent 1.000 faithfulness has a denominator of **one factual answer
per mode**: far too little evidence for a quality claim. Agent token usage
is incomplete, and failure-heavy latency cannot characterize normal answers.
The safe API boundary does not expose provider error bodies, so this report
does not identify whether failures were quota, network, access, or another
provider condition. It does not prove the model is blocked on this system.

**Quality gate remains pending.** Review the saved manual sample and repeat
the evaluation only after checking account access/quota locally. Do not
silently replace this failed run or raise agent budgets to make it look green.
This small demo corpus is not a statistically representative benchmark.

## Offline regression coverage

`backend/tests/test_evaluate.py` verifies labels, top-five scoring, percentiles,
strict judge parsing, missing usage, string-only redaction, subset metadata
and safe report generation with explicit fakes. Pytest's live-API guard also
applies to evaluation tests; CI never spends Gemini tokens.
