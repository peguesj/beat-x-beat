// Build first. Run with an installed Playwright and Chrome (see usage on missing dependency).
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {preview} from 'vite'
const require=createRequire(import.meta.url)
let chromium
try { ({chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright')) }
catch { throw Error('Install Playwright separately or set PLAYWRIGHT_MODULE to its absolute module path. Run npm run build before this test.') }
const server=await preview({preview:{host:'127.0.0.1',port:0,open:false}})
const address=server.httpServer.address()
const base='http://127.0.0.1:'+address.port
let browser
try {
 browser=await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'})
 for(const viewport of [{width:1366,height:850},{width:390,height:844}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  // Measure the Web Audio output signal without relying on a physical speaker.
  await page.addInitScript(()=>{
   const Native=window.AudioContext
   window.__peak=0
   window.AudioContext=class extends Native{
    constructor(...args){super(...args);const tap=this.createAnalyser();tap.fftSize=1024;tap.connect(this.destination)
     const create=this.createGain.bind(this)
     this.createGain=()=>{const g=create(),connect=g.connect.bind(g);g.connect=(node,...rest)=>connect(node===this.destination?tap:node,...rest);return g}
     const data=new Float32Array(tap.fftSize)
     setInterval(()=>{tap.getFloatTimeDomainData(data);for(const v of data)window.__peak=Math.max(window.__peak,Math.abs(v))},12)
    }
   }
  })
  await page.goto(base+'/demo/',{waitUntil:'domcontentloaded'})
  assert.match(await page.title(),/Arrangement studio/)
  const el=id=>page.locator('#'+id)
  await el('seed').waitFor()
  const welcome=page.locator('.bxb-tour-dialog[open]')
  await welcome.waitFor()
  assert.match(await welcome.locator('[data-count]').textContent(), /^Step 1 of /)
  assert.equal(await welcome.locator('[data-tour-source]').getAttribute('href'),'https://github.com/peguesj/beat-x-beat/blob/main/docs/guided-tour.md')
  if(viewport.width===1366){
    await welcome.locator('[data-exit]').focus();await page.keyboard.press('d')
    assert.ok(await welcome.locator('[data-exit]').evaluate(n=>n===document.activeElement),'tour keeps keyboard focus')
  }
  await page.keyboard.press('Escape')
  await welcome.waitFor({state:'detached'})
  assert.ok(await page.locator('[data-tour-open]').evaluate(n=>n===document.activeElement))
  assert.equal(await page.locator('aside ol li').count(),4)
  assert.equal(await page.locator('.pads button').count(),16)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
  assert.equal(await el('pad-0').getAttribute('aria-pressed'),'true')
  if(viewport.width===1366){
    assert.ok(await page.evaluate(()=>matchMedia('(hover: hover) and (pointer: fine)').matches),'desktop must exercise enabled pad shortcuts')
    const padValues=()=>page.locator('.pads button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-pressed')))
    const initial=await padValues()
    await el('play').focus();await page.keyboard.press('d')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'play','D on transport must not move grid focus')
    assert.equal(await el('play').getAttribute('aria-pressed'),'false','D must not start transport')
    assert.deepEqual(await padValues(),initial,'D on transport must not edit the pattern')
    await el('cast-user').focus();await page.keyboard.press('d')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'cast-user','role menu keeps keyboard ownership')
    await el('pad-0').focus();await page.keyboard.press('d')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'pad-1','D on first pad advances one step')
    assert.deepEqual(await padValues(),initial,'moving pad focus does not toggle a hit')
  }
  await el('play').focus();await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.__peak>.001)
  await el('pad-1').focus();await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.querySelector('#clock').textContent.includes('step 4'))
  assert.equal(await el('pad-1').getAttribute('aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'pad-1')
  await el('play').click()
  await el('section-m1').click()
  assert.equal(await el('pad-1').getAttribute('aria-pressed'),'true','shared pattern edit reaches other movements')
  await el('dup').click();assert.equal(await page.locator('aside ol li').count(),5)
  assert.match(await page.locator('aside li').nth(2).innerText(),/Pocket copy/)
  await el('earlier').click();assert.match(await page.locator('aside li').nth(1).innerText(),/Pocket copy/)
  await el('undo').click();assert.match(await page.locator('aside li').nth(2).innerText(),/Pocket copy/)
  await el('undo').click();assert.equal(await page.locator('aside ol li').count(),4)
  await el('mute').click();assert.equal(await el('mute').getAttribute('aria-pressed'),'true')
  await el('solo').click();assert.equal(await el('solo').getAttribute('aria-pressed'),'true')
  await el('loop').click();assert.equal(await el('loop').getAttribute('aria-pressed'),'true')
  await el('reset').click();assert.equal(await el('pad-1').getAttribute('aria-pressed'),'false');assert.equal(await el('mute').getAttribute('aria-pressed'),'false')
  page.on('dialog',dialog=>dialog.accept())
  await el('seed').selectOption({label:'Switchback'});assert.match(await page.locator('h2').innerText(),/Switchback/)
  await el('seed').selectOption({label:'Relay'});await el('section-m2').click();assert.match(await page.locator('h4').innerText(),/Empty bar/)
  await el('pad-0').click();assert.match(await page.locator('h4').innerText(),/variation/);await el('undo').click();assert.match(await page.locator('h4').innerText(),/Empty bar/)
  await page.locator('details').filter({has:el('project-form')}).locator('summary').click()
  await el('project-title').fill('Rehearsal score');await el('tempo').fill('126');await page.getByRole('button',{name:'Apply settings'}).click()
  assert.equal(await page.locator('h2').innerText(),'Rehearsal score')
  await el('movement-name').fill('Coda');await el('length').fill('3');await el('movement-form').getByRole('button').click()
  assert.match(await page.locator('.layout article h3').innerText(),/Coda/)
  await el('pattern').selectOption({label:'Backbeat'});await el('repeats').fill('2');await page.getByRole('button',{name:'Place clip'}).click()
  await el('bar').selectOption('1');assert.match(await page.locator('h4').innerText(),/Backbeat/)
  await el('clear-clip').click();assert.match(await page.locator('h4').innerText(),/Empty bar/)
  await el('undo').click();assert.match(await page.locator('h4').innerText(),/Backbeat/)
  await page.getByRole('link',{name:/Runbook/}).click();assert.match(await page.title(),/Builder Day runbook/)
  await page.getByRole('link',{name:'Arrangement demo'}).click();await el('seed').waitFor()
  assert.equal(await welcome.count(),0,'return to the studio does not steal focus with a second tour')
  assert.match(await page.title(),/Arrangement studio/);assert.deepEqual(errors,[])
  console.log('PASS studio routes, editing, transport, focus, output signal:',viewport)
  await page.close()
 }
 const direct=await browser.newPage()
 for(const [path,title] of [['/demo',/Arrangement studio/],['/builder-day',/Builder Day runbook/]]){
  await direct.goto(base+path);await direct.waitForFunction(t=>document.title.includes(t),title.source,{timeout:4000});assert.match(await direct.title(),title)
 }
}finally{await browser?.close();await new Promise(r=>server.httpServer.close(r))}
