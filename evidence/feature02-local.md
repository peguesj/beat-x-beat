# FEATURE-02: listener admission candidate

Base: `c512db2`; same guided-session SQL contract as `c6ada7a`. Frontend checks on December 10, 2026, 18:33–18:37 EST. **Candidate, default off. No hosted write, physical scan, or production deployment was performed in these checks.**

The seed and journey field guide supplied the sequence: review the actual score and tempo, save a private project, open a gathering, hand off one invitation, and let a guest decide to join. The UI stops at the roster. It never substitutes the example cast for real members.

| Check | Observed result |
| --- | --- |
| `npm test`; `node scripts/seed-catalog.mjs --check` | All 9 model tests passed; all 3 examples matched the catalog. |
| `npm run build`; `node tests/studio-browser.mjs`; `node tests/feature-browser.mjs` | Default build succeeded. Existing studio, rehearsal, private-project and tour checks passed in Chrome. |
| [Two-context browser check](../tests/session-browser.mjs) · `node tests/session-browser.mjs` | Tablet-size host saved, explicitly opened the session, and issued an invite. Two independently decoded QR images matched their respective clipboard URLs. Phone-size guest previewed just the title, could not join with an expired or replaced link, then explicitly joined as a listener. Reloading read the existing membership. Closing stopped new admissions. Disabled builds made no admission calls. This test replaces the cloud module with a local fixture. |
| Enabled production build, real bundled Supabase client, intercepted HTTP | Anonymous signup → title-preview RPC → explicit join RPC → session ID-filtered nested roster read. Guest view displayed the lead and listener correctly and removed the fragment. No request reached a hosted system. |

`qrcode` 1.5.4 generates the code locally when the owner asks for an invitation; `jsqr` 1.4.0 is a test-only decoder. The existing browser tests accept `PLAYWRIGHT_MODULE` pointing at a local Playwright installation and `CHROME_CHANNEL` (default: Chrome).

**Promotion gate:** independently verify hosted admission on the intended Supabase target before enabling `VITE_JAM_SESSIONS_ENABLED` in a reviewed deployment build. A second participant must observe their real admitted membership; decoded fixture pixels are not a camera scan. No persistent note/instrument assignments, shared musical writes, attendance presence, or contest submission change are claimed.
