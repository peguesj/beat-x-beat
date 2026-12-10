# Builder Day arrangement verification

December 10, 2026, 18:10 EST. Two project-owned OpenRig terminal seats independently verified one working-tree snapshot on the two dedicated Builder Day Azure workers. This covers fixture structure and playback logic, not browser audio, live editing, deployment, or human rehearsal.

| OpenRig seat | Execution host | Observed result |
| --- | --- | --- |
| verification-fixture@beat-x-beat | builderday-eus2-1, Node v24.24.0 | All three seeds passed unique-ID, clip-reference, pattern-step, clip-range and lane-overlap assertions. First Four: 4 movements / 10 clips; Switchback: 3 / 9; Relay: 4 / 8. |
| verification-playback@beat-x-beat | builderday-eus2-2, Node v24.24.0 | Ran the repository's `node --test tests/arrangement.test.js`: 3 passed, 0 failed. Covers movement boundaries and wraparound, audible hits and silence, mute/solo interaction, duplicate references and seed immutability. |

Both local terminal seats ran checks as the non-root worker user using the existing project SSH identity and pinned host keys. Each worker checked the SHA-256 of the streamed input archive before extracting it into a temporary directory. The archive contained only the package manifest, arrangement module and tests. Both remote commands returned structured test output, and the controller independently captured the completed pane summaries. No host registration, remote model login, cloud network change, or new VM was required.

| Input | SHA-256 |
| --- | --- |
| Source: src/arrangement.js | eb84b6fb263d5dc99e5572ea976eccea0ba7e1e3331048767bfac582db668370 |
| Repository playback test | 143ba553be2f4ddc6a975b1ba9b2fb3d61ebfb90b4aa1296e5a6357a396c4775 |
| Independent fixture probe | 52fdc70bd44931f38c0ce6f35f626836ee153b5a1aab072cb6abd26a0987cc80 |
| Archive received by both workers | b9bf31bd2a1f885196c7072ec0209453323c6fb75f3538a3b696f405062bec37 |

A preliminary Azure Run Command on worker 2 also iterated every sixteenth note, checked its expected movement/bar/step position and wraparound, and counted 32 hits across 64 steps (First Four), 96 across 128 (Switchback), and 48 across 112 (Relay). These counts describe the exact arrangement source above.

Rig ID: `01M9H3H0SNCRGYE70EPM796974`. The four-pod, 12-seat plan was reduced to one verification pod with two terminal seats because only two independent remote work items remained; implementation was already assigned. Control-plane status showed two launched seats, terminal captures showed returned results, and `rig down` then stopped only these two owned seats. Snapshot: `01M9H3JDKWR0B5S9QBDT87EXHW`. Subsequent Rig inventory: 2 configured, 0 running. Remote workers were already powered on; their power state and schedules were not changed. No Sentinel observation or continuous monitoring is claimed.
