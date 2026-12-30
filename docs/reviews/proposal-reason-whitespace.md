# Independent review of archived proposal reason whitespace

## Scope and decision

2026-12-29. Reviewer: `/root/independent_css_review`, a separate user-authorized read-only agent. **ACCEPT both subjects for this exact delta.** I did not modify either repository, the browser fixtures, the approval catalog, or Git state. This independent delta review is not human UI approval or an exemption from the complete commit and CI checks.

Frontend PR #255, baseline `57b58f548d720ac08441ba3ba40a122dc503de3f`. I inspected the three-file diff, original and proposed styles, consumer markup, test assertions, and reports produced by the implementation agent. I ran the 0.7.8 project checker and computed both CSS subjects with its official `reviewSubject`. The checker exited 1 before registration: mechanical rules passed, exactly two independent reviews pending.

| File                                            | Raw SHA-256                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| Baseline src/lib/styles/layout.css              | ccbb2cc642d390c1f1fae385d29800afec5234293585c76165b79ad2cd032a4f |
| Proposed src/lib/styles/layout.css              | 198cc8366a58902898a9f1cc8e6fdcdd037a8a93b21365927cad0e947c180d55 |
| src/lib/server/diffchain-ui-mock.ts             | af39f9223b9fb23b48975f7f34b573ebf999fd78d93282392c31980186249f13 |
| e2e/notice-detail.spec.ts                       | f6f3622fe231a7c35f7fe9faf0ba5da001723dfde12e7aa257f5ecc8e38eedb8 |
| Unchanged src/routes/notices/[num]/+page.svelte | bccba882c9edbaad2b74a1e2f015d14fa696f3c677b8b7c42a4458306176545c |

Baseline CSS subject: `3c272df1743ce251b204a7846dcb6ee0657529ef182550182c514b46788b3615`. The only new subject eligible for explicit registration is `ee8fce5b71d19facce982ab23dc000092220c8ac3f55d8eacd2bcf6b1b3155da` for `src/lib/styles/layout.css`. Preserve earlier subjects, policy and diagnostic budgets.

## Findings

- **ACCEPT custom-style** `c2aa0bb0fab7ac173e3fd1f9f92bcfe1c5365ea788b6569b9d365de6ecaaf23a`. The flagged root tokens at lines 3-7, 581, 586 and 1278-1281 are unchanged. Only two declarations were added at 454-455. The standalone raw-color finding at 142 concerns the unchanged filter-dialog backdrop; the project checker places it in legacyDebt, not activeFindings. No new color, spacing token, heading, border, or interactive control.
- **ACCEPT shared-css-cascade** `2090b61a34603655fe99abff30a10d2757ce1b6fe6c6fd3b4c1c8af5c2144559`. The existing reading-content descendant selector targets only the original-text paragraph at detail line 1411. Its explicit pre-wrap wins over the existing pre-line utility, as confirmed by computed-style assertions. Overflow-wrap anywhere permits long-token wrapping without rewriting text. The styles agree with the offline reader. No wider whitespace inheritance into siblings, timeline, summary, or controls; no markup, API or history transformation. The ID remains a styling dependency; keep its regression coverage if renamed.

## Evidence and limitations

I verified the isolated review copy had an identical src tree; its extra matrix routes cover mock 2298702 and its first revision. The browser runner was operated by the implementation agent. I checked each of the four reports for 40 runs, same-page coverage, no missing/invalid/unexpected cases, successful runs, empty audit issues and matching SHA-256 for all 160 screenshot files. I visually inspected full-page light and dark images of 2298702 at 390, 768 and 1440 px and the dark 390 px historical view. The current text has a blank line and a visibly inset continuation; the older revision keeps its own uninterrupted sentence. No new clipping, duplicate dividers or overlap in the affected paragraph. The existing fixed mobile navigation is visible in the full-page captures. These mock Chromium observations do not certify every browser or arbitrary stored HTML.

| Matrix URL                                    | report.json SHA-256                                              |
| --------------------------------------------- | ---------------------------------------------------------------- |
| /notices/2298702                              | 85df365cc5508ff1c4189474de30f65a92f365e22a2331cb8b756cdfd7f8dcba |
| /notices/2298702?rev=1                        | 0198a8af72d7e62b88a804978b8b3d5fe5fe86f0f731127aeaf5412b9ba232c8 |
| /notices/2210004                              | 36798ad65a0cd49b4307da86485b9f706f54d088a67e666cd7d38a852a4b6acd |
| /notices/2210004?timeline=1&cmpFrom=1&cmpTo=2 | 31878983dfa881cde27581796c8453b14259117ffa7f58c22e6d4eeb7481d420 |

Under `test-results/pr255-v3/`, the final detail and long-content report records 43 passed, including current/historical text and computed whitespace at 390, 768 and 1366 px. Both matrix driver reports show two passed each. All three have zero skipped, unexpected or flaky outcomes. Report hashes:

- `final-detail.json`: c0ecefafbd343a97d32d0bf57fbe92ef55fd6ca3e3b4494632b32f9436e92d6a
- `responsive.json`: 28aa8d2ebb42736c2167449458b55252b8bba3a3361d73cd4d2fb76bd3be6f62
- `review/result.json`: af2fa5765bc3bbea7d19437a48cf053afd31fce3fd40c15985f874ab177eb739
