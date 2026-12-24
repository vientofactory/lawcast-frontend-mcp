# Independent WebMCP client delta review

## Decision and boundary

Review date: 2026-12-24. Reviewer: separate read-only agent `/root/independent_webmcp_review`, explicitly authorized by the user. **Accept the four pending page tasks for the exact final delta below.** Two concrete issues found during review were corrected and their regressions now pass. This is an independent agent assessment, not human UI approval, approval of inherited design debt, native WebMCP certification or authorization to commit, merge or deploy.

I read the repository guidelines, memory index, frontend notes, this project's review workflow and the previous independent cursor review. I inspected page diffs, existing form/navigation/history owners, runtime contracts, registration adapters and regression sources. I changed no app source, tests, catalogs, allowances, policy, snapshots, backend, root files or Git state. This report is my only authored repository artifact. The implementation agent owns browser runners; I independently reopened their JSON/PNG evidence and ran the pure runtime suite without competing for their ports.

## Exact reviewed subjects

Subjects were independently computed with `reviewSubject` imported from `dist/src/validation/review-subject.js`. Raw hashes identify complete frontend files, not only changed hunks.

| Frontend file                                     | Raw SHA256                                                         | Reviewed subject                                                   | Retained original subject                                          |
| ------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `src/routes/notices/+page.svelte`                 | `74761f843cfdc6f8c4648b8527583db1f11ec90a2b92a4dc4130634bb2ae7657` | `b4582b8b9977188a78dab23a9b2b9cba295bb322d00ee5d64490be0b58b21279` | `a0782cb92bae1898680543a44dc2adc5ab203386a60672c0550860173ef185cf` |
| `src/routes/notices/[num]/+page.svelte`           | `41287ee6145b2baefe2c1b1b7ac36032db1bb3904bc5a5ddf75ce970960c254b` | `a95fbdcded617453dcc345000614fd47f6753bf1c1d679495dfd1df2a3f5faa3` | `2776be44b9176ff08c1687024c51ad86b5857106d8a25ce931fbcd2fce0e5800` |
| `src/lib/components/WeakSearchResultsTail.svelte` | `40aa2c707717f51928ff9171510f64f84922d673e069ca7100708c2ba147dd7a` | `b28b5b96ce4aa007cc40e3c71d0258af08e025a2185623a81cd7954b20b67881` | `4dd0c277fbfafb192ca8804f3e045d23f746a16c70513e02e29554f95edb0a79` |

Supporting exact raw hashes:

- `src/lib/webmcp/runtime.client.ts`: `f2b038286563386aea26d3029893eb75310321323b1abd8e9098694382b501a8`.
- `src/lib/webmcp/contracts.ts`: `d32c06460627eb0db732e2f72892df9ce7e765ea70a9b49220d504ab1fd4b6ac`.
- `scripts/webmcp.test.ts`: `3ba47c43da56844dc8d2065bf37d3810474509a41e915ae395a5e63afd96ac42`.
- `e2e/webmcp.spec.ts`: `998b56c159a3a8daca7e96843ad823e2e1cd947ecb1202ddf2a6e52e52409cbf`.

The detail page and weak-tail component suffixes after `</script>` are byte-identical to HEAD. The board's only markup change is the optional `onVisibilityChange` prop on its existing weak-tail component. No style block, class, geometry, focus target, disclosure motion or rendered copy changes in these three files. The weak-tail callback adds no new static review task.

## Task-specific assessment

| Pending task ID                                                    | File / rule            | Decision and basis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bd1ff1c5ad1f0afdbc2b5fb04f97eee94b2d5b0a40304f0327ef3114d39ea94a` | Board / custom-style   | **ACCEPT exact delta.** Existing style/markup ownership is preserved; the added component prop passively reports rendered weak-card visibility. Fresh fixed responsive matrices and opened light/dark phone/tablet/desktop samples retain search, filters, card boundaries and weak-tail controls.                                                                                                                                                                                                                                                        |
| `7ae44e9aa8fc0d3dc83e280517589f55f77129782ece32705aebc09d0552c53c` | Board / dynamic-style  | **ACCEPT exact delta.** Tools reuse the existing filter submission and pagination URL builders. Dirty drafts and active dialogs block navigation rather than replacing user work. Readers return public rendered results with explicit bounded continuation. Component-owned weak-tail state, including collapse/reopen reset, now determines the reported visible set. Browser regressions exercise normal navigation, stale views, modal guards, unavailable APIs and semantic/hidden-result states. Existing UI motion and focus owners are unchanged. |
| `9f8a61591f066fbf33de302ade1386ea476bc3423320866ecc0c004a36acc762` | Detail / dynamic-style | **ACCEPT exact delta.** History tools reuse the existing coalesced initial load, one older cursor page and loaded-revision selection. They do not replace the timeline UI or fetch all pages. Cancellation retains invocation ownership rather than canceling shared UI reads. Page-reuse regression checks old view rejection and new notice content. Existing comparison/focus/motion markup remains byte-identical.                                                                                                                                    |
| `e2abb0b3edf78c3bd0fd05742ea090f8a797908138d8585773d6ab8f7dbf8b1d` | Detail / custom-style  | **ACCEPT exact delta.** Script-only registration/refactoring leaves every rendered class/style and layout boundary unchanged. Fresh detail and open-comparison 40-case matrices pass with no missing cases or overflow findings. Opened dark tablet and light desktop screenshots retain fact panel, disclosure, timeline selectors and comparison controls.                                                                                                                                                                                              |

Only the two page subjects above are eligible for explicit catalog extension. Retain the original subjects and all existing diagnostic budgets. Do not register the superseded pre-fix board subject `194200fae0088bff01dea1f7f99ffd1fc81d9cb79570d6ca35e2a61351ece9e9`. This report does not itself register any subject.

## Findings and verified corrections

### Mixed strong/weak results omitted visible cards

The first candidate's `readResults()` selected weak cards only when `showingWeak` was true. That state requires no strong hits, while `WeakSearchResultsTail` can independently reveal weak cards beneath strong hits. The tool therefore understated `visibleCount` and omitted visible weak cards. This was a contract defect, not a demonstrated private-data disclosure.

The final component reports its own `isOpen` and derived visible length through an optional callback. Cleanup reports zero; the board accepts only the current results-array identity, stored with `$state.raw`, so stale teardown cannot publish a previous payload. `readResults()` appends exactly the revealed weak slice after strong hits. The callback does not duplicate disclosure state or alter UI controls.

The added mixed-result browser cases compare returned IDs with real rendered card IDs before reveal, after reveal, after show-more, after collapse and after reopen, at 390/768/1440px in both themes. A 12-strong/12-weak fixture forces bounded continuation beyond 20 cards. The implementation agent reproduced six proper pre-fix failures, then ran the corrected suite successfully. I inspected the tests and final JSON independently; I did not reproduce the earlier red browser run myself.

### Deferred native registration lost the replacement page catalog

I independently reproduced the first runtime's race using a strict duplicate-rejecting context that inserted a native-visible tool immediately but deferred its registration Promise: old registration, old teardown, replacement registration, old Promise resolution. Literal observed result was `{"catalogSize":0,"warnings":["[LawCast WebMCP] Tool registration failed: Error: duplicate"]}`. The earlier permissive double accepted duplicate names and did not establish correct ownership.

The final runtime serializes pending scopes per native context. A replacement starts only after earlier registration Promises settle and late old registrations clean up. An already-unmounted queued scope never registers. Synchronous native registration stays immediate. Only successfully owned names enter cleanup; a failed foreign-name registration is not removed. A page-scoped wrapper rejects new calls after teardown with `page_unmounted` without aborting already-started invocation signals.

I inspected the strict deferred/duplicate, queued-unmount, late-cleanup and active-invocation regressions and executed them in the pure suite. A permanently unsettled native Promise can delay replacement registration; no timeout/retry or native browser support certification is claimed.

## Execution and evidence

My direct command from `frontend/`:

```sh
node --test scripts/webmcp.test.ts
```

Input: exact runtime/contracts/tests hashed above. Literal result: `tests 28`, `pass 28`, `fail 0`, `cancelled 0`, `skipped 0`; exit **0**. The expected incompatible-draft warnings are deliberate fault injection. This suite includes the corrected native-visible duplicate contract, queued-unmount and post-teardown invocation assertions.

My direct project-check command from the repository root:

```sh
node frontend-mcp/src/cli.js --project frontend
```

Literal result fields: `mechanicalPassed: true`, `reviewComplete: false`, `pendingReviewCount: 4`, `legacyDebtCount: 720`, `passed: false`; exit **1**, as expected before independent catalog registration. An initial incorrect attempt to use absent `dist/src/cli.js` failed with `MODULE_NOT_FOUND`; the documented source wrapper above was then used. No gate was modified.

The implementation agent executed `cd frontend && node scripts/run-playwright.ts --suite webmcp-semantic`: **17 passed**, exit **0**. I reopened `frontend/test-results/gate/webmcp-semantic/report.json`: expected17, unexpected0, skipped0, flaky0; SHA256 `b2fe75e2d28b6443b5ba5cf33ec6cd7ad3f1615afde8d573521ff00d78611566`. These are real browser executions using the explicitly installed application-contract double, not native WebMCP API runs.

The implementation agent's fresh `cd frontend && node scripts/run-playwright.ts --suite templates` completed **16 passed (6.7m)**, exit **0**, on the final app source. I reopened its final `test-results/gate/templates/report.json`: expected16, unexpected0, skipped0, flaky0; SHA256 `11d9d405b44ef5bb49e0ebd948bf4d58acc48b7e9510318f9b6fb737f38fe36a`. The subsequent `node scripts/run-playwright.ts --suite webmcp-keyword` completed **10 passed (23.4s)**, exit **0**. Its reopened final JSON reports expected10, unexpected0, skipped0, flaky0; SHA256 `8937cb8c5130af04493e34c8a5866f0d2b90fd09b070bab2052c0ee0df01ed2d`. I matched the terminal completion lines with both JSON reports. These selected-suite results still do not replace the entire staged commit gate or real-backend integration.

I parsed all four final responsive reports below, verified 40 passing runs each, no missing/unexpected/invalid cases, and reopened all **160** referenced original PNGs as bytes. Their computed SHA256 values all matched `screenshotSha256`. Older pre-fix matrices were inspected during review but are not substituted for this final evidence.

All paths below are relative to the frontend root. `T` means `test-results/gate/templates/artifacts/`; `S` means `test-results/gate/webmcp-semantic/artifacts/`.

| Report                                                                                                          | SHA256                                                             |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `T/mcp-cleanup-validates-the--1e692-sponsive-matrix-for-notices-chromium/responsive/report.json`                | `9b35e2e2b3bfcce7af4faba30520355ef8e80eadc031cfc4104c8aa57797d24b` |
| `T/mcp-cleanup-validates-the--c30f5--matrix-for-notices-2210004-chromium/responsive/report.json`                | `8031202f7673921213f29d02092e826080d46cc5d2aac8a3eb0daff30a8385a9` |
| `T/mcp-cleanup-validates-the--ac56b-imeline-1-cmpFrom-1-cmpTo-2-chromium/responsive/report.json`                | `1dd2cbb1ecb1d7eb7425ae0976fa9c135def147621c2e73811d2c15d1cc0c35e` |
| `S/webmcp-WebMCP-draft-contra-7fd1c-h-mixed-weak-cards-revealed-semantic-contract/mixed-responsive/report.json` | `1ad5279e5361e79621cd149f5d1c5aff2dfc8b117c3c25920aeb37389100711d` |

I independently opened these six final full screenshots through the image viewer, rather than treating report booleans as visual review. Each filename is relative to its report directory above.

| Report / screenshot                     | SHA256                                                             |
| --------------------------------------- | ------------------------------------------------------------------ |
| Board / `light-390x900-text1.png`       | `10715f6835ce574a16e55a481beb7170d6b0cd0eda2b7ab630f434496417adba` |
| Detail / `dark-768x900-text1.png`       | `1c2886d0914a8340cdf6fef8aaf5431b0117a118188bb9fb1c5a94284720c9d5` |
| Comparison / `light-1440x900-text1.png` | `2bb2b3794e6290412f8893b6f87308aa8e03da5795fb3b82d740e6a27c47cf60` |
| Mixed / `light-390x900-text1.png`       | `f4ee05be0b880f6b68b903219f3f8d97a1c3da7f585c33603abbe8dcf901268c` |
| Mixed / `dark-768x900-text1.png`        | `42cc2a8536613f7315f7d988748289a797a9aa046f0d26ae163ab5846b9c040c` |
| Mixed / `light-1440x900-text1.png`      | `e2b99911cf6105a74a4fcd027da7a7e8205d4d38c31a8ab9c12f81b602d7b642` |

The samples show retained page/card boundaries, readable headings, intact existing controls and the revealed weak tier with its show-more control. The image viewer automatically reduced long images to a maximum height of 6000px; I do not claim original-size inspection of every glyph or visual review of every matrix screenshot. Geometry audits alone do not certify contrast, every pseudo-element, touch input or visual equivalence.

## Remaining limits and publication gates

- Native WebMCP discovery, browser permission UX and a real agent invocation against the native experimental API were not tested here. Contract doubles prove the app adapter/behavior contract only.
- No backend/root source was reviewed for change or edited. Server/API/SSR owners remain outside this client delta; source independence and compiled-server tests are separate evidence, not inferred from browser mocks.
- This review does not certify every route, browser engine, focus/motion state or inherited design finding. Existing modal/focus/motion ownership is retained; the complete configured regression matrix and real-backend integration remain required on the exact staged source before committing.
- The CLS additions preserve earlier assertions and add font-load coverage, but their cumulative non-input layout-shift sum is not an independently certified Lighthouse session-window score. The original production CLS issue was not reproduced or declared fixed by this review.
- Only the two exact page subjects listed above may be manually appended after review. Do not refresh snapshots, expand finding budgets or treat submitted evidence as automatic approval. Source changes require renewed relevant review.

This report completes four narrow independent accept assessments after correction of both findings. It does not itself resolve catalog tasks or authorize a commit, PR readiness, merge, release or deployment.
