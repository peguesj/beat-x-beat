// Run from the checkout root: PLAYWRIGHT_MODULE=/path/to/playwright node tests/session-browser.mjs
// Two independent Chrome identities drive the actual UI. A shared local fixture
// replaces src/cloud.js: this checks the browser contract, not a hosted database.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'
import jsQR from 'jsqr'
import {fresh} from '../src/arrangement.js'

const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const cacheDir = await mkdtemp(join(tmpdir(), 'beat-session-browser-'))
const server = await createServer({configFile:false, envDir:false, cacheDir, logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false}})
const project = 'a0000000-0000-4000-8000-000000000001'
const session = 'b0000000-0000-4000-8000-000000000001'
const actorIds = {host:'c0000000-0000-4000-8000-000000000001', guest:'c0000000-0000-4000-8000-000000000002'}
const tokens = ['d0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002']
const title = 'First Four rehearsal'
const unavailable = 'This invitation is no longer available.'
const calls = [], unexpected = [], external = [], errors = [], requests = []
const db = {document:null, open:false, ended:false, token:null, expired:false, roster:new Map()}
const count = (name, actor) => calls.filter(c => c.name===name && (!actor || c.actor===actor)).length
const reject = (message, code='42501') => {throw Object.assign(Error(message), {code})}

function invoke(actor, name, args = {}) {
  calls.push({actor,name})
  const id = actorIds[actor]
  switch (name) {
    case 'connect': return id
    case 'create_studio_project': {
      assert.equal(actor,'host'); assert.equal(args.p_document.title,title)
      db.document = args.p_document
      return {id:project, role:'owner', revision:1, document:db.document}
    }
    case 'load_studio_project': {
      if (args.p_project_id === project && actor === 'host') return {id:project, role:'owner',revision:1,document:db.document}
      if (actor === 'guest' && ['editor','viewer'].includes(args.p_project_id)) {
        return {id:args.p_project_id,role:args.p_project_id,revision:1,document:{...fresh(0),title:'Other project'}}
      }
      return null
    }
    case 'open_jam_session': {
      assert.equal(actor,'host'); assert.equal(args.p_project_id,project); assert.equal(args.p_display_name,'Ada')
      db.open = true; db.ended = false
      if (!db.roster.has(id)) db.roster.set(id,{user_id:id,display_name:'Ada',role:'lead'})
      return session
    }
    case 'issue_jam_invite': {
      assert.equal(actor,'host'); assert.equal(args.p_session_id,session); assert.ok(db.open && !db.ended)
      const token = tokens[count(name)-1]
      assert.ok(token,'Unexpected invitation rotation')
      db.expired = false; db.token = token
      return token
    }
    case 'preview_jam_invite':
    case 'join_jam_session': {
      if (db.ended || db.expired || !db.token || args.p_token!==db.token) reject(unavailable)
      if (name === 'preview_jam_invite') return db.document.title
      assert.equal(actor,'guest'); assert.equal(args.p_display_name,'Jo')
      if (!db.roster.has(id)) db.roster.set(id,{user_id:id,display_name:'Jo',role:'listener'})
      return session
    }
    case 'readJamSession': {
      assert.equal(args.id,session)
      if (!db.roster.has(id)) reject('Session unavailable.')
      return {id:session, status:db.ended?'closed':'open', members:[...db.roster.values()]}
    }
    case 'end_jam_session':
      assert.equal(actor,'host'); assert.equal(args.p_session_id,session)
      db.ended=true; db.open=false; db.token=null
      return null
    default:
      unexpected.push({actor,name})
      throw Error('Unexpected operation: '+name)
  }
}

let browser
try {
  await server.listen()
  const base = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
  async function setup(actor, viewport, enabled=true) {
    const ctx = await browser.newContext({viewport, reducedMotion:'reduce', serviceWorkers:'block'})
    ctx.setDefaultTimeout(6500)
    const stub = [
      'export const configured=true, sessionsEnabled='+String(enabled),
      'async function call(name,args){const r=await window.__sessionFixture(name,args); if(r.error) throw Object.assign(Error(r.error.message),{code:r.error.code}); return r.value}',
      'export const connect=()=>call("connect")',
      'export const rpc=(name,args)=>call(name,args)',
      'export const readJamSession=id=>call("readJamSession",{id})',
      'export const watch=()=>()=>{}',
      'export const library=()=>call("library")'
    ].join('\n')
    await ctx.exposeFunction('__sessionFixture', (name,args) => {
      try {return {value:invoke(actor,name,args)}} catch(e) {
        if (!e.code || e.code==='ERR_ASSERTION') unexpected.push({actor,name,error:e.message})
        return {error:{message:e.message,code:e.code}}
      }
    })
    await ctx.route('**/*', route => {
      const u = new URL(route.request().url())
      if (u.origin!==base) {external.push(u.origin); return route.abort()}
      requests.push(u.pathname+u.search)
      if (u.pathname==='/src/cloud.js') return route.fulfill({contentType:'application/javascript',body:stub})
      return route.continue()
    })
    ctx.on('page', page => page.on('pageerror', e => errors.push(e.message)))
    return ctx
  }
  const host = await setup('host',{width:768,height:1024})
  const guest = await setup('guest',{width:390,height:844})
  await host.grantPermissions(['clipboard-read','clipboard-write'], {origin:base})
  const h = await host.newPage(), g = await guest.newPage()
  const H = id=>h.locator('#'+id), G = id=>g.locator('#'+id)
  const state = value=>g.locator('#join-screen[data-state="'+value+'"]').waitFor()
  const noOverflow = async page=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Page overflows '+page.viewportSize().width+'px')
  async function openPanel(id) {
    if (!await H(id).evaluate(e=>e.open)) await H(id).locator(':scope > summary').click()
  }
  // A raster screenshot checks the symbol actually displayed (independent of
  // alt text, href, input value and the application's QR encoder).
  async function verifyShare(index) {
    const qr = H('host-qr')
    await qr.waitFor()
    await qr.evaluate(e=>e.decode())
    const screenshot = await qr.screenshot()
    const rgba = await h.evaluate(async encoded=>{
      const img = new Image(); img.src='data:image/png;base64,'+encoded; await img.decode()
      const canvas=document.createElement('canvas'); canvas.width=img.width; canvas.height=img.height
      const ctx=canvas.getContext('2d'); ctx.drawImage(img,0,0)
      const bytes=ctx.getImageData(0,0,img.width,img.height).data
      let text=''
      for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192))
      return {width:img.width,height:img.height,data:btoa(text)}
    }, screenshot.toString('base64'))
    const result = jsQR(Uint8ClampedArray.from(Buffer.from(rgba.data,'base64')),rgba.width,rgba.height)
    assert.ok(result, 'The rendered invitation must decode as a QR')
    const link = await H('host-link').inputValue()
    assert.equal(result.data,link)
    assert.equal(link,base+'/join/#invite='+tokens[index])
    await h.bringToFront()
    await H('host-copy').focus(); await h.keyboard.press('Enter')
    await h.waitForFunction(async expected=>await navigator.clipboard.readText()===expected,link)
    assert.equal(count('issue_jam_invite'),index+1,'Copying must not rotate the link')
    return link
  }

  await h.goto(base+'/demo/')
  await openPanel('compose')
  await H('project-title').fill(title)
  await H('project-form').getByRole('button').click()
  await openPanel('sharing')
  assert.equal(count('create_studio_project'),0)
  await H('create').click()
  await H('host-start').waitFor()
  assert.equal(count('create_studio_project'),1)
  assert.equal(count('open_jam_session'),0,'Saving a project must not open a gathering')
  await H('host-name').fill('Ada')
  await H('host-start').click()
  await H('host-invite').waitFor()
  assert.equal(count('open_jam_session'),1)
  assert.equal(count('issue_jam_invite'),0,'Opening must not issue or rotate an invitation')
  await H('host-invite').click()
  const first = await verifyShare(0)
  await noOverflow(h)
  console.log('PASS tablet host: explicit save → open → invite; rendered QR independently decodes to the copied URL')

  await g.goto(first)
  await state('preview')
  assert.equal(await G('join-title').textContent(),title)
  assert.equal(count('join_jam_session','guest'),0)
  assert.equal(count('readJamSession','guest'),0,'Preview must not fetch the roster')
  assert.equal(count('load_studio_project','guest'),0,'Preview must not fetch the score')
  assert.deepEqual([...db.roster.keys()],[actorIds.host])
  await noOverflow(g)
  await G('join-name').fill('A'.repeat(25)); await G('join-submit').click()
  assert.equal(await G('join-name').getAttribute('aria-invalid'),'true')
  assert.equal(count('join_jam_session','guest'),0,'An invalid display name is not an admission attempt')

  // The invitation is valid at preview but expires before the guest commits.
  db.expired=true
  await G('join-name').fill('Jo'); await G('join-submit').click()
  await state('unavailable')
  assert.equal(db.roster.has(actorIds.guest),false)
  assert.equal(count('readJamSession','guest'),0)
  assert.equal(count('issue_jam_invite'),1)
  await H('host-replace').click()
  assert.equal(count('issue_jam_invite'),1,'Asking to replace must show confirmation first')
  await H('host-confirm-replace').click()
  await h.waitForFunction(token=>document.querySelector('#host-link')?.value.endsWith(token),tokens[1])
  const second = await verifyShare(1)
  await g.goto(first); await state('unavailable')
  assert.equal(await G('join-submit').isVisible(),false)
  await g.goto(second); await state('preview')
  assert.equal(db.roster.has(actorIds.guest),false)
  await G('join-name').fill('Jo'); await G('join-submit').focus(); await g.keyboard.press('Enter')
  await state('roster')
  assert.match(await G('join-status').textContent(),/listener/i)
  assert.match(await G('join-roster').innerText(),/Jo[\s\S]*listener/i)
  assert.equal(db.roster.get(actorIds.guest).role,'listener')
  assert.equal(count('join_jam_session','guest'),2,'One explicit expired attempt and one explicit success')
  assert.equal(new URL(g.url()).hash,'','Remove the bearer fragment after admission')
  assert.equal(count('load_studio_project','guest'),0)
  assert.equal(await g.locator('#desk, #ens-apply, #host-start').count(),0)
  await g.reload(); await state('roster')
  assert.equal(db.roster.size,2)
  assert.equal(count('join_jam_session','guest'),2,'Resume is a read, not another admission')
  await H('host-refresh').click()
  await H('host-roster').getByText('Jo',{exact:false}).first().waitFor()
  assert.equal(count('issue_jam_invite'),2,'Refresh must not issue another invitation')
  console.log('PASS phone guest: project-title preview only, expiry after preview, deliberate replacement, listener join and roster resume')

  await H('host-end').click()
  assert.equal(count('end_jam_session'),0,'Opening the end confirmation cannot close the room')
  await H('host-confirm-end').click()
  await h.waitForFunction(()=>!document.querySelector('#host-confirm-end')?.offsetWidth)
  await G('join-refresh').click(); await state('closed')
  assert.equal(count('end_jam_session'),1)
  await g.goto(second); await state('unavailable')
  await g.goto(base+'/demo/?project='+project)
  await g.getByRole('heading',{name:'This project could not be opened.'}).waitFor()
  assert.equal(await G('work').isVisible(),false)
  assert.equal(await G('host-start').isVisible(),false)
  for(const role of ['editor','viewer']) {
    await g.goto(base+'/demo/?project='+role)
    await g.getByRole('heading',{name:'Other project'}).waitFor()
    assert.equal(await G('host-start').isVisible(),false,role+' cannot host')
  }
  const direct = await guest.newPage()
  const readsBefore = count('preview_jam_invite')
  await direct.goto(base+'/join/')
  await direct.locator('#join-screen[data-state="missing"]').waitFor()
  assert.equal(await direct.locator('#join-submit').isVisible(),false)
  await direct.goto(base+'/join/#invite=not-an-invitation')
  await direct.locator('#join-screen[data-state="unavailable"]').waitFor()
  assert.equal(count('preview_jam_invite'),readsBefore,'Missing/malformed links do not reach the server')
  await noOverflow(direct)

  const disabled = await setup('guest',{width:320,height:720},false)
  const off = await disabled.newPage(), before = calls.length
  await off.goto(second)
  await off.locator('#join-screen[data-state="disabled"]').waitFor()
  assert.match(await off.locator('#join-title').textContent(),/invitations.*available/i)
  assert.equal(await off.locator('#join-submit').isVisible(),false)
  assert.equal(calls.length,before,'A disabled route must not sign in or fetch a session')
  await noOverflow(off)
  assert.equal(count('create_studio_project'),1)
  assert.equal(count('issue_jam_invite'),2)
  assert.ok(requests.every(path=>tokens.every(token=>!path.includes(token))),'Bearer stays in the fragment of navigation requests')
  assert.deepEqual(unexpected,[]); assert.deepEqual(errors,[]); assert.deepEqual(external,[])
  console.log('PASS closed/denied/disabled and uninvited routes; no project authority, external requests or unintended token issuance')
} finally {
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
