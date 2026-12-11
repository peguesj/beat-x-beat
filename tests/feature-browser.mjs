// Run from the project root, with the same Playwright/Chrome setup as studio-browser.mjs.
// Saved roles are fixtures at the network module boundary; no live identity/database is used.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createServer} from 'vite'

const require = createRequire(import.meta.url)
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const cacheDir = await mkdtemp(join(tmpdir(), 'beat-feature-check-'))
const server = await createServer({configFile:false, cacheDir, logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false}, define:{'import.meta.env.VITE_SUPABASE_URL':'""'}})
let browser
try {
  await server.listen()
  const base = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
  const context = await browser.newContext({reducedMotion:'reduce', viewport:{width:390,height:844}})
  const cloudStub = `
    import {fresh} from '/src/arrangement.js'
    export const configured=true
    export const connect=async()=> 'test-identity'
    export const watch=()=>()=>{}
    export const library=async()=>[]
    export async function rpc(name,{p_project_id:role}) {
      if(name!=='load_studio_project') throw Error('Unexpected write during tour')
      if(!['owner','editor','viewer'].includes(role)) throw Error('No access')
      return {id:role,role,revision:7,document:{...fresh(0),title:'Private fixture'}}
    }
  `
  await context.route('**/*', route=>{
    const u=new URL(route.request().url())
    if(u.origin!==base) return route.abort()
    if(u.pathname==='/src/cloud.js') return route.fulfill({contentType:'application/javascript',body:cloudStub})
    return route.continue()
  })
  const page = await context.newPage(), errors=[]
  page.on('pageerror', e=>errors.push(e.message))
  const el = id=>page.locator('#'+id)
  async function tour() {
    const opener=page.locator('[data-tour-open]'); await opener.focus(); await page.keyboard.press('Enter')
    const dialog=page.getByRole('dialog')
    await dialog.waitFor(); const steps=[]
    while(await dialog.count()) {
      steps.push(await dialog.innerText())
      if(steps.length>8) throw Error('Tour did not finish')
      await dialog.locator('[data-next]').click()
    }
    assert.equal(await opener.evaluate(e=>e===document.activeElement),true)
    return steps.join('\n')
  }
  // Private entry must not auto-open a studio tour, even with no prior visits.
  await page.goto(base+'/demo/?project=viewer')
  await page.getByRole('heading',{name:'Private fixture'}).waitFor()
  assert.equal(await page.locator('.bxb-tour-dialog[open]').count(),0)
  await page.goto(base+'/demo/')
  const welcome=page.locator('.bxb-tour-dialog[open]')
  await welcome.waitFor()
  await welcome.locator('[data-exit]').click()
  assert.equal(await page.locator('[data-tour-open]').evaluate(n=>n===document.activeElement),true)
  await el('pad-1').click() // keep an unrelated draft alive through the rehearsal
  await el('cast-user').selectOption('note-player')
  assert.match(await el('cast-user').locator(':checked').innerText(),/Mira/)
  assert.match(await tour(),/Mira/)
  assert.equal(await el('ens-note').locator(':checked').innerText(),'Keys · C♯4 · step 01')
  await page.locator('[data-suggestion-kind="location"]').click()
  await el('ens-preview').click()
  await page.waitForFunction(()=>document.querySelector('#ens-clock')?.textContent.includes('Current bar'))
  assert.match(await el('ens-note').locator(':checked').innerText(),/step 01/)
  await el('ens-apply').click()
  assert.match(await el('ens-note').locator(':checked').innerText(),/step 02/)
  const bounds=await el('cast-banner').boundingBox()
  assert.ok(bounds && Math.abs(bounds.y)<2,'banner stays at top while operating suggestions')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  await el('cast-user').selectOption('listener')
  assert.equal(await el('ens-apply').count(),0)
  assert.match(await el('ens-note').locator(':checked').innerText(),/step 02/)
  await el('cast-user').selectOption('leader')
  await el('ens-kind').selectOption('instrument'); await el('ens-target').selectOption('keys')
  await el('ens-assign').click(); await el('cast-user').selectOption('note-player')
  assert.match(await el('cast-user').locator(':checked').innerText(),/Mira.*Instrument.*Keys/)
  const other=page.getByRole('button',{name:/Keys · G4 · step 09/})
  await other.click(); assert.equal(await el('ens-apply').isEnabled(),true)
  await el('cast-user').selectOption('')
  assert.equal(await el('pad-1').getAttribute('aria-pressed'),'true','rehearsal leaves the desk draft untouched')
  page.once('dialog', d=>d.accept())
  await el('seed').selectOption('1')
  assert.match(await el('cast-user').innerText(),/Ren/); assert.doesNotMatch(await el('cast-user').innerText(),/Mira/)
  await el('seed').selectOption('0'); await el('cast-user').selectOption('note-player')
  assert.match(await el('cast-user').locator(':checked').innerText(),/Instrument.*Keys/)
  console.log('PASS sticky seed cast, scoped apply vs audition, reassignment, draft preservation and role guide')
  for(const [role, words] of [['viewer',/inspect.*[Pp]lay/],['editor',/Save changes/],['owner',/grant a collaborator/]]) {
    await page.goto(base+'/demo/?project='+role)
    await page.getByRole('heading',{name:'Private fixture'}).waitFor()
    assert.equal(await el('cast-banner').isVisible(),false)
    assert.match(await tour(),words)
    assert.match(await el('cloud-state').textContent(),/revision 7 · saved/)
  }
  await page.goto(base+'/demo/?project=denied')
  await page.getByRole('heading',{name:'This project could not be opened.'}).waitFor()
  assert.equal(await el('work').isVisible(),false); assert.equal(await el('cast-banner').isVisible(),false)
  assert.match(await tour(),/link alone does not grant access/)
  await page.goto(base+'/')
  await page.waitForFunction(()=>document.getElementById('live')?.textContent==='OFFLINE')
  if (await page.locator('#builder-role-dialog[open]').count()) await page.keyboard.press('Escape')
  assert.match(await tour(),/offline/i)
  await page.goto(base+'/builder-day/')
  assert.match(await tour(),/Witness/)
  assert.deepEqual(errors,[])
  console.log('PASS private owner/editor/viewer and denied-link guides, offline jam and stage sheet; focus restored')
} finally {
  await browser?.close()
  await server.close()
  await rm(cacheDir,{recursive:true,force:true})
}
