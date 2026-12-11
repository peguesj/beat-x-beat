# Run your personal rehearsal

Open the [personal rehearsal](https://bxb.lgtm.build/demo-me/) to give each device a part in the same loop, separate from the public stage. Select **Start a rehearsal** on one device and share the full link, including the part after `#`, with your other devices. Starting again from the bare page creates a different room.

Anyone with the room link can join. The hosted page uses the event’s existing room service, whose rows are readable by authenticated event participants. Keep confidential information out of the room.

After [release `a6a14a1`](https://github.com/peguesj/beat-x-beat/commit/a6a14a1be87dc95ccdbc046308cd5dd6ec13540c), checks through public DNS confirmed that a mobile browser reached the **Personal rehearsal · Beat by Beat** page, that a malformed rehearsal link was rejected, and that the page was configured for the event’s Supabase service. Those checks did not claim a role, make a participant edit, or measure hosted latency.

## Run on your own Mac or Wi-Fi

From this checkout, run `npm ci` once. For one Mac, run `npm run demo:me` and open the printed address (normally [localhost:4177/demo-me/](http://127.0.0.1:4177/demo-me/)). A second browser profile on this Mac acts as a separate device.

**To play on your own phones or tablets**, put them on the same trusted Wi-Fi. Find the Mac's current private IPv4 address in Wi-Fi settings (or `ipconfig getifaddr en0` on a Mac using en0 for Wi-Fi). Start the runner bound to that one address:

```sh
# Replace the example address with the one assigned to this Mac.
npm run demo:me -- --host 192.168.1.72 --port 4177
```

On the Mac, open the **network address printed by the runner**. Start a rehearsal and share its full link with your devices on that network. Anyone with the link and network access can join. The runner binds to loopback by default and accepts only an explicitly selected private interface for LAN use. It keeps rooms and roles in memory without contacting Supabase. Press **Ctrl-C** in the runner terminal when you finish; stopping the runner clears those rooms.

## Try the four parts

1. Choose **Conductor** on the device with speakers. Choose **Backbeat** on your phone and **Downbeat** anywhere you want a kick. **Witness** stays silent and shows which parts are audible or muted.
2. Start playback on the Conductor. Mute and unmute Backbeat on the phone. Listen for the snare disappearing and returning; watch for the change on the Witness.
3. To try all four roles with two devices, switch to an available part. Switching releases the previous role; another device's role cannot be taken. Tabs in the same browser profile share an identity.

## What was measured

A testing agent used Chromium 158 on one Apple Silicon Mac: a 390 px Backbeat screen, a 1280 px Witness in a different browser profile, and a 320 px control in a separate room. After three warm-ups it alternated 24 mute/unmute clicks. Each measurement starts at the trusted input event and ends when the changed text has a visible layout box on the Witness screen. Percentiles are nearest-rank.

| Test path | Delivered | Median | p95 | Slowest |
| --- | ---: | ---: | ---: | ---: |
| [Actual disposable runner, HTTP + SSE on loopback](../evidence/personal-rehearsal/loopback-runner.json) | 24/24 | 4.9 ms | 22.7 ms | 28.8 ms |
| [Service adapter against a controlled HTTP + SSE fixture](../evidence/personal-rehearsal/service-fixture.json) | 24/24 | 5.9 ms | 7.4 ms | 7.7 ms |

The separate room did not change. Browser checks exercised role switching, reload, and Conductor start/stop. The [SQL test](../tests/personal-room-store.test.js) ran the original migration in disposable local PostgreSQL 16 with two authenticated test actors: a valid switch succeeded, an occupied switch preserved the first assignment, and a foreign edit affected zero rows. These local tests did not contact the hosted service. The timings do not measure physical phone Wi-Fi, actual pixels reaching a display, or sound coming out of a speaker.

To repeat the interactive check, leave the runner open and run the following in a second terminal from this checkout. If Playwright is installed separately, set `PLAYWRIGHT_MODULE` to its absolute module path. To test the service adapter against its fixture, omit `PERSONAL_RUNNER_ORIGIN`.

```sh
PERSONAL_RUNNER_ORIGIN=http://127.0.0.1:4177 node tests/personal-room-browser.mjs
```

[Desktop Witness](../evidence/personal-rehearsal/desktop-witness.png) · [Phone Backbeat](../evidence/personal-rehearsal/mobile-backbeat.png). The shared link is masked in both screenshots.
