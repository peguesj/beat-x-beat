// Offline. Set PLAYWRIGHT_MODULE to an installed Playwright package; CHROME_CHANNEL defaults to chrome.
// From the repository: node evidence/design-atlas/catalog-check.mjs
import {readFile, writeFile, access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=new URL('../../',import.meta.url);
const base='public/design-atlas/', css=['viewer','live','studio','session'].map(s=>s+'.css'), js=['live','studio','session','story','score','kit','access','draw'].map(s=>s+'.js');
const contents=new Map(await Promise.all([...css,...js].map(async f=>[f,await readFile(new URL(base+f,root),'utf8')])));
const digest=x=>createHash('sha256').update(x).digest('hex');
const files=Object.fromEntries([...contents].map(([f,s])=>[base+f,digest(s)]));
files['evidence/design-atlas/catalog-check.mjs']=digest(await readFile(new URL(import.meta.url)));
const issues=[];
const check=(v,key,message)=>{if(!v)issues.push({key,message});};
const bundle=await readFile(new URL(base+'index.html',root),'utf8');
const artifact={path:base+'index.html',edition:bundle.match(/window\.BXB_VERSION="([a-f0-9]{12})"/)?.[1]||null,sha256:digest(bundle),checkedSourceFiles:contents.size};
check(Boolean(artifact.edition),'artifact','Bundled edition ID is missing.');
for(const [f,s] of contents){const expected=f.endsWith('.js')?s.replace(/<\/script/gi,'<\\/script'):s;check(bundle.includes(expected),f,'Bundle does not include the exact source text that was checked.');}
const nonblank=s=>typeof s==='string'&&s.trim().length>0;
const unique=a=>new Set(a).size===a.length;
const sandbox={window:{BXB_ATLAS:[]}};
vm.createContext(sandbox);for(const f of js)vm.runInContext(contents.get(f),sandbox,{filename:f});
const {BXB_ATLAS:screens,BXB_STORY:{stories,people},BXB_ACCESS:policy,BXB_KIT:kit}=sandbox.window;
const ids=new Set(screens.map(s=>s.id)), lens=policy.fixtures.map(f=>f.id), refs=new Set();
check(screens.length===93&&ids.size===93,'catalog','Expected 93 unique screen records.');
for(const s of screens){
 for(const key of ['id','family','title','persona','goal','cue','next','status','source'])check(nonblank(s[key]),s.id,'Required screen field: '+key);
 check(/^[a-z][a-z0-9-]+$/.test(s.id),s.id,'Unstable screen ID.');
 check(['Existing flow','Gated candidate','Proposed flow'].includes(s.status),s.id,'Unrecognized delivery-state label.');
 check(typeof s.html==='function'&&['mobile','tablet','web'].every(v=>nonblank(s.layouts?.[v])),s.id,'Requires renderer and three device-specific notes.');
 refs.add(s.source);
}
const graph={},covered=new Set(),nodes=[];
check(stories.length===8&&unique(stories.map(s=>s.id)),'story','Expected 8 unique journeys.');
check(people.length===4&&unique(people.map(p=>p[0])),'persona','Expected four named proto-personas.');
for(const [id,name,role,quote,result,screen] of people)check([name,role,quote,result].every(nonblank)&&ids.has(screen),id,'Persona requires hypothesis and valid opening plate.');
for(const s of stories){
 const main=new Set(s.steps.map(f=>f.id));
 check(s.steps.length>0&&main.size===s.steps.length&&[s.id,s.name,s.premise,s.persona].every(nonblank),s.id,'Invalid linear story or duplicate step.');
 check(unique(s.branches.map(b=>b.id)),s.id,'Duplicate branch key in journey.');
 const counts={main:s.steps.length,branchFrames:0,branches:s.branches.length,recoveries:0,terminals:0};
 const frame=(f,key)=>{
   check(['id','actor','action','result','screen','stateId'].every(x=>nonblank(f[x])),key,'Missing frame identity, actor, action, result or screen.');
   check(ids.has(f.screen)&&f.stateId===f.screen,key,'Frame screen/state mismatch or broken screen ID.');
   check(['person','system'].includes(f.actorKind),key,'Unknown actor kind.');
   covered.add(f.screen);nodes.push(key);
 };
 s.steps.forEach(f=>frame(f,s.id+'/'+f.id));
 for(const b of s.branches){
   const key=s.id+'/'+b.id;
   check(main.has(b.from)&&nonblank(b.label),key,'Branch origin must be a main step and have a label.');
   check(b.frames.length>0&&unique(b.frames.map(f=>f.id)),key,'Branch frames missing or ambiguous.');
   if(b.outcome==='recover'){counts.recoveries++;check(main.has(b.back),key,'Recovery requires a valid main-path return.');}
   else if(b.outcome==='terminal'){counts.terminals++;check(b.back===null,key,'Terminal branch must explicitly end.');}
   else check(false,key,'Unknown branch outcome.');
   counts.branchFrames+=b.frames.length;b.frames.forEach(f=>frame(f,key+'/'+f.id));
 }
 graph[s.id]=counts;
}
check(unique(nodes),'story','Duplicate fully scoped graph position.');
for(const id of ids)check(covered.has(id),id,'Plate is not referenced by any storyboard frame.');
check(lens.length===23&&unique(lens),'fixtures','Expected 23 explicit fixture IDs.');
const grants={};
for(const s of screens){
 const visible=lens.filter(f=>policy.allow(s,f));grants[s.id]=visible;
 check(visible.includes('specimen')&&visible.length>=2,s.id,'Requires specimen and at least one real review lens.');
 for(const f of ['unknown','',null,'__proto__'])check(!policy.allow(s,f),s.id,'Unknown fixture must be denied.');
}
for(const f of policy.fixtures){
 check(ids.has(f.screen)&&policy.allow({id:f.screen},f.id),f.id,'Home plate not granted to its own fixture.');
 check(!policy.allow({id:'not-a-screen'},f.id),f.id,'Unregistered plate allowed.');
}
for(const row of policy.matrix)check(nonblank(row.label)&&unique(row.grants)&&row.grants.every(f=>lens.includes(f)),'matrix','Unexpected/missing fixture row.');
check(nonblank(policy.matrixLabel)&&policy.matrixLabel.includes('runtime'),'matrix','Visibility must be distinguished from operation grants.');
const cases={
 'project-share':['project-owner:1','project-editor:0','project-viewer:0','session-lead:0'],
 'project-capture':['project-owner:1','project-editor:1','project-viewer:0','public-owner:0'],
 'project-loading':['project-denied:1'],'project-viewer':['project-denied:0','session-listener:0'],
 'project-fork':['project-owner:1','project-editor:0'],'project-latest':['project-editor:1','project-viewer:0'],
 'session-join':['invite-guest:1','invite-expired:0'],'session-unavailable':['invite-expired:1'],
 'session-member':['session-listener:1','invite-guest:0','invite-expired:0'],
 'session-roster':['session-lead:1','session-ended:0','project-editor:0'],
 'session-ended':['session-ended:1','invite-expired:0'],'session-open':['session-lead:1','local-lead:0','project-owner:0'],
 'session-note':['session-note:1','session-listener:0','session-instrument:0','local-note:0','session-revoked:0'],
 'session-kick':['session-instrument:1','session-note:0'],'session-witness':['session-listener:1','stage-witness:0'],
 'cast-instrument-applied':['local-instrument:1','session-instrument:0','local-note:0'],
 'live-owned':['public-owner:1','public-downbeat:0','public-spectator:0'],
 'live-downbeat-owned':['public-downbeat:1','public-owner:0'],'stage-conductor-owned':['stage-conductor:1','stage-witness:0']
};
let edgeCases=0;for(const [id,list] of Object.entries(cases))for(const c of list){const [f,ok]=c.split(':');edgeCases++;check(policy.allow({id},f)===(ok==='1'),id,'Unexpected access for '+f);}
check(kit.items.length>0&&unique(kit.items.map(k=>k.id)),'kit','Kit items need unique IDs.');
for(const item of kit.items){
 check(nonblank(item.id)&&nonblank(item.title)&&nonblank(item.source)&&item.screens.length&&unique(item.screens)&&item.screens.every(id=>ids.has(id)),item.id,'Broken kit-to-screen source or link.');
 check(item.variants.length&&unique(item.variants)&&typeof item.draw==='function',item.id,'Invalid component variants.');
 refs.add(item.source);
}
const sourceLinks={};for(const ref of refs){
 if(/^https:\/\/github\.com\/peguesj\/beat-x-beat\/blob\/[0-9a-f]{7,40}\//.test(ref)){sourceLinks[ref]='pinned path; no network lookup';continue;}
 try{await access(new URL(ref,root));sourceLinks[ref]='local source exists';}catch{check(false,ref,'Missing/unrecognized design source.');}
}
const b=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||'chrome',args:['--disable-background-networking']});
const channel=b.version(), blocked=[],geometry={},sheets={};
try{
 const ctx=await b.newContext({offline:true,serviceWorkers:'block',deviceScaleFactor:1});
 await ctx.route('**/*',async route=>{blocked.push(route.request().resourceType());await route.abort();});
 const page=await ctx.newPage();
 await page.setContent('<!doctype html><meta charset="utf-8"><style>'+css.map(c=>contents.get(c)).join('\n')+'</style><main></main>');
 await page.evaluate(()=>{window.BXB_ATLAS=[];});
 for(const f of js)await page.addScriptTag({content:contents.get(f)});
 for(const [v,[w,h]] of Object.entries({mobile:[390,844],tablet:[820,1180],web:[1440,900]})){
   await page.setViewportSize({width:w,height:h});
   const all=await page.evaluate(({v,w,h})=>{
     const draw=window.BXB_DRAW,known=new Set(window.BXB_ATLAS.map(s=>s.id));
     return window.BXB_ATLAS.map(s=>{
       const errors=[],p=draw.plate(s,v),targets=[],keys=[],stage=draw.stage(s,v);
       const text=stage.model.textContent?.trim()||'';
       try{
         if(stage.model.scrollWidth>w+1)errors.push('Horizontal content overflow: '+stage.model.scrollWidth+' > '+w+'.');
         if(!text||!stage.model.firstElementChild||p.w!==w||p.h<h||!Number.isFinite(p.h))errors.push('Invalid plate dimensions or empty document.');
         for(const raw of stage.model.querySelectorAll('[data-atlas-to]')){
           const t=raw.getAttribute('data-atlas-to');if(!known.has(t))errors.push('Unknown declared target: '+t);
         }
         for(const a of p.actions){
           if(!known.has(a.to)||!a.id||!a.label||![a.x,a.y,a.w,a.h].every(Number.isFinite)||a.w<=0||a.h<=0||a.x< -1||a.y< -1||a.x+a.w>w+1||a.y+a.h>p.h+1)errors.push('Invalid hotspot target/geometry: '+a.to+' '+[a.x,a.y,a.w,a.h].join(','));
           keys.push(a.id);targets.push(a.to);
         }
         if(new Set(keys).size!==keys.length)errors.push('Duplicate visible target/label hotspot IDs.');
         // Screen drawings are embedded SVG/foreignObject in an HTML viewer. A lexical XML
         // parse would incorrectly reject HTML void elements inside their XHTML subtree.
         const host=document.createElement('div');host.innerHTML=draw.visual(p,s.title);
         const svg=host.firstElementChild, overlays=[...svg.querySelectorAll('g.draw-actions > a[data-draw-index]')];
         if(svg.namespaceURI!=='http://www.w3.org/2000/svg'||overlays.length!==p.actions.length)errors.push('Vector overlay does not expose each measured hotspot.');
         overlays.forEach((a,index)=>{const i=Number(a.getAttribute('data-draw-index')),r=a.querySelector('rect');if(i!==index||a.getAttribute('aria-label')!==p.actions[i]?.label||!r||r.getAttribute('width')!==String(p.actions[i]?.w))errors.push('Overlay does not match its action index, accessible label or bounds.');});
       }finally{stage.wrap.remove();}
       return {id:s.id,size:[p.w,p.h],hotspots:p.actions.length,targets:[...new Set(targets)],errors};
     });
   },{v,w,h});
   for(const item of all){geometry[item.id]??={};geometry[item.id][v]={size:item.size,hotspots:item.hotspots,targets:item.targets};for(const e of item.errors)check(false,item.id+':'+v,e);}
 }
 const components=await page.evaluate(()=>window.BXB_KIT.items.map(k=>({id:k.id,variants:k.variants.map(v=>{
   const raw=k.draw(v),d=new DOMParser().parseFromString(raw,'image/svg+xml'),svg=d.documentElement;
   const errors=[];if(d.querySelector('parsererror')||svg.localName!=='svg'||typeof raw!=='string')errors.push('Invalid SVG.');
   const rect=(svg.getAttribute('viewBox')||'').split(' ').map(Number);
   if(rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=0||rect[3]<=0||!svg.querySelector('title')||!svg.querySelector('desc')||!svg.querySelector('g')||!svg.querySelector('text'))errors.push('Missing viewBox, accessible title/description, groups or editable text.');
   return {variant:v,errors,raw};
 })})));
 for(const item of components){sheets[item.id]={};for(const v of item.variants){sheets[item.id][v.variant]=digest(v.raw);for(const e of v.errors)check(false,item.id+'/'+v.variant,e);}}
 await ctx.close();
}finally{await b.close();}
check(blocked.length===0,'network','Resource requests were attempted by the isolated catalog.');
const totals={screens:screens.length,viewports:3,plates:Object.values(geometry).reduce((t,p)=>t+Object.keys(p).length,0),hotspots:Object.values(geometry).flatMap(p=>Object.values(p)).reduce((t,v)=>t+v.hotspots,0),stories:stories.length,graphPositions:nodes.length,branches:Object.values(graph).reduce((t,s)=>t+s.branches,0),screensInGraph:covered.size,fixtures:lens.length,fixtureByScreenPairs:screens.length*lens.length,explicitAuthorityEdgeCases:edgeCases,kitComponents:kit.items.length,kitVariants:kit.items.reduce((a,k)=>a+k.variants.length,0)};
const out=new URL('catalog-check.json',import.meta.url);
const result={schema:'bxb.atlas.catalog-check/1',artifact,passed:issues.length===0,checkedAt:new Date().toISOString(),environment:{engine:'Chromium',version:channel,offline:true,blockedResourceRequests:blocked.length},method:'Source data and story graph evaluated in an isolated JavaScript context. Headless Chromium measured each rendered screen at three CSS viewports using the atlas drawing engine, checked vector overlay targets, and parsed every linked kit variant as SVG. No hosted app, live fixture, or network used. This checks rendered geometry and references, not human visual acceptance, assistive technology, or runtime authorization.',inputsSHA256:files,totals,sourceLinks,storyGraph:graph,fixtureVisibility:grants,vectorGeometry:geometry,kitVariantSVG_SHA256:sheets,issues};
await writeFile(out,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({file:fileURLToPath(out),passed:result.passed,...totals,issues:issues.slice(0,12),totalIssues:issues.length}));
if(issues.length)process.exitCode=1;
