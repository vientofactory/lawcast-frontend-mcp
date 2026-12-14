# Independent frontend UI delta review

## Decision and boundary

Review date: 2026-12-12. The user explicitly delegated independent review and continuation to the frontend PR; this record preserves that delegated review, not a claim of human UI approval. Reviewer: separate read-only agent `/root/independent_ui_review`, not the implementation agent. **Accept all four tasks for the exact reviewed delta**, with the limits below. No new blocking regression was found in that delta. This is an actual independent agent assessment, not human approval, automatic trusted approval, approval of inherited debt, or commit authorization.

I read repository AGENTS.md, the memory index, frontend notes and the relevant 91-frontend-design-mcp design-debt, button-cursor and module-structure notes. I inspected current diff against frontend HEAD, relevant consumer code, tests and bundled snapshot-to-current differences. The bundled snapshot has the same relevant starting source as HEAD. I edited no source, test, snapshot, trusted catalog or Git state. The only authored repository artifact is this report. Browser runners generated ordinary ignored runtime artifacts.

## Exact subjects and file bytes

Normalized subjects were calculated by importing `reviewSubject` from `frontend-mcp/dist/src/validation/review-subject.js`, not by hashing filenames or copying an agent assessment.

| File                               | Original retained subject (HEAD and bundled snapshot)              | Reviewed current subject                                           |
| ---------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `src/app.css`                      | `5a80f9c9c8844811c478b004d3fe32bc9a5f007dd935b7b5d67ea9e92c147e1c` | `837106320cc76ca88cfbcdf91a931818c3015877e4f120f0d7d628ae3a2b4c8f` |
| `src/lib/components/Header.svelte` | `aa2efc11c9ae6bc771e3f3c5c2b991bda415c38eb8b83341c13b535300382ba6` | `c5ac52af2d231c4ea534ffcc0f26f01b5f975b8c0ee54983d80cdd4f9234c220` |

Raw SHA256 values of inspected current frontend files:

| File                               | SHA256                                                             |
| ---------------------------------- | ------------------------------------------------------------------ |
| `src/app.css`                      | `76a1f9e8ed355c3a858fd5c7b06e0753fcedd223640ebdaa2fefd051142b87a9` |
| `src/lib/components/Header.svelte` | `1a2a64be7717672c570b6168839ae7162ddcea5177b01b7eaf7351fb5452dd17` |
| `static/offline.html`              | `05aa2027ff487e127ed32b0293a228c6f113247b95af85c4ea4313c1ad299a81` |
| `e2e/hard-reload-styles.spec.ts`   | `6c3f819f95a9ea0b7c3739177f035bafe0fcf8bac1b0b4d68b595d3a18d07193` |
| `e2e/button-cursor.spec.ts`        | `c384dd63fbd6cfde2bd4a07166e42e3777e2fcab7cd1b994cd55d442b356f726` |
| `tsconfig.tests.json`              | `d038ea548df289f2a534db663ec6b3ad68d63de0dc1f9b54c94ca15191a682a7` |
| `package.json`                     | `314d10e6da1f3784703b3b902a26a6f63f16be2d7f39ca6ab0b3802215b5aab7` |
| `package-lock.json`                | `6f975778e62253f67c976ead219fbb77cc244ab474637f01199da162dfe39c02` |

## Task-specific assessment

| Task                       | Assessment             | Actual review basis                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| app.css custom-style       | **ACCEPT exact delta** | Lines 7-31 establish low-layer enabled/disabled cursor defaults; lines 48-83 replace literal switch colors with existing semantic tokens and remove thumb shadow. No geometry, transforms, event handlers or token definitions change. Dead `lc-card-list-link` rules have no remaining source consumer. Fresh theme keyboard/touch, reduced-motion, webhook recovery and cursor regressions pass.                                                                                                   |
| app.css shared-css-cascade | **ACCEPT exact delta** | `@layer base` remains subordinate to component/unlayered CSS and state utilities. Explicit disabled loading cursor is preserved by a rendered regression; text input is not converted to pointer. Header and notification switches share the same updated class owner. Computed token colors, idle/hover/focus states and both themes pass existing assertions; saved-library standalone CSS remains independent. This accepts the changed cascade, not all raw-color/decoration legacy diagnostics. |
| Header dynamic-style       | **ACCEPT exact delta** | The sole source change removes `cursor-default` from the enabled close-backdrop button (line 348). Existing dynamic classes, inline sizing, ResizeObserver navigation reservation, transitions, theme state, focus trapping and event handlers remain byte-for-byte unchanged. The real mobile-menu audit includes backdrop, close, theme-switch and bottom-close controls and passes after hover.                                                                                                   |
| Header custom-style        | **ACCEPT exact delta** | Scoped style block, sticky/header geometry and accessibility labels are unchanged. The backdrop now inherits the intended shared pointer default without altering hit area, stacking, closing action or tabindex. Fresh keyboard/touch theme feedback and hard reload checks pass; retained screenshots show the shared header at phone/tablet/desktop widths.                                                                                                                                       |

Offline delta: preserves `font: inherit`, expands enabled pointer defaults and adds disabled not-allowed defaults without importing network CSS. Fresh test uses the actual offline page and real saved-record cache, then reloads after hash navigation; both generated buttons are audited. Test addition is TypeScript under the existing Playwright runner and strict test tsconfig. Existing assertions were not removed. Package manifest and lock agree on 4.2.2 / vendored MCP 0.7.0; unused older untracked tarballs are packaging cleanup candidates, not a UI defect.

## Independent execution

Exact command, from `frontend/`:

```sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5209 npx playwright test --config playwright-configs/playwright.config.ts e2e/button-cursor.spec.ts e2e/theme-switch-feedback.spec.ts e2e/hard-reload-styles.spec.ts e2e/webhook.spec.ts --output=/private/tmp/lawcast-independent-ui-review-results
```

Input: exact current files hashed above, existing mock-backed fixtures. Literal final result: `44 passed (1.4m)`; exit status **0**. App port 5209, fixture port 4327, one worker, no concurrent browser suite. Initial sandbox invocation failed before tests with `listen EPERM: operation not permitted 127.0.0.1:4327`, exit 1; the approved rerun completed all tests. Expected 404/fault-injection console messages are not unexplained failing tests.

Fresh generated cursor JSON was reopened: 15 route reports, 90 URL/theme/width cases, 1,126 active-control observations, zero violations. Retained completed-results JSON was independently parsed: same 90 passing cases; 1,148 total control observations including 22 disabled observations; 1,126 active. Transient reports include four real dialog controls, four mobile menu controls and two actual offline-library buttons. Descendant fault injection detects a default-cursor child and then clears it; disabled wait and text-caret semantics remain tested.

Fresh project CLI command: `node frontend-mcp/src/cli.js --project frontend`. Literal result fields: `mechanicalPassed: true`, `reviewComplete: false`, `pendingReviewCount: 4`, `legacyDebtCount: 766`, `passed: false`; exit **1**. This is expected before separately authorized catalog registration. I did not alter the gate.

## Retained responsive and visual evidence

All 16 responsive `report.json` files were parsed: 40 fixed cases each, 640 cases total, every report/run passing, no missing/unexpected/invalid cases. All 640 referenced original PNG files were reopened as bytes and SHA256-checked against each run's `screenshotSha256`; **zero mismatches**. This validates evidence integrity and the reported matrix, not visual inspection of every image. These reports predate the cursor-only follow-up; exact current CSS only adds cursor declarations afterward. I did not rerun a partial matrix or claim a fresh geometry certification.

I opened the following full screenshots through the image viewer, rather than relying on thumbnails or report booleans:

- `_workspace/design-debt-audit/responsive-evidence/mcp-cleanup-validates-the--43550--MCP-responsive-matrix-for--chromium/responsive/light-390x900-text1.png` — SHA256 `e922e5553b2d8c43e11132607f4cf4b82df8aed0e011bbe59364a74ffac1c200`.
- `_workspace/design-debt-audit/responsive-evidence/mcp-cleanup-validates-the--faf3b-sponsive-matrix-for-webhook-chromium/responsive/dark-390x900-text1.png` — SHA256 `fd2630e51ce5a20369b5dbb1bdfb845890fcc3c0c072ff484b2d4f8549dfcde2`.
- `_workspace/design-debt-audit/responsive-evidence/mcp-cleanup-validates-the--43550--MCP-responsive-matrix-for--chromium/responsive/dark-1440x900-text1.png` — SHA256 `7dadb48e95a5900ed9cb7937423fd409cc194b530f773ce33c179e7b426f6254`.
- `_workspace/design-debt-audit/responsive-evidence/mcp-cleanup-validates-the--faf3b-sponsive-matrix-for-webhook-chromium/responsive/light-768x900-text1.png` — SHA256 `62974289bbb0e5fb6546f0aee348fa19be0909ca938773652f1c158ad22b9fde`.
- `_workspace/design-debt-audit/responsive-evidence/mcp-cleanup-validates-the--43550--MCP-responsive-matrix-for--chromium/responsive/dark-320x900-text2.png` — SHA256 `ab87d3636feb3e24d68111f6bef5b8345e7f1e09bdb04dab9e9660075f6c1982`.
- `_workspace/button-cursor/completed-results/hard-reload-styles-keeps-i-085b8-reload-in-light-with-reduce-chromium/keyboard-focus.png` — SHA256 `5c936ee878c605e4ed4c8684d2ba22bb5c6f6343a5a30a254f41c4f452f6fa31`.
- `_workspace/button-cursor/completed-results/webhook-Expired-push-subsc-838c0-sible-at-320px-in-dark-mode-chromium/push-recovery.png` — SHA256 `18567d95e4cf5bdf3587061c0e5666c960052b557f21dbbe5993939e307a3983`.

The normal-size samples show coherent switch color ownership, intact header/dividers, readable home/webhook content, and intact recovery controls. The large 320px/200% full-page image was automatically scaled by the image tool from 320x20067 to 96x6000; I do not claim original-size inspection of every glyph in that sample.

## Risks, limitations and remaining gates

- **Nonblocking inherited visual concern:** the 320px/200% home screenshot shows severe narrow-column wrapping in the recent-notices AI-summary callout, despite the geometry report passing. The unchanged callout layout and typography are outside this cursor/switch delta; a separate original-size visual investigation should address readability, not weaken overflow assertions. This illustrates why no blanket legacy-debt/UX approval is given.
- Existing evidence covers selected Chromium initial/transient states. This review does not establish all routes, all touch hardware, all browser engines, all contrast combinations or live backend behavior. The complete exact-source Playwright matrix and actual backend integration remain required before committing/publication; this selected 44-test run is not a substitute.
- All 640 images are hash-verified, but only the seven listed full screenshots were visually opened. No claim of all-image visual review is made.
- Frontend MCP/catalog support must itself be tested and packaged; an old long-lived MCP process does not become current merely because files were rebuilt.
- Any source change invalidates this exact-byte report until the relevant delta is independently checked again. A normalized-equivalent comment/format-only edit can preserve a subject but changes raw hashes and must be disclosed.

## Minimal trustedSubjects extension assessment

**Acceptable minimal design:** change only the trusted subject value type from `string` to `string | string[]`, preserve each original approved string, and permit exact membership for explicitly listed hashes. Manually append only the two current subjects listed above, after recording this independently reviewed evidence in a tracked report in the owning MCP project. Retain this report's identity, exact raw/normalized hashes, command/result and narrow acceptance boundary in that tracked record. This ignored report alone is not a tracked approval catalog or portable PR evidence.

The implementation should normalize a trusted string to a one-element list and perform equality/membership only; it must not accept patterns, project-local supplied subjects, arbitrary evidence attachments or auto-append discovered subjects. Validate arrays as nonempty lists of SHA256 strings and avoid duplicate values. Keep authenticated finding allowance verification and per-finding consumption unchanged: additional subjects do not approve additional findings. CSS debt budgets, severity, snapshots, review-allowances and evidence API approval semantics must remain untouched.

Required regressions: original string compatibility; both manually reviewed variants accepted; unknown subject rejected; mutation to a reviewed variant rejected; new findings remain active even under a registered subject; project-local/self-approved allowances and evidence remain non-approving. Original fixture subjects must remain recognized, while the original Header's newly detected cursor reset still fails the mechanical rule. Run owning strict checks/tests, pack/read back the actual vendored artifact, restart/reconnect old MCP clients, then rerun the full exact-source frontend gate and real-backend integration. No baseline regeneration or budget expansion is justified.

## Completion

This report records four independent delta-only accept assessments. It does not itself register trusted subjects, resolve pending tasks, grant human approval, create a commit/PR or authorize a merge. Reviewed source and catalogs remain unchanged by this reviewer.

## Independent implementation follow-up: trusted subject variants

Reviewed the actual `frontend-mcp/src/validation/project.ts` and two added `frontend-mcp/test/project.test.ts` cases against HEAD after the UI review. **ACCEPT the minimal implementation; no fix requested.** The bundled catalog is parsed with a schemaVersion 1 validator; values are either a lowercase 64-hex SHA256 string or a nonempty, duplicate-free array of such strings. The check uses exact membership after normalizing strings. Existing authenticated allowance hashing, finding identity/count consumption, CSS debt, and evidence approval behavior are unchanged.

The new subprocess regressions exercise rejection before registration, acceptance of the explicitly registered candidate and preserved original, rejection of an unknown mutation, rejection of an added `focus-hidden` finding even when that subject itself is registered, and fail-closed handling of empty/malformed/duplicate arrays. Existing tests retain project-local self-approval rejection and original Header mechanical cursor rejection. No snapshot/catalog regeneration or diagnostic-budget expansion is required or supported by this change.

Independent command from `frontend-mcp/`: `npm run typecheck && npm test`. Input: exact implementation/test files below; literal final result `tests 107`, `pass 107`, `fail 0`, `skipped 0`; exit **0**. This includes normal clean build and real CLI/MCP subprocess regressions. No browser rerun was needed because UI source is unchanged. At this follow-up the reviewed implementation contains no manual catalog registrations; only the two UI subjects already accepted above are eligible for a subsequent explicitly documented registration.

Follow-up raw SHA256s:

- `frontend-mcp/src/validation/project.ts`: `566a7bae12e47468ff321c8e9d620c3c1e6b99a0fab5b2e7a998c5d32f6ec6e8`.
- `frontend-mcp/test/project.test.ts`: `7df43411ce6f1d61d57dc966ed237e1bb40b0d27d157249ec923ca3daea15589`.

## Explicit registration after review

The implementation agent manually registered only the two reviewed normalized subjects above, retaining both original subjects. Raw UI hashes were rechecked before registration. The separate reviewer also accepted the exact membership implementation and ran all 107 MCP tests independently before registration. No diagnostic budget, severity, snapshot, authenticated allowance or evidence-API approval behavior changed. The user delegated this independent review and continuation; this is not a claim of human UI approval. Protected PR review and the complete exact-source frontend gate remain separate requirements.

The consuming frontend package metadata advances from the previously reviewed MCP 0.7.0 artifact to 0.7.1 to include this registration and reader. This is tooling metadata only; the reviewed app.css and Header byte hashes are unchanged. Raw retained screenshots and local browser reports are not included in the package; their hashes and reproducible commands above identify the local evidence, and PR CI produces its own reviewable artifacts.
