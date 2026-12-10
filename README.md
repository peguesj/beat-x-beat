# Beat by Beat

Everyone controls one beat. Together, you make the loop.

Original Builder Day idea: “One Beat Each: A live drum loop where every person controls exactly one beat and everyone hears the pattern change together.”

Event project: `gvogxbdttzfeqmmwumva` (`jmwznujioopglvqrgqjd` is the owning organization ID)

The immutable competition clock began at **2026-12-10 17:45 America/New_York** and ends at **19:15 America/New_York**. Setup delay does not move either boundary.


## Play and rehearse

- **[/demo/](/demo/)** is the arrangement studio. Start with First Four, Switchback, or Relay; the demo starts paused and runs without Supabase. Select a movement, track, and bar to edit its pattern. Use **Compose** to set tempo, add a movement, or place a repeating clip. Pattern edits affect every clip linked to that pattern.
- **[/](/)** opens the original one-beat-per-person live room. Each device starts its own transport; room edits are shared, playback clocks are independent.
- **[/builder-day/](/builder-day/)** is the printable stage sheet. The [operator runbook](docs/builder-day-runbook.md) includes rehearsal roles, recovery steps, and evidence gates.

In the studio’s sticky **Demo user** picker, choose **Mira** in **First Four**. She controls one Keys note. **Compare bars** lets you hear the original and a suggested change in key, pitch, position or instrument; **Apply suggestion** changes just the rehearsal. Switch to **Ada** to assign a different part, **Theo** to play Kick, or **Jo** to listen. Each seed has its own cast. Return to **Arrangement desk** to resume your draft.

Choose **Take a tour** on the jam, studio, stage sheet, or invitation page. You can skip it, replay it, and follow along without playing sound. The [feature map](docs/feature-map.md) connects current behavior, examples, outstanding requests, and verification.

Run `npm ci`, then `npm run dev`. For a production preview use `npm run build` and `npm run preview`. Serve the complete `dist/` directory, including the demo, runbook and join subdirectories.

## Save and collaborate

For rehearsal planning, the [seed catalog](docs/seed-catalog.md) lists every movement, pattern and example player. Follow the [four role journeys](docs/demo-session-journeys.md) from the lead’s first project to a shared bar. The [data and schema guide](docs/data-and-schema.md) explains exactly what saving, capturing and joining persist, including the locally tested contract for QR or link invitations.

The studio starts with an unsaved copy. Expand **Projects & collaboration** and choose **Save as new project** to persist it. The project URL can be bookmarked, and **My projects** lists projects this identity can open. Anonymous identities belong to the browser profile: clearing site data or switching browsers changes who can access private projects.

A collaborator can reveal their user ID in the same panel. The owner grants that ID editor or viewer access, then shares the project URL. Save edits explicitly. Saved revisions update other connected editors; if edits conflict, the stale draft stays in the tab so it can be forked or reapplied. A clean saved project can **Capture live jam**: this appends one movement containing the occupied, audible steps of the configured room. Later changes in the room do not change that snapshot.

For local cloud development, configure the public values listed in `.env.example`, enable anonymous Supabase sign-in, and apply the versioned migrations to your development database. No secret/service-role key belongs in the browser.

## Invite session listeners

On a build with invitations enabled, open **First Four → Host a session**. Review the title and tempo, then **Save as new project** if you do not already own a saved copy. Enter your session name, choose **Start or reopen session**, then **Invite people**. Guests can scan the QR or use **Copy join link**; both open the same `/join/` address. Opening it previews the title. Only **Join as listener** adds the guest to the roster. Use **Refresh roster** to see who joined. A session invitation does not give access to the private score or a musical part.

Invitations default off. For an environment whose database has the [session migration](supabase/migrations/20261210235500_guided_jam_sessions.sql) and anonymous sign-in, set `VITE_JAM_SESSIONS_ENABLED=true` **at build time** alongside the Supabase URL and publishable key. Use a reachable HTTPS origin when sharing with another device. The switch does not install or verify the migration. Without it the cast rehearsal still works and the join page explains that invitations are unavailable.

## Verification

`npm test` checks the arrangement and role rehearsal, including score isolation, musical suggestions and exclusive assignments. With Chrome and Playwright available, `node tests/feature-browser.mjs` exercises the picker, guides and private-project states using fixtures. `node tests/session-browser.mjs` covers the tablet host and phone guest, and independently decodes the displayed QR to compare it with the actual clipboard URL. It uses browser contexts with a local cloud fixture, not a hosted service or a physical camera. `supabase/tests/run-local.sh` provisions a disposable PostgreSQL cluster to exercise authorization, capture atomicity, revision conflicts, and seed round trips; set `PG_BINDIR` to a PostgreSQL binary directory if needed. See the [admission evidence](docs/admission.md) for the original live-room checks.

The [hosted studio receipt](evidence/hosted-studio.json) records the checks against the event Supabase project. To repeat the desktop and mobile regression, build first and run `node tests/studio-browser.mjs` with Chrome and Playwright installed (or set `PLAYWRIGHT_MODULE` to an installed Playwright module). It exercises editing during playback and measures the Web Audio signal.
