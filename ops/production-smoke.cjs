'use strict';
const assert = require('node:assert/strict');
const {isIP} = require('node:net');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [mode = 'all'] = process.argv.slice(2);
assert(['all','baseline','stage'].includes(mode), 'Usage: node ops/production-smoke.cjs [all|baseline|stage]');
const expectRehearsal = process.env.BXB_EXPECT_REHEARSAL === '1';
const expectBuilderRoles = process.env.BXB_EXPECT_BUILDER_ROLES === '1';
const base = new URL(process.env.BXB_BASE_URL || 'https://bxb.lgtm.build/');
assert(base.href === base.origin + '/', 'Provide an origin only');
assert(base.origin === 'https://bxb.lgtm.build' || ['127.0.0.1','localhost','[::1]'].includes(base.hostname), 'Use the production origin or local preview');
const direct = process.env.BXB_ORIGIN_IP;
if (direct) assert(isIP(direct) === 4 && base.hostname === 'bxb.lgtm.build', 'BXB_ORIGIN_IP must be an IPv4 origin for bxb.lgtm.build');
const report = {origin:base.origin, resolver:direct || 'system', mode, expectRehearsal, expectBuilderRoles, started:new Date().toISOString(), passed:[], pages:[], errors:[]};
let browser, page;
(async () => {
  browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome', headless:true,args:direct?['--no-proxy-server','--host-resolver-rules=MAP '+base.hostname+' '+direct+', EXCLUDE localhost']:[]});
  const ctx = await browser.newContext({serviceWorkers:'block', viewport:{width:1280,height:850},ignoreHTTPSErrors:false});
  await ctx.route('**/*',route => {
    const req=route.request(), path=new URL(req.url());
    if (expectBuilderRoles && path.pathname.startsWith('/rest/v1/rpc/')) {
      report.errors.push('Prevented an unexpected RPC during the role smoke');
      return route.abort();
    }
    if (['GET','HEAD','OPTIONS'].includes(req.method())) return route.continue();
    if (req.method()==='POST' && path.protocol === 'https:' && path.hostname === 'gvogxbdttzfeqmmwumva.supabase.co' && ['/auth/v1/signup','/auth/v1/token'].includes(path.pathname)) return route.continue();
    report.errors.push('Prevented unexpected '+req.method()+' '+path.origin+path.pathname);
    return route.abort();
  });
  page = await ctx.newPage();
  page.setDefaultTimeout(9000); page.setDefaultNavigationTimeout(14000);
  page.on('pageerror',e=>{ report.errors.push('Browser error: '+e.message.replace(/eyJ[A-Za-z0-9._-]+/g,'[redacted]')) });
  async function go(path) {
    const res=await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
    assert(res && res.ok(),'HTTP '+(res?.status() || 'no response')+' at '+path);
    assert.equal(new URL(page.url()).origin,base.origin,'unexpected redirect at '+path);
    const addr=(await res.serverAddr())?.ipAddress;
    if(direct)assert.equal(addr,direct,'Chrome connection did not use designated origin');
    report.pages.push({requested:path,status:res.status(),serverAddress:addr});
  }
  async function checkRehearsal() {
    const cast = page.locator('#cast-user');
    const selectedPlayer = cast.locator('option:checked');
    const launcher = page.locator('#studio-guide [data-tour-open]');
    const dialog = page.getByRole('dialog');
    async function checkRoleTour(title, roleCopy) {
      await launcher.click();
      await dialog.getByRole('heading', {name:'Choose an example player'}).waitFor();
      await dialog.getByRole('button', {name:'Next', exact:true}).click();
      await dialog.getByRole('heading', {name:title, exact:true}).waitFor();
      assert.match(await dialog.innerText(), roleCopy);
      await dialog.getByRole('button', {name:'Back', exact:true}).click();
      await dialog.getByRole('heading', {name:'Choose an example player'}).waitFor();
      await dialog.getByRole('button', {name:'Exit tour'}).click();
      await dialog.waitFor({state:'hidden'});
      assert(await launcher.evaluate(el => el === document.activeElement), 'tour close must return focus to its launcher');
    }
    await cast.selectOption('note-player');
    assert.match(await selectedPlayer.innerText(), /Mira.*One note.*Keys/i);
    assert.equal(await page.locator('#ens-note option:checked').innerText(), 'Keys · C♯4 · step 01');
    await checkRoleTour('Your part', /Mira:.*one note.*Keys/is);
    report.passed.push('Mira has the assigned Keys note and a matching playable-role tour');

    await cast.selectOption('listener');
    assert.match(await selectedPlayer.innerText(), /Jo.*Listener/i);
    await page.getByRole('button', {name:'Compare bars'}).waitFor();
    assert.equal(await page.getByRole('button', {name:'Apply suggestion', includeHidden:true}).count(), 0, 'listeners cannot apply suggestions');
    await checkRoleTour('Listen and inspect', /Jo:.*listener.*without applying edits/is);
    await cast.selectOption('');
    await page.locator('#work #play').waitFor();
    assert.equal(await page.locator('#desk .pads button').count(), 16);
    report.passed.push('Jo can inspect but cannot apply; role tour closes, restores focus, and returns to the arrangement desk');
  }
  async function checkBuilderRoles() {
    // Event-day gate: a fresh visit must open the roster without touching its launcher.
    const dialog = page.locator('#builder-role-dialog');
    await dialog.getByRole('heading',{name:'Choose your role.',exact:true}).waitFor();
    const liveRoster=()=>page.waitForFunction(()=>/^[0-4] of 4 roles claimed$/.test(document.querySelector('#stage-count')?.textContent||'') &&
      /^(?:●\s*)?LIVE$/i.test(document.querySelector('#live')?.textContent.trim()||''),null,{timeout:22000});
    await liveRoster();
    const names=['Conductor','Downbeat','Backbeat','Witness'];
    assert.deepEqual(await dialog.locator('[data-role-card] h3').allTextContents(),names);
    // Owner regression decoded these exact four images to public URLs at 79e8fab.
    const hashes=['aa40414853a828f2fe8be28c433da89e078c56539cd7ed5763c2a3ce1f4ce7ab',
      'ae9fbeeeed207a1e23818d66b2aa792fc04d0fdf0b308e896fb114047343cf33',
      'ddc036fc320f7eb80bd9ebb3b4791636f7df558d812238975da2019f930f5479',
      '8575e99c949f8cadb78fed659ce25f8e746c5bf554edd2205080bfcad871c80c'];
    report.roleQr=[];
    for (const [i,name] of names.entries()) {
      const slug=name.toLowerCase(), card=dialog.locator('[data-role-card="'+slug+'"]');
      assert.equal(await card.locator('a').getAttribute('href'),'/?stage='+slug);
      const img=card.getByRole('img',{name:'Scan to open the '+name+' role',exact:true});
      const path='/builder-roles/'+slug+'.svg';
      assert.equal(await img.getAttribute('src'),path);
      const result=await img.evaluate(async image=>{
        await image.decode();
        const res=await fetch(image.src,{cache:'no-store',redirect:'error'});
        const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await res.arrayBuffer()));
        return {path:new URL(res.url).pathname,status:res.status,contentType:res.headers.get('content-type'),
          renderedWidth:image.getBoundingClientRect().width,sha256:Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')};
      });
      assert.equal(result.path,path); assert.equal(result.status,200);
      assert.match(result.contentType||'',/^image\/svg\+xml(?:;|$)/i);
      assert(result.renderedWidth>=48,'QR not visibly rendered: '+slug);
      assert.equal(result.sha256,hashes[i],'unexpected QR asset: '+slug); report.roleQr.push(result);
    }
    async function dismiss() {
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.activeElement.id==='stage-roles-open');
    }
    await dismiss();
    for (const name of names) {
      await go('/?stage='+name.toLowerCase());
      await dialog.locator('#stage-selection').waitFor();
      await dialog.getByRole('heading',{name,exact:true}).waitFor();
      assert.equal(await dialog.locator('#stage-roster').isVisible(),false);
      await liveRoster(); await dismiss();
    }
    report.passed.push('Default four-role roster; four verified QR HTTP responses; each scan URL preselects and dismisses without a room write');
  }
  if (mode!=='stage' || expectBuilderRoles) {
    await go('/');
    await page.locator('#grid button.pad').first().waitFor();
    if (expectBuilderRoles) await checkBuilderRoles();
    else if (await page.locator('#builder-role-dialog[open]').isVisible()) await page.keyboard.press('Escape');
    await page.waitForFunction(()=>/^(?:●\s*)?LIVE$/i.test(document.querySelector('#live')?.textContent.trim()||''),null,{timeout:22000});
    const labels=await page.locator('#grid button.pad').evaluateAll(els=>els.map(e=>Number(e.dataset.index)));
    assert.deepEqual(labels,Array.from({length:16},(_,i)=>i),'expected 16 distinct ordered beat buttons');
    report.passed.push('16 sequencer controls; subscribed LIVE');
    if (expectRehearsal && mode === 'baseline') {
      await go('/demo/');
      await checkRehearsal();
    }
  }
  if (mode!=='baseline') {
    for (const path of ['/demo/','/demo']) {
      await go(path);
      const seed=page.locator('#seed'), play=page.locator('#play');
      await seed.waitFor(); assert.match(await page.title(),/Arrangement studio/i);
      const availableSeeds = await seed.locator('option').allTextContents();
      for (const required of ['First Four','Switchback','Relay']) {
        assert(availableSeeds.includes(required), 'Missing required seed: ' + required);
      }
      assert.equal(await seed.locator('option:checked').textContent(),'First Four');
      assert.equal(await page.locator('#desk .pads button').count(),16);
      if (path.endsWith('/')){
        await play.click();
        await page.waitForFunction(()=>document.querySelector('#play').getAttribute('aria-pressed')==='true' && /step \d+/i.test(document.querySelector('#clock').textContent));
        const first=await page.locator('#clock').textContent();
        await page.waitForFunction(old=>document.querySelector('#clock').textContent!==old,first,{timeout:5000});
        await play.click();
        assert.equal(await play.getAttribute('aria-pressed'),'false');
        assert.match(await page.locator('#clock').innerText(),/stopped/i);
        report.passed.push('First Four transport advanced then stopped');
        if (expectRehearsal) await checkRehearsal();
      }
      report.passed.push(path+' rendered arrangement seed picker');
    }
    for (const path of ['/builder-day/','/builder-day']) {
      await go(path);
      const print=page.getByRole('button',{name:/print stage sheet/i});
      await print.waitFor(); assert.match(await page.title(),/Builder Day runbook/i);
      assert(await page.getByRole('heading',{name:/90.second script/i}).isVisible());
      assert(await page.getByRole('heading',{name:/participant cards/i}).isVisible());
      assert(await page.locator('nav a[href="/demo/"]').isVisible());
      if (path.endsWith('/')) {
        await page.evaluate(()=>{window.print=()=>{window.__smokePrint=true;}});
        await print.click();
        assert.equal(await page.evaluate(()=>window.__smokePrint),true,'print button did not invoke print');
        await page.emulateMedia({media:'print'});
        assert.equal(await print.isVisible(),false);
        assert(await page.getByRole('heading',{name:/participant cards/i}).isVisible());
        await page.emulateMedia({media:'screen'});
        report.passed.push('stage sheet invokes print and exposes print layout');
      }
      report.passed.push(path+' rendered 90-second script and role cards');
    }
  }
  assert.deepEqual(report.errors,[]);
  report.ok=true;
})().catch(e=>{report.ok=false;report.failure=e.message;process.exitCode=1}).finally(async()=>{try{await browser?.close()}finally{report.finished=new Date().toISOString();console.log(JSON.stringify(report,null,2))}});
