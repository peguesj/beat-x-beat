# Four temporary Auth identities for hosted admission proof

Use this procedure only as the authorized deployment operator for **`gvogxbdttzfeqmmwumva`**. It creates four new anonymous accounts by calling the event’s Auth signup endpoint. No existing participant identity is borrowed. The [SQL proof](hosted-proof.sql) rolls back its project, sessions and membership rows; these four Auth accounts require separate cleanup.

The [identity helper](proof-identities.mjs) requires Node 20+ and has no package dependencies. Only `reserve` contacts the Auth endpoint. Other modes create a private journal or print plain SQL/JSON. The SQL commands below use the established Supabase CLI 3.5.0 Management API channel. They need no direct Postgres password or psql client.

1. **Pin the target and start a new private journal.** Use a dedicated Bash shell in the pinned packet checkout. Use the approved CLI profile and the event’s public browser settings supplied outside Git; do not enable shell tracing or print the key. Retain the private directory through cleanup.

~~~bash
set -euo pipefail
umask 077
export VITE_SUPABASE_URL=https://gvogxbdttzfeqmmwumva.supabase.co
: "${VITE_SUPABASE_PUBLISHABLE_KEY:?load the event publishable key}"
work="$(mktemp -d "${TMPDIR:-/tmp}/bxb-admission-ids.XXXXXXXX")"
journal="$work/actors"
helper=ops/admission/proof-identities.mjs
read_query() { supabase db query --remote=gvogxbdttzfeqmmwumva --read-only --output-format json --file "$1"; }
node "$helper" init "$journal"
node "$helper" preflight "$journal" > "$work/preflight.sql"
read_query "$work/preflight.sql"
printf 'Retain the private journal until readback: %s\n' "$journal"
~~~

2. **Create the identities once.** Proceed only after `fresh_marker = 1`. The helper journals each exact slot nonce before its request and the new user ID after its response; it checks anonymous status, marker and slot on every response. The signup endpoint’s JWT and refresh token are neither logged nor saved. Keep the once-only execution guard. If any creation result is uncertain or a rate limit or CAPTCHA intervenes, stop; do not retry or bypass it.

~~~bash
node "$helper" reserve "$journal"
node "$helper" proof-vars "$journal" > "$work/proof-vars.json"
~~~

3. **Pass all five values to the packet’s hosted proof.** The JSON keys are `proof_run`, `proof_lead`, `proof_mira`, `proof_theo`, `proof_jo`. Use the raw-SQL proof route in [DATA-02](DATA-02.md); validate the values there as canonical UUIDs. Do not put this JSON, SQL containing its IDs or the journal in Git. Do not open the app with the test identities. Capture the SQL proof result; an ambiguous transaction must be reconciled separately.

4. **Inspect and reconcile before cleanup.** Recover the same private directory after an interruption. The following query is restricted to its exact fresh marker. Compare each returned user ID and slot **together** with the journal’s exact `created` records. A completed setup has four matches, all anonymous. An interrupted setup may have fewer. Let any ambiguous signup finish and resolve its outcome; a held request cannot be assumed absent merely because it is not visible yet.

~~~bash
node "$helper" inspect "$journal" > "$work/inspect.sql"
read_query "$work/inspect.sql"
~~~

Do not delete an account by metadata alone: a user can change metadata. If a response was lost, independently confirm the exact journaled slot and request’s Auth creation evidence before appending a single recovered receipt in the same form `created <role> <slot UUID> <user UUID>`. If attribution fails, leave that account untouched and report it. Never delete existing, converted, unidentified, still-active or otherwise in-use users.

5. **Check dependencies and remove the exact known accounts in one database statement.** Confirm the SQL proof’s transaction has ended, no signup request is outstanding, and no one used these accounts for work. If another service stores user-owned data outside the reviewed project foreign keys or Storage owner fields, stop for its owner to reconcile first. Generate and review the raw SQL file; pass its original bytes once through the pinned write route. No shell SQL interpolation or psql meta-commands are used. UUIDs are validated before emitting literals.

~~~bash
node "$helper" cleanup "$journal" > "$work/cleanup.sql"
supabase db query --remote=gvogxbdttzfeqmmwumva --yes --output-format json --file "$work/cleanup.sql"
~~~

The guarded statement locks the exact known rows, checks anonymous/identity/marker/slot equality, refuses unaccounted marker matches, and aborts if a non-Auth FK, Storage owner field or linked identity refers to these accounts. Anonymous Auth session/token bookkeeping is expected. A count mismatch, dependency or schema/permission error leaves the transaction uncommitted. Do not force a deletion or broaden its predicate. If a partial run created no accounts, skip the delete. If commit status is uncertain, read back first, rather than retrying.

6. **Verify in a new read-only CLI request.** The query checks that neither the exact known IDs nor anyone with this marker remains. `exact_absence = 1` is required; a true result alone cannot resolve an outstanding signup request. Record the target, run marker, created count, proof outcome, cleanup count and time of the independent readback. A failure remains open until reconciled. Keep credentials, raw Auth responses and invitation tokens out of receipts.

~~~bash
node "$helper" verify "$journal" > "$work/verify.sql"
read_query "$work/verify.sql"
~~~
