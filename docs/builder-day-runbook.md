# Beat by Beat · Builder Day runbook

[Open the printable stage sheet](../builder-day/index.html). Open the deployed site at `/` for the live jam, `/demo/` for the arrangement studio, and `/builder-day/` for the stage sheet. Verify the deployed URL before sharing it; a route returning HTML is insufficient—check its title and controls.

**Clock:** December 10, 2026, 17:45–19:15 America/New_York (EST). The deadline does not move for setup delays. The [organizer receipt](../evidence/contest/nyc-builder-day-2026-12-10.md) verifies submission and NYC listing at 18:24–18:25 EST; it does not establish rank, votes, finalist status or an award. A fresh human two-device rehearsal remains a separate evidence gate.

## Assign the room

| Card | Device | Task and visible cue |
| --- | --- | --- |
| Conductor | Projector browser with sound | Open the live jam, wait for LIVE, start playback on this device only, narrate, then stop before playing the studio. |
| Downbeat | Separate browser profile or phone | Claim open pad **01** as “Kick” and leave its kick audible. If taken, use the first available open pad and call out its number. |
| Backbeat | Second participant’s separate browser profile or phone | Claim open pad **05** as “Snare”. Use Change sound until its label reads SNARE, then mute and unmute on cue. If taken, choose another open pad. |
| Witness | Projector or separate muted device | Watch for the same two names and the snare mute on the projector without refreshing. Note what actually changed and whether people heard it. |

## Before the pitch

1. Confirm two independent participant sessions and an open pad for each. Existing owners can reuse their own pads. Do not erase the public room to stage a demonstration.
2. Put `/` on the projector and open `/demo/` in a second tab. Select **First Four** and start paused. Confirm sound on the projector only; Web Audio needs a user gesture. Each device has its own transport.
3. Let participants practice finding a beat and the owner controls. Test keyboard navigation to pads, claim, submit, dismiss and play. The playhead should not interrupt focus. Offer spoken pad numbers and visible state changes for anyone who cannot hear the loop.
4. Record the rehearsal time, source revision, route, roles filled, observed changes, and any failures. No names or credentials are needed. Two browsers operated by one person are a technical check, not a human rehearsal.

## The 90-second pitch

| Clock | Say | Do / watch |
| --- | --- | --- |
| 0–15 s | “One loop, sixteen places. Each person gets one musical decision.” | Conductor starts the live jam. Point out the open pads and claim count. |
| 15–35 s | “Give us the downbeat. Now put a snare against it.” | Downbeat claims 01; Backbeat claims 05 and selects snare. Witness confirms both names appear on the projector without refresh. |
| 35–55 s | “Take the snare out for one turn. Hear the space? Bring it back.” | Backbeat mutes, then unmutes. Point to the owner's sound label and the other screen. Explain that Postgres stores ownership and Realtime delivers changes. |
| 55–80 s | “What if that loop were the first bar of a whole piece?” | Stop live playback. Open the local studio demo, play First Four, and watch Pulse grow into Full band. Mute the hat to change the arrangement. Explicitly identify the seed as authored example material. |
| 80–90 s | “We started with one person's beat and ended with a piece we can arrange.” | Stop playback. Show the four movements and distinguish shared live edits from the demo's local edits. |

## Optional cast rehearsal

After the timed script, use **First Four → Demo user → Mira** to show how one person can change a piece. Compare her opening Keys note with **D4** in C major or move it one sixteenth later. Ask the witness to read the before/after labels before choosing **Apply suggestion**. Switch to **Jo** to hear the accepted edit as a listener, or to **Ada** to give Mira the whole Keys instrument. Use **Arrangement desk** to return to the original score. This is one browser rehearsing several parts; use independent devices for the live-room proof. [Feature map](feature-map.md) · [Musical examples](musical-control.md).

## Qualification and handoff

The [original admission record](admission.md) reports hosted evidence for two distinct contracts: Postgres accepted an owner edit, blocked a second claim and left the row unchanged on a foreign update; Realtime delivered the event-room insert to a subscriber while a different-room subscription stayed quiet. These are historical service checks. Neither screenshots, a LIVE badge, nor the local seed establishes fresh cross-device delivery or human acceptance. The organizer minimum recorded there is one qualifying service; the project targets two.

The Builder Day handoff has verified the **public deployment**, [public source](https://github.com/peguesj/beat-x-beat), deployed rehearsal revision `d583f38`, Supabase project association (`gvogxbdttzfeqmmwumva`), and the official submission/listing receipt. The production and contest records are [versioned evidence](../evidence/production/d583f38.md) rather than claims inferred from a badge. Still record the live two-device edit and human response as pass/fail/pending with timestamp and evidence. A saved project link is not an invitation, and the locally tested session/QR contract is not a verified production join.

**Recovery:** If the room is offline, check connectivity and reload once; if delivery stays stale, mark the live proof incomplete. Use the labeled local demo to continue the musical story. If sound is silent, start transport on the projector, check output and mute state, and show the visible labels. If all pads are taken, ask an existing owner to demonstrate an edit rather than removing someone else's contribution.
