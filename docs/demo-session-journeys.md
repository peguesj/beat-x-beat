# From one lead to a shared first bar

**Demo journey design · December 10, 2026.** Ada wants to start a piece before the group arrives; Mira, Theo and Jo want to join it without learning the whole studio. The demo succeeds when Jo, who has no editing part, can identify a change Mira or Theo made on another device. A QR scan or four names on a screen alone does not prove that.

Use **First Four → Pulse → bar 1** throughout. The [four proto-personas](demo-proto-personas.md) use the [local rehearsal cast](../src/ensemble.js). Its Keys, Bass and assigned parts are a one-bar rehearsal layer over the [authored drum arrangement](../src/arrangement.js); they are not people signed into a saved project. The journey below is the **intended shared experience**, not a claim that it is available on the hosted site.

## The main journey

| Stage | What the person does and sees | What tells us the step worked |
| --- | --- | --- |
| 1. Start the project | Ada chooses **First Four**, names her copy **First Four rehearsal**, and reviews its 112 BPM before saving. The guide explains that a project holds the music and a session is one gathering around it. | Ada can reopen the same saved project as its owner. Opening a seed or advancing the guide alone creates nothing. |
| 2. Make a session | From that project, Ada chooses **Start a session**. The guide shows the project title, who can join, and that new arrivals start as listeners. Ada confirms once and sees the session is open. | One open session belongs to the intended project. Retrying the same confirmation should return Ada to that gathering, not another one. |
| 3. Invite the group | Ada shows the QR on the projector or tablet. Beside it are **Copy join link** and a link she can open on the same device. Mira scans on her phone; Theo opens the copied link on his tablet; Jo opens it on a laptop. | Both ways of opening the invite resolve to the same session. Each person sees the project title before deciding to join the gathering. No private score or editing rights are granted just by opening a link. |
| 4. Meet in one room | Each person chooses **Join** and gets a clear result. Ada sees the arrivals. Everyone sees which piece and part of the music are in focus; Jo can deliberately stay a listener. | The same browser can refresh and rejoin once without creating a duplicate person. Each accepted join appears under the same session, without creating permanent project editor/viewer grants. |
| 5. Take different parts | Ada assigns Mira **Keys · step 1** and Theo **Kick**. They see their own controls; Jo follows the bar visually. Mira previews and applies one change, then Theo does the same to his own part. | Previewing changes nothing shared. After each apply, a different browser sees the committed change. An attempted edit outside the actor’s assignment leaves the score unchanged. |
| 6. Hear or see the result | Everyone returns to **Pulse · bar 1**. Jo names what changed; Ada can stop local playback and close the session. | On Jo’s screen the Keys pitch and Kick position match the accepted edits without a refresh. Closing stops further joins or session edits; Ada can still find her project. Confirming that a session ended does not establish that new rehearsal material was saved into the arrangement. |

**Expected, untested experience:** Ada at setup → invite → first arrival → shared result: `0 → −1 → +1 → +2` (−2 blocked, +2 delighted). The difficult moment is handing the room to the first guest: the useful feedback is *“Mira joined First Four rehearsal”*, not *“link copied.”* In rehearsal, record elapsed time from Ada’s first action to the first accepted join, wrong-room joins, and whether Jo can describe the first edit without coaching. No baseline has been measured.

## The paths that belong to each person

| Person | Private decision or action | Where the path rejoins the others |
| --- | --- | --- |
| **Ada · lead** | Starts the session and presents its QR. Leaves Jo unassigned by choice. Assigns two nonoverlapping parts; if another player already holds a part, releases or changes the old assignment deliberately. Only Ada manages the gathering in this scenario. | Hands the first musical decision to Mira, checks Jo’s readback after Theo’s turn, then ends the gathering. |
| **Mira · one note** | Follows her assignment to **Keys · step 1 · C♯4**. Tries the in-key suggestion **D4** locally, compares it with the original, then applies it. Other Keys notes are outside her part. | Jo sees that *one pitch* changed. Mira can verify the same note after returning to the bar. |
| **Theo · one instrument** | Opens **Kick** and moves its second hit from **step 5 to step 6**, leaving the remaining hits in place. He can work on other Kick hits, but cannot change Mira’s Keys note or assign himself another instrument. | Jo sees the second kick arrive one subdivision later; the Keys change is still present. Ada can point out that both decisions are in the same bar. |
| **Jo · listener/witness** | Joins from a link, inspects the bar without claiming a part, and chooses whether to start audio on this device. Can follow labeled changes with sound off. | Reports “Keys changed to D4; the second kick moved to step 6.” This is one person observing another person’s work, not Ada switching example identities in one tab. |

**After the demo:** A project editor may reopen a separately granted project URL, change an arrangement, and explicitly save its revision. A project viewer can inspect and play. Neither grant is implied by being Mira, Theo or Jo. If an editor’s save is stale, the current studio keeps the draft in the tab so it can be forked or reapplied. In the [public jam](../src/main.js), one authenticated person can claim one of 16 pads; that pad is a different control from a pitched note or a whole instrument in this journey.

## Devices and recovery

All four paths should work on all three form factors. These examples change the layout, not the permission model. Keep an accessible session title, part label and status text wherever the layout moves them.

| Device | What to rehearse |
| --- | --- |
| Phone · 390 px, also check 320 px | Ada can finish setup and share a link from a single column. A guest can open the link without a camera, see their part first, and reach preview/apply without sideways page scrolling. No camera permission should be required by the web app. |
| Tablet · 768 px, portrait and landscape | Ada can pass the tablet briefly to show the QR, then return to the roster without losing her place. Theo can inspect and edit Kick by touch in either orientation; rotating does not change identity or restart the session. |
| Desktop · 1366 px | A projector can show the QR and the human-readable session name from a distance. A keyboard user can copy the link, join, inspect a part, and leave; the playhead never steals focus. Use one audible device when the group is in the same room. |

If a scan fails or everyone is using the same screen, use the identical join URL. If the invitation is unavailable, say so without revealing whether it expired, was replaced, or belongs to an ended session. Offer to contact the lead for a fresh link. A member who already joined can separately see that their session has ended. If the lead loses connectivity during creation, confirm whether a session was created before offering another create action. If a participant loses their connection or their assignment changes between preview and apply, preserve that distinction, reload the current part, and ask them to preview again. A returning anonymous browser normally retains its identity; a different browser or cleared profile may need to rejoin and be reassigned. A local offline rehearsal must be labeled as local.

## What can be demonstrated today

- **Saved project:** the [studio](../src/studio.js) saves a copy, shows its revision and lets the owner grant editor/viewer access by user ID. A project URL is not a session invitation.
- **Public room:** the [stage runbook](builder-day-runbook.md) gives a concrete two-player demo with Downbeat, Backbeat and a Witness. The projector can see a remote mute without a refresh. Each device starts its own transport; do not promise synchronized playback clocks.
- **Local role rehearsal:** [the ensemble model](../src/ensemble.js) defines the four example people and scoped suggestions. A local cast switch demonstrates the four perspectives; it cannot prove independent joins, server-side assignment checks, or another device receiving an edit.
- **Capture and proof:** [the arrangement migration](../supabase/migrations/20261210233000_arrangement_studio.sql) records a project/room pair and the contributing identities when a jam is captured. Those rows are capture history, not a roster of people currently present. The [hosted receipt](../evidence/hosted-studio.json) covers project access, revisions and capture. The [browser regression](../tests/studio-browser.mjs) exercises the existing studio at desktop and phone widths. Neither is an end-to-end QR, tablet or scoped collaboration test.
- **Guided session data:** the [new invitation contract](data-and-schema.md#the-invitation-handoff) and [four-identity database exercise](../supabase/tests/guided_jam_sessions.sql) cover opening, previewing, joining, and closing locally. Admitted guests start as listeners. The opt-in [owner setup](../src/session-host.js) and [guest entry](../src/session-join.js) cover stages 1–4 through a manually refreshed roster. The [tablet/phone browser check](../tests/session-browser.mjs) uses a fixture; it is not a hosted or physical-camera receipt. Networked musical assignments in stages 5–6 remain integration work.

For shared-demo acceptance, run stages 1–6 with independent browser identities on phone, tablet and desktop. Record the project/session identifiers, the selected part and before/after note values, and a remote observation for each committed change. Also try an expired invite, a repeat join, an out-of-scope edit and an attendee arriving after close. A server receipt, a working local rehearsal and a human successfully joining are three separate pieces of evidence.
