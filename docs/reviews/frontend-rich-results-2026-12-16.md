# Independent SEO patch design review

## Conclusion

No blocking patch-introduced correctness, semantic SEO or visual-design finding was identified. This is an independent review of the current working patch on `codex/rich-results-metadata`, not authoritative design approval, trusted-subject registration, full accessibility approval or commit authorization. The reviewer changed no repository source, dependency, baseline, approval or trusted subject.

## Source and semantics

The reviewer inspected the complete home and notice-detail components, the description helper and its unit tests, changed browser tests/fixture, and shared `SeoHead.svelte` context. Project AGENTS.md, memory index, frontend notes and design-validation guide informed the review.

- `src/routes/+page.svelte:111-123`: removing SearchAction leaves a coherent WebSite identity and does not remove the actual visible GET search form.
- `src/routes/notices/[num]/+page.svelte:417-474`: WebPage with Legislation mainEntity more accurately describes an archived bill than Article; the bill is explicitly typed `법률안`. It avoids treating a collective proposer string as an Organization author. Archive publication/modification fields remain on the WebPage rather than asserting bill enactment dates. BreadcrumbList is preserved.
- `src/routes/notices/[num]/+page.svelte:894-907` and `src/lib/components/SeoHead.svelte:16,36-55`: default website OG type removes article-specific claims while retaining canonical, shared descriptions and the notice image.
- `src/lib/utils/notice-seo.ts:7-22`: enabled summary, then nonblank source, then available facts plus honest missing-source copy is a reasonable fallback sequence. Disabled summaries are excluded; original source is not mutated. JSON-LD escaping remains in the route.
- `e2e/api-consumers.spec.ts:612-689`: SSR tests exercise no-JavaScript HTML, empty/blank/disabled/unsafe data, canonical consistency and description parity. Unit coverage includes whitespace-only source, absent facts and excerpt truncation.

## Nonblocking feedback

**LOW / optional snippet-quality improvement** — `src/lib/utils/notice-seo.ts:12-22` assembles the missing-source description without the 180-character policy used by the normal excerpt branch. A long bill title/proposer can push the key missing-source qualifier beyond the displayed search/social snippet. Consider a separately budgeted fallback that preserves that qualifier, with a long-title/proposer test. This is not a schema error, a Google hard limit, or a blocker; search engines choose their own displayed snippets.

## Design invariants and independent visual sample

The patch does not change body markup, visible text expressions, classes, event handlers or styles in either route. This is narrow source-level non-change evidence only. It does not itself establish rendered responsive geometry, contrast, cursor behavior, focus, motion or visual equivalence.

The reviewer opened and visually inspected 18 original full-page PNGs: each of home `/`, detail `/notices/2210004`, and comparison `/notices/2210004?timeline=1&cmpFrom=1&cmpTo=2`, in both light/dark themes at 390x900, 768x900 and 1440x900 with text1. The inspected renders retain readable hierarchy, wrapping, spacing, neutral/primary action distinction and mobile-to-desktop reflow. No patch-related visible defect was observed. Mobile fixed navigation occupies its viewport position in full-page captures; these captures do not establish hit-test access behind it. The desktop comparison's bounded reader clips content within its own scrolling pane; a full-page PNG does not inspect that pane's entire scroll range.

The other 102 PNGs were hash-verified but not visually inspected. In particular, breakpoint-adjacent widths, landscape and 200% text were reviewed through their recorded automated case data, not manual pixel review. No before/after screenshot baseline comparison was performed. These samples use a Chromium mock fixture, not production data or Firefox/WebKit/real devices.

## Automated evidence independently inspected

- `responsive/mcp-cleanup-validates-the--43550--MCP-responsive-matrix-for--chromium/responsive/report.json`: 40 cases; passed=True; missing/unexpected/invalid empty; samePage=true. All case/audit pass flags true, issues empty, overflow false, content present. All screenshot hashes independently matched.
- `responsive/mcp-cleanup-validates-the--ac56b-imeline-1-cmpFrom-1-cmpTo-2-chromium/responsive/report.json`: 40 cases; passed=True; missing/unexpected/invalid empty; samePage=true. All case/audit pass flags true, issues empty, overflow false, content present. All screenshot hashes independently matched.
- `responsive/mcp-cleanup-validates-the--c30f5--matrix-for-notices-2210004-chromium/responsive/report.json`: 40 cases; passed=True; missing/unexpected/invalid empty; samePage=true. All case/audit pass flags true, issues empty, overflow false, content present. All screenshot hashes independently matched.

Every one of the 120 case records was checked, not just the report-level passed field. The matrix covers both themes; widths 320,390,639,640,641,767,768,769,1023,1024,1025,1279,1280,1281,1440,1920 at 900px height; 844x390 landscape; and 320/768/1440 at 200% text. The underlying report explicitly limits its audit to rendered horizontal rules/intervening content/document overflow. It is not screenshot, pseudo-element, contrast, keyboard/touch, cursor, other-state or cross-engine approval.

The runner log records 3 passed (1.4m). The parent agent ran that matrix; the independent reviewer inspected its reports and images rather than claiming authorship of the run.

The independent reviewer ran `node --test scripts/notice-seo.test.ts` from frontend: tests 6, pass 6, fail 0, exit 0. No typecheck/build was run by this reviewer, avoiding generated-state conflicts with the parent-owned browser run. The complete `npm run test:e2e:all`, authoritative design task state and publication gates remain separate requirements.

## Exact reviewed source hashes

- `src/routes/+page.svelte`: `2b3a6f067edf2f4b87ac7ea7d68a0d892d8fc586baddaca95954d1e0e8ddf6a2`
- `src/routes/notices/[num]/+page.svelte`: `c10b7d0a75b8bbbacaeab80785ecad1a927fc347295dde7dcb0bc021ac4ca7f1`
- `src/lib/utils/notice-seo.ts`: `e16fe154f08d5127e2065724ea256ccaecfe8d5961baa616f2645f17dbec8ccb`
- `scripts/notice-seo.test.ts`: `acf3cc4b6d43f75e4553a6a035b827a8a75fe4b70207bd264567068cb2fd1771`
- `e2e/api-consumers.spec.ts`: `df5fddf3cabe062dcf6d691832d30e75bda5d0a01f4a4d0a46214895ba829eae`
- `e2e/fixtures/consumer-backend.ts`: `50ad6b9ef9e1a6c7e2d2918d76c4ed01faed9b186a0188eaabf5dac295d6916c`
- `e2e/home.spec.ts`: `0ffa8edd99b1e4b2688c18cb31734e0b0ccaa5ee1779d6ac88e03444ca59ce99`
- `e2e/notice-detail.spec.ts`: `62cc6e6417a4dda28c7ee8d698b34c978210dc6f6f5b658410162e5ff680d4ad`
- `tsconfig.tests.json`: `f575a0838e43a1088b21fe9f6ffff3ea32d8cc87811f7e0c32734e8cfc52d7b8`

## Per-task independent assessment

These are review assessments against the four pending task IDs recorded in `PROJECT-BEFORE.json`, not edits to their authoritative status. The report's exact source hashes identify this review's candidate. The custom-style tasks have no observed objection within the measured/sampled boundaries. Dynamic-style assessments below incorporate the fresh interaction and keyboard/accessibility evidence independently verified in the follow-up sections.

| Task ID                                                            | Subject / rule                                                                              | Independent assessment                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `4e70e25f388e4679e1174a62c37be6527c8574c8f2fa924a1a02160b19332dd7` | Home / dynamic-style / `906b330f3fe4fe3dae901243d1ccc484aca679991adfda4b9f7b8dc37419e2e0`   | JSON-LD changed but visible loading class bindings and search/navigation behavior are unchanged. Home 40-case geometry and six visual samples support unchanged responsive presentation; the fresh 150-case consumers and 28-case keyboard/accessibility reports add direct loading/cancellation/motion and selected keyboard evidence. No patch-related objection was found within that scope.                                                      |
| `5d126db2ccdb1bf4c822626e3847ee01e6b2ecfff7b69201bb8ec12d32047ff0` | Home / custom-style / `906b330f3fe4fe3dae901243d1ccc484aca679991adfda4b9f7b8dc37419e2e0`    | Custom CSS and visible class expressions are unchanged. Home 40-case geometry passes with no overflow/issues; six visual samples show coherent light/dark phone/tablet/desktop reflow. No observed patch-related style objection within that coverage.                                                                                                                                                                                               |
| `7bbee7d232c9b2a9c85d6a67176404fa18ee42cf0db032d5353f6f650c3e6035` | Notice / dynamic-style / `2776be44b9176ff08c1687024c51ad86b5857106d8a25ce931fbcd2fce0e5800` | Metadata naming/type/fallback changes do not alter visible interaction state expressions. Detail and comparison 80-case geometry plus 12 visual samples support initial-state reflow. Fresh consumers tests cover focus/loading/error/cancellation/motion, and the selected accessibility cases cover archive semantics/hit testing. No patch-related objection was found within that scope; screenshots alone would not establish these properties. |
| `7e229b18ce757eb488f5c648e5f4ce3e3ee578c00e91c506cfc4bb80c914cbee` | Notice / custom-style / `2776be44b9176ff08c1687024c51ad86b5857106d8a25ce931fbcd2fce0e5800`  | Detail style blocks, body classes and visible structures are unchanged. Both 40-case matrices and 12 sampled renders show no patch-related cascade/overflow/hierarchy defect. Internal comparison scrolling, hidden archive contents and transient states are not fully inspected by these full-page samples.                                                                                                                                        |

## Interaction evidence follow-up

The reviewer independently parsed `INTERACTIONS.json` and inspected the runner log: 150 expected successes, 0 skipped, 0 unexpected, 0 flaky, 0 report errors; all 150 tests have exactly one result with status `passed`. Projects contain 75 desktop and 75 mobile cases. The log ends `150 passed (3.2m)`. This is the parent-owned Node production consumers fixture run, not live-backend integration or cross-engine coverage.

The cases explicitly exercise initial/closed/reopened history, unavailable versus empty data, 429 cooldown and explicit retry, delayed prior-owner response cancellation, loading feedback disposal after navigation, focus retention/refresh, 320/1280 light/dark with reduced/no-preference motion, pagination target geometry and SSR metadata accuracy. These results add direct dynamic-state evidence beyond the initial-state responsive screenshots. They do not mean the independent reviewer manually interacted with every case.

For home dynamic task `4e70e25f388e4679e1174a62c37be6527c8574c8f2fa924a1a02160b19332dd7` and detail dynamic task `7bbee7d232c9b2a9c85d6a67176404fa18ee42cf0db032d5353f6f650c3e6035`, no patch-related dynamic-state objection is now observed within the tested consumers scope. Custom-style assessments above are unchanged. Dedicated keyboard/axe/contrast results were subsequently verified in the final section below and remain separate from these interaction results.

## Final accessibility evidence and task assessment

The reviewer independently parsed `ACCESSIBILITY.json` and inspected `ACCESSIBILITY.log`: 28 expected tests, 0 skipped, 0 unexpected, 0 flaky, 0 report errors. Every test has exactly one actual result with status `passed`; all 28 belong to `chromium`. The log ends `28 passed (22.6s)`.

The selected existing suites cover keyboard exposure of home section navigation; landscape navigation and restored invoker; seven public surfaces at 200% root font on 390/1440px; native expansion/landmark references; archive/comparison semantics; pointer-scrolled archive summary hit testing; disclosure motion; shared token/control contrast; home features in both themes at 320/390/820/1440px; real destination navigation; and no-JavaScript introduction. These are selected automated assertions, not a claim that every control/state has been manually inspected or that all accessibility issues are excluded.

Final independent assessment of all four task IDs: no blocking patch-related design objection within the documented source, Chromium 120-case geometry, 150-case consumers, 28-case selected accessibility and 18-image visual-sample scope. The LOW snippet-quality suggestion remains nonblocking. The authoritative task statuses, trusted-subject registration, Firefox/WebKit, full commit gate and protected publication review are separate; this document neither changes nor substitutes for them.

A final readback of the 9 working source files matched every SHA256 recorded above. The reviewer only wrote this report inside the requested external review directory.

## Explicit registration after independent review

The PR preparation requested on 2026-12-17 follows the owning review workflow: register only the two exact normalized subjects above while retaining every previously trusted subject. No source snapshot, allowance, CSS debt, diagnostic budget, evidence-approval behavior or validation rule changes. The preceding pending-task observations describe the before-registration state, not the final package gate.

MCP0.7.5 carries these two manual registrations and this record. The frontend consumes the new versioned package with a synchronized lockfile. The independent report covers the exact unchanged Svelte bytes recorded above. The optional snippet-length recommendation is not folded into this publication scope, so it does not invalidate the reviewed source.

The original external independent report SHA256, before copying and Prettier normalization of this published document, is `4b3752c117f0d1cdf48ae4212ea35026526e332b571d22a74b9d26cc56713aa6`. Its original120 PNGs and runner reports remain local; they are not published in the package. Final type/test/package-consumer, full frontend gate, signature and remote CI outcomes are recorded only after execution. This registration does not grant human UI approval, full accessibility certification, commit authorization or merge permission.

## Mandatory-gate focus repair and additional reviewed subject

The first full frontend pre-commit gate passed22 suites but exposed one WebKit focus-visibility failure at320x568 and200% text. The disclosure's bottom was481.15625px while the exposed bottom was396px. The floating-navigation reservation was already164px, so it was not changed. The one-shot measurement could miss a later focus-scroll/layout adjustment; instrumented original geometry varied even at the same document scroll offset. The original failure trace/screenshot and strict three-point hit assertions were preserved.

NoticeChangeTimeline retains the actual reader/document scroll-owner calculation and pending-page suppression. It now rechecks until two consecutive exposed unchanged geometries, bounded to12 measurements. A newer focus, next input or component destruction aborts the job and removes its signal-owned listeners. No rendered markup, CSS, target size, test timeout or assertion was weakened.

Two new light/dark late-native-scroll cases fail on the old one-shot implementation. The repair passes30 repeated WebKit cases, all144 Firefox/WebKit desktop/touch theme cases, and all80 fixed responsive cases for detail/comparison. A separate reviewer verified every144 actual single-attempt result, all80 responsive records and screenshot hashes,3 focused screenshots and6 representative fresh responsive screenshots. Explicit next-input cancellation tests remain optional coverage, not a fully-covered claim.

The reviewer ACCEPTED the exact additional subject for narrow manual registration:

- Source: `src/lib/components/NoticeChangeTimeline.svelte`.
- Raw SHA256: `e069271ebfc5f39556daf565be9d18f2f6bb0896016695f7d4e11e8bc33a512d`.
- Normalized subject: `d52be1ec8f84dd75d0d06f58c9d3b06a145aeafa8b5cda13b8928d4272ba936d`.

This unpublished MCP0.7.5 candidate therefore carries three explicitly reviewed subject additions in total, preserving every old subject and diagnostic budget. The original two metadata subjects above are unchanged. This repair was discovered by the mandatory gate; it is not evidence that SEO metadata caused the pre-existing scrolling defect. The entire frontend commit gate must restart from the beginning after the final repair/package edit. No prior partial run, focused pass, registry change or independent assessment substitutes for it.
