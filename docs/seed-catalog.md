# What’s in the Beat by Beat seeds?

**Start the lead’s demo with First Four.** A single kick opens Pulse; one new instrument enters in each of the next three bars. A newcomer can follow the change with sound off. Use Switchback to explain a pattern repeating across bars and Relay to explain turn-taking: its Open bar is intentionally silent.

There are two kinds of example data in [/demo/](../demo/index.html). The **arrangement** is the whole piece. **Role rehearsal** takes only its opening bar, adds Keys and Bass, and supplies four fictional people. Selecting a cast member changes the local viewpoint. It does not create an account, admit a guest, grant project rights, or add pitched notes to the saved arrangement.

A **stored step** is one hit in a pattern definition, even for a pattern no clip uses. A **clip** places a pattern on a movement’s track and can repeat it across bars. **Hits per pass** counts each sounding track at each sixteenth-note position for one complete pass of the unedited arrangement. Two simultaneous instruments count as two hits. Rehearsal note events are counted separately.

<!-- seed-tables:start -->
### Arrangement totals

| Score | BPM | Movements | Bars | Tracks | Patterns stored | Patterns used | Stored steps | Clips | Hits per pass |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First Four | 112 | 4 | 4 | 4 | 6 | 4 | 24 | 10 | 32 |
| Switchback | 124 | 3 | 8 | 4 | 6 | 5 | 24 | 9 | 96 |
| Relay | 100 | 4 | 7 | 4 | 6 | 5 | 24 | 8 | 48 |

### What plays in each movement

Each named pattern repeats for the full movement unless a bar range is given. A dash means no clip on that track.

| Score | Movement | Bars | Kick | Snare | Hi-hat | Clap |
| --- | --- | --- | --- | --- | --- | --- |
| First Four | Pulse | 1 | Four on the floor | — | — | — |
| First Four | Pocket | 1 | Four on the floor | Backbeat | — | — |
| First Four | Lift | 1 | Four on the floor | Backbeat | Offbeat | — |
| First Four | Full band | 1 | Four on the floor | Backbeat | Offbeat | Handclaps |
| Switchback | Verse | 2 | Skipping kick | Backbeat | Offbeat | — |
| Switchback | Breakdown | 2 | — | Backbeat | Offbeat | — |
| Switchback | Return | 4 | Skipping kick | Backbeat | Driving hats | Handclaps |
| Relay | Call | 2 | Skipping kick | — | Offbeat | — |
| Relay | Response | 2 | — | Backbeat | — | Handclaps |
| Relay | Open bar | 1 | — | — | — | — |
| Relay | Together | 2 | Four on the floor | Backbeat | Offbeat | Handclaps |

### Pattern library

| ID | Pattern | Stored indices (0–15) | Visible steps (1–16) | Available in |
| --- | --- | --- | --- | --- |
| floor | Four on the floor | 0, 4, 8, 12 | 1, 5, 9, 13 | All |
| back | Backbeat | 4, 12 | 5, 13 | All |
| air | Offbeat | 2, 6, 10, 14 | 3, 7, 11, 15 | All |
| lift | Handclaps | 12, 15 | 13, 16 | All |
| skip | Skipping kick | 0, 3, 8, 10 | 1, 4, 9, 11 | All |
| rush | Driving hats | 0, 2, 4, 6, 8, 10, 12, 14 | 1, 3, 5, 7, 9, 11, 13, 15 | All |

### One-bar role rehearsal

| Score | Opening bar | Key | Tracks | Note events | Lead | One note | Instrument | Listener |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| First Four | Pulse | C major | 6 | 8 | Ada | Mira · Keys, step 1, C♯4 | Theo · Kick | Jo |
| Switchback | Verse | D minor | 6 | 14 | Ren | Bea · Keys, step 1, E♭4 | Kit · Kick | Sol |
| Relay | Call | G major | 6 | 12 | Imani | Paz · Keys, step 1, A♭4 | Jules · Kick | Lin |
<!-- seed-tables:end -->

The one-note musician starts on the first Keys note, one semitone above the tonic. It gives the musician something specific to audition and resolve. The instrument musician starts with all Kick notes in that bar. The lead can change these assignments; the listener can audition without applying an edit. These four viewpoints come from the [ensemble fixture](../src/ensemble.js). The [arrangement fixture](../src/arrangement.js) itself contains only title, BPM, movements, tracks, patterns and clips.

### What gets stored

| Source or action | Records and relationships |
| --- | --- |
| Open a local score | A fresh copy in this tab. All four drum tracks initially have mute and solo off. No SQL migration inserts the three scores, demo people, room claims or QR invitations. |
| Save as new project | Under the [studio migration](../supabase/migrations/20261210233000_arrangement_studio.sql), the project points to its authenticated owner; the owner gets one project membership. Each movement, track and pattern belongs to the project. A clip links all three within that project. Each pattern’s hit indices become `pattern_steps`. Saving the three unedited scores as three separate projects would produce 11 movements, 12 track rows, 18 pattern rows, 72 pattern-step rows and 27 clips. These are expected counts, not a census of a hosted database. |
| Pick a local rehearsal role | Four sample cast members, two starting assignments and six tracks per example. The named people, pitched notes and session counter belong to the rehearsal in memory. The private project roles in the studio migration are separately granted `owner`, `editor` and `viewer`. None of the twelve fictional people is a sign-in or a real membership. |
| Claim a public jam pad | Under the [live-room migration](../supabase/migrations/20261210224500_beat_by_beat.sql), the board presents 16 positions without pre-inserting 16 rows. A successful claim creates or finds the room by code and assigns one step to the authenticated user. That position’s index and owner are each unique within the room. One person cannot fill multiple positions. |
| Capture live jam | Under the studio migration, an owner or editor appends a one-bar snapshot of occupied **active** beats, grouped into patterns by sound. The capture creates or reuses the link from project to room in `collab_sessions`. It records the active contributors and caller in `session_members`. This capture record does not track who is online or authorize them to edit the project. |
| Hand out stage cards | Conductor, Downbeat, Backbeat and Witness are [operator directions](builder-day-runbook.md), independent of the rehearsal cast and project permissions. |
| Run verification | The [SQL test](../supabase/tests/arrangement_studio.sql) makes three synthetic auth identities and a tiny Proof score inside a rolled-back transaction. The [hosted receipt](../evidence/hosted-studio.json) records one First Four round trip, a two-client capture and exact cleanup of that run’s synthetic records. Neither supplies persistent demo people. |

### Reproduce the catalog

Run `node scripts/seed-catalog.mjs` for the current tables or `node scripts/seed-catalog.mjs --check` to check the printed tables against this page. The [catalog script](../scripts/seed-catalog.mjs) imports both example modules and uses the same playback evaluator as the studio. It has no network, database or package dependency.

The [playback tests](../tests/arrangement.test.js) check wraparound, mute/solo, silence and copy isolation. The [local SQL runner](../supabase/tests/run-local.sh) saves and reloads each score in a disposable PostgreSQL cluster. [Independent arrangement checks](rig-verification.md) provide the source hash and playback counts. None of these checks measures QR admission or a human rehearsal.
