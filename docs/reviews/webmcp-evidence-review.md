# WebMCP evidence and search contracts: independent delta review

On 2026-12-25, the user authorized a separate read-only reviewer, /root/independent_review. The reviewer accepted the following four design tasks against the exact two frontend Svelte files below. This records the review, not publication approval. See the [initial assessment](webmcp-client-review.md).

## Reviewed subjects

- Board (src/routes/notices/+page.svelte): raw d631ed9db385ad7cb96b71cb33bb374ce8f762c2a16b984993117a0e79d867e3, subject 6a1268790634ac9c84e17c1daa2239ab7575a3ae8a6b26af9986ff8d6e7219ff. Custom style f2587fdf9d395452e7b893af4fae0dcddf3d232cd4d3ec5531444d76429adadd and dynamic style 0240440f17fe781e3746291c1d54a82b5bc04a369623c372877d9aa4d3fc889f: accept. Search resets are explicit, preserve digest scope and reuse guarded form navigation. Mixed-result and pending-input coverage retained.
- Detail (src/routes/notices/[num]/+page.svelte): raw 3514632203c11051a9352e021c0be4f6d38d8edcb292e790ca7c04c81d458a4c, subject fda4b301b4979c749cddd73141fd3a16a4932579c9d40faaaa1e3d7c16cab06c. Custom style cf71defd16227196b5bbce28eed9e3e349660af38fe1ea6c7fb3f33a77567a5c and dynamic style d2c46c4eb463ac54643deb7f8047f3d14c3a8acbddeaee0f568873b5a0a98696: accept. Bounded comparison and citation data reuse existing page state; no new rendering, modal, keyboard or focus owners.

## Evidence and limitations

Both files are byte-identical after the script to frontend ea2228e. The reviewer confirmed corrected excerpt truncation and tool-specific continuation descriptions. The reviewer verified 240 PNG hashes and geometry across six responsive matrices, and sampled dark 390 and light 1440 board, dark 768 detail and light 390 comparison. No overflow or reported geometry issue. Local reports under frontend/test-results/gate (SHA256):

- webmcp-semantic mixed board: 2707cce5e27c3f70e8fa1dd71174eab9b39c3ec5fc949b1dc069b33e4a60f6bf
- open-layout detail 2210004: 61d2462756af8822ca0892900e367dbf7850c8ec1249262ced292c194e3bdcf9
- open-layout historical: 2f7d0a0026138741ac0542964bdf9753cde4a47026e2ac307224d5f077867ca3
- open-layout comparison: 14c6f71bd52cf2e0659cc0208470a6721ddc6e94d026e93374fe594e40b87710

The initial open-layout suite passed 161/162. The 820px dark pagination case failed during browser context teardown (missing screencast JPEG); it passed three isolated repetitions. This is not a waiver of the full commit gate, human approval or review of later runtime changes.
