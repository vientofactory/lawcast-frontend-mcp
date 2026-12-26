# Independent WebMCP improvements review

## Decision and scope

Date: 2026-12-26 local. Separate reviewer: `/root/independent_webmcp_review`, continuing the user-authorized read-only role. **ACCEPT the exact delta and both pending detail-page tasks below.** No unresolved blocking defect was established. This is independent agent delta review, not human UI approval, blanket inherited-debt approval, commit authorization or certification of every browser/agent integration.

Reviewed frontend HEAD `b95e3c6fc4baab318654f2d9f97324f4ff4f79ac` to working-tree changes in contracts, detail page, runtime tests, browser tests and reporter-probe isolation test. I edited no app source, test, policy, catalog, tracked document or Git state. This temporary report is my only authored review artifact. The implementation agent owns browser/server runs; I independently inspected source, reports, screenshot bytes and representative images, and directly ran the two pure suites listed below.

## Exact source and subjects

| Frontend file                           | Raw SHA256                                                         |
| --------------------------------------- | ------------------------------------------------------------------ |
| `src/routes/notices/[num]/+page.svelte` | `bccba882c9edbaad2b74a1e2f015d14fa696f3c677b8b7c42a4458306176545c` |
| `src/lib/webmcp/contracts.ts`           | `cf252bd0d88b361e4074a4299176d141ab5509b76bcc014b547e40ee2657ed6d` |
| `scripts/webmcp.test.ts`                | `76446c9463e3b3f0ba4a68223e33fc3b6e96a25b768f3b5104cd543ef889b155` |
| `e2e/webmcp.spec.ts`                    | `588e1bc8f04efbdd3c130661f5a7f39fea85ec7278a0175b4b865dc39da13f4a` |
| `scripts/playwright-gate.test.ts`       | `b3ee01d1195c8a264107ede10f0fcedea099d8ab131bf1c975e84fa8753ebbe3` |

I independently computed the normalized detail subject using official `reviewSubject`: **`75b03cd969689c84aa1dc271f4942dd471336ee2f4bf68ea9b16360fcc7c50c9`**. HEAD subject: `fda4b301b4979c749cddd73141fd3a16a4932579c9d40faaaa1e3d7c16cab06c`. The complete suffix after `</script>` is byte-identical to HEAD: no markup, CSS, class, copy, focus target or motion change.

Direct `node frontend-mcp/src/cli.js --project frontend` returned `mechanicalPassed:true`, `pendingReviewCount:2`, `passed:false`, exit1 before approval. Pending tasks:

- Dynamic-style `f5a46fbad2647afa339c8d03dddba3e585d6b77c581af070e514bde9e3c9c716`: **ACCEPT exact delta.** Existing navigation, dirty-input/modal guards and stored reading-position owner are reused. New browser regressions cover source scope, revision navigation, stale token, dirty draft, catalog transition, default destination and actual restored anchor geometry.
- Custom-style `4a6c9de91592945bee69fe906ebf1b825ad7f4cf8b09364019fc59aa90e70466`: **ACCEPT exact delta.** Rendered source is unchanged; both complete relevant responsive matrices pass and representative phone/tablet/desktop light/dark screenshots retain existing facts, disclosures, timeline and comparison controls.

No catalog is altered or approval automatically granted by this report. Only this exact detail subject is eligible for subsequent explicit registration, retaining original subjects and finding budgets.

## Implementation assessment

### Return to results

`lawcast_return_to_results` accepts only `expectedViewId`; callers cannot supply a redirect URL. `backLink` still comes from the existing resolver that accepts only the same-origin `/notices` path without credentials. Same-detail revision navigation preserves the existing return metadata; direct detail entry retains the normal default board fallback.

The tool calls the same shared `navigateToList` path as the existing UI handler. It awaits `goto`, optional stored-position restoration and Svelte `tick`, then checks board pathname, page error/status and loader failure before reporting navigation completion. It instructs the caller to read the new context/catalog rather than invoking a stale detail tool. The existing mutation lock and guard reject stale views, active navigation, retry/comparison work and dirty input/modal work. No new backend API or SSR dependency is added.

The initial new browser tests verified exact query/digest/filter scope and catalog preservation but did not assert scroll restoration. I requested direct tool-path coverage. The final two added cases settle fonts and compact-header geometry, record an actual card anchor, invoke open/return tools and require restored anchor displacement below3px at390/1440px. Both cases pass in keyword and semantic suites. Existing UI click semantics remain unchanged: modifier clicks are untouched; an unmodified click with stored position uses the shared restoration path; links without a stored position remain native.

### Honest comparison truncation

`comparisonExcerpts` retains the existing bounded20-field and96-code-point excerpts. `fieldsTruncated` is true exactly when some changed fields are omitted. `textTruncated` is the OR of before/after truncation flags among returned fields. Top-level `truncated` is their OR. Empty/complete, partial-text-only and omitted-fields-only cases are tested, and the browser case asserts all three flags against actual returned data with a long original fixture. Tool/output descriptions distinguish excerpted evidence from a complete legal diff and direct the caller to both revision originals. No unbounded text fetch is introduced.

### Reporter output isolation correction

An earlier templates run ended15passed/1failed with a discussion-case trace JPEG ENOENT. Keyword/semantic JSONs were missing when I first tried to read them. I did not run competing browser/server suites. The implementation agent traced this to the pure gate test's real skipped Playwright probe: its generated config had no `outputDir`, so the default could clear the owning workspace `test-results` tree.

The correction explicitly assigns `outputDir:'./artifacts'` relative to the temporary probe config. The existing required-reporter assertions still require process exit1 for a skipped test; the new assertion additionally requires the probe source itself to survive execution. Cleanup remains scoped to the temporary fixture root. I inspected the recorded pre-fix red log, then directly ran the corrected gate suite21/21. Browser report files remained present afterward. The final full templates rerun passed16/16. The earlier failure is retained as failed evidence, not relabeled as a passing run or hidden by a skip.

## Direct execution

Commands from `frontend/`, exact current files hashed above:

| Command                                       | Literal result                                              | Exit |
| --------------------------------------------- | ----------------------------------------------------------- | ---- |
| `node --test scripts/webmcp.test.ts`          | `tests 34`, `pass 34`, `fail 0`, `cancelled 0`, `skipped 0` | 0    |
| `node --test scripts/playwright-gate.test.ts` | `tests 21`, `pass 21`, `fail 0`, `cancelled 0`, `skipped 0` | 0    |

Deliberate incompatible-draft warnings and required-reporter negative-fixture messages are expected fault injection, not unexplained test failures. The gate suite's skipped probe launches the real runner but no browser/server or shared port.

## Independently checked browser evidence

The implementation agent ran the owning suite runner sequentially after the probe correction. I reopened all final suite JSONs and matched completion logs: keyword16/16, semantic23/23, templates16/16; all have zero unexpected/skipped/flaky cases and exit0. These selected suites are not a substitute for the complete staged commit gate.

| Final frontend report                           | SHA256                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `test-results/gate/webmcp-keyword/report.json`  | `c0f4c969e7542a8d535ee9cb7c736fa367b8b0099b7492e8ad9e1cde50ae4127` |
| `test-results/gate/webmcp-semantic/report.json` | `ef9a6850794b29a58a459272b3638cf1263d006738df7c00d22dad4bc4c6644f` |
| `test-results/gate/templates/report.json`       | `e8881a502152ea7b954f5b8e9d43a14662ef780b59c88381f76706adb9da62f5` |

Keyword/semantic browser suites install the explicit app-contract double; they are not native API execution. I also independently parsed the fresh detail and open-comparison responsive reports, each40/40 passing with no missing/unexpected/invalid cases, and opened all80 referenced PNGs as bytes: SHA256 matches for every image.

Reports under `test-results/gate/templates/artifacts/`:

- `mcp-cleanup-validates-the--c30f5--matrix-for-notices-2210004-chromium/responsive/report.json`: `4574ccd0e676630bec02d9cc41bf78c9d71fc3994eafcd91a375f85636f3c410`.
- `mcp-cleanup-validates-the--ac56b-imeline-1-cmpFrom-1-cmpTo-2-chromium/responsive/report.json`: `bdbb4c59fdfe41dea36993c00659fed91380160a26d98a13a25046fa611965b8`.

I opened these full representative final screenshots through the image viewer:

- Detail `light-390x900-text1.png`: `7fd25ce853d5da74fab96de6e9035fcbf0a12f34997374b02c0d0758118a5409`.
- Detail `dark-768x900-text1.png`: `64e4b46d5bf5d49cd9572fbbd7f210f302affa27dae3da14b30829002d09ff2e`.
- Comparison `light-1440x900-text1.png`: `677989bd700ca0e7befe0fa7a823802ebb0c5e9da1ec3e296b34aefdda96deae`.

These show retained layout and controls, not approval of all inherited visuals or every matrix screenshot. I did not independently execute the browser suites or inspect every image visually.

## Native usage evidence: inspected, not personally executed

I reopened the implementation agent's new `/private/tmp/lawcast-webmcp-improvements/native-usage.json`, SHA256 `83bd7dc5eb0a00eb2e5389e7095498fa1a7116db3abed620433f1397700dbb2e`. It records Chrome159.0.8154.113, `http://localhost:5173`, external CDP `WebMCP.toolsAdded/toolId` then `WebMCP.invokeTool`/`toolResponded`, with no app/API doubles. All14 recorded calls have `protocolStatus:Completed` and result `status:ok`.

The saved records show actual semantic mode/fallbackReason:null,20 candidates with notice2223916 first; an open-only refinement returning one notice; a paraphrase with the target third; detail catalog7 to return-tool to board catalog5 with exactUrlPreserved:true; and comparison `fieldsTruncated:false`, `textTruncated:true`, `truncated:true`. This aligns with the inspected new contracts. I did not personally operate this Chrome session, certify external permission UX or establish broad search-quality/performance claims. The older `/private/tmp/lawcast-webmcp-live-usage/report.json` is pre-improvement evidence and was not substituted for this result.

## Completion boundary

The exact source delta and two pending design tasks are accepted after direct source/test/evidence inspection. No backend/root code, trusted catalog or Git state was changed by this reviewer. The later documentation additions and full repository publication gate are owned by the implementation agent. No commit/push was requested for this continuation, and this report grants none.
