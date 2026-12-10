# Builder Day role board

The public jam at `/` opens its four-role board on December 10, 2026 in New York. On other days it remains accessible from **Demo roles**. Each QR opens the corresponding public card on `https://bxb.lgtm.build/?stage=`: `conductor`, `downbeat`, `backbeat`, or `witness`. Following a link reads availability; only an explicit claim reserves a place. A claimed role records ownership, not current attendance.

| Role | What the audience can observe |
| --- | --- |
| Conductor | The projector runs the loop while the players' names appear on the board. |
| Downbeat | The owner of pad 01 supplies the pulse. |
| Backbeat | Muting pad 05 for a turn drops out the snare; unmuting brings it back. |
| Witness | Someone on a different, silent device can call out the mute change without refreshing. |

The role cards use the journey guide's person → action → observable result structure. They use the four actual stage jobs from the [runbook](../../../docs/builder-day-runbook.md). The seeded personas and private session invitations are different experiences.

**Candidate checks:** [Browser exercise](../../../tests/builder-roles-browser.mjs) with independent Chromium contexts and a controlled Supabase fixture: first visit, keyboard dismissal/reopen, all four QR destinations, 320 px reflow, existing pad ownership, a new Backbeat claim and Snare, a competing claim, remote updates, Witness reservation, offline state and next-day deep links. All four displayed QR images decoded to the intended public HTTPS URLs. [Adapter tests](../../../tests/stage-claims.test.js) cover fixed role slots, duplicate claims and a sound update that fails after the claim succeeds.

Screenshots: [desktop board](stage-desktop.png), [320 px board](stage-phone-roster.png), [320 px role claim](stage-phone.png). These are controlled fixtures. They do not record production claims, a physical phone scan, or human rehearsal.
