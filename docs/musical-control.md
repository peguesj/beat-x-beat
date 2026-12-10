# One note or one instrument

In the local **First Four → Pulse** rehearsal, Ada leads, Mira controls one Keys note, Theo controls Kick, and Jo listens. Ada assigns each musician’s part. Switching people lets you try their controls; it does not change a real account or saved project.

## Four ways to change one note

Each option below starts from the same bar in C major. In every case, the other Keys note (G4 on step 9) stays put.

| Suggestion | Before → after | What to listen for |
| --- | --- | --- |
| In key | C♯4 → D4 | Resolve into C major. An already-in-key note gets a neighboring scale tone. The key stays fixed; section or project-wide modulation is not implemented. |
| Pitch | C♯4 → C♯5 | One octave higher. The note still falls outside C major. |
| Exact location | Pulse, bar 1, step 1 → step 2 | Hear the same note one sixteenth later: beat 1, subdivision 2 of 4. |
| Instrument | Keys → Bass | The same C♯4 sounds on Bass at step 1. Drum hits offer drum voices and timing, without pitch or key suggestions. |

Suggestions are generated from the current bar. **Compare bars** auditions a temporary version; **Apply suggestion** changes the rehearsal. There is no saved proposal. A future shared version could let Mira send Ada a suggestion to accept or decline.

![First Four as Mira. The selected Keys note is C♯4 on step 1. The four choices below it are D4 in key, C♯5 in pitch, step 2 in time, or Bass as the instrument.](../evidence/ui/role-rehearsal.png)

## Who can change what?

Mira keeps the same note when it moves. Theo can edit any Kick hit but cannot move it off his instrument. Jo can audition without editing. An unassigned musician cannot edit; an unassigned instrument can receive Mira’s note at a free step.

Ada can release or replace an assignment. Grants cannot overlap on one note, one lane, or a note inside another musician’s lane. Give Bass to Theo: Mira can compare Keys → Bass, but even Ada must resolve the two grants before applying that move. An occupied destination also blocks a move.

## Bringing this to saved projects

The [current studio migration](../supabase/migrations/20261210233000_arrangement_studio.sql) lets owners and editors replace the whole score and capture jams. Patterns can repeat across bars and clips. To support scoped musicians:

1. Give each occurrence a stable ID and an address: movement, clip, bar within the clip, track and subdivision. Store changes against that occurrence. Editing Pulse must leave Pocket and other repeats unchanged. Reconcile rows on save so an ordinary save preserves grants and duplicating music does not copy them.
2. Use the project owner as leader. Give scoped musicians a narrow edit operation, without editor-level save or capture. On the server, check membership, both endpoints, grants, collisions and revision in one transaction. Revocation or reassignment must block an old preview even if the tab missed the update.
3. Send accepted revisions to other members. Undo should reverse one edit against the **current** note, rights and revision. If someone changed the note or filled its old step, report a conflict instead of restoring an old score.

The [model](../src/ensemble.js) and [tests](../tests/ensemble.test.js) cover the local rehearsal. Shared delivery still needs two authenticated clients showing the allowed change arrives, revoked edits fail, and repeats stay intact. See the [feature map](feature-map.md) and [session journeys](demo-session-journeys.md).
