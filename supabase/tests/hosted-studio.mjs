// Explicit smoke check for the Builder Day project only. Requires its publishable
// key and a linked CLI with cleanup permission. Creates and removes its own data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { seeds } from '../../src/arrangement.js'

const ref='gvogxbdttzfeqmmwumva'
const url=process.env.VITE_SUPABASE_URL
assert.equal(new URL(url).hostname,ref+'.supabase.co')
assert.ok(process.argv.includes('--hosted'),'Use --hosted only for an authorized hosted check')
const sql=(query,read=false)=>JSON.parse(execFileSync('supabase',['db','query','--remote='+ref,read?'--read-only':'--yes','--output-format','json',query],{encoding:'utf8',stdio:['ignore','pipe','pipe']}))
sql('select 1',true)
const room='proof-'+randomUUID().slice(0,20), label='Studio verification '+room
const ids=[], clients=[], checks=[], uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
let project,channel
const mark=name=>{checks.push(name); console.log(name)}
const ok=r=>{if(r.error)throw new Error(r.error.code+': '+r.error.message);return r.data}
const rpc=async(c,n,args)=>ok(await c.rpc(n,args))
let failed
try {
 for(let n=0;n<2;n++) {
  const c=createClient(url,process.env.VITE_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:false}})
  clients.push(c)
  const {user,session}=ok(await c.auth.signInAnonymously())
  assert.match(user.id,uuid); assert.ok(user.is_anonymous); ids.push(user.id)
  await c.realtime.setAuth(session.access_token)
 }
 const [owner,peer]=clients
 const doc=structuredClone(seeds[0]);doc.title=label
 const saved=await rpc(owner,'create_studio_project',{p_document:doc})
 project=saved.id; assert.match(project,uuid);assert.deepEqual(saved.document,doc)
 mark('Authenticated project creation and seed round trip')
 assert.equal(await rpc(peer,'load_studio_project',{p_project_id:project}),null)
 const share=role=>rpc(owner,'set_studio_member',{p_project_id:project,p_user_id:ids[1],p_role:role})
 await share('viewer')
 const load=()=>rpc(peer,'load_studio_project',{p_project_id:project})
 assert.equal((await load()).role,'viewer')
 const trySave=(c,rev,data)=>c.rpc('save_studio_project',{p_project_id:project,p_expected_revision:rev,p_document:data})
 assert.equal((await trySave(peer,1,doc)).error?.code,'42501')
 mark('Outsider read isolation and viewer write denial')
 await share('editor')
 for(const [i,c] of clients.entries())await rpc(c,'claim_beat_step',{p_room_code:room,p_step_index:i*4,p_display_name:'Studio proof '+i})
 let result=ok(await peer.from('beat_steps').update({sound:'snare'}).eq('owner_id',ids[1]).select('step_index')); assert.deepEqual(result,[{step_index:4}])
 let eventResolve; const event=new Promise(r=>eventResolve=r)
 channel=peer.channel(room).on('postgres_changes',{event:'UPDATE',schema:'public',table:'projects',filter:'id=eq.'+project},p=>{if(p.new.id===project&&p.new.revision===2)eventResolve(p.new.revision)})
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Realtime subscribe timeout')),15000);channel.subscribe(s=>{if(s==='SUBSCRIBED'){clearTimeout(timer);resolve()}else if(['CHANNEL_ERROR','TIMED_OUT'].includes(s)){clearTimeout(timer);reject(new Error(s))}})})
 const cap=await rpc(owner,'capture_studio_jam',{p_project_id:project,p_expected_revision:1,p_room_code:room})
 assert.equal(cap.revision,2)
 const latest=cap.document.movements.at(-1);assert.equal(latest.bars,1)
 const clips=cap.document.clips.filter(c=>c.movementId===latest.id)
 const pat=c=>cap.document.patterns.find(p=>p.id===c.patternId).steps
 const hits=Object.fromEntries(clips.map(c=>[cap.document.tracks.find(t=>t.id===c.trackId).sound,pat(c)]))
 assert.deepEqual(hits,{kick:[0],snare:[4]})
 ok(await peer.from('beat_steps').update({active:false}).eq('owner_id',ids[1]))
 assert.deepEqual((await load()).document,cap.document)
 mark('Two-person live jam captured atomically and isolated from subsequent edits')
 await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(new Error('Committed realtime notification timeout')),15000);event.then(v=>{clearTimeout(timer);res(v)})})
 mark('Second authenticated client received committed revision via Realtime')
 const next=structuredClone(cap.document); next.bpm+=1
 assert.equal(ok(await trySave(peer,2,next)).revision,3)
 assert.equal((await trySave(owner,2,cap.document)).error?.code,'40001')
 assert.deepEqual((await load()).document,next)
 await share(null);assert.equal(await load(),null)
 mark('Invited editor saved, stale edit rejected, access revoked')
} catch(e){failed=e} finally{
 if(channel)await clients[1].removeChannel(channel)
 for(const c of clients){await c.removeAllChannels();c.realtime.disconnect()}
 if(ids.length){
  assert.ok(ids.every(id=>uuid.test(id)));if(project)assert.match(project,uuid)
  const list=ids.map(i=>"'"+i+"'").join(',')
  // The random room code and exact identities were generated by this run.
  const delproj=project?"delete from public.projects where id='"+project+"' and owner_id='"+ids[0]+"' and title='"+label+"';":''
  sql("begin; "+delproj+" delete from public.beat_rooms where code='"+room+"'; delete from auth.users where id in ("+list+") and is_anonymous=true; commit;")
  const probe=sql("select (select count(*) from auth.users where id in ("+list+")) + (select count(*) from public.beat_rooms where code='"+room+"') "+(project?"+ (select count(*) from public.projects where id='"+project+"')":"")+" as remaining",true)
  assert.match(JSON.stringify(probe),/"remaining":(?:0|"0")(?=[,}])/)
  mark('Exact synthetic records and identities removed and absence independently queried')
 }
}
if(failed)throw failed
mkdirSync('evidence',{recursive:true})
writeFileSync('evidence/hosted-studio.json',JSON.stringify({testedAt:new Date().toISOString(),projectRef:ref,migration:'20261210233000',checks},null,2)+'\n')
