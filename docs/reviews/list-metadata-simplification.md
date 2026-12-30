# Independent review of simplified notice metadata

## Decision

2026-12-30. The user-authorized read-only reviewer `/root/independent_ui_review` accepted both exact design tasks for the user's notice-list edit. Frontend PR #255 delta base: `9ae7a0e84393bcb265d588858b6a7fd7a25a9aff`. The user separately authorized validation-tool changes alongside frontend deployment; backend, semantic-search and root files remain outside this change.

| Source                            | Raw SHA256                                                         | Subject fingerprint                                                |
| --------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `src/routes/notices/+page.svelte` | `4421e63b9fa256a155b84d496c7860c6311705aaa55d522d9d0eb9058204e077` | `0dab5f134a123a73006f590a2756d6379204661f128e662823ae457ee04ff9f4` |

| Rule          | Task ID                                                            | Decision |
| ------------- | ------------------------------------------------------------------ | -------- |
| custom-style  | `5153faa378871d1dd186033b2aa17173bbbeb337e927e03d7aa62725c6035ea3` | ACCEPT   |
| dynamic-style | `da1f83f07239fc4b6f906f3e81c98696bcf9789a02e5d9292ef6678dac486eac` | ACCEPT   |

Only the proposer-category metadata group is removed. The committee fallback becomes `(소관위원회 미정)`. Bill number, committee, deadline, change count and AI summary remain visible without disclosures. API/search contracts, styling tokens, navigation behavior and consent ownership are unchanged.

## Evidence

- The original metadata regression failed because it expected `의원`. The corrected assertion explicitly requires its absence and no proposer-category term, preserving every existing AI/metadata/cursor assertion.
- Two new light/dark tests replace the committee string with an empty value in the actual SvelteKit data response. At320px and100%/200% root text they require exact fallback visibility and metadata/document overflow of at most1px. The final three metadata tests passed in6.4s.
- The final template suite passed all16 cases in6.6m. The reviewer checked16 responsive reports with40 fixed states each, no missing/unexpected/invalid states, and directly inspected the light200% and dark100% fallback screenshots. Text wraps naturally without losing content.
- An earlier template run failed one `/notices/changes` evaluation during a Vite websocket disconnect/reconnection. Its trace was retained; the entire16-case suite subsequently passed with unchanged application source and without weakened assertions, retries or time budgets.
- The reviewer confirmed the current application raw SHA remained unchanged. The isolated runner had already removed its temporary copy, so the reviewer could not independently compare that execution copy's SHA. This source-bound design acceptance relies on the parent's execution record and unchanged current source; it does not replace the exact-staged full commit hook, remote CI or deployment verification.

Existing subjects, snapshot, diagnostic budgets and policy rules are preserved. Version0.7.13 adds this explicit approval only.
