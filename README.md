# Beat by Beat

[![Live site availability](https://img.shields.io/website?url=https%3A%2F%2Fbxb.lgtm.build%2F&label=live%20site)](https://bxb.lgtm.build/)
[![Plesk deployment receipts](https://img.shields.io/badge/deployment-Plesk-2266aa)](evidence/production/)
[![Latest commit on GitHub main](https://img.shields.io/github/last-commit/peguesj/beat-x-beat/main)](https://github.com/peguesj/beat-x-beat/commits/main/)

Everyone controls one beat. Together, you make the loop.

Original Builder Day idea: “One Beat Each: A live drum loop where every person controls exactly one beat and everyone hears the pattern change together.”

Beat by Beat turns a sequencer into a social instrument. A participant anonymously joins the public room, claims one of sixteen positions, and controls that beat's sound and mute state. Nobody can author the whole loop alone: Postgres owns the shared state and ownership rules, while Realtime delivers committed edits to the other subscribed clients.

- **Live application:** <https://bxb.lgtm.build/>
- **Arrangement studio:** <https://bxb.lgtm.build/demo/>
- **Personal rehearsal:** <https://bxb.lgtm.build/demo-me/>
- **Printable Builder Day stage sheet:** <https://bxb.lgtm.build/builder-day/>
- **Public source:** <https://github.com/peguesj/beat-x-beat>

Event project: `gvogxbdttzfeqmmwumva` (`jmwznujioopglvqrgqjd` is the owning organization ID)

The immutable competition clock began at **2026-12-10 17:45 America/New_York** and ends at **19:15 America/New_York**. Setup delay does not move either boundary.

## How the live room works

Supabase anonymous Auth gives each browser profile a participant identity. The `claim_beat_step` Postgres function atomically claims an open step, and the database's unique constraint prevents one identity from owning two steps in the same room. Row Level Security permits later edits only by the step owner. A Supabase Realtime subscription reloads the shared room after committed step changes. Playback is produced locally with Web Audio, so each device starts and stops its own transport; the service synchronizes the score, not a sample-accurate playback clock.

The public room exposes sixteen keyboard-accessible pads, four synthesized voices (kick, snare, hat, and clap), owner-only sound and mute controls, a claimed-beat counter, and visible live/subscription state. The responsive interface and arrangement studio were exercised at desktop and mobile sizes. The guided tours can be skipped or replayed, restore focus when closed, and describe important musical state in text for people who cannot rely on audio alone.


## Play and rehearse

- **[Arrangement studio](https://bxb.lgtm.build/demo/)**: start with First Four, Switchback, or Relay; the demo starts paused and runs without Supabase. Select a movement, track, and bar to edit its pattern. Use **Compose** to set tempo, add a movement, or place a repeating clip. Pattern edits affect every clip linked to that pattern.
- **[Live room](https://bxb.lgtm.build/)** opens the original one-beat-per-person live room. Each device starts its own transport; room edits are shared, playback clocks are independent.
- **[Personal rehearsal](https://bxb.lgtm.build/demo-me/)**: choose **Start a rehearsal**, then **Copy link** and open that full link on your other device. Choose **Conductor** on the device with speakers and **Backbeat** on the other. Start playback on the Conductor, then mute the snare from Backbeat. The [personal rehearsal guide](docs/personal-rehearsal.md) covers the four roles and the local runner.
- **[Stage sheet](https://bxb.lgtm.build/builder-day/)**: open the printable script. The [operator runbook](docs/builder-day-runbook.md) includes rehearsal roles, recovery steps, and evidence gates.

To join the public stage demo, open **Demo roles** on the projector. Scan a role’s QR code with your phone, or follow its link on the same device. This opens the role card. Enter a name and choose **Claim** to take an open role: **Downbeat** takes pad 01, **Backbeat** takes pad 05, and **Conductor** and **Witness** take stage positions without claiming a beat. These links do not grant access to a private project. See [Assign the room](docs/builder-day-runbook.md#assign-the-room) for the four cues.

In the studio’s sticky **Demo user** picker, choose **Mira** in **First Four**. She controls one Keys note. **Compare bars** lets you hear the original and a suggested change in key, pitch, position or instrument; **Apply suggestion** changes just the rehearsal. Switch to **Ada** to assign a different part, **Theo** to play Kick, or **Jo** to listen. Each seed has its own cast. Return to **Arrangement desk** to resume your draft.

Choose **Take a tour** on the jam, studio, stage sheet, or [guest invitation page](https://bxb.lgtm.build/join/). You can skip a tour, replay it, and follow along without playing sound. The [feature map](docs/feature-map.md) connects current behavior, examples, outstanding requests, and verification.

For an offline walkthrough, download the HTML from the [design atlas guide](https://github.com/peguesj/beat-x-beat/blob/2234fc89b972c777f91036b954777e88091a8dcb/evidence/design-atlas/README.md), open it locally and choose **Play the storyboard**. Its eight journeys cover phone, tablet and desktop layouts. Of the 93 screen states, 69 illustrate existing flows, 16 model invitations that were disabled in the [stage release](evidence/production/17f8e04.md), and 8 propose shared musical controls. The walkthrough simulates choices without joining a room or claiming a beat.

Run `npm ci`, then `npm run dev`. For a production preview use `npm run build` and `npm run preview`. Serve the complete `dist/` directory, including `demo/`, `demo-me/`, `builder-day/`, and `join/`.

## Save and collaborate

For rehearsal planning, the [seed catalog](docs/seed-catalog.md) lists every movement, pattern and example player. Follow the [four role journeys](docs/demo-session-journeys.md) from the lead’s first project to a shared bar. The [data and schema guide](docs/data-and-schema.md) explains what saving, capturing and joining persist, including which session and roster records a listener can read.

The studio starts with an unsaved copy. Expand **Projects & collaboration** and choose **Save as new project** to persist it. The project URL can be bookmarked, and **My projects** lists projects this identity can open. Anonymous identities belong to the browser profile: clearing site data or switching browsers changes who can access private projects.

A collaborator can reveal their user ID in the same panel. The owner grants that ID editor or viewer access, then shares the project URL. Save edits explicitly. Saved revisions update other connected editors; if edits conflict, the stale draft stays in the tab so it can be forked or reapplied. A clean saved project can **Capture live jam**: this appends one movement containing the occupied, audible steps of the configured room. Later changes in the room do not change that snapshot.

For local cloud development, configure the public values listed in `.env.example`, enable anonymous Supabase sign-in, and apply the versioned migrations to your development database. No secret/service-role key belongs in the browser.

## Invite session listeners

The [arrangement studio](https://bxb.lgtm.build/demo/) now has private listener invitations enabled. The [guest page](https://bxb.lgtm.build/join/) needs the complete invitation link from the host to find a session. The public role cards from the [earlier stage release](evidence/production/17f8e04.md) still open the public jam separately.

Open **First Four → Host a session**. Review the title and tempo, then **Save as new project** if you do not already own a saved copy. Enter your session name, choose **Start or reopen session**, then **Invite people**. Guests can scan the QR or use **Copy join link**; both open the same `/join/` address. Opening it previews the title. Only **Join as listener** adds the guest to the roster. Use **Refresh roster** to see who joined. A session invitation does not give access to the private score or a musical part.

For your own build, invitations default off. For an environment whose database has the [session migration](supabase/migrations/20261210235500_guided_jam_sessions.sql) and anonymous sign-in, set `VITE_JAM_SESSIONS_ENABLED=true` **at build time** alongside the Supabase URL and publishable key. Use a reachable HTTPS origin when sharing with another device. The switch does not install or verify the migration. Without it the cast rehearsal still works and the join page explains that invitations are unavailable.

## Verification

`npm test` checks the arrangement and role rehearsal, including score isolation, musical suggestions and exclusive assignments. With Chrome and Playwright available, `node tests/feature-browser.mjs` exercises the picker, guides and private-project states using fixtures. `node tests/session-browser.mjs` covers the tablet host and phone guest, and independently decodes the displayed QR to compare it with the actual clipboard URL. It uses browser contexts with a local cloud fixture, not a hosted service or a physical camera. `supabase/tests/run-local.sh` provisions a disposable PostgreSQL cluster to exercise authorization, capture atomicity, revision conflicts, and seed round trips; set `PG_BINDIR` to a PostgreSQL binary directory if needed. See the [admission evidence](docs/admission.md) for the original live-room checks.

The [hosted studio receipt](evidence/hosted-studio.json) records the checks against the event Supabase project. To repeat the desktop and mobile regression, build first and run `node tests/studio-browser.mjs` with Chrome and Playwright installed (or set `PLAYWRIGHT_MODULE` to an installed Playwright module). It exercises editing during playback and measures the Web Audio signal.

## Builder Day evidence

| Criterion | Verified state | Evidence |
| --- | --- | --- |
| Built during the event | The repository begins with the original live-room commit and continues through same-day arrangement, rehearsal, deployment, and evidence commits. | [`ee4daaf`](https://github.com/peguesj/beat-x-beat/commit/ee4daaf3b31f54c6395d6e316b46e34761b59bd7), [`d583f38`](https://github.com/peguesj/beat-x-beat/commit/d583f3882c96b8efac8a70ba4abf1098094937e1), and the public [commit history](https://github.com/peguesj/beat-x-beat/commits/main/) |
| Genuine Supabase use | Anonymous Auth identifies participants; Postgres, constraints, a database function, and RLS store and enforce ownership; Realtime delivers committed room changes. | [Admission contract](docs/admission.md) and versioned [migrations](supabase/migrations/) |
| Public app and source | Nine public URLs passed the stage release checks at `17f8e04`, including all four role links. The browser opened each card without claiming it. | [Production receipt](evidence/production/17f8e04.md), [live app](https://bxb.lgtm.build/), and [source for this release](https://github.com/peguesj/beat-x-beat/tree/17f8e0427fb2abac311ed9d316cce25514a0968a) |
| Submitted and listed | The organizer receipt recorded all five checks Done; the NYC page displayed “Beat by Beat is in.” This proves inclusion, not rank or an award. | [Official NYC entry](https://supabase.com/builderday/city/new-york/p/beat-by-beat) and [submission receipt](evidence/contest/nyc-builder-day-2026-12-10.md) ([`e2c97be`](https://github.com/peguesj/beat-x-beat/commit/e2c97be)) |
| Rehearsal release | Production served the assigned-part rehearsal release and passed live-room, arrangement, role-tour, listener-boundary, focus, and print checks with no recorded page errors. | App commit [`d583f38`](https://github.com/peguesj/beat-x-beat/commit/d583f3882c96b8efac8a70ba4abf1098094937e1), deployment receipt [`37e234e`](https://github.com/peguesj/beat-x-beat/commit/37e234e), and ordinary-DNS verification [`41843b5`](https://github.com/peguesj/beat-x-beat/commit/41843b5) |
| Invitations and personal rehearsal | The 19:09 EST release enabled listener invitations and served the personal rehearsal page. In separate browsers on the public site, the host’s QR matched the copied link, a listener previewed and joined, both rosters agreed, and the private score remained inaccessible. A third browser could not join after closure. The test accounts and data were cleaned up. | [Production receipt](evidence/production/a6a14a1.md), [Release source](https://github.com/peguesj/beat-x-beat/commit/a6a14a1be87dc95ccdbc046308cd5dd6ec13540c), [guest page](https://bxb.lgtm.build/join/), [personal rehearsal](https://bxb.lgtm.build/demo-me/), and [database contract](docs/data-and-schema.md#the-invitation-handoff) |

## Known limits

- Realtime shares committed room state; devices do not share a synchronized audio clock.
- The production arrangement tour and its named cast are authored rehearsal examples. The role picker is not a real project identity.
- Saved project URLs require an existing access grant and are not public invitations.
- A listener joined through the public browser UI; joining grants no musical part or score-editing access. A physical phone scan, a personal rehearsal on multiple physical devices, and a live musical performance have not been verified.
- The submission receipt proves listing only. It does not establish votes, rank, finalist status, placement, or an award.
