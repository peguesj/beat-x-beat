// Real app + Chrome + two isolated browser identities. Only the Supabase client is
// substituted; no public room, real identity, or production connection is used.
// Optional: QR_DECODER_MODULE=/absolute/path/to/jsqr to decode the displayed codes.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp, writeFile, rm, mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join, resolve} from 'node:path'
import {createServer} from 'vite'

const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const temporary = await mkdtemp(join(tmpdir(), 'bxb-stage-browser-'))
const fixtureModule = join(temporary, 'fixture.js')
const roles = ['conductor', 'downbeat', 'backbeat', 'witness']
const dialog = page => page.locator('#builder-role-dialog')
const card = (page, slug) => page.locator(`[data-role-card="${slug}"]`)
const room = {code:'beat-by-beat', id:'public-room', bpm:112}
const rooms = [room], steps = [], writes = [], events = [], errors = [], clients = []

// This is intentionally a narrow SDK fixture. Unknown tables/operations fail;
// the application still loads snapshots, dispatches claims and subscribes itself.
function fixtureClient() {
  return {
    auth: {getSession: async () => ({data:{session:{user:{id:await window.stageIdentity()}}}})},
    from(table) {
      const request = {table, filters:[], op:'read'}
      const q = {
        select() {return q},
        maybeSingle() {request.single=true; return q},
        order() {return q},
        eq(k,v) {request.filters.push([k,v]); return q},
        update(values) {request.op='update'; request.values=values; return q},
        then(onValue,onError) {return window.stageQuery(request).then(onValue,onError)}
      }
      return q
    },
    rpc(name,args) {return window.stageQuery({op:'claim',name,args})},
    channel() {
      const subscriptions = []
      const channel = {
        on(type,opts,cb) {
          if(type!=='postgres_changes') throw Error('Unexpected subscription '+type)
          subscriptions.push([opts,cb]); return channel
        },
        subscribe(cb) {
          window.addEventListener('fixture-commit', event => {
            const payload = event.detail
            for (const [opts,fn] of subscriptions) {
              const [key,expected] = (opts.filter||'').split('=eq.')
              if ((opts.table === '*' || opts.table === payload.table)
                && (!key || expected===String(payload.new?.[key]))
                && (opts.event==='*' || opts.event===payload.eventType)) fn(payload)
            }
          })
          queueMicrotask(()=>cb?.('SUBSCRIBED')); return channel
        },
        unsubscribe(){}
      }
      return channel
    },
    removeChannel(){}
  }
}

function query(identity, req) {
  if (req.op==='claim') {
    assert.equal(req.name,'claim_beat_step')
    const {p_room_code:code,p_step_index:index,p_display_name:name}=req.args
    writes.push({identity,op:'claim',code,index})
    let target=rooms.find(r=>r.code===code)
    if (!target) {target={code,id:'room:'+code,bpm:112};rooms.push(target)}
    if (steps.some(s=>s.room_id===target.id && (s.step_index===index||s.owner_id===identity)))
      return {error:{message:'that beat is already taken'}}
    const step={room_id:target.id,step_index:index,owner_id:identity,display_name:name,sound:'kick',active:true,color:'#ff5c35',updated_at:new Date().toISOString()}
    steps.push(step); events.push({eventType:'INSERT',table:'beat_steps',new:{...step},old:{}})
    return {data:step,error:null}
  }
  assert.ok(['beat_rooms','beat_steps'].includes(req.table),'unexpected table '+req.table)
  const result=(req.table==='beat_rooms'?rooms:steps).filter(row=>req.filters.every(([key,val])=>row[key]===val))
  if (req.op==='update') {
    const owned=result.filter(step=>step.owner_id===identity)
    writes.push({identity,op:'update'})
    owned.forEach(step=>{Object.assign(step, req.values);events.push({eventType:'UPDATE',table:'beat_steps',new:{...step},old:{}})})
    return {data:req.single?owned[0]??null:owned,error:null}
  }
  assert.equal(req.op,'read')
  return {data:req.single?result[0]??null:result,error:null}
}

await writeFile(fixtureModule, 'export const createClient = '+fixtureClient.toString())
const server = await createServer({configFile:false, envDir:false, cacheDir:join(temporary,'cache'),
  resolve:{alias:{'@supabase/supabase-js':fixtureModule}}, optimizeDeps:{noDiscovery:true},
  server:{host:'127.0.0.1',port:0,hmr:false,fs:{allow:[process.cwd(),temporary]}},logLevel:'error',
  define:{'import.meta.env.VITE_SUPABASE_URL':'"https://fixture.invalid"','import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY':'"fixture"',
    'import.meta.env.VITE_ROOM_CODE':JSON.stringify(room.code)}})
let browser, base
try {
  await server.listen()
  base='http://127.0.0.1:'+server.httpServer.address().port
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
  async function open(identity, path, {width=1200,day='2026-12-11T02:30:00Z'}={}) {
    const ctx=await browser.newContext({viewport:{width,height:840},reducedMotion:'reduce',timezoneId:'Asia/Tokyo'})
    await ctx.route('**/*', r=>new URL(r.request().url()).origin===base?r.continue():r.abort())
    const p=await ctx.newPage()
    p.setDefaultTimeout(6000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.exposeFunction('stageIdentity',()=>identity)
    await p.exposeFunction('stageQuery',req=>query(identity,req))
    await p.clock.setFixedTime(new Date(day))
    await p.goto(base+path)
    await p.locator('#stage-roles-open').waitFor({state:'attached'})
    clients.push(p)
    return p
  }
  async function publish() {
    for(const payload of events.splice(0)) await Promise.all(clients.map(p=>
      p.evaluate(value=>dispatchEvent(new CustomEvent('fixture-commit',{detail:value})),payload)))
  }
  async function screenshot(page,name) {
    if(!process.env.STAGE_SCREENSHOTS) return
    const dir=resolve(process.env.STAGE_SCREENSHOTS); await mkdir(dir,{recursive:true})
    await page.screenshot({path:join(dir,name+'.png')})
  }
  const host=await open('host','/')
  await dialog(host).waitFor()
  await host.locator('#live').filter({hasText:'LIVE'}).waitFor()
  assert.equal(await dialog(host).locator('[data-role-card]').count(),4)
  const qrRead=process.env.QR_DECODER_MODULE && require(process.env.QR_DECODER_MODULE)
  for(const slug of roles) {
    const tile=card(host,slug)
    await tile.locator('[data-role-status]').filter({hasText:/open/i}).waitFor()
    const url=new URL(await tile.locator('[data-role-link]').getAttribute('href'),base)
    assert.equal(url.pathname,'/');assert.equal(url.search,'?stage='+slug)
    const img=tile.locator('img')
    const pixels=await img.evaluate(async (image,decode)=>{
      await image.decode()
      const w=Math.round(image.getBoundingClientRect().width)
      if(w<48) throw Error('QR too small or not visible')
      if(!decode) return null
      const canvas=document.createElement('canvas');canvas.width=canvas.height=w
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,w,w)
      return {width:w,data:[...ctx.getImageData(0,0,w,w).data]}
    },!!qrRead)
    if(qrRead) assert.equal(qrRead(new Uint8ClampedArray(pixels.data),pixels.width,pixels.width)?.data,
      'https://bxb.lgtm.build/?stage='+slug,'decoded visible QR '+slug)
  }
  await screenshot(host,'stage-desktop')
  for (const method of ['escape','button','escape']) {
    if (method==='button') await host.locator('#stage-roles-close').click()
    else await host.keyboard.press('Escape')
    await dialog(host).waitFor({state:'hidden'})
    assert.equal(await host.evaluate(()=>document.activeElement.id),'stage-roles-open')
    await host.keyboard.press('Enter');await dialog(host).waitFor()
  }
  assert.equal(writes.length,0,'visiting or reopening never takes a role')
  console.log('PASS event date in New York, four role links/images, Escape and keyboard reopen'+(qrRead?', decoded all four QR pixels':''))

  // A real pad claim made outside the picker must also update its corresponding role.
  query('existing-player',{op:'claim',name:'claim_beat_step',args:{p_room_code:room.code,p_step_index:0,p_display_name:'Kick owner'}})
  await publish()
  await card(host,'downbeat').locator('[data-role-status]').filter({hasText:/Kick owner/i}).waitFor()
  const player=await open('new-player','/',{width:320})
  await card(player,'backbeat').locator('[data-role-status]').filter({hasText:/open/i}).waitFor()
  await screenshot(player,'stage-phone-roster')
  assert.equal(await dialog(player).evaluate(el=>el.scrollWidth>el.clientWidth+1),false,'four-role roster fits narrow screens')
  await card(player,'backbeat').locator('[data-role-link]').click()
  const contender=await open('second-player','/?stage=backbeat')
  await contender.locator('#stage-claim-name').fill('Second player')
  await dialog(player).waitFor()
  await player.locator('#stage-claim-name').fill('Nia')
  await screenshot(player,'stage-phone')
  assert.equal(await player.evaluate(()=>[document.documentElement,document.querySelector('#builder-role-dialog')].some(el=>el.scrollWidth>el.clientWidth+1)),false,'no horizontal overflow at 320px')
  assert.equal(writes.filter(w=>w.identity==='new-player').length,0,'scanning does not take a role')
  await player.locator('#stage-claim-submit').click()
  await player.locator('#stage-role-enter').waitFor()
  assert.equal(steps.find(s=>s.owner_id==='new-player')?.step_index,4)
  assert.equal(steps.find(s=>s.owner_id==='new-player')?.sound,'snare')
  // Both forms saw an open slot before the transaction. Withhold the mock
  // notification so the losing browser must reconcile from the rejected claim.
  await contender.locator('#stage-claim-submit').click()
  await contender.locator('#stage-selection-status').filter({hasText:/Nia/}).waitFor()
  assert.equal(await contender.locator('#stage-claim-submit').isVisible(),false)
  assert.equal(steps.some(s=>s.owner_id==='second-player'),false)
  await publish()
  await card(host,'backbeat').getByText(/Nia/).first().waitFor()
  const count=writes.length
  const late=await open('late','/?stage=backbeat',{width:390})
  await late.locator('#stage-selection-status').filter({hasText:/Nia/}).waitFor()
  assert.equal(await late.locator('#stage-claim-submit').isVisible() && await late.locator('#stage-claim-submit').isEnabled(),false)
  assert.equal(writes.length,count,'occupied deep link cannot replace owner')
  console.log('PASS public pad state, scan-to-claim, fresh and already-open browsers see owner; phone reflow')

  const nextDay=await open('after','/',{day:'2026-12-11T05:01:00Z'})
  await nextDay.locator('#live').filter({hasText:'LIVE'}).waitFor()
  assert.equal(await dialog(nextDay).isVisible(),false)
  const station=await open('witness','/?stage=witness',{day:'2026-12-11T05:01:00Z'})
  await station.locator('#stage-claim-name').fill('Jo')
  await station.locator('#stage-claim-submit').click()
  await station.locator('#stage-role-enter').waitFor()
  await station.locator('#stage-role-enter').click()
  assert.equal(await station.evaluate(()=>document.activeElement.id),'board','entering as Witness focuses the live board')
  assert.ok(steps.find(s=>s.owner_id==='witness' && s.room_id!==room.id),'witness does not consume a musical beat')
  await publish()
  await card(host,'witness').getByText(/Jo/).first().waitFor()
  await host.context().setOffline(true)
  await card(host,'conductor').locator('[data-role-status]').filter({hasText:/unavailable/i}).waitFor()
  await card(host,'conductor').locator('[data-role-link]').click()
  assert.equal(await host.locator('#stage-claim-submit').isVisible(),false,'do not offer a stale offline claim')
  await host.context().setOffline(false)
  await host.locator('#stage-selection-status').filter({hasText:/open/i}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS rejected simultaneous claim reconciled, after-event deep links, non-playing role, offline/online transition; zero page errors')
} finally {
  await browser?.close();await server.close();await rm(temporary,{recursive:true,force:true})
}
