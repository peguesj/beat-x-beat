# Beat by Beat · First pressing
Design edition **4f1de2be808b**, December 10, 2026. [Open the complete atlas](../../public/design-atlas/index.html). Download the HTML and open it locally to use it offline. An ordinary web host may also serve the same file without a build. The branch does not change any application entry point.

The workbench contains **93 screen states in 279 independently laid-out phone (390 × 844), tablet (820 × 1180) and web (1440 × 900) compositions**. Eight storyboards include 50 main frames, 60 alternate frames and 40 branches. All states appear in a storyboard. Twenty-three role fixtures and eight UI component sheets (32 variants) are included. Click **Play the storyboard**, pick a persona on the cover, or browse a named state in **Screens**. The browser’s Back button restores the prior frame. A canvas control simulates an outcome; no click writes to a product, starts audio or claims a part.

| Design family | States | Design question |
|---|---:|---|
| Live room | 9 | Which numbered beat is free or mine? What can I do without sound? |
| Stage & guide | 24 | Is this a performance cue, a role reservation or an actual pad? |
| Arrangement desk | 7 | Which movement, bar and linked pattern will change? |
| Role rehearsal | 11 | Do I own this note or the instrument, and is this a preview? |
| Saved projects | 18 | Who can save, capture or grant access; what happens to a stale draft? |
| Shared session | 24 | Has a guest seen the invite, joined or received a part? Did another device observe a change? |

## Art direction and provenance
A printed 12-inch sleeve introduces the ensemble; a numbered score strip orders each journey. Headlines cue the next action; small monospaced labels locate the beat, bar and scope. Acid lime marks focus and active choices, and written labels carry the same meaning. Phone frames put the current action and local outcome together; tablets pair the active part with context; widescreen boards expose ledger, inspector or second score lane. The original vector sleeve and four synthetic persona illustrations are in [sleeve.js](../../public/design-atlas/sleeve.js). Fonts use local system fallbacks; no runtime dependency or third-party art was added.

The [proto-personas](../../docs/demo-proto-personas.md), [shared journey](../../docs/demo-session-journeys.md), [seed catalog](../../docs/seed-catalog.md), [musical controls](../../docs/musical-control.md) and [stage runbook](../../docs/builder-day-runbook.md) supplied the content. First Four is the recurring example; Switchback and Relay have their own score designs. Persona quotes and settings are working hypotheses. Screen sources are linked by revision in the inspector.

Three prior local references shaped the viewer: Lily’s `lily-ai-phx/atlas/atlas.manifest.json` separates fixture, state, device and acceptance; Vyynl’s `docs/design-system/v3-bundle/Vyynl Storyboard v3.html` follows one transaction across role handoffs; SELL’s `apps/atlas` supplies the five-workspace interaction and export contract. Their sample people, services, branded assets and production authority are not part of this product.

## What the evidence establishes
- [Mounted browser checks](checks.json) bind 13 passing checks to the exact standalone checksum. A fresh moved copy was opened in offline Chrome. The checks cover shell sizes, keyboard actions, expanded focus return, SVG and JSON downloads, exact-context links, branch recovery and terminality, and restricted visual/reading/export surfaces.
- [Catalog and geometry checks](catalog-check.json) cover all 279 designs, 669 rendered hotspot occurrences, the branch graph, fixture rules, and component variants. [Desktop](screenshots/cover-desktop.jpg), [phone](screenshots/screen-phone.jpg), [tablet](screenshots/screen-tablet.jpg) and [storyboard](screenshots/storyboard-desktop.jpg) screenshots are browser emulation. [Parity record](parity.json) separates verified subsets from open acceptance.
- **69 existing-flow designs** are mapped to code; layouts are proposed visual treatments. **16 gated designs** depict the private invitation/listener candidate at `72a9474`; **8 proposed designs** depict networked musical assignments and scoped edits without claiming implementation. A public role QR selects a stage cue. It is not a private join credential. Public role selection at `17f8e04` has an independently supplied Chrome receipt; the matched comparison includes a redacted screenshot, not a real-device or human rehearsal.
- Responsive and keyboard checks do not establish screen-reader, physical-device or musician usability. Editable SVG exports preserve text and fundamental shapes; the HTML rendering is the reference for complex CSS details. Project-owner visual approval, media/audio behavior and deployment of this design atlas are separate.
- Custody: `codex/bxb-design-atlas`, base `41843b54fbb804092255480bc49ccd73b3d762a1`. Only `public/design-atlas/` and `evidence/design-atlas/` are owned. The canonical main chat acknowledged poll inheritance; release, production, publishing and wiki integration remain with their owners.

## Rebuild locally
Run `node evidence/design-atlas/build.mjs` from the repo. For verification, provide an existing Playwright installation through `PLAYWRIGHT_MODULE` if it is not resolvable, and use Chrome (or set `CHROME_CHANNEL`). Run `node evidence/design-atlas/catalog-check.mjs` and `node evidence/design-atlas/verify.mjs`. These checks require no backend, cloud credentials, runtime server or live room. The edition is the source-derived content identity; deep links from a different edition are rejected explicitly.
