// Prepare IDs and raw SQL; the deployment operator executes reviewed SQL separately.
import {openSync,writeSync,fsyncSync,closeSync,readFileSync,lstatSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const ref='gvogxbdttzfeqmmwumva', origin='https://'+ref+'.supabase.co'
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const roles=['lead','mira','theo','jo'], [mode,file,...extra]=process.argv.slice(2)
function fail(s){throw Error(s)}
function append(fd,line){writeSync(fd,line+'\n');fsyncSync(fd)}
if (!file || extra.length) fail('Usage: node proof-identities.mjs init|preflight|reserve|inspect|proof-vars|cleanup|verify <private-journal>')
if (mode==='init') {
  const fd=openSync(file,'wx',0o600)
  try{append(fd,'run '+randomUUID())}finally{closeSync(fd)}
  console.log('New identity journal ready; run preflight.')
} else {
  const stat=lstatSync(file)
  if (!stat.isFile() || (stat.mode & 0o077) || stat.uid!==process.getuid()) fail('Use your private regular file')
  const [first,...rest]=readFileSync(file,'utf8').trimEnd().split('\n').map(line=>line.split(' '))
  const marker=first[1], attempts=new Map(), ids=new Set(), slots=new Set(), byRole=new Map()
  if (first.length!==2 || first[0]!=='run' || !uuid.test(marker)) fail('Invalid run marker')
  for (const [kind,role,slot,id,...other] of rest) {
    if (!roles.includes(role)||!uuid.test(slot)||other.length) fail('Invalid journal')
    if (kind==='attempt'&&!id&&!attempts.has(role)&&!slots.has(slot)) {attempts.set(role,slot);slots.add(slot)}
    else if (kind==='created'&&attempts.get(role)===slot&&uuid.test(id)&&!ids.has(id)&&!byRole.has(role)) {ids.add(id);byRole.set(role,{id,slot})}
    else fail('Missing or duplicate receipt')
  }
  // Every value emitted into SQL below is a canonical UUID; roles are fixed constants.
  const rows=JSON.stringify([...byRole.values()])
  if (mode==='preflight') {
    if (rest.length) fail('Run is no longer new')
    console.log("SELECT 1 / CASE WHEN NOT EXISTS(SELECT 1 FROM auth.users WHERE raw_user_meta_data->>'bxb_proof'='"+marker+"') THEN 1 ELSE 0 END AS fresh_marker;")
  } else if (mode==='reserve') {
    if(rest.length || process.env.VITE_SUPABASE_URL!==origin || !process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) fail('Wrong target, key type or nonempty journal')
    // Exclusive, once-only execution. An ambiguous request must be reconciled; never retry automatically.
    const lock=openSync(file+'.reserve','wx',0o600);closeSync(lock)
    const fd=openSync(file,'a')
    try{for (const role of roles) {
      const slot=randomUUID();append(fd,['attempt',role,slot].join(' '))
      let u
      try{
        const res=await fetch(origin+'/auth/v1/signup',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{apikey:process.env.VITE_SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({data:{bxb_proof:marker,bxb_slot:slot}})})
        if(!res.ok)fail('Signup refused')
        u=(await res.json()).user
      }catch{fail('Signup outcome requires reconciliation; stop')}
      if (u?.is_anonymous!==true||!uuid.test(u.id)||ids.has(u.id)||u.user_metadata?.bxb_proof!==marker||u.user_metadata?.bxb_slot!==slot) fail('Signup identity could not be verified; reconcile attempt')
      ids.add(u.id);append(fd,['created',role,slot,u.id].join(' '))
    }}finally{closeSync(fd)}
    console.log('Four anonymous signup IDs recorded. No tokens retained.')
  } else if (mode==='inspect') {
    console.log("SELECT id,is_anonymous,raw_user_meta_data->>'bxb_slot' AS slot,created_at FROM auth.users WHERE raw_user_meta_data->>'bxb_proof'='"+marker+"' ORDER BY created_at;")
  } else if (mode==='proof-vars') {
    if (byRole.size!==4) fail('Four exact signup receipts required')
    console.log(JSON.stringify({proof_run:marker,...Object.fromEntries(roles.map(r=>['proof_'+r,byRole.get(r).id]))},null,2))
  } else if (mode==='cleanup') {
    if (!byRole.size) fail('No known accounts to delete; use verify')
    console.log(`DO $body$
DECLARE marker text:='MARKER'; n int; seen int; k record; dep boolean;
BEGIN
  PERFORM set_config('lock_timeout','3s',true),set_config('statement_timeout','20s',true),set_config('row_security','off',true);
  CREATE TEMP TABLE pg_temp.pending(id uuid PRIMARY KEY,slot uuid UNIQUE NOT NULL) ON COMMIT DROP;
  INSERT INTO pg_temp.pending SELECT id,slot FROM jsonb_to_recordset('ROWS'::jsonb) AS x(id uuid,slot uuid);
  SELECT count(*) INTO n FROM pg_temp.pending;
  IF n NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'Expect one to four exact receipts'; END IF;
  PERFORM u.id FROM auth.users u JOIN pg_temp.pending p USING(id)
    WHERE u.is_anonymous IS TRUE AND coalesce(u.email,'')='' AND coalesce(u.phone,'')=''
      AND u.raw_user_meta_data->>'bxb_proof'=marker AND u.raw_user_meta_data->>'bxb_slot'=p.slot::text
    ORDER BY u.id FOR UPDATE OF u;
  GET DIAGNOSTICS seen=ROW_COUNT;
  IF seen<>n OR (SELECT count(*) FROM auth.users WHERE raw_user_meta_data->>'bxb_proof'=marker)<>n
      OR EXISTS (SELECT 1 FROM auth.identities a JOIN pg_temp.pending p ON p.id=a.user_id)
  THEN RAISE EXCEPTION 'Identity, receipt, marker or linked-account mismatch'; END IF;
  -- Check every user FK outside Auth, including ON DELETE CASCADE / SET NULL.
  FOR k IN SELECT c.conrelid::regclass AS tbl,a.attname AS col,cardinality(c.conkey) AS arity,pa.attname AS target
    FROM pg_catalog.pg_constraint c JOIN pg_catalog.pg_class t ON t.oid=c.conrelid
    JOIN pg_catalog.pg_namespace s ON s.oid=t.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid=t.oid AND a.attnum=c.conkey[1]
    JOIN pg_catalog.pg_attribute pa ON pa.attrelid=c.confrelid AND pa.attnum=c.confkey[1]
    WHERE c.contype='f' AND c.confrelid='auth.users'::regclass AND s.nspname<>'auth'
  LOOP
    IF k.arity<>1 OR k.target<>'id' THEN RAISE EXCEPTION 'Unreviewed user FK on %',k.tbl; END IF;
    EXECUTE format('SELECT EXISTS(SELECT FROM %s t JOIN pg_temp.pending p ON t.%I=p.id)',k.tbl,k.col) INTO dep;
    IF dep THEN RAISE EXCEPTION 'Retain accounts: existing user work in %',k.tbl; END IF;
  END LOOP;
  -- Supabase Storage owner ID fields may not have foreign keys to auth.users.
  FOR k IN SELECT t.oid::regclass AS tbl,a.attname AS col FROM pg_catalog.pg_class t
    JOIN pg_catalog.pg_namespace s ON s.oid=t.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid=t.oid
    WHERE s.nspname='storage' AND t.relkind IN ('r','p') AND NOT a.attisdropped AND a.attname IN ('owner','owner_id')
  LOOP
    EXECUTE format('SELECT EXISTS(SELECT FROM %s t JOIN pg_temp.pending p ON t.%I::text=p.id::text)',k.tbl,k.col) INTO dep;
    IF dep THEN RAISE EXCEPTION 'Retain accounts: Storage ownership in %',k.tbl; END IF;
  END LOOP;
  DELETE FROM auth.users u USING pg_temp.pending p WHERE u.id=p.id AND u.is_anonymous IS TRUE
    AND u.raw_user_meta_data->>'bxb_proof'=marker AND u.raw_user_meta_data->>'bxb_slot'=p.slot::text;
  GET DIAGNOSTICS seen=ROW_COUNT;
  IF seen<>n THEN RAISE EXCEPTION 'Count mismatch'; END IF;
END $body$;`.replace('MARKER',marker).replace('ROWS',rows))
  } else if (mode==='verify') {
    console.log("SELECT 1 / CASE WHEN NOT EXISTS(SELECT 1 FROM auth.users WHERE raw_user_meta_data->>'bxb_proof'='"+marker+"') AND NOT EXISTS(SELECT 1 FROM auth.users u JOIN jsonb_to_recordset('"+rows+"'::jsonb) AS p(id uuid,slot uuid) ON u.id=p.id) THEN 1 ELSE 0 END AS exact_absence;")
  } else fail('Unknown operation')
}
