# Phase 6 — evaluation, polish and deployment preparation

**Local implementation is ready for review; Phase 6 is not fully complete.**
Live answer-quality verification, manual NVDA/true browser zoom, actual hosting
and deployed audits remain pending. Phase 7 has not started. The private
`backend/.env` was not altered or displayed.

## Built

- Twenty labelled evaluation questions and a direct vector/hybrid CLI:
  retrieval hit@5/MRR@5, validated LLM judging, refusal/completion accuracy,
  latency percentiles, agent/judge usage, limit/error counts and safe
  checkpoint reports. Manual samples retain tool evidence and pending status.
- React Profiler before/after diagnostic; memoization limited to unchanged
  ProductCard props. Assistant block schemas now live behind the lazy boundary.
- Accessible EMI count-up: stable announced target, aria-hidden animated
  number, native range keyboard support and reduced-motion behavior.
- Keyboard-only assistant/source/table/range walkthrough plus generated
  content reflow/axe at 320px and the 640px zoom-equivalent layout.
- Local Lighthouse CI with three 360px runs per route; sequential full
  production audit wrapper and phase-specific reports/comparison table.
- GitHub Actions tests/performance workflow; locked, compatible LHCI tooling.
- Render/Vercel deployment recipes and a tested public-origin proxy generator.
  The proxy's example destination intentionally does not work before setup.
- README run commands and Mermaid architecture; evaluation, accessibility,
  performance, testing and deployment notes.

Backend remains seven app modules plus one evaluation script; frontend has
22 source files including CSS, excluding tests. No agent framework, UI library,
voice, authentication, payments or new database architecture was introduced.

## Measured local verification — December 7, 2026

`python scripts/check.py` passed all nine checks:

| Check | Result |
|---|---|
| ESLint / frontend strict TypeScript | Passed |
| Jest | 85 passed |
| Production build | Passed |
| Ruff lint / format / backend mypy | Passed |
| pytest | 152 passed; one existing Chroma deprecation warning |
| Production-preview Playwright / axe | 42 passed |

Coverage is **scoped to libraries and block components**, not the entire app:
99.46% lines / 92.56% branches combined; AssistantBlocks 98.71% lines /
84.90% branches; each included library has 100% lines and at least 90% branches.
The 80% line/branch gates passed. See `reports/coverage-summary.json`.

The direct production audit passed the complete four-route, three-width gate:

| Measurement | Recorded result |
|---|---|
| Lighthouse Performance | 98–99 |
| Accessibility / Best Practices | 100 / 100 |
| LCP | 1919.7–2237.0ms |
| CLS | 0 |
| TBT | 0–30ms |
| Scripted interaction upper bounds | 32–88ms; **not field INP** |
| Initial home JS | 96,229 gzip bytes / 120,000 budget |
| Minimum computed hero contrast | 6.39:1 |

LHCI separately passed all twelve runs/assertions, with route Performance
medians of 99. It uses a different Lighthouse version from the direct runner;
these two tools are not a causal before/after comparison.

The failed baseline is preserved. Exact before/after values:
`reports/performance-phase-6.md`; raw reports:
`reports/lighthouse-phase-6-baseline/`, `reports/lighthouse-phase-6/` and
`reports/lighthouse-ci-phase-6/`. The unchanged-grid typing Profiler diagnostic
recorded 17 commits and 126.2ms before / 24.4ms after. These are single local
samples, not isolated causal estimates or successful hosted-user latency.

## Live evaluation: completed measurement, not a passing quality gate

Both retrieval modes hit accepted sources for 18/18 in-scope fixed queries;
MRR@5 was 0.944 vector / 0.926 hybrid. This small corpus does not establish
hybrid superiority.

The forty live agent requests produced only two `ok` answers, two
request-token-budget stops, 32 API errors and four expected refusals.
Per-mode refusal/completion accuracy was 0.150. Each mode's faithfulness 1.000
has a denominator of **one** judged factual answer. Token usage is incomplete.
Failure-heavy latency must not be presented as ordinary successful performance.
The API errors' provider cause was not determined; they do not establish that
the model is blocked on the user's system.

The original failed results remain in `eval/results/phase-6/`; see
`evaluation.md` for methodology, explicit denominators, commands and cost
limitations. No budget was disabled or raised to obtain a green score.
Review `manual-sample.json` and repeat only after checking access/quota locally.

## Deviations and unfinished gates

1. **No actual deployment/deployed audit:** hosting account/project/origin was
   not supplied. Recipes are not a deployed-service claim. The proposed free
   backend has ephemeral index storage/cold starts; one-worker in-process
   limits are not account-wide spend protection. See `deployment.md`.
2. **Manual accessibility is pending:** automation cannot replace NVDA or true
   200% browser zoom. Complete the reviewer checklist in `accessibility.md`
   before signing off on the blocking accessibility gate.
3. **Live answer quality remains unverified** after the API-error-heavy run;
   a passing retrieval lookup is not a passing shopping answer.
4. **Remote GitHub CI is not executed:** local workflow configuration and
   local LHCI pass do not prove GitHub Actions passed.
5. **Older audit tooling retained for runtime compatibility:** LHCI 0.15.1
   works with local Node 22.14.0. Full npm audit reports 55 development
   advisories (13 high); production frontend audit reports zero. No forced
   upgrade or “all dependencies secure” claim was made.
6. Retained Phase 5 trade-offs: only grounded final text streams after
   validation; source details are a nonmodal section within the assistant,
   not a separate nested drawer. Grounding/scope remain heuristic.

## Review next

Review the saved results and UI polish first. To finish this phase, connect
the repository to the proposed Vercel + Render accounts (or choose another
host), set private backend variables in that dashboard, configure the actual
public API origin, verify SSE/cold starts and audit the deployed URL.
Record the manual screen-reader/zoom pass and resolve the live evaluation
quality gate. Do not advance to the optional voice phase automatically.
