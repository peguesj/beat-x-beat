# Event admission and proof contract

Context: `event-after-host-signal`

- Human host-open and cutover grant: Jeremiah, 2026-12-10.
- Official page evidence: NYC doors open; application build start reported directly by Jeremiah.
- GitHub repository: `peguesj/beat-x-beat`.
- Supabase project: `gvogxbdttzfeqmmwumva` (`beat-x-beat`).
- Supabase organization: `jmwznujioopglvqrgqjd`.
- Event root: `/Volumes/Untitled 2/Developer/beat-x-beat`.
- Event rig: `beat-x-beat`.
- Immutable T0: `2026-12-10T17:45:00-05:00`.
- Immutable deadline: `2026-12-10T19:15:00-05:00`.
- Source for both service checks: the [first event commit, `ee4daaf`](https://github.com/peguesj/beat-x-beat/commit/ee4daaf3b31f54c6395d6e316b46e34761b59bd7), which includes the original idea, live room and database migrations.

Organizer minimum: one genuinely used qualifying Supabase service. Fullsend practice readiness minimum: two. This event build voluntarily carries two independent service contracts.

## Service 1 — Database

- Trigger: an authenticated participant claims an unowned step or edits their owned step.
- Supabase-owned effect/enforcement: Postgres atomically assigns at most one step per user and RLS permits subsequent edits only by that step's owner.
- Visible outcome: the claimed step displays the participant color/sound and becomes editable for that participant.
- Negative exercise: a second user attempts to edit the first user's step, and one user attempts to claim a second step.
- Expected denial/unchanged result: both operations are rejected; the original step and ownership remain unchanged.
- Proof state: passed on hosted project. Two anonymous identities authenticated; owner claim/update succeeded; a cross-user update returned no row; a second claim was rejected; final owner and sound remained unchanged.

## Service 2 — Realtime

- Trigger: a participant changes their owned step while another browser is subscribed to the room.
- Supabase-owned delivery: Realtime broadcasts the committed Postgres row change to the other subscribed client.
- Visible outcome: the second browser updates the sequencer before the next loop without reload and hears the changed pattern.
- Negative exercise: subscribe a client to a different room, then change the event room.
- Expected denial/unchanged result: the different-room client receives no matching update and its pattern remains unchanged.
- Proof state: passed on hosted project. A checker reached `SUBSCRIBED`, received the real-room insert, and a different-room subscription stayed silent during a real-room change.

