// Run from the checkout root with PLAYWRIGHT_MODULE set to an installed Playwright.
// By default the SDK/database fixture uses real loopback HTTP + SSE. Alternatively
// PERSONAL_RUNNER_ORIGIN=http://127.0.0.1:<port> tests the running local rehearsal.
// Optional PERSONAL_SCREENSHOTS_DIR writes two screenshots with the share link masked.
// Browser timestamps share the host monotonic clock. Start: the dispatched trusted
// click in the player. End: observer DOM exposes the expected visible state.
// Neither synthetic transport nor a desktop viewport emulation proves real-device
// network latency, physical paint, audio latency, or timing between speakers.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises'
import {tmpdir, platform, arch} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'

const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const localRunner=process.env.PERSONAL_RUNNER_ORIGIN?new URL(process.env.PERSONAL_RUNNER_ORIGIN):null
if(localRunner) assert.ok(localRunner.protocol==='http:' && ['127.0.0.1','localhost','[::1]'].includes(localRunner.hostname)
  && !localRunner.username && !localRunner.password && localRunner.pathname==='/' && !localRunner.hash && !localRunner.search,
  'The integration runner must be a loopback HTTP origin; never target the public site.')
const warmups = 3, sampleCount = 24, deadlineMs = 4000
const round = n => Math.round(n * 10) / 10
function stats(samples) {
  assert.equal(samples.length, sampleCount, 'every timed click must arrive')
  const ordered = [...samples].sort((a,b) => a-b)
  return {n:samples.length,p50Ms:round(ordered[Math.ceil(.50*ordered.length)-1]),
    p95Ms:round(ordered[Math.ceil(.95*ordered.length)-1]),maxMs:round(ordered.at(-1)),samplesMs:samples.map(round)}
}

// Do not include Playwright actionability/autowait or the IPC round-trip used
// to collect results in the reported latency. Install the listener/observer
// before each click, compare the actual final text, and use no test sleeps.
async function measureChange({actor, witness, action, target, expected}) {
  await action.evaluate(el => {
    globalThis.personalInputStamp = null
    el.addEventListener('click', event => {
      if (event.isTrusted) globalThis.personalInputStamp = performance.timeOrigin + performance.now()
    }, {capture:true,once:true})
  })
  await witness.evaluate(({target,expected,deadlineMs}) => {
    const observe = () => {
      const node=document.querySelector(target)
      return node && node.getClientRects().length && getComputedStyle(node).visibility==='visible' && node.textContent===expected
    }
    if(observe()) throw Error('expected transition already visible before input')
    // Resolve on DOM mutation, not on a polling tick. The rendered element must
    // have a layout box, so a hidden duplicate cannot complete the sample.
    globalThis.personalObservedStamp = new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (!observe()) return
        const stamp = performance.timeOrigin + performance.now()
        clearTimeout(timer); observer.disconnect(); resolve(stamp)
      })
      const timer = setTimeout(() => {observer.disconnect();resolve(null)}, deadlineMs)
      observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true})
    })
  },{target,expected,deadlineMs})
  await action.click()
  const [sent, seen] = await Promise.all([actor.evaluate(()=>globalThis.personalInputStamp),
    witness.evaluate(()=>globalThis.personalObservedStamp)])
  assert.equal(typeof sent,'number','trusted input timestamp missing')
  assert.equal(typeof seen,'number','remote state was not visible by deadline')
  assert.ok(seen>=sent,'observer and actor timestamps out of order')
  return seen-sent
}

function fixtureSDK(){
  const uid=window.__personalDevice
  const send=async spec => {
    const response=await fetch('/fixture/query',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({uid,...spec})})
    if(!response.ok) throw Error(await response.text())
    return response.json()
  }
  return {
    auth:{getSession:async()=>({data:{session:{user:{id:uid}}},error:null}),signInAnonymously:async()=>{throw Error('unexpected signup')}},
    from(table){
      const req={table,kind:'read',filters:[]}
      const q={select(){return q},eq(k,v){req.filters.push([k,v]);return q},maybeSingle(){req.single=true;return q},
        order(){return q},update(changes){req.kind='update';req.changes=changes;return q},
        then(yes,no){return send(req).then(yes,no)}}
      return q
    },
    rpc(name,args){return send({kind:'rpc',name,args})},
    channel(topic){
      let spec, deliver, stream
      const chan={on(type,opts,fn){if(type!=='postgres_changes')throw Error('unexpected channel type');spec=opts;deliver=fn;return chan},
        subscribe(status){
          const params=new URLSearchParams({topic,filter:spec.filter,table:spec.table})
          stream=new EventSource('/fixture/events?'+params)
          stream.onopen=()=>status?.('SUBSCRIBED')
          stream.onmessage=message=>deliver(JSON.parse(message.data))
          stream.onerror=()=>status?.('CHANNEL_ERROR')
          return chan
        },
        unsubscribe(){stream?.close()}
      }
      return chan
    },
    removeChannel(c){return c.unsubscribe()}
  }
}

const tmp=await mkdtemp(join(tmpdir(),'bxb-personal-check-'))
const modulePath=join(tmp,'client.js')
await writeFile(modulePath,'export const createClient = '+fixtureSDK.toString())
const rooms=new Map(), rows=[], subscribers=new Set(), errors=[], writes=[]
const allowedCode=/^dm-[a-f0-9]{32}$/
function checkedCode(value){assert.match(value,allowedCode,'no public-stage or unknown room query');return value}
function roomById(id){const r=[...rooms.values()].find(room=>room.id===id);assert.ok(r,'cannot access unscoped or unrelated row');return r}
const fail=message=>({error:{message,code:'23505'},data:null})
function publish(room,record,eventType,old={}){
  for(const client of subscribers) if(client.room===room.id) {
    client.res.write('data: '+JSON.stringify({table:'beat_steps',schema:'public',eventType,new:record,old})+'\n\n')
  }
}
function query(req){
  if(req.kind==='rpc'){
    assert.equal(req.name,'claim_beat_step')
    const {p_room_code,p_step_index:step_index,p_display_name:display_name}=req.args,code=checkedCode(p_room_code)
    if(!rooms.has(code)) rooms.set(code,{id:'room-'+rooms.size,code,bpm:112})
    const room=rooms.get(code)
    if(rows.some(row=>row.room_id===room.id && (row.step_index===step_index || row.owner_id===req.uid))) return fail('already taken')
    const row={room_id:room.id,step_index,display_name,owner_id:req.uid,active:true,sound:'kick',updated_at:new Date().toISOString()}
    rows.push(row);writes.push({uid:req.uid,code});publish(room,row,'INSERT');return {error:null,data:row}
  }
  const filters=Object.fromEntries(req.filters)
  if(req.table==='beat_rooms'){
    assert.equal(req.kind,'read');const room=rooms.get(checkedCode(filters.code))
    return {data:req.single?(room??null):(room?[room]:[]),error:null}
  }
  assert.equal(req.table,'beat_steps');const room=roomById(filters.room_id)
  const result=rows.filter(row=>req.filters.every(([k,v])=>row[k]===v))
  if(req.kind==='update'){
    assert.equal(filters.owner_id,req.uid);assert.ok(Number.isInteger(filters.step_index),'must update only the previously owned role')
    for(const row of result){
      const other=rows.some(s=>s!==row && s.room_id===row.room_id && s.step_index===req.changes.step_index)
      if(other)return fail('duplicate key value violates unique constraint')
      const old={...row};Object.assign(row,{...req.changes,updated_at:new Date().toISOString()})
      writes.push({uid:req.uid,code:room.code});publish(room,row,'UPDATE',old)
    }
  }else assert.equal(req.kind,'read')
  return {data:req.single?(result[0]??null):result,error:null}
}

const server=localRunner?null:await createServer({configFile:false,envDir:false,cacheDir:join(tmp,'vite'),logLevel:'error',optimizeDeps:{noDiscovery:true},
  resolve:{alias:{'@supabase/supabase-js':modulePath}},
  define:{'import.meta.env.VITE_SUPABASE_URL':'"https://fixture.invalid"', 'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':'"fixture"'},
  server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[tmp,process.cwd()]}},
  plugins:[{name:'personal-room-loopback-transport',configureServer(vite){
    vite.middlewares.use(async(req,res,next)=>{
      const url=new URL(req.url,'http://fixture.invalid')
      if(!url.pathname.startsWith('/fixture/'))return next()
      try {
        if(url.pathname==='/fixture/events'){
          assert.equal(url.searchParams.get('table'),'beat_steps')
          const raw=url.searchParams.get('filter')
          assert.ok(raw?.startsWith('room_id=eq.'),'missing per-room event filter')
          const room=roomById(raw.slice('room_id=eq.'.length))
          res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'})
          res.write(': connected\n\n');const entry={room:room.id,res};subscribers.add(entry)
          res.on('close',()=>subscribers.delete(entry));return
        }
        assert.equal(url.pathname,'/fixture/query');assert.equal(req.method,'POST')
        let body='';for await(const chunk of req)body+=chunk
        const result=query(JSON.parse(body));res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result))
      }catch(error){errors.push(error.message);res.statusCode=500;res.end(error.message)}
    })
  }}]})
let browser
const startTime=new Date().toISOString()
try {
  await server?.listen()
  const origin=localRunner?.origin??('http://127.0.0.1:'+server.httpServer.address().port)
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
  async function newDevice(identity,width){
    const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce',serviceWorkers:'block'})
    await ctx.route('**/*',route=>{
      const dst=new URL(route.request().url())
      if(dst.origin!==origin){errors.push('unexpected network origin '+dst.origin);return route.abort()}
      return route.continue()
    })
    if(!localRunner)await ctx.addInitScript(id=>{window.__personalDevice=id},identity)
    const page=await ctx.newPage();page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(e.message))
    return page
  }
  const host=await newDevice('device-a',1280),phone=await newDevice('device-b',390),separate=await newDevice('device-c',320)
  const create=async page=>{
    await page.goto(origin+'/demo-me/',{waitUntil:'domcontentloaded'})
    await page.locator('#me-start').click()
    await page.waitForURL(/#room=[0-9a-f]{32}$/)
    return page.url()
  }
  const role=(page,slug)=>page.locator('[data-choose="'+slug+'"]')
  const own=(page,slug)=>page.locator('[data-slot="'+slug+'"][data-mine="true"]')
  const shared=await create(host),independent=await create(separate)
  assert.notEqual(independent,shared,'starting independently must generate independent rooms')
  const shown=await host.locator('#me-link').evaluate(el=>el.value||el.href||el.textContent)
  assert.equal(shown,shared,'device link points to the selected room')
  await phone.goto(shared,{waitUntil:'domcontentloaded'})
  await role(phone,'backbeat').waitFor()
  if(!localRunner)assert.equal(writes.length,0,'opening a link or generating a rehearsal must not take a public or personal role')
  await phone.locator('#me-room-status[data-state="live"]').waitFor()
  assert.equal(await phone.locator('[data-slot][data-occupied="true"]').count(),0,'room must be empty until explicit role selection')
  await role(host,'witness').click();await own(host,'witness').waitFor()
  await role(phone,'backbeat').click();await own(phone,'backbeat').waitFor()
  const soundTarget='[data-slot="backbeat"] .me-role-state'
  await host.locator(soundTarget).filter({hasText:'Audible'}).waitFor()
  await role(separate,'witness').click();await own(separate,'witness').waitFor()
  assert.equal(await separate.locator('[data-slot="backbeat"]').getAttribute('data-occupied'),'false')
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'phone must not overflow')
  assert.equal(await separate.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'320 px must not overflow')
  assert.equal(await role(host,'backbeat').getAttribute('aria-disabled'),'true','occupied Backbeat cannot be taken by another device')
  const timings=[]
  for(let i=0;i<warmups+sampleCount;i++){
    const muted=i%2===0
    const ms=await measureChange({actor:phone,witness:host,action:phone.locator('#me-toggle'),target:soundTarget,expected:muted?'Muted':'Audible'})
    if(i>=warmups)timings.push(ms)
    assert.equal(await host.locator('[data-slot="backbeat"]').getAttribute('data-active'),String(!muted))
  }
  assert.equal(await separate.locator('[data-slot="backbeat"]').getAttribute('data-occupied'),'false','off-room peer stays isolated')
  if(process.env.PERSONAL_SCREENSHOTS_DIR) {
    await mkdir(process.env.PERSONAL_SCREENSHOTS_DIR,{recursive:true})
    for(const [page,file] of [[host,'desktop-witness.png'],[phone,'mobile-backbeat.png']]) {
      await page.screenshot({path:join(process.env.PERSONAL_SCREENSHOTS_DIR,file),fullPage:true,mask:[page.locator('#me-link')],maskColor:'#222'})
    }
  }
  await role(phone,'downbeat').click();await own(phone,'downbeat').waitFor()
  await host.locator('[data-slot="backbeat"][data-occupied="false"]').waitFor()
  await host.locator('[data-slot="downbeat"][data-occupied="true"]').waitFor()
  await role(host,'conductor').click();await own(host,'conductor').waitFor()
  await host.locator('#me-play').click()
  await host.locator('#me-play[aria-pressed="true"]').waitFor()
  await host.locator('#me-play').click()
  await host.locator('#me-play[aria-pressed="false"]').waitFor()
  await phone.reload();await own(phone,'downbeat').waitFor()
  if(!localRunner){assert.ok([...rooms.keys()].every(code=>allowedCode.test(code)));assert.equal(rooms.size,2)}
  assert.deepEqual(errors,[])
  const report={passed:true,started:startTime,finished:new Date().toISOString(),browser:browser.version(),node:process.version,platform:platform()+'/'+arch(),
    route:'/demo-me/',browsers:3,roles:['conductor','downbeat','backbeat','witness'],
    actorViewport:'390x844',observerViewport:'1280x844',isolationControl:'320x844 separate rehearsal',
    transport:localRunner?'local personal-room runner over loopback HTTP + SSE; separate cookie-authenticated Chrome contexts, no external network or public writes':'Supabase SDK/database fixture over real loopback HTTP + SSE; no external network or public writes',
    metric:'trusted click event in actor to expected visible mute/audible text on witness (DOM, not paint or sound)',warmups,sampleDeadlineMs:deadlineMs,
    stats:stats(timings)}
  console.log(JSON.stringify(report,null,2))
}finally {
  await browser?.close();for(const {res} of subscribers)res.end();await server?.close();await rm(tmp,{force:true,recursive:true})
}
