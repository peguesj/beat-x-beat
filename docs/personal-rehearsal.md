# Run your personal rehearsal

`/demo-me/` gives each of your devices a part in the same loop. It is a local Builder Day follow-up on `codex/bxb-demo-me`; it is not available on the public event site.

From this checkout, run `npm ci` once. For one Mac, run `npm run demo:me` and open the printed address (normally [localhost:4177/demo-me/](http://127.0.0.1:4177/demo-me/)). A second browser profile on this Mac acts as a separate device.

**To play on your own phones or tablets**, put them on the same trusted Wi-Fi. Find the Mac's current private IPv4 address in Wi-Fi settings (or `ipconfig getifaddr en0` on a Mac using en0 for Wi-Fi). Start the runner bound to that one address:

```sh
# Replace the example address with the one assigned to this Mac.
npm run demo:me -- --host 192.168.1.72 --port 4177
```

1. On the Mac, open the **network address printed by the runner** and select **Start a rehearsal**. Copy the full rehearsal link, including the part after `#`, to your other devices. Opening the bare page and starting again creates a different room.
2. Choose **Conductor** on the device with speakers. Choose **Backbeat** on your phone and **Downbeat** anywhere you want a kick. **Witness** stays silent and shows which parts are audible or muted. You can try all four roles with two devices by switching to available parts.
3. Start playback on the Conductor. Mute and unmute Backbeat on the phone. Listen for the snare disappearing and returning; the Witness reads the change without refreshing. Each device holds one role. Switching releases its previous role; another device's role cannot be taken. Tabs in the same browser profile share an identity.
4. Press **Ctrl-C** in the runner terminal to stop. The runner binds to loopback by default, accepts only an explicitly selected private interface for LAN use, and serves the compiled personal page. All runner roles and rooms are held in memory and cleared on exit. No Supabase connection, hosted write, or tunnel is needed.

Anyone with the room link and network reach can join this rehearsal. Treat the link as shareable on a trusted network; this is not an identity-locked private account. The separate service-backed implementation uses the existing anonymous room APIs, whose rows are readable by authenticated event participants. That integration has not been enabled or tested against the public host.

## What was measured

A testing agent used Chromium 158 on one Apple Silicon Mac: a 390 px Backbeat screen, a 1280 px Witness in a different browser profile, and a 320 px control in a separate room. After three warm-ups it alternated 24 mute/unmute clicks. Each measurement starts at the trusted input event and ends when the changed text has a visible layout box on the Witness screen. Percentiles are nearest-rank.

| Test path | Delivered | Median | p95 | Slowest |
| --- | ---: | ---: | ---: | ---: |
| [Actual disposable runner, HTTP + SSE on loopback](../evidence/personal-rehearsal/loopback-runner.json) | 24/24 | 4.9 ms | 22.7 ms | 28.8 ms |
| [Service adapter against a controlled HTTP + SSE fixture](../evidence/personal-rehearsal/service-fixture.json) | 24/24 | 5.9 ms | 7.4 ms | 7.7 ms |

The separate room did not change. Browser checks exercised role switching, reload, and Conductor start/stop. The [SQL test](../tests/personal-room-store.test.js) ran the original migration in disposable local PostgreSQL 16 with two authenticated test actors: a valid switch succeeded, an occupied switch preserved the first assignment, and a foreign edit affected zero rows. The hosted service was not contacted. The timings do not measure physical phone Wi-Fi, actual pixels reaching a display, or sound coming out of a speaker.

To repeat the interactive check, leave the runner open and run the following in a second terminal from this checkout. If Playwright is installed separately, set `PLAYWRIGHT_MODULE` to its absolute module path. To test the service adapter against its fixture, omit `PERSONAL_RUNNER_ORIGIN`.

```sh
PERSONAL_RUNNER_ORIGIN=http://127.0.0.1:4177 node tests/personal-room-browser.mjs
```

[Desktop Witness](../evidence/personal-rehearsal/desktop-witness.png) · [Phone Backbeat](../evidence/personal-rehearsal/mobile-backbeat.png). The shared link is masked in both screenshots.
