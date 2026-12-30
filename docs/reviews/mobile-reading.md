# Independent review of the integrated mobile reading UI

## Decision

2026-12-29. Reviewer: `/root/mobile_review`, a user-authorized read-only agent, independent of the implementation. **ACCEPT the 14 tasks below for these eight exact subjects only.** Frontend PR #255, base for this delta: `ab1bad3949126b8c0dc84629ebc7541fcb4b3ffc`. I reviewed the 16-file mobile delta, including the two new specs and the changes to suite discovery, against the existing archived-whitespace work. I did not edit the repositories, catalog, tests or Git state.

I independently reran `node_modules/.bin/lawcast-design-check --project .` first with MCP 0.7.9 (14 pending) and again with the interim MCP 0.7.10 package on the updated sources. The second run exited 1: mechanical checks passed, 4 pending reviews, 761 inherited debt findings. Ten earlier decisions remain bound to unchanged subjects. The four updated decisions supersede the earlier engine component and shared stylesheet reviews; do not register their intermediate subjects. The implementation agent reported only relocation of a CSS comment during the browser run. The final raw hashes are below; the subject fingerprints match the independently rerun checker. I checked every pending task ID against its path, rule and subject fingerprint. This decision does not change inherited debt, authorize a policy refresh or waive the full hook and CI.

## Exact review subjects

| File                                             | Rule               | Subject fingerprint                                                | Task ID                                                            | Decision |
| ------------------------------------------------ | ------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------ | -------- |
| `src/lib/components/CookieConsentBanner.svelte`  | custom-style       | `49aa06a476aec7325d6a715613718718ba3c2c827521e446de698d658ff7f1d8` | `f89d0df2987e5dc493d2f1faaed74440e2a05982ba7d39a1bebbc537106f4337` | ACCEPT   |
| `src/lib/components/Header.svelte`               | dynamic-style      | `467e7fa1a1dadfdbacb162a7feb83d9f9fe72ce67c17cfabdfd99015a80b7614` | `3c770cb7608377fc3501ade12dd5299c1fb301eead84d9183d3d8318326e8e0a` | ACCEPT   |
| `src/lib/components/Header.svelte`               | custom-style       | `467e7fa1a1dadfdbacb162a7feb83d9f9fe72ce67c17cfabdfd99015a80b7614` | `6ae7b4fe21ff6eae42882c794a137b37f42d8bbff5b968c5e5b65953af3e2ac3` | ACCEPT   |
| `src/lib/components/PaginationNav.svelte`        | dynamic-style      | `ec77a50711bdfeae486fba890bbefaf2cfd0c5bcba165662ad68c01a9ccb2177` | `a6fa829e5a91b8d0500030e85093c435f4b4fc977054e90c7f256ed620d964c7` | ACCEPT   |
| `src/lib/components/SemanticEngineStatus.svelte` | custom-style       | `4ddbccb99f0b3e32b96612f26f8a5d5dd1c19f84d00a95bcd2e4133e3a51526c` | `7ea511f1de22205e6934b05e32e976b1b1ff981643d09a78a721c32ab2496850` | ACCEPT   |
| `src/lib/components/SemanticEngineStatus.svelte` | dynamic-style      | `4ddbccb99f0b3e32b96612f26f8a5d5dd1c19f84d00a95bcd2e4133e3a51526c` | `c556baf4bc3cf37255fd16859360415a62f442caa133c8026b666838ccea76a8` | ACCEPT   |
| `src/lib/styles/layout.css`                      | custom-style       | `6e870f57bcd2ea6405848da214edd17db84ff4d31358b298220f541e2dc92dbf` | `7f6a12c9f3817229ba669dc81d03199d0eb1de5b685f05161c2487c718ff4701` | ACCEPT   |
| `src/lib/styles/layout.css`                      | shared-css-cascade | `6e870f57bcd2ea6405848da214edd17db84ff4d31358b298220f541e2dc92dbf` | `9e8b0e9f378b005b7dccaf4222ae02c42e56551b82931a6820e1be4f99c2c769` | ACCEPT   |
| `src/routes/+page.svelte`                        | dynamic-style      | `02ec15a74452063968b17c87a9bbb85a47e6061a1e27a56f327559f5ac0a6ec3` | `59e8eb67c66a12b444d8c55281f9c4f8c6150f1f5b87a57cd6ea7e5bb8ff4c0a` | ACCEPT   |
| `src/routes/+page.svelte`                        | custom-style       | `02ec15a74452063968b17c87a9bbb85a47e6061a1e27a56f327559f5ac0a6ec3` | `cd557040e40efd4f4fc7d230a09ff230a1374e0ffd2e42f1c1e2c385620c346a` | ACCEPT   |
| `src/routes/notices/+page.svelte`                | custom-style       | `8bb18062fea025d092c027d35bf3c2341d3e151d9663e8d1f8fd2fd78af09823` | `965a813bb0c91b2c27332471547b8e411ca8f30087f093bf92ac47a113ca77cf` | ACCEPT   |
| `src/routes/notices/+page.svelte`                | dynamic-style      | `8bb18062fea025d092c027d35bf3c2341d3e151d9663e8d1f8fd2fd78af09823` | `3b1e9b274c623468e7b5dfe5d2d39312210ae06ebe0afb1b2c5f7b02dbd16e76` | ACCEPT   |
| `src/routes/notices/[num]/+page.svelte`          | dynamic-style      | `8f524a7c0b795e1ce223ced5ee9a881cc24138480f64b3e7fe84e34e0a861c0a` | `47fac7886223bf532eb025abd2efbd05fe9b2ac0fd3988966d69ea3d95c29021` | ACCEPT   |
| `src/routes/notices/[num]/+page.svelte`          | custom-style       | `8f524a7c0b795e1ce223ced5ee9a881cc24138480f64b3e7fe84e34e0a861c0a` | `a73bccb2ee3f0a5c6cbed9a0ef716af854855bef0922b226ea58a809ba66a2ba` | ACCEPT   |

## Findings by file

- `src/lib/components/CookieConsentBanner.svelte`: The scrollable consent card now subtracts the viewport reservation and navigation inset. Banner dismissal and consent processing are unchanged. The six peripheral tests check the reopened banner and route changes.
- `src/lib/components/Header.svelte`: Text labels remain visible and accessible at phone heights, including comparison exit. The measured inset belongs to the latest mounted navigation; a stale teardown cannot clear it. The primary-pointer action excludes disabled controls, clears on release, cancel, departure, drag, blur and teardown, and does not intercept native gestures. Tests cover both motion preferences, current-page color, stable geometry, touch cancellation, Escape and focus return.
- `src/lib/components/PaginationNav.svelte`: The container hides either numbered pages or the compact position, not both. Current-page semantics, hrefs, pending feedback and first/last/adjacent callbacks remain available. The zero/one-page guard is unchanged. On narrow screens, next/previous preserve sort state and busy state clears.
- `src/lib/components/SemanticEngineStatus.svelte`: The standard z-1001 utility replaces the arbitrary utility. The scrollable panel uses viewport and reserved heights, bounded width and a larger trigger. Its stacking level clears the sticky header but stays below the mobile menu. Health fetching and loading, error and readiness indicators are unchanged. The cross-engine tests open and close the panel.
- `src/lib/styles/layout.css`: The panel dimensions and scrolling moved from component CSS to the shared .lc-engine-status-panel selector. Only the engine panel consumes this class. The cross-engine tests verify bounds and hit-testing the close button at 390 by 320. The named inline-size container swaps the numbered links for a compact current/total indicator below the width threshold. Narrow controls have 44 by 48 CSS pixel minima. Detail-specific selectors constrain the heading, metadata, actions and reading measure; the existing pre-wrap and overflow-wrap declarations are retained. No new color tokens or duplicate divider rules.
- `src/routes/+page.svelte`: Only the introduction was shortened. Heading hierarchy, search controls, focus targets and asynchronous states did not change.
- `src/routes/notices/+page.svelte`: Examples remain real links. The consultation state and active deadlines stay visible; ended dates, identity and nonnegative change counts are in a definition list. Preserved-source messages remain, and AI summaries are not hidden by disclosures. The query, download and loading/error paths are unchanged.
- `src/routes/notices/[num]/+page.svelte`: Identity precedes status and source notices; metadata uses labeled definitions. The summary precedes actions and remains outside disclosures. The distinction between consultation and legislative stage remains in the stage explanation. No data or revision selection changes. The detail tests cover action height, hover, facts toggling, axe and reading width.

## Browser evidence and limits

The implementation agent operated the browser runner. I checked the integrated reports and logs: 43 Chromium tests passed across the reading, detail and cursor specs; six additional peripheral tests passed in Chromium, Firefox and WebKit across light and dark themes. For each matrix below I verified same-page status, 40 unique passing cases, no invalid, unexpected or missing cases, empty audit issues and the SHA-256 of every PNG against its report (400 files). I visually sampled full-page light and dark views at 390, 768 and 1440 CSS pixels for home, list and detail 2210002, plus additional detail, narrow pagination and peripheral captures. I saw no new duplicate boundaries or clipped reading sections in those views.

At 390 by 500 the fixed cookie and engine shortcuts stayed separate from the navigation and one another, but can temporarily cover parts of the scrollable example-link row. This is not an assertion that fixed controls never obscure content. The responsive results are fixture-based; the evidence does not certify every real device, operating system or backend state. Held touch was exercised by Chromium CDP, not physical devices. Prior mobile notes were background only.

| Route                    | report.json SHA-256                                                |
| ------------------------ | ------------------------------------------------------------------ |
| `/notices/2210015`       | `82318cfbb16153e9e8cdc566847f8bf2135b954c26c4fde26928f1645c20dfd3` |
| `/notices/2210003`       | `b3ea0979ee83f17c8b2653122db519f2836528b3ebc50f8efb7fe8d28e6dd8b8` |
| `/notices/2210013`       | `c4f53d0f718e092ce81ae04190eabd224947734b5f69c8a5f505d11018292d00` |
| `/notices/2210001`       | `b079427eabc52242a94cd796ca34b6b5af4a7dff482e15581aa92f7e67005cb3` |
| `/notices/2210002`       | `b1713f5648d93c8f4fe92186d2ade8ea6934a93aac16655cf4e2bae82ebfb8ce` |
| `/notices/2210002?rev=1` | `73132d92e9f119f5c7753b807e032f768ccb3e87d1bd84c3740cdda9e4c3a70e` |
| `/notices/changes`       | `14994577e421f83bbea331de48ff6a0bceaf3c22f094c47af9e77745a1490874` |
| `/notices?limit=10`      | `0f74b2120c3826a4fb187cbf9089a305ea15501cdeca9faba62aaf35b3f0d32e` |
| `/discussions`           | `928cec371ec72af95a94b80ac86aff2a6f613a8e34f0ff421a87a10bf8ec3df7` |
| `/`                      | `6e4c7dcf545bf0cb834f7100d16ac2186a02fa4263b47053ddc0a8716c7e01c3` |

## Candidate and log hashes

| Path                                                 | SHA-256                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------ |
| `e2e/detail-reading-ux.spec.ts`                      | `27a71eaee991df858fc921b9024abfc4cdae3bb7ace8fa0ddb573e4e03b15375` |
| `e2e/floating-prompts.spec.ts`                       | `63c76969137581cb0129ff05273904b01d25803ecda57df27f32f51893a76fc9` |
| `e2e/mobile-reading-ux.spec.ts`                      | `f7254313e55fd730e25a6c07976eddb00c848837cf87421bb3f9c371d3dba9ee` |
| `e2e/open-layout.spec.ts`                            | `eb7405d8d685030dc612dc46e3b270e684ff116e3d18dc917c141cae4a89c2f6` |
| `e2e/semantic-search-board.spec.ts`                  | `2c164789fd8bd60bd35a301c1231812866dafbc4cd8416717631331ea98677be` |
| `playwright-configs/playwright.analytics.config.ts`  | `8b443870fdd6e3aad4708815ef1a02a286e7e346f5793d11e918d530f62cf422` |
| `playwright-configs/playwright.mobile-pwa.config.ts` | `9aa358d6be1d60116846fb4f392741068cd8e84b1ddb9bfdc72b3561641c0ae0` |
| `src/lib/components/CookieConsentBanner.svelte`      | `6b92d4aa914d9d2a1c909360b0ba6abb21296b3f98132d38a65d6d56dc8369a8` |
| `src/lib/components/Header.svelte`                   | `491a59bdd7a0bb0b01b7f00d6fa04a4700b6f4984ab93a662aff972255564f55` |
| `src/lib/components/PaginationNav.svelte`            | `9dafd17942911ac32a38cd75f18340ea3146a02904a088f26966aa5a29068766` |
| `src/lib/components/SemanticEngineStatus.svelte`     | `5ff8b86bfebd3512326f0265b61026c5477956541b8664a98b59506b7beaf75d` |
| `src/lib/styles/layout.css`                          | `00020b09a00f11ccc536eca4a776d58c855ddab1902cc0c4cdeb9660ef068762` |
| `src/routes/+page.svelte`                            | `4c338a33d1bc920248325e7fd9b4eaff9ec0076ae1010a93e1467c58b6531a47` |
| `src/routes/notices/+page.svelte`                    | `3699eb0ca3e52c275690b64f89a8f737b9e7ef32261a76c2d6bb0eee74f347e9` |
| `src/routes/notices/[num]/+page.svelte`              | `53711832708ca5c2260a2495960d3fd4bc419346602e3e16a17018f1675d3adb` |
| `tsconfig.tests.json`                                | `0f25e0400d5e854c8f58b0ccc2fdaa3f74e25b6b7c627e35e695145439e87fd6` |
| `browser2.log`                                       | `760dce6d0823875ffc073e98b9c9b04e0ec6e39db915f0aa78ffc167b24450e8` |
| `analytics2.log`                                     | `73653d8eb65fd0fe1b7fabb584b16c6095a04cca0d8043c1af7122078cec6ce7` |
