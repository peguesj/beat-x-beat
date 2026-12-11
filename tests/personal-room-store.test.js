import assert from 'node:assert/strict'
import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {connectPersonalRoom} from '../src/personal-room-store.js'

const code = 'dm-' + 'c'.repeat(32)

test('invalid or public room identifiers never reach auth, reads or writes',async () => {
  const client = new Proxy({}, {get(){throw new Error('unexpected backend access')}})
  for (const roomCode of ['beat-by-beat','stage-261210-beat-by-beat','dm-abc',code+'\n','dm-'+'x'.repeat(32)]) {
    await assert.rejects(connectPersonalRoom({supabase:client,roomCode,onState(){}}),/invalid personal/i)
  }
})

test('a nonexistent personal room can be viewed without creating a room or subscribing to public events',async () => {
  const reads = [], snapshots = []
  const store = await connectPersonalRoom({roomCode:code,onState:s=>snapshots.push(s),supabase:{
    auth:{getSession:async()=>({data:{session:{user:{id:'u'}}}})},
    from(table){return {select(column){return {eq(key,value){
      reads.push({table,column,key,value});return {maybeSingle:async()=>({data:null})}
    }}}}}
  }})
  try {
    assert.deepEqual(reads,[{table:'beat_rooms',column:'id',key:'code',value:code}])
    assert.deepEqual(snapshots.at(-1),{status:'live',myRole:null,slots:{conductor:null,downbeat:null,backbeat:null,witness:null}})
    await assert.rejects(store.toggle(),/musical role/)
    assert.ok(reads.every(r=>r.table==='beat_rooms'&&r.value===code))
  } finally { store.close() }
  await assert.rejects(store.choose('downbeat'),/reconnect/i)
})

test('a failed snapshot leaves commands disabled and cannot masquerade as a fresh room',async()=>{
  let queried=false
  const snapshots=[]
  const store=await connectPersonalRoom({roomCode:code,onState:s=>snapshots.push(s),supabase:{
    auth:{getSession:async()=>({data:{session:{user:{id:'u'}}}})},
    from(){return {select(){return {eq(){return {maybeSingle:async()=>({error:Error('offline')})}}}}}},
    rpc(){queried=true}
  }})
  try {
    assert.equal(snapshots.at(-1).status,'offline')
    await assert.rejects(store.choose('downbeat'),/reconnect/i)
    assert.equal(queried,false)
  } finally {store.close()}
})

// Opt in: PERSONAL_POSTGRES_TEST=1 node --test tests/personal-room-store.test.js
// This starts a scratch, local Unix-socket-only server, not a project service.
// No Supabase endpoint, hosted token or developer database participates.
test('existing migration enforces two-actor role moves and rejects occupied destinations', {
  skip:process.env.PERSONAL_POSTGRES_TEST!=='1' && 'set PERSONAL_POSTGRES_TEST=1 for disposable PostgreSQL integration'
}, () => {
  const dir=mkdtempSync('/tmp/bxb-personal-pg-'), data=join(dir,'cluster')
  const bin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim()
  const invoke=(name,args,input)=>execFileSync(join(bin,name),args,{
    encoding:'utf8',input,timeout:30000,stdio:['pipe','pipe','pipe'],
    env:{PATH:process.env.PATH,LC_ALL:'C',HOME:dir}
  }).trim()
  const port='54871'
  const sql=input=>invoke('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-h',dir,'-p',port,'-U','fixture','-d','postgres'],input)
  const a='11111111-1111-4111-b111-111111111111', b='22222222-2222-4222-b222-222222222222'
  const asUser=id=>"set role authenticated; select set_config('request.jwt.claim.sub','"+id+"',false); "
  let started=false
  try {
    invoke('initdb',['-D',data,'--no-locale','-A','trust','-U','fixture'])
    invoke('pg_ctl',['-D',data,'-l',join(dir,'server.log'),'-o',"-h '' -k "+dir+" -p "+port+" -c wal_level=logical",'-w','start'])
    started=true
    sql(`create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid stable language sql as
        $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth,public to authenticated;
      insert into auth.users values ('${a}'),('${b}');
      create publication supabase_realtime;`)
    sql(readFileSync(new URL('../supabase/migrations/20261210224500_beat_by_beat.sql',import.meta.url),'utf8'))
    // Model the deployed API's read/update privileges; the application's actual
    // RLS, RPC and uniqueness constraints come from the unmodified migration.
    sql('grant select on public.beat_rooms,public.beat_steps to authenticated; grant update on public.beat_steps to authenticated')
    sql(asUser(a)+`select public.claim_beat_step('${code}',4,'Backbeat');
      update beat_steps set sound='snare',active=true where room_id=(select id from beat_rooms where code='${code}')
        and owner_id=auth.uid() and step_index=4;`)
    sql(asUser(b)+`select public.claim_beat_step('${code}',15,'Witness');
      update beat_steps set active=false where room_id=(select id from beat_rooms where code='${code}') and owner_id=auth.uid() and step_index=15;`)
    const room="room_id=(select id from beat_rooms where code='"+code+"')"
    assert.equal(sql(asUser(a)+`select sound||':'||active from beat_steps where ${room} and step_index=4`).split('\n').at(-1),'snare:true')
    sql(asUser(a)+`do $$ begin
      begin
        update beat_steps set step_index=15 where ${room} and owner_id=auth.uid() and step_index=4;
        raise exception 'occupied seat unexpectedly replaced';
      exception when unique_violation then null; end;
      if not exists(select 1 from beat_steps where ${room} and owner_id=auth.uid() and step_index=4)
      then raise exception 'original role lost'; end if;
      end $$;`)
    assert.equal(sql(asUser(a)+`with changed as (update beat_steps set active=true where ${room} and step_index=15 returning *)
      select count(*) from changed;`).split('\n').at(-1),'0')
    sql(asUser(a)+`update beat_steps set step_index=14,display_name='Conductor',active=false where ${room} and step_index=4 and owner_id=auth.uid();`)
    assert.equal(sql(asUser(b)+`select string_agg(step_index||':'||display_name||':'||active,',' order by step_index) from beat_steps where ${room};`).split('\n').at(-1),'14:Conductor:false,15:Witness:false')
    assert.equal(sql('select count(*) from beat_rooms'),'1')
  } finally {
    if(started) invoke('pg_ctl',['-D',data,'-m','fast','-w','stop'])
    rmSync(dir,{recursive:true,force:true})
  }
})
