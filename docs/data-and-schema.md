# Beat by Beat: what is seeded, saved and shared

For the proposed shared demo, start with **First Four**. Ada owns the project. Mira, Theo and Jo join the same gathering, then follow different paths through **Pulse, bar 1**. The [seed catalog](seed-catalog.md) shows what is actually in that score and its local role rehearsal. The [four proto-personas](demo-proto-personas.md) explain why those parts matter; the [journey map](demo-session-journeys.md) traces the handoff from Ada's screen to the three guests.

| Question | Where the answer lives |
| --- | --- |
| What music do we start with? | Three [arrangement templates](../src/arrangement.js), each copied into the tab. The [rehearsal](../src/ensemble.js) adds four fictional people, Keys and Bass to a copy of the opening bar. Opening a template creates no database records. |
| Who owns the composition? | In the [studio schema](../supabase/migrations/20261210233000_arrangement_studio.sql), `projects` holds the owner, title, tempo and saved revision; `project_members` governs access as owner, editor or viewer. Optional `profiles` belong to authenticated users. A guest's session display name doesn't require a profile. |
| What does saving a score write? | A project's ordered `movements`, `tracks` and `patterns`; zero-based `pattern_steps`; and `clips` linking one movement, track and pattern for one or more bars. IDs inside a score are scoped to the project. A pattern may sound many times. |
| Who owns beat 5 in the original public jam? | [`beat_rooms` and `beat_steps`](../supabase/migrations/20261210224500_beat_by_beat.sql). Visible beat 5 is stored as index 4. A room can have 16 occupied pads; one identity can own at most one. This is independent of being assigned a pitched note or an instrument in rehearsal. |
| Who contributed to a capture? | The studio capture operation reuses one `collab_sessions` row per project/room and accumulates `session_members` for active-beat contributors and the caller. These are historical contributors, not a pre-jam guest list or a count of connected devices. |
| Who was actually admitted to this gathering? | The [guided-session migration](../supabase/migrations/20261210235500_guided_jam_sessions.sql) adds `jam_sessions`, `jam_session_members` and at most one current invitation per open session in `studio_private.jam_session_invites`. Membership means “joined”; it does not establish current presence, audio readiness or a musical assignment. |

## The invitation handoff

The event database received [migration `20261210235500`](../supabase/migrations/20261210235500_guided_jam_sessions.sql) on December 10. The post-migration check confirmed all three protected tables, seven admission functions and both roster policies. Deployment ran the [hosted admission checks](../ops/admission/hosted-proof.sql) with four temporary identities and verified that all four were removed afterward. A separate [public browser check](../evidence/production/a6a14a1.md) verified listener admission, private-score denial and closure of an invitation; its three test identities and app data were also removed.

The [host controls](../src/session-host.js) and [guest entry](../src/session-join.js) use this contract on builds with invitations enabled. The QR and **Copy join link** encode the **same URL**. A saved-project URL, public room code or display name cannot substitute for the invitation.

| Person and moment | Call | Result the UI can rely on |
| --- | --- | --- |
| Ada chooses and names her First Four copy | Existing `create_studio_project(p_document)` | A saved project and its owner. Keep this ID when advancing the guide. The existing save-as-new RPC creates a fresh project each time; do not retry it blindly after an ambiguous network failure. |
| Ada confirms **Start session** on that project | `open_jam_session(p_project_id, p_display_name) → uuid` | Owner only. Ada is the first member. At most one open session per project; repeating the call for an open session returns the same ID. Closing it allows a later, separate gathering. |
| Ada chooses **Invite people** | `issue_jam_invite(p_session_id) → uuid` | The lead receives a new two-hour bearer token. Render a QR locally and offer a copyable link on the same screen. Guest route: `/join/#invite=<token>`. Keep and redisplay this result in the current tab; issue again only to deliberately replace a lost/expired link. Reissuing invalidates the previous QR for everyone. |
| Mira scans; Theo or Jo opens the link directly | `preview_jam_invite(p_token) → text` | Establish the browser identity (anonymous sign-in suffices), then display the project title. Preview neither joins the guest nor reveals a roster or score. Ask for a display name and an explicit **Join as listener**. No camera permission is needed by the join page. |
| Guest chooses **Join** | `join_jam_session(p_token, p_display_name) → uuid` | Returns the session ID, rechecking validity. Names are trimmed, 1–24 characters. Repeated joins by the same identity keep the first name and create no extra row. An invite is reusable by multiple people; membership never follows a mere display-name match. |
| Guest refreshes; Ada checks arrivals | Read the joined `jam_sessions` row and its `jam_session_members` roster | A returning identity can read its own session independently of the invite. Keep the returned ID and preview title for the resume view, clear the token from the address bar after acceptance, and re-fetch the roster. Guests without separate studio access cannot refresh the project title from its private row. No Realtime roster delivery or presence is asserted here. |
| Ada ends the gathering | `end_jam_session(p_session_id)` | Lead only. Closing twice is safe. All prior links stop admitting people. Past members may read the ended roster. Studio permissions, captured snapshots and the public jam are unchanged. |

Store only the token digest server-side; the raw token belongs in the invitation the lead shares. Unknown, rotated, expired and closed invitations give guests the same unavailable result. Offer a fresh link from the lead. A person with an existing studio editor grant still cannot host somebody else's project or see its private session roster without joining.

## Where the journeys meet

```mermaid
flowchart LR
    A["Ada saves First Four"] --> B["Open session"]
    B --> C["One invitation: QR or link"]
    C --> D["Preview title, then join as listener"]
    D --> M["Mira: one Keys note"]
    D --> T["Theo: Kick track"]
    D --> J["Jo: listen or follow visually"]
    M --> E["Pulse, bar 1: Jo identifies both edits"]
    T --> E
    J --> E
```

**Current boundary:** the database reaches the roster. The [local rehearsal](../src/ensemble.js) reaches Ada's assignment, Mira's C♯4 → D4, Theo's Kick step 5 → 6, and Jo's read-only view in one tab. It does not persist or transmit those musical actions. The [shared editing design](musical-control.md#bringing-this-to-saved-projects) needs durable note occurrence IDs, nonoverlapping scoped grants, a checked write and a second client observing the accepted revision. Never give a guest project-wide editor rights to simulate owning one note.

Saved projects can be renamed and edited. The current project row has no template key or template version. When connecting the rehearsal to real sessions, initialize the actual playable bar explicitly; inferring a cast or a Keys note from the project title would break as soon as Ada renames her copy.

**Verification:** run `node scripts/seed-catalog.mjs --check` for source parity, `npm test` for the player models, and `sh supabase/tests/run-local.sh` for database checks. The latter includes a [four-identity session exercise](../supabase/tests/guided_jam_sessions.sql) alongside score round trips and the original capture, permissions and revision checks. The older [hosted receipt](../evidence/hosted-studio.json) covers studio behavior only. The [frontend browser proof](../tests/session-browser.mjs) decodes QR pixels and checks the copied URL, explicit listener admission, closure and denied access in separate browser contexts with a fixture. Hosted admission, a physical-device scan on a reachable origin, and Jo observing a scoped musical write from another device require separate evidence.
