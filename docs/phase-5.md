# Phase 5 — shopping assistant

The website now lazy-loads a responsive assistant sheet/panel on demand.
Search hands off the exact weak query; product pages hand off the selected
product. The panel includes a focus-trapped dialog, conversation stored in
sessionStorage, stop/clear, retry, offline and limit states, tool activity,
sources, follow-ups and an optional `?debug=1` details panel. Product carousel,
comparison, EMI and delivery controls use the validated local catalogue; they
do not trust model-supplied prices. Unknown or invalid blocks fall back to
plain text, and renderers are isolated by error boundaries.
Sources open in a scrollable detail region inside the assistant panel rather
than a separate slide-out drawer.

## Run locally

Start the frontend from `frontend/` with `npm run dev`. In a second **Bash**
terminal, from `backend/`:

```bash
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Set your Gemini key privately in the existing `backend/.env`; do not paste
or commit it. The model override applies only to this backend process. In
PowerShell use `$env:GEMINI_CHAT_MODEL = "gemini-3.5-flash-lite"` before the
`uv run uvicorn ...` command. The default model had timed out in Phase 4;
availability can change.

Visit the frontend URL printed by Vite and use **Ask AI**. For a production
preview use `npm run build` and `npm run preview`; both Vite dev and preview
proxy `/api` to the local backend. A deployed static host will need its own
same-origin proxy or an explicitly configured API base and appropriate CORS.
Deployment is Phase 6.

### Iteration limit

`max_iterations` is a per-request limit on internal model generations, not a
limit on questions in a conversation. The default `MAX_ITERATIONS` is 4; an
environment setting or `backend/.env` can override it. After tool calls, the
agent reserves its last available generation for a validated answer based on
the information already gathered. Some complex questions may therefore receive
a partial answer, or still hit the limit if grounding needs another attempt.

If needed, increase `MAX_ITERATIONS` privately in `backend/.env` and restart
the backend; more iterations can increase latency and token usage. A value of
1 cannot complete a question that requires a tool and a separate final answer.
For troubleshooting, use `?debug=1` and check the iteration count and tool calls;
do not share API keys or personal information.

### Request token budget

`REQUEST_TOKEN_BUDGET` defaults to 12,000 tokens across all model generations
for a question, including input prompts, output and thinking. Sending the same
tool transcript again consumes input tokens again. A request can stop before
its reported usage reaches 12,000 when the next prompt cannot fit in the
remaining budget.

The assistant now generates its final answer from a compact, deduplicated bundle
of gathered facts and sources, with errors and empty searches recorded. The full
function-call transcript and Gemini thought signatures remain intact during
tool use, but are not replayed into the separate final-answer context. After
tools run, the agent counts that answer context and reserves input and output
capacity before another tool turn. If another round cannot fit, it tries a
grounded answer from what it has; unverified parts must be left unanswered.
The `shopping-v2` prompt also asks it to reuse facts and batch independent calls.
These changes do not raise or disable the configured limits.

Long conversation history, large retrieved passages or very small configured
budgets can still hit a real limit. If necessary, increase the budget privately
in `backend/.env` and restart the backend, accepting the potential extra token
usage. CLI smoke reports include a whitelist of active limit settings, never
the API key.

## Stream contract and limitations

`POST /api/chat` accepts the validated message, session ID and bounded history.
The `text/event-stream` response sends `status`, `token`, `blocks`, `usage`,
`error` (when appropriate), and `done` events. The browser reads POST SSE with
`fetch` and a stream reader. Closing or stopping the panel aborts the request;
server disconnects cancel the agent task. Tool status events are sent while
tools run.

**Streaming trade-off:** Gemini's final JSON is generated and grounded before
it is shown. The server emits the verified text in `token` events only after
validation, rather than streaming raw model tokens as they are generated.
This avoids briefly displaying a claim that the grounding check would remove;
users see live tool progress but not token-by-token model generation.
The live smoke answer also used Hinglish for an English question; language-style
matching is not guaranteed.

The Phase 4 grounding and scope checks remain heuristic, not a guarantee of
semantic faithfulness or injection protection. Session budgets and rate limits
are process-local and reset on backend restart. The EMI widget illustrates
equal zero-interest instalments and clearly distinguishes listed no-cost terms;
delivery is fictional. Debug details can include queries and tool results,
so avoid sharing them when they contain personal information.

## Tests and evidence

`python scripts/check.py` from the project root saves the full check results to
`docs/reports/checks.json` and individual logs. The December 7, 2026 run passed
133 pytest, 84 Jest and 39 Playwright tests; pytest recorded one Chroma
deprecation warning. Offline tests mock Gemini and the stream; browser tests
cover the assistant and axe at 360, 768 and 1280px.
The iteration-budget regression tests include three sequential tool rounds
followed by a final answer. A live comparison-and-delivery test in
`docs/reports/iteration-fix-smoke.json` instead hit `request_token_budget`
before finalization. After the token-budget fix, the same question completed
with a comparison table and delivery cards for both phones in four generations,
using 10,742 reported tokens within the original 12,000-token request budget.
The successful run, model and active limits are recorded in
`docs/reports/token-budget-fix-smoke.json`. This single smoke test is not a
quality or performance benchmark.
`docs/reports/phase-5-website-smoke.json` records the production-build home
JavaScript measurement and a real browser-to-backend Gemini shopping query.
The measured initial home JavaScript was 96,488 gzip bytes, below the 120,000
byte budget, and the assistant chunk was not loaded before interaction.
The smoke query is not a quality benchmark. A manual screen-reader pass and
full deployed/performance audits remain Phase 6 tasks.
