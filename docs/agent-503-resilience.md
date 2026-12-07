# Agent 503 resilience and latency diagnostics

The reported error was `stage=generate http_status=503`. No key, model or
private environment values were changed.

## Changes

- One generation retry per request by default, only for HTTP 503, with
  bounded exponential backoff and jitter; at most two configurable retries.
- SDK automatic retries remain disabled, avoiding stacked retry loops.
- Every attempt counts as a generation iteration and remains inside the
  request timeout. Failed-call reservations persist in request and session
  accounting, including on cancellation or timeout during backoff.
- The UI shows retry progress and a service-busy message for a persistent 503,
  rather than incorrectly telling the user the backend connection failed.
- Safe count/generate/tool/request timing logs and a slow-request summary
  identify aggregate latency without recording user content or credentials.

## Investigation limits

A minimal direct request using the configured `gemini-3.5-flash-lite` model
succeeded in 1.32 seconds. This proves availability only for that request;
it does not reproduce the complete tool-calling or follow-up workload.
A separate full-agent smoke attempt was interrupted before returning a
result; no end-to-end success or latency improvement is claimed.

The inspected local settings allow 14 generations and a 300-second timeout
per request. Those settings were preserved, as were the key, model and token
allowances. For interactive testing, 6 generations and a 60-second timeout
are suggested; they do not guarantee an answer in that time.

Offline tests cover successful retries, persistent failures, nonretryable
HTTP statuses, disabled retries, budget and iteration enforcement, and
cancellation/timeout during backoff. Provider availability and live answer
quality remain separate from the offline regression gate.

Final verification: 133 Jest tests, 181 pytest tests and 78 production-preview
Playwright tests passed, including the existing axe checks. Lint, formatting,
type checks and the production build also passed. Evidence is saved in
`docs/reports/agent-503-resilience-verified/`. This is an offline regression
pass, not a live provider-availability or response-time guarantee.
