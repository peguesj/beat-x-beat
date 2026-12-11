"""Print one plain SQL DO statement for the deployment operator's db-query client.

Usage: python3 render-hosted-proof.py RUN_UUID LEAD_UUID MIRA_UUID THEO_UUID JO_UUID
Redirect stdout to a mode-0600 file. Nothing is sent to a database by this generator.
"""
import hashlib
import re
import sys
from pathlib import Path
from uuid import UUID

SOURCE_SHA = "2a90988c106b055700aef5f48fc67e4941da905e8fe6918631528e67d2efa318"
PARAMS = ("proof_run", "proof_lead", "proof_mira", "proof_theo", "proof_jo")
TYPES = {
    "proof_title": "text", "proof_doc": "jsonb", "proof_pid": "uuid", "proof_before": "jsonb",
    "proof_sid": "uuid", "before_issue": "timestamptz", "after_issue": "timestamptz",
    "proof_token": "uuid", "second_token": "uuid", "third_token": "uuid", "next_sid": "uuid",
    "final_token": "uuid", "rollback_ok": "boolean",
}


def render(raw_ids):
    if len(raw_ids) != len(PARAMS):
        raise ValueError("Expected RUN_UUID LEAD_UUID MIRA_UUID THEO_UUID JO_UUID")
    ids = [str(UUID(item)) for item in raw_ids]
    if len(set(ids)) != len(ids):
        raise ValueError("Run marker and four identity UUIDs must all be distinct")
    raw = Path(__file__).with_name("hosted-proof.sql").read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE_SHA:
        raise ValueError("Reviewed hosted-proof.sql changed: requalify the plain SQL renderer")
    source = raw.decode()
    # Move the unchanged proof inside one subtransaction. PostgreSQL restores all
    # DDL/data/role changes on its deliberate exception, but retains PL/pgSQL locals.
    main = source.split("\nBEGIN;\n", 1)[1].split("\nROLLBACK;\n", 1)[0]
    tail = source.split("\nBEGIN READ ONLY;\n", 1)[1].split("\n\\if ", 1)[0]
    captures = set()

    def compile_block(block):
        def select(match):
            sql, dest = match.group(1), match.group(2)
            if dest:
                if dest not in TYPES or dest in captures:
                    raise ValueError("Unexpected captured result: " + dest)
                captures.add(dest)
                return "SELECT " + sql + " INTO v_" + dest + ";"
            return "PERFORM " + sql + ";"
        # Only top-level source SELECTs are converted. The reviewed source has
        # no semicolon in their string literals. Lock the source hash above.
        block = re.sub(r"^SELECT ([^;]+?)(?: AS ([a-z_]+) \\gset|;)", select, block, flags=re.M)
        def var(match):
            n = match.group(1)
            if n not in PARAMS and n not in TYPES:
                raise ValueError("Unexpected variable: " + n)
            return "v_" + n
        block = re.sub(r":'([a-z_]+)'", var, block)
        block = re.sub(r"convert_to\((v_[a-z_]+),", r"convert_to(\1::text,", block)
        return block.replace("RESET ROLE;", "PERFORM set_config('role',entry_role,true);")

    body, readback = compile_block(main), compile_block(tail)
    if captures != set(TYPES) or "\\" in body + readback:
        raise ValueError("Unexpected psql commands, missing captures, or incomplete proof")
    inputs = "\n".join("  v_%s constant uuid := '%s';" % pair for pair in zip(PARAMS, ids))
    locals_sql = "\n".join("  v_%s %s;" % item for item in TYPES.items())
    return f"""DO $bxb_admission$
DECLARE
{inputs}
{locals_sql}
  entry_role text := current_setting('role');
  entry_rls text := current_setting('row_security');
  reached_rollback boolean := false;
BEGIN
  BEGIN
{body}
    reached_rollback := true;
    RAISE EXCEPTION USING ERRCODE='PZ901', MESSAGE='rollback reserved admission proof';
  EXCEPTION WHEN SQLSTATE 'PZ901' THEN
    IF NOT reached_rollback THEN RAISE; END IF;
  END;
  IF v_proof_pid IS NULL OR v_proof_sid IS NULL OR v_next_sid IS NULL THEN
    RAISE EXCEPTION 'Missing exact proof identifiers after inner rollback';
  END IF;
{readback}
  IF v_rollback_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'Admission proof failed: exact post-rollback absence or identity check';
  END IF;
  PERFORM set_config('row_security',entry_rls,true);
  RAISE NOTICE 'PASS: database roles, admission, denials, score preservation, and exact post-rollback absence';
END
$bxb_admission$;"""


if __name__ == "__main__":
    try:
        print(render(sys.argv[1:]))
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
