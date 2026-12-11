import './studio.css'
import {installDemoCast} from './demo-cast.js'
import {installSessionHost} from './session-host.js'
import {fresh,seeds,uid,locate,hits,clipAt,duplicate} from './arrangement.js'
import {hit} from './audio.js'
import * as cloud from './cloud.js'

const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
let seed=0,doc=fresh(0),mid=doc.movements[0].id,tid=doc.tracks[0].id,bar=0,loop=false,history=[],audio,timer,frame,nextTime,tick=0,queue=[],starting=false,transportVersion=0,position=null,record=null,dirty=false,unwatch,userId='',busy=false
const movement=()=>doc.movements.find(m=>m.id===mid)
const track=()=>doc.tracks.find(t=>t.id===tid)
const msg=s=>{$('notice').textContent=s}
function norm(){if(!movement())mid=doc.movements[0].id;if(!track())tid=doc.tracks[0].id;bar=Math.min(bar,movement().bars-1)}
function edit(fn,message){if(record?.role==='viewer'||busy)return;history.push(structuredClone(doc));if(history.length>50)history.shift();fn();dirty=true;norm();draw();msg(message)}
function stop(){transportVersion++;clearInterval(timer);cancelAnimationFrame(frame);timer=null;queue=[];position=null;audio?.suspend().catch(()=>{});paint()}
function paint(){
  $('play').textContent=timer?'■ Stop':'▶ Play';$('play').setAttribute('aria-pressed',String(Boolean(timer)))
  $('clock').textContent=position?position.movement.name+' · bar '+(position.bar+1)+' · step '+(position.step+1):'Transport stopped'
  document.querySelectorAll('.now').forEach(e=>e.classList.remove('now'))
  if(position){$('section-'+position.movement.id)?.classList.add('now');if(mid===position.movement.id&&bar===position.bar)$('pad-'+position.step)?.classList.add('now')}
}
async function play(){
  if(timer){stop();return}
  if(starting)return;const version=transportVersion;starting=true;try{audio??=new AudioContext();await audio.resume()}finally{starting=false};if(version!==transportVersion)return;nextTime=audio.currentTime+.04;tick=0
  function schedule(){if(nextTime<audio.currentTime-.1){const interval=60/doc.bpm/4;const skipped=Math.ceil((audio.currentTime-nextTime)/interval);tick+=skipped;nextTime+=skipped*interval;queue=[]}while(nextTime<audio.currentTime+.075){
    const pos=locate(doc,tick++,loop?mid:null);for(const s of hits(doc,pos))hit(audio,s,nextTime)
    queue.push([nextTime,pos]);nextTime+=60/doc.bpm/4
  }}
  function display(){let changed=false;while(queue.length&&queue[0][0]<=audio.currentTime){position=queue.shift()[1];changed=true}if(changed)paint();frame=requestAnimationFrame(display)}
  schedule();timer=setInterval(schedule,25);display();paint()
}
const options=(items,val)=>items.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(id)===String(val)?'selected':'')+'>'+esc(label)+'</option>').join('')
const button=(id,title,action,extra='')=>'<button id="'+esc(id)+'" data-act="'+action+'" '+extra+'>'+title+'</button>'
$('studio').innerHTML=`<a id="studio-skip" class="skip" href="#work">Skip to workspace</a>
<section id="cast-banner" data-tour-persona aria-label="Local demo users" hidden><p class="cast-mark">REHEARSAL CAST<small>Local example · this tab</small></p><div id="cast-seed"></div><label>Demo user <select id="cast-user"></select></label><span id="cast-message" role="status"></span></section><nav><a class="brand" href="/">B/B</a><strong>BEAT BY BEAT</strong><a href="/">Live jam ↗</a><a href="/builder-day/">Runbook ↗</a><span id="studio-guide"></span></nav>
<section id="project-gate" hidden><p class="eyebrow">PRIVATE PROJECT</p><h1 id="gate-label"></h1><p id="gate-hint" role="status"></p><button type="button" id="gate-retry">Retry project link</button><a href="/demo/">Open local demo</a></section>
<section id="role-rehearsal" data-tour-ensemble hidden tabindex="-1" aria-label="Role rehearsal"></section><div id="arrangement-desk"><header><p class="eyebrow">FIELD STUDIO &nbsp; / &nbsp; ARRANGEMENT DESK</p><h1>Arrange the beat<span>.</span></h1><p>Build a piece in movements. Change a pattern and hear it everywhere it plays.</p></header><div id="session-shortcut" hidden><button id="session-setup" type="button">Host a session</button> <span id="session-setup-hint"></span></div><section id="work" tabindex="-1" aria-label="Arrangement editor"><div class="strip"><span id="saved-seed"><label id="seed-label">Seed project <select id="seed"></select></label></span><button id="play">▶ Play</button><button id="loop">Loop movement</button><output id="clock" aria-live="off">Transport stopped</output></div><div id="desk"></div></section><details id="compose"><summary>Compose · project, movements and clips</summary><div class="forms">
<form id="project-form"><h3>Project settings</h3><label>Title <input id="project-title" required maxlength="120"></label><label>Tempo (BPM) <input id="tempo" type="number" min="60" max="180" required></label><button>Apply settings</button></form>
<form id="movement-form"><h3>Add movement</h3><label>Name <input id="movement-name" maxlength="120" required placeholder="Bridge"></label><label>Bars <input id="length" type="number" min="1" max="256" value="4" required></label><button>Add movement</button></form>
<form id="clip-form"><h3>Place a pattern</h3><p id="target"></p><label>Pattern <select id="pattern"></select></label><label>Bars to repeat <input id="repeats" type="number" min="1" value="1" required></label><button>Place clip</button><button type="button" id="clear-clip">Remove selected clip</button></form>
</div></details><p id="notice" role="status"></p><details id="sharing"><summary>Projects &amp; collaboration</summary><p id="cloud-state"></p><p id="session-plan" role="status" hidden></p><div class="actions"><button id="library">My projects</button><button id="identity">Show my user ID</button><button id="create">Save as new project</button><button id="save">Save changes</button><button id="reload">Load latest version</button><button id="capture">Capture live jam</button></div><ul id="project-list"></ul><div id="invite"><label>Collaborator user ID <input id="member" placeholder="Their user ID"></label><label>Access <select id="role"><option>editor</option><option>viewer</option><option value="">Remove access</option></select></label><button id="grant">Update access</button></div><p>Share the project URL after granting access. This private project link is for collaborators who already have access. Each collaborator can find their ID here in the browser they will use.</p></details><div id="session-host" hidden></div></div><footer>BEAT BY BEAT &nbsp; / &nbsp; ARRANGEMENT STUDIO</footer>`
$('seed').innerHTML=options(seeds.map((s,i)=>[i,s.title]),seed)
let sessionHost, preparingSession=false
const cast = installDemoCast({
  studioState:()=>({seed,busy,mode:record?'saved':new URLSearchParams(location.search).has('project')?(busy?'loading':'denied'):'local',role:record?.role,sessionHosting:cloud.sessionsEnabled && record?.role==='owner'}),
  stopDesk:stop
})
function refreshHosting(){
  const owner=record?.role==='owner' && cloud.sessionsEnabled
  const enabled=cloud.sessionsEnabled && (!record || owner)
  $('session-shortcut').hidden=!enabled
  $('session-host').inert=busy
  $('session-setup').disabled=busy
  $('session-setup-hint').textContent=enabled?(owner?'Invite listeners to a private gathering.':doc.title+' · '+doc.bpm+' BPM · save your own copy to invite listeners.'):''
  $('session-plan').hidden=!preparingSession||!!record||!enabled
  $('session-plan').textContent=preparingSession?'1. Save this arrangement as a new private project. 2. Open a session with your name. 3. Share its invitation with listeners.':''
  if(owner){
    sessionHost??=installSessionHost({mount:$('session-host'),cloud})
    sessionHost.refresh({projectId:record.id,role:record.role,title:record.document.title,identity:userId})
  } else if(sessionHost) {
    sessionHost.dispose();sessionHost=null;$('session-host').hidden=true
  }
}
$('session-setup').onclick=()=>{
  if(busy||!cloud.sessionsEnabled)return
  if(!record){preparingSession=true;refreshHosting();$('sharing').open=true;$('create').focus();return}
  if(record.role==='owner'){
    const target=$('host-start-form')?.hidden?$('host-refresh'):$('host-name')
    target?.focus()
  }
}
function draw(){
  const focus=document.activeElement?.id
  norm();const m=movement(),t=track(),clip=clipAt(doc,mid,tid,bar),p=doc.patterns.find(v=>v.id===clip?.patternId),ro=record?.role==='viewer'
  const dis=ro?'disabled':'',idx=doc.movements.indexOf(m)
  $('desk').innerHTML=`<div class="title"><div><p class="eyebrow">SCORE &nbsp; / &nbsp; 4:4</p><h2>${esc(doc.title)}</h2></div><b>${doc.bpm} BPM · ${doc.movements.reduce((n,x)=>n+x.bars,0)} BARS</b></div><div class="layout"><aside><h3>Movements</h3><ol>${doc.movements.map((x,i)=>'<li>'+button('section-'+x.id,'<small>'+String(i+1).padStart(2,'0')+'</small> '+esc(x.name)+' <small>'+x.bars+'b</small>','section','data-key="'+esc(x.id)+'" aria-pressed="'+(mid===x.id)+'"')+'</li>').join('')}</ol><div class="actions">${button('earlier','Move earlier','earlier',idx===0?'disabled':dis)}${button('later','Move later','later',idx===doc.movements.length-1?'disabled':dis)}${button('dup','Duplicate','dup',dis)}</div></aside><article><p class="eyebrow">MOVEMENT ${String(idx+1).padStart(2,'0')}</p><h3>${esc(m.name)}</h3><div class="timeline" style="--bars:${m.bars}"><div class="lane"><b>Bar</b>${Array.from({length:m.bars},(_,i)=>'<small>'+String(i+1).padStart(2,'0')+'</small>').join('')}</div>${doc.tracks.map((x,i)=>'<div class="lane ink'+i%4+'"><b>'+esc(x.name)+'</b>'+Array.from({length:m.bars},(_,b)=>{const c=clipAt(doc,mid,x.id,b),q=doc.patterns.find(z=>z.id===c?.patternId);return button('cell-'+x.id+'-'+b,q?esc(q.name):'—','cell','data-key="'+esc(x.id)+'" data-bar="'+b+'" aria-label="'+esc(x.name)+', bar '+(b+1)+', '+esc(q?.name||'empty')+'" aria-pressed="'+(tid===x.id&&bar===b)+'"')}).join('')+'</div>').join('')}</div><div class="strip inspect"><label>Track <select id="track">${options(doc.tracks.map(x=>[x.id,x.name]),tid)}</select></label><label>Bar <select id="bar">${options(Array.from({length:m.bars},(_,i)=>[i,i+1]),bar)}</select></label>${button('mute','Mute','mute','aria-pressed="'+!!t.muted+'" '+dis)}${button('solo','Solo','solo','aria-pressed="'+!!t.solo+'" '+dis)}</div><h4>${esc(p?.name||'Empty bar')} <small>· ${esc(t.name)}</small></h4><p class="hint">${p?'Editing this pattern updates every clip that uses it.':'Choose a step to create a pattern in this bar.'}</p><div class="pads">${Array.from({length:16},(_,i)=>button('pad-'+i,String(i+1).padStart(2,'0'),'pad','data-step="'+i+'" aria-label="Step '+(i+1)+'" aria-pressed="'+!!p?.steps.includes(i)+'" '+dis)).join('')}</div></article></div><div class="actions bottom">${button('undo','↶ Undo','undo',!history.length?'disabled':dis)}${button('reset','Restore seed','reset',ro||record?'disabled':dis)}</div>`
  $('loop').setAttribute('aria-pressed',String(loop))
  $('cloud-state').textContent=record?'Project '+record.id+' · '+record.role+' · revision '+record.revision+(dirty?' · unsaved edits':' · saved'):cloud.configured?'Local demo. Edits stay in this tab until saved.':'Local demo. Cloud storage is not configured.'
  for(const id of ['library','create','identity','save','reload','capture','grant'])$(id).disabled=busy||!cloud.configured||(['save','reload','capture','grant'].includes(id)&&!record)||(['save','capture'].includes(id)&&ro)||(id==='grant'&&record?.role!=='owner')||(id==='capture'&&dirty)
  $('invite').hidden=record?.role!=='owner'
  $('project-title').value=doc.title;$('tempo').value=doc.bpm
  $('target').textContent=m.name+' · '+t.name+' · bar '+(bar+1)
  $('pattern').innerHTML=options(doc.patterns.map(x=>[x.id,x.name]),p?.id)
  $('repeats').max=m.bars-bar;$('repeats').value=clip?clip.bar+clip.repeats-bar:1
  for(const field of $('compose').querySelectorAll('button,select,input'))field.disabled=ro||busy
  $('clear-clip').disabled=ro||busy||!clip
  refreshHosting();cast.refresh();paint();if(focus)$(focus)?.focus({preventScroll:true})
}
$('project-form').onsubmit=e=>{e.preventDefault();const title=$('project-title').value.trim(),bpm=Number($('tempo').value);if(!title)return msg('Enter a project title.');edit(()=>Object.assign(doc,{title,bpm}),'Updated title and tempo.')}
$('movement-form').onsubmit=e=>{e.preventDefault();const name=$('movement-name').value.trim(),bars=Number($('length').value);if(!name)return msg('Enter a movement name.');edit(()=>{mid=uid();bar=0;doc.movements.push({id:mid,name,bars})},'Added '+name);$('movement-name').value=''}
$('clip-form').onsubmit=e=>{e.preventDefault();const patternId=$('pattern').value,repeats=Number($('repeats').value)
  if(!patternId)return msg('Create a pattern by toggling a step first.')
  const overlaps=doc.clips.filter(c=>c.movementId===mid&&c.trackId===tid&&c.bar<bar+repeats&&bar<c.bar+c.repeats)
  if(overlaps.some(c=>c.bar!==bar))return msg('That range overlaps another clip. Remove it first, or choose a shorter range.')
  edit(()=>{doc.clips=doc.clips.filter(c=>!overlaps.includes(c));doc.clips.push({id:uid(),movementId:mid,trackId:tid,patternId,bar,repeats})},'Placed pattern at bar '+(bar+1))}
$('clear-clip').onclick=()=>{const c=clipAt(doc,mid,tid,bar);if(c)edit(()=>{doc.clips=doc.clips.filter(x=>x!==c)},'Removed clip')}
function selectSeed(i){preparingSession=false;stop();unwatch?.();record=null;history=[];seed=i;doc=fresh(i);mid=doc.movements[0].id;tid=doc.tracks[0].id;bar=0;dirty=false;loop=false;window.history.replaceState({},'',location.pathname);draw();msg('Opened '+doc.title)}
$('seed').onchange=e=>{const i=Number(e.target.value);if(dirty&&!confirm('Discard unsaved edits and open this seed?')){e.target.value=seed;return}selectSeed(i)}
$('play').onclick=()=>play().catch(e=>msg(e.message))
$('loop').onclick=()=>{loop=!loop;tick=0;draw();msg(loop?'Looping '+movement().name:'Playing the full arrangement')}
$('desk').onchange=e=>{if(e.target.id==='track')tid=e.target.value;if(e.target.id==='bar')bar=Number(e.target.value);draw()}
$('desk').onclick=e=>{
  const b=e.target.closest('[data-act]');if(!b)return
  const a=b.dataset.act,m=movement(),t=track()
  if(a==='section'){mid=b.dataset.key;bar=0;if(loop)tick=0;draw();return}
  if(a==='cell'){tid=b.dataset.key;bar=Number(b.dataset.bar);draw();return}
  if(a==='undo'){doc=history.pop();dirty=true;draw();msg('Undid last edit');return}
  if(a==='reset'){edit(()=>{doc=fresh(seed);mid=doc.movements[0].id;bar=0},'Restored '+seeds[seed].title);return}
  if(a==='mute'||a==='solo'){const key=a==='mute'?'muted':'solo';edit(()=>t[key]=!t[key],t.name+' '+a+' '+(t[key]?'off':'on'));return}
  if(a==='dup'){edit(()=>{mid=duplicate(doc,mid)},'Duplicated '+m.name);return}
  if(a==='earlier'||a==='later'){const i=doc.movements.indexOf(m),j=i+(a==='earlier'?-1:1);edit(()=>{doc.movements.splice(i,1);doc.movements.splice(j,0,m)},m.name+' moved to position '+(j+1));return}
  if(a==='pad'){const i=Number(b.dataset.step);edit(()=>{let c=clipAt(doc,mid,tid,bar),p=doc.patterns.find(x=>x.id===c?.patternId)
    if(!p){p={id:uid(),name:t.name+' variation',steps:[]};doc.patterns.push(p);doc.clips.push({id:uid(),movementId:mid,trackId:tid,patternId:p.id,bar,repeats:1})}
    p.steps=p.steps.includes(i)?p.steps.filter(n=>n!==i):[...p.steps,i].sort((x,y)=>x-y)
  },'Toggled step '+(i+1))}
}
function apply(rec){stop();record=rec;doc=structuredClone(rec.document);history=[];dirty=false;norm();draw()}
function subscribe(){unwatch?.();unwatch=cloud.watch(record.id,async evt=>{
  if(busy||evt.new.revision<=record.revision)return
  if(dirty){msg('Another editor saved changes. Save your draft as a new project or load the latest version.');return}
  const id=record.id
  try{const r=await cloud.rpc('load_studio_project',{p_project_id:id});if(record?.id===id&&!dirty&&!busy&&r.revision>record.revision){apply(r);msg('Loaded collaborator changes')}}catch(e){msg(e.message)}
})}
async function action(id,openId){if(busy)return
  if((id==='open'||id==='reload')&&dirty&&!confirm('Replace unsaved edits with the latest saved version?'))return
  busy=true;$('desk').inert=true;$('seed').disabled=true;refreshHosting();cast.refresh()
  try{userId=await cloud.connect()
    if(id==='library'){const list=await cloud.library();$('project-list').replaceChildren(...list.map(row=>{
      const li=document.createElement('li'),b=document.createElement('button');b.textContent=row.title+' · revision '+row.revision;b.onclick=()=>action('open',row.id);li.append(b);return li
    }));msg(list.length?list.length+' available projects.':'No saved projects yet.');return}
    if(id==='identity'){msg('Your user ID: '+userId);return}
    if(id==='grant'){await cloud.rpc('set_studio_member',{p_project_id:record.id,p_user_id:$('member').value.trim(),p_role:$('role').value||null});msg('Collaborator access updated');return}
    const proj=openId||record?.id||new URLSearchParams(location.search).get('project')
    const [fn,args]=id==='create'?['create_studio_project',{p_document:doc}]:id==='save'?['save_studio_project',{p_project_id:proj,p_expected_revision:record.revision,p_document:doc}]:id==='capture'?['capture_studio_jam',{p_project_id:proj,p_expected_revision:record.revision,p_room_code:import.meta.env.VITE_ROOM_CODE||'beat-by-beat'}]:['load_studio_project',{p_project_id:proj}]
    const result=await cloud.rpc(fn,args);if(!result)throw Error("Project not found or access has been removed.");apply(result);window.history.replaceState({},'','?project='+encodeURIComponent(record.id));subscribe();msg(id==='capture'?'Captured the live room as a new movement.':'Opened saved revision '+record.revision)
  }catch(e){msg((e.message||String(e))+(id==='save'?' Your edits are still here. Save as new project to keep a copy, or load latest and reapply.':''))}
  finally{busy=false;$('desk').inert=false;$('seed').disabled=false;draw()
    if(preparingSession && record){preparingSession=false;refreshHosting();if(id==='create')$('host-name')?.focus()}
  }
}
for(const id of ['library','identity','create','save','reload','capture','grant'])$(id).onclick=()=>action(id)
$('gate-retry').onclick=()=>action('reload')
draw();if(new URLSearchParams(location.search).has('project')){ $('sharing').open=true;action('reload') }
window.addEventListener('pagehide',()=>{stop();unwatch?.()})
