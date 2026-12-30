# Independent follow-up: pagination target sizes and current position

## Scope and decision

2026-12-29. Reviewer: `/root/mobile_review`, independently reviewing the frontend PR #255 update, without repository or Git writes. **ACCEPT both updated tasks.** This supersedes the previous layout.css subject and its 44px compact-width description only; other decisions stand.

- File: `src/lib/styles/layout.css`
- Earlier raw SHA-256: `00020b09a00f11ccc536eca4a776d58c855ddab1902cc0c4cdeb9660ef068762`
- Final raw SHA-256: `04535100112ee86ec94f1947710c6b20a079d4e425b861670f6836677c30c657`
- Final subject fingerprint: `a70fe6b91d873b09a2326ba6abfce0bcf836aaa83b91f9cb34191303901b8476`

I reran `node_modules/.bin/lawcast-design-check --project .` (0.7.10 interim package). Before registration, mechanical checks passed with 766 inherited findings and exactly two pending reviews; this was not a successful final gate.

- **ACCEPT custom-style** `c0c424087cf6b8b87bcbcae4cba8968f11dd1a4baf1d4761782f7ea828635bdc`. Flagged root variables remain unchanged. The compact position uses the existing text-accent token for its two-pixel underline. The 48px minimum restores the touch contract, not a new palette or interaction.
- **ACCEPT shared-css-cascade** `11a202c6bb4c8a3f4891d75b2cf5947cbffd3f33d539de5a4e9e8d6f036c8373`. The 12px inline padding applies only to numbered anchors, including the current one, not directional controls. The named compact container keeps 48 by 48 CSS pixel control minima and allows only the center label to wrap. The underline remains local to the current position. No global wrapping, new divider or change to detail text handling.

## Evidence and limits

The implementation agent ran the browser suites. I reviewed the diffs to both test files, results, and visual evidence. The compact contract intentionally replaces visible number links with the current/total indicator and jump controls. The exact four numeric windows and 24px total horizontal padding are still asserted at 1024px. Mobile checks retain target dimensions, tap/click navigation, one row of controls, bounds, and enlarged-text jump destinations. The flat layout cases check the underline, focus, Enter, accessibility scan and pending-state width.

I inspected all 32 compact control crops at widths 320, 360, 390 and 430 in light and dark themes, and full-page notice-list views at 390, 768 and 1440 in both themes. At 320px, 1108 / 1109 wraps within the central label, while the arrows stay aligned and clear. This is intended reflow, not a promise of single-line text. The checked samples do not certify all fonts or devices. The full hook and CI are still required.

| Evidence                  | Result    | SHA-256                                                            |
| ------------------------- | --------- | ------------------------------------------------------------------ |
| pages3.log                | 20 passed | `f8b0d69ee1144e098feae3c438c4ca210bbd82ccc9ba1ef0835f77e020f8ba52` |
| flat.log                  | 9 passed  | `eca98883873d8f9895f28e9fd650cfe9e3670cacaaaa651d9ae2fde480c7e7c1` |
| browser3.log              | 43 passed | `f5d8f28dc73131830ad8c4551ed3498e34f827afb704ef29dac2fcd5af1adfe7` |
| e2e/api-consumers.spec.ts | Reviewed  | `5df9817bddf7ccec540f98c8141c0cf32e82bd1983552346be82ac43018fba6d` |
| e2e/open-layout.spec.ts   | Reviewed  | `0f7f1de418e3412f327d1d0c8c9af51d07363230d9c37cdc14840caa3f15d08e` |

I verified all ten responsive reports, 40 unique states each, with same-page coverage, no invalid, missing or unexpected cases, no run issues and 400 matching screenshot SHA-256 values.

| Route                    | report.json SHA-256                                                |
| ------------------------ | ------------------------------------------------------------------ |
| `/notices/2210015`       | `d753a7816b8e2813aef3c90b45c3073c531bcdeea0820209b53b5c897416d1c2` |
| `/notices/2210003`       | `849aae5dbbe165091acf732fb7c5ebb650b4499193529e1f062c9392385dd682` |
| `/notices/2210013`       | `f09ad5f36fbc8ac9aafc230212e0349baedf6ec6aaaf30f09e63ee6be81d71bb` |
| `/notices/2210001`       | `f6c4a462573cf08154013c9055f232a4fafdf74c0fbefc8c5445e66ecd46db2c` |
| `/notices/2210002`       | `9ffbbd01cd23414a9a98e0f480a7ffce5e4e69dd943fc7fc2452d1ef686e06c3` |
| `/notices/2210002?rev=1` | `edada7d28a27309f5ee5d2a14a493dedfad196c135a1e5ab42c871cecc60a024` |
| `/notices/changes`       | `33b1c9202d6887a26887f2896d6a3aadea3a0ccd3078f8841af7fd3d63bd4701` |
| `/notices?limit=10`      | `fb4dd07c281c31a51181f3792b800828ff12019b45a0b016cb81bb6f795ac5ab` |
| `/discussions`           | `a61ef40a73eee704c2c43ffdb94ca8ca084caa3758f89892a319cf2e296ffdca` |
| `/`                      | `5aef4b27ed4f298071647151c38e67715e47d801b4e5fb4029e07a7df25bcc15` |
