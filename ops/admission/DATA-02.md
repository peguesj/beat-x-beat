# DATA-02 · promote guided session admission

**Target:** Beat by Beat production, Supabase ref **`gvogxbdttzfeqmmwumva`**. **Operator:** Deployment only. **Scope:** one additive database migration. The existing studio and public pad room do not depend on it. Keep the local role rehearsal available throughout. Nothing in this packet publishes a QR interface, establishes browser-to-browser delivery, or authorizes a second production writer.

**Candidate identity:** migration commit `c6ada7a5931bff65185cfb39b82b891278fc3aa8` → contract docs `c512db2694bdefbf85720d89eb4f700a68d1509f` → packet branch `codex/bxb-data-promotion` (rooted at production-receipt commit `41843b54fbb804092255480bc49ccd73b3d762a1`). Consume the exact packet commit in the handoff. Its forward SQL is byte-identical to the migration commit. The guarded inverse and rehearsal were frozen separately at `5e6176c`.

| Version / file under `supabase/migrations/` | Status and SHA-256 |
| --- | --- |
| `20261210224500_beat_by_beat.sql` | Required predecessor · `07f42cbb0b2196f6ebdd6e718cdc21d3066a09a5590d841ef22e6cef060f85ad` |
| `20261210230000_clear_verification_beats.sql` | Required historical cleanup · `9df69b1cbd6c84e4b67573771e9e7c8d99ead33f8d8245ddb496948b48edf78b`. Do not replay. |
| `20261210233000_arrangement_studio.sql` | Required predecessor · `2891e81995138504f26b4c121463dcc91c957890b6dd3cf0d73b45c654295cff` |
| [20261210235500_guided_jam_sessions.sql](../../supabase/migrations/20261210235500_guided_jam_sessions.sql) | **Only forward file** · Git blob `ea39fb19690eba9c67ba76b810fc3e7c7a441e58`, SHA-256 `b1b6d8531e5cf2bd353d064b21fdc61709e3f84568f9b064e0a2f6f9c73695c2` |

## Decision gates

Before any production write, record the pinned commit, real target, qualifying independent Foundations **SHIP** and sole writer. Missing denial or rollback evidence at 18:40 EST means **HOLD**; leave the existing demo available. Evidence from a different migration body or a static site deploy does not count. A healthy application with *already applied* matching schema calls for verification only.

1. From a clean checkout of the packet, check the file hashes, including the SQL under `supabase/rollback/`; check `git status --porcelain -- supabase/migrations supabase/rollback ops/admission supabase/tests`. Any changed promotion input is a stop. The independent verifier should retain these results with UTC time.
2. Use the pinned project ref on every remote command. Deployment reported a read-only hosted preflight at approximately 18:32 EST: predecessor ledger exactly `20261210224500`, `20261210230000`, `20261210233000`; studio projects present; guided sessions and the open RPC absent. CLI 3.5.0 dry run named only `20261210235500_guided_jam_sessions.sql`. This was a **preflight**, not application. Recheck for drift immediately before applying:

   ```sh
   supabase migration list --remote=gvogxbdttzfeqmmwumva
   supabase db query --remote=gvogxbdttzfeqmmwumva --read-only --file ops/admission/inventory.sql
   supabase db push --remote=gvogxbdttzfeqmmwumva --skip-vault --dry-run
   ```

   The [inventory](inventory.sql) must report all five prerequisites; no guided functions, relations, indexes or policies for a fresh promotion. Reject a partial match, mismatched target, unexpected migration, unknown dependent change, conflicting signature, or nonmatching previous history. Do not use history repair to make these checks pass.
3. After all gates pass, **Deployment alone** uses its approved migration channel from that same checkout. With the verified CLI this is `supabase db push --remote=gvogxbdttzfeqmmwumva --skip-vault`; proceed only for the one file printed in the dry run. Do not include seeds, roles, older files or a static site release. A timeout/ambiguous response requires rereading history and objects before any retry.
4. After commit, rerun ledger + read-only inventory. Expect four historical versions, three tables with RLS, both indexes and the two authenticated-only SELECT policies. Seven function bodies must match. All seven have fixed empty search paths; only the name validator is invoker-security. No `anon` EXECUTE; authenticated may execute five public RPCs and the membership helper, not the name validator. No direct writes for either client role, authenticated SELECT only on the two public tables. Compare any discrepancy against the exact migration. Keep the invite path closed to real users until the hosted checks and cleanup pass.

## What was exercised

The [local proof](../../supabase/tests/guided_jam_sessions.sql) from the immutable forward commit passed in an archived, disposable PostgreSQL **16.10** run on 2026-12-10 at **23:30:06–08 UTC**. Four simulated authenticated identities, 18 state assertions, 16 denial checks, plus the original studio authorization, capture, revision and all three seed round trips. The read-only inventory was separately exercised before and after the migration: 0/7 functions and 0/3 new tables before; exact 7/7 body digest matches and expected grants, RLS and policies afterward.

| Positive proof | Corresponding refusal or unchanged state |
| --- | --- |
| The project owner opens and retries the same session; lead is enrolled once. | A project editor cannot start it; another identity cannot manage its invitation or close it. |
| A valid invite previews the project title; a named guest joins and can read that roster. A repeated join preserves the original name. | Preview never enrolls; a project or session UUID alone cannot admit; the guest cannot load the private score or directly mutate the roster. Joining claims no beat, writes no capture, changes no project role. |
| Rotation gives a replacement token; new guests can enter the same session. Closing is idempotent; later reopening creates a fresh roster. | Old/expired/closed invites are rejected; closed roster membership does not carry into the next session. Existing music and public-room data survive. |

**Operator route and current hold.** Supabase CLI 3.5.0 rejected both `DO` and `BEGIN` in hosted `--read-only` mode before they reached the DB. This is a real execution gate; do not use the psql script with that CLI. [The plain-SQL renderer](render-hosted-proof.py) converts the pinned [proof source](hosted-proof.sql) to one `DO` statement, with temporary behavior changes deliberately unwound in an inner transaction and unrestricted exact-ID checks afterward. The installed CLI ran the full payload locally against disposable PG16.10: valid fixture exit 0 (output `DO`), wrong marker exit 1 (`DbQueryExecError`), and no remaining proof project or session. This covers the CLI parser and database engine, **not the hosted Management API in write-capable mode**.

**Do not apply the migration or create proof users unless** Deployment confirms the exact write-capable target/commands, including the synthetic proof and Auth cleanup, fall under its explicit production authority, and Foundations clears the final execution path. If remote transport parity is required, the authorized Deployment operator first validates a harmless single `DO` and a deliberate assertion failure using the actual confirmed-write file mode on the same target, retaining exit status for both. Do not treat a local pass as that receipt. If the authority or channel proof is missing at 18:40, the verdict is **HOLD / existing demo only**; do not open the invite flow. No new permanent DB credential is needed.

**Hosted behavioral check, when cleared:** use [proof identity custody and cleanup](proof-identities.md) to establish four isolated real anonymous identities with one fresh marker. From its private shell (`$work` is the private directory it creates), render and execute:

~~~bash
IFS=$'\t' read -r run lead mira theo jo < <(jq -er '[.proof_run,.proof_lead,.proof_mira,.proof_theo,.proof_jo] | @tsv' "$work/proof-vars.json")
python3 ops/admission/render-hosted-proof.py "$run" "$lead" "$mira" "$theo" "$jo" > "$work/proof.sql"
supabase db query --remote=gvogxbdttzfeqmmwumva --yes --output-format json --file "$work/proof.sql"
~~~

The renderer validates five canonical UUIDs and the pinned source digest. Accept success only for those exact bytes, confirmed successful request and no assertion error; a forwarded NOTICE is not required. Record the per-run payload hash, exit and UTC time. A timeout or permission error is **incomplete**, never a pass. Finish the identity guide’s independent cleanup readback even on failure. Never run disposable `run-local.sh` or its fixed fixture IDs in production. Do not retain JWTs, bearer invitations or database credentials in the receipt. Hosted SQL role checks, real Auth signup, a real PostgREST call, and a browser QR scan are separate axes.

The operator proof itself was qualified **locally** at 23:34:03 UTC with standard grants and with default PUBLIC function execution revoked. It rejected a wrong run marker, duplicate identity and nonanonymous identity before creating a project. Its SHA-256 is `2a90988c106b055700aef5f48fc67e4941da905e8fe6918631528e67d2efa318`; the read-only inventory SHA-256 is `e2311f4a590f63ecf5c47b6d2dea5bfcf728d55f4c6dfce7840d6241f15cef0b`.

## Rollback and reconciliation

The [manual inverse](../../supabase/rollback/20261210235500_guided_jam_sessions.sql) has SHA-256 `3ba1d7a63e3383502361c0b67b9a8b4342937bad10e9a0d56eb0c403a7d8d1c2`. It is intentionally outside `supabase/migrations/`. The [rehearsal](../../supabase/tests/guided_jam_rollback.sh) has SHA-256 `cd4c20113a83b14cd60e21de216f11aeac26a5e7fb0330d688fefb6c655ad9ff`. Reproduce locally using a disposable server: `PG_BINDIR=/opt/homebrew/opt/postgresql@16/bin sh supabase/tests/guided_jam_rollback.sh`.

- **Before a successful forward commit:** if all guided objects and the ledger entry are absent, leave the baseline in place. If object state and ledger disagree, freeze; do not retry the forward or run the inverse blindly.
- **After a committed failure:** first stop new guided API traffic and drain writers. Rolling the frontend back is not a database rollback. Confirm the exact target/version/object definitions, capture a protected recovery point according to the deployment operator's established policy, and check later migrations/application dependencies. If rows exist in **any** guided table or later software relies on the contract, preserve data and prepare a forward fix; do not delete rows just to pass the guard.
- **Only if the empty inverse is appropriate and approved:** Deployment runs the exact manual file on the verified target as migration owner with stop-on-error. The transaction locks all three tables before checking emptiness; contention, a filtered/incomplete view of rows, missing objects or dependent objects must stop it. No `CASCADE`. After success independently recheck baseline objects/data, API fallback and absence of the guided objects. Only then, if the exact applied ledger entry remains, reconcile **that version alone**: `supabase migration repair 20261210235500 --status reverted --remote=gvogxbdttzfeqmmwumva`. This changes history only. Reread the ledger, keep automatic reapply disabled, and require a new promotion decision. Never repair on a failed or ambiguous inverse.

PostgreSQL 16.10 rehearsal and separate hub replay: a populated session refused rollback (`55000`) without losing its original project, public beat, session, two memberships or invite. A later dependent view refused rollback (`2BP01`) with preceding drops rolled back. On an empty target the inverse restored the exact prior schema and data dumps; forward reapply and admission tests passed.

## Record the outcome

Log **packet delivery**, **reviewer verdict**, **production application/ledger**, **hosted independent proof and cleanup**, and **responsive device verification** separately. A positive local review qualifies this candidate for the gates above. It is not evidence that production was changed. The pre-existing [hosted studio receipt](../../evidence/hosted-studio.json) and [production rehearsal receipt](../../evidence/production/d583f38.md) cover different features.

Local qualification of the operational route (23:37 UTC): two independent runs through Supabase CLI 3.5.0 against native loopback PostgreSQL 16.10 executed the rendered payload, propagated the wrong-marker failure, and saw 0 projects, project memberships, sessions, roster entries or invites afterward, with all four reserved identities preserved. Identity cleanup was tested locally with simulated signup responses: four isolated accounts removed, unrelated account retained; user-owned project data, Storage ownership, a linked identity, and an unknown marker match each stopped cleanup. Real hosted signup, the remote write-capable route, hosted cleanup and browser acceptance were **not** executed by Data. File digests for this packet are in [SHA256SUMS](SHA256SUMS); run `shasum -a 256 -c ops/admission/SHA256SUMS` at its commit.
