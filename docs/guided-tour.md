# A guided tour for everyone

The [interactive tour](../src/tour.js) answers three questions without asking a visitor to play sound or change shared work: *Where am I? What can I do here? What happens when I act?* It serves the person on each screen; the [stage runbook](builder-day-runbook.md) serves the presenter.

Choose **Take a tour** or **Skip tour** on a first visit. The app remains usable without choosing either. After opening or skipping, **Tour** replays the guide at any time. This preference is local to each route in the browser; if storage is unavailable, the guide still works. **Back**, **Next**, **Finish tour**, **Exit tour**, and Escape work with a keyboard. Closing returns focus to the launcher. Each step gives its number, names the control, and outlines it where available. You can finish with the sound off, without clicking the control being explained.

| Start here | What the guide explains | Try this afterward |
| --- | --- | --- |
| Live jam · `/` | The 16 numbered pads, ownership and mute labels, and how to start sound on this device. The second step depends on whether the visitor owns a pad, the room is full, or the connection is offline. | Choose an open pad; if you own one, find **Change sound** and **Mute**. Spectators can watch without claiming. **Try the demo** opens a local arrangement if the room is unavailable. |
| Arrangement desk · `/demo/` | A movement contains bars, and a pattern can appear in more than one bar. Editing a pattern affects every clip linked to it. The guide also introduces the example's cast. | In **First Four**, choose **Pulse → Kick → bar 1**, toggle step 2, then **Undo**. Starting the tour does not discard a draft or start or stop playback. |
| Cast member · same local demo | The sticky **Demo user** picker lists the current example's people and parts. The guide follows the selected role. | In **First Four**, choose Ada to assign a part, Mira to inspect one Keys note, Theo to inspect the Kick track, or Jo to follow the score without an edit prompt. **Compare bars** auditions a suggestion; only **Apply suggestion** changes that rehearsal. |
| Saved studio · `/demo/?project=…` | Once access loads, viewers learn to inspect and play, editors learn to save explicitly, and owners learn to grant access before sharing the URL. Loading or denied links get different guidance. | Locate the current role in **Projects & collaboration**. If access fails, check the link and browser identity with the owner or open the public demo. A project link does not give access by itself. |
| Session guest · `/join/` | Read the project title, explicitly choose **Join as listener**, then refresh the list of admitted people. Disabled builds, expired invites, and missing membership get different guidance. | Read the title and exit the tour without joining. Once admitted, refresh the roster; that does not admit the person a second time. |
| Stage sheet · `/builder-day/` | **Soundcheck**, the 90-second script, and the four participant cards. “Conductor” is a performance cue, not a permission. | Choose a card or print the sheet. Witness can follow names and mute labels without hearing the loop. The guide stays off the printed sheet. |

## What switching people means

The [cast picker](../src/demo-cast.js) is a rehearsal tool in the **local demo only**. Switching people preserves that example's rehearsal score, stops local playback, and opens the selected person's controls. The listener can inspect and compare without applying an edit; a musician can apply a suggestion only within their assigned part. Select **Arrangement desk** to return to the separate pattern editor. The picker neither signs the visitor in as another person nor grants membership in a saved project.

Read the [example personas](demo-proto-personas.md) for their musical goals and the [shared-session journey](demo-session-journeys.md) for the proposed transition from this single-browser rehearsal to people joining on their own devices. On enabled builds, the real owner and guest guides cover creating a session and joining by QR or the identical link. Their shared path stops at the roster; note and instrument assignments remain local to the cast rehearsal.

## Keep the tour accurate as features land

When a control, entry route, or permission changes, update its step in the [guide](../src/tour.js) and the matching row above with the same change. Test the guide from the affected user's perspective. Use the visible control label and describe the effect before asking a learner to act.

For verification, start from a direct link, skip and reopen, navigate forward and back, finish, then exit early with Escape. Repeat the affected role at phone width with sound off and a keyboard. Opening and advancing the guide must preserve the score, room ownership, draft, project revision, and transport. A change of example *person* deliberately stops local audio; a change of tutorial *step* does not. Check screen-reader output and zoom with a person using those settings before counting their experience as verified.
