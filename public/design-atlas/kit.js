/* Portable, editable SVG sheets. Every visible label is text; every pad is its own vector group. */
;(() => {
  'use strict';
  const K='#20251d', P='#f6f1df', L='#fffbee', G='#d8ff55', V='#c1c4ff', O='#ffac86', R='#a5a891', M='#505647';
  const e=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const mono='ui-monospace,SFMono-Regular,Consolas,monospace', sans='Arial,Helvetica,sans-serif';
  const rect=(x,y,w,h,fill=P,stroke=K,sw=1,dash='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const path=(d,stroke=K,sw=2,fill='none',dash='')=>'<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+sw+'" fill="'+fill+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const circ=(x,y,r,fill=K)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'"/>';
  const t=(x,y,s,size=16,weight=600,color=K,f=sans,spacing=0,anchor='start')=>'<text x="'+x+'" y="'+y+'" font-family="'+f+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'" letter-spacing="'+spacing+'" text-anchor="'+anchor+'">'+e(s)+'</text>';
  const cap=(x,y,s,c=K)=>t(x,y,s,11,700,c,mono,1);
  const g=(id,s)=>'<g id="'+slug(id)+'">'+s+'</g>';
  const dt=(x,y,label,val,w=240)=>g(label+val,rect(x,y,w,52,L,R)+cap(x+12,y+18,label)+t(x+12,y+39,val,16,700));
  const action=(x,y,w,txt,sel=false,disabled=false)=>rect(x,y,w,42,disabled?'#e6e5d5':sel?G:L,disabled?M:K,1.5,disabled?'4 3':'')+t(x+w/2,y+26,txt,14,700,disabled?M:K,sans,-.1,'middle');
  const fact=(x,y,s)=>t(x,y,s,14,500,M);
  function base(n,label,variant,draw,rule){
    const p='kit-'+slug(label)+'-'+slug(variant);
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="'+p+'-title '+p+'-desc" viewBox="0 0 760 350" width="760" height="350"><title id="'+p+'-title">'+e(label+' · '+variant)+'</title><desc id="'+p+'-desc">'+e(rule)+'</desc>'+
      g('stock',rect(0,0,760,350,P,'none')+rect(1,1,758,348,'none',K,2))+g('registration',rect(0,0,760,37,K,'none')+cap(20,24,'B/B   ·   COMPONENT STUDIES',G)+t(737,24,'PLATE '+n+' / '+variant.toUpperCase(),11,700,L,mono,1,'end'))+
      g('title-line',t(23,84,label,38,800,K,sans,-1.8)+path('M22 100H738',K,2))+g('component',draw)+g('specimen-note',path('M22 311H738',R,1)+fact(22,335,rule))+'</svg>';
  }
  const component=(id,title,description,source,screens,variants,sketch)=>({id,title,description,source,screens,variants,draw:(variant)=>sketch(variants.includes(variant)?variant:variants[0])});
  const items=[
    component('step-bank','Sixteenth-note pad bank','One number per subdivision. Shape and text distinguish active hits, rests and the selected edit.','src/studio.js',['desk-score','desk-pattern','desk-empty'],['Quarter pulse','New hit','Silent bar'],v=>{
      const set=v==='Silent bar'?[]:v==='New hit'?[1,2,5,9,13]:[1,5,9,13];
      let cells='';
      for(let i=1;i<=16;i++){
        const x=23+(i-1)*44.8,active=set.includes(i),sel=v==='New hit'&&i===2;
        cells+=g('step-'+i,rect(x,147,41,77,sel?G:active?K:L,sel?K:R,sel?3:1)+t(x+20.5,166,String(i).padStart(2,'0'),11,700,active&&!sel?P:K,mono,0,'middle')+(active?circ(x+20.5,196,6,sel?K:G):path('M'+(x+15)+' 196h11',M,1.5)));
      }
      return base('01','Sixteenth-note pad bank',v,cap(23,128,'PULSE    /    KICK    /    BAR 01')+cells+dt(23,241,'STATE',v==='Silent bar'?'All rests':v==='New hit'?'Step 02 turned on':'Steps 01, 05, 09, 13',290)+dt(325,241,'BEHAVIOR','Edits follow the linked pattern.',411),'Number and hit marker carry state without color. Mobile folds after step 08.');
    }),
    component('jam-pad','Public jam pad','Ownership of one public position is independent of rehearsal and project permissions.','src/main.js',['live-open','live-claim','live-owned','live-full','live-offline'],['Open','Owned · audible','Owned · muted','Other player','Unavailable'],v=>{
      const own=v.startsWith('Owned'),mute=v.endsWith('muted'),open=v==='Open',off=v==='Unavailable',other=v==='Other player';
      const title=open?'OPEN':off?'—':other?'June':'Snare',scope=open?'Free to claim':off?'Waiting for room data':other?'June’s beat':'Your beat';
      const body=g('pad-05',rect(23,119,210,172,own?G:off?'#dedfce':L,K,own?3:1.5)+(own?rect(29,125,198,160,'none',K,1):'')+cap(38,147,'05   /   '+(own?'YOURS':off?'NO DATA':open?'FREE':'TAKEN'))+t(38,208,title,37,800,K,sans,-1)+t(38,265,off?'No claims':open?'Claim beat':mute?'Snare · muted':other?'Hat · audible':'Snare · audible',15,650));
      return base('02','Public jam pad',v,body+cap(259,144,'OWNERSHIP')+t(259,178,scope,26,750)+fact(259,208,open?'Claiming is explicit and needs a name.':off?'Never show every pad as free when the room is unknown.':other?'Other people can follow the name and voice, but cannot edit it.':'Only this owner can change sound or mute this pad.')+
        (own?action(259,242,127,'Change sound')+action(395,242,105,mute?'Unmute':'Mute',true):open?action(259,242,146,'Claim this beat',true):off?action(259,242,111,'Try the demo'):action(259,242,155,'Observe the room')),'The pad number stays stable. Muting silences the hit; it does not release ownership.');
    }),
    component('assignment','Rehearsal part card','Pair the person with one stable scope and the current musical address. Viewers must not infer permission from color.','src/ensemble-view.js',['cast-lead','cast-note','cast-instrument','cast-listener','cast-waiting'],['Single note','Whole instrument','Listener','Released'],v=>{
      const a={'Single note':['Mira','ONE NOTE','Keys · C♯4','Pulse / bar 01 / step 01','①'], 'Whole instrument':['Theo','ONE INSTRUMENT','Kick','All Kick hits in Pulse / bar 01','②'],Listener:['Jo','LISTENER','Inspect and compare','No assignment required','○'],Released:['Mira','NO PART ASSIGNED','Awaiting a part','Inspect notes while the leader assigns a target','–']}[v];
      return base('03','Rehearsal part card',v,rect(23,123,710,162,v==='Single note'?G:v==='Whole instrument'?V:L,K,1.5)+cap(42,147,'FIRST FOUR    /    '+a[1])+t(41,205,a[0],49,800,K,sans,-2)+path('M240 145v105',K,1)+t(266,192,a[2],28,750)+t(266,222,a[3],16,550)+cap(42,263,'LOCAL EXAMPLE')+t(697,178,a[4],28,800,K,sans,0,'end'),'A note grant follows the note. An instrument grant covers one lane. A listener cannot apply.');
    }),
    component('transport','Local transport','A device begins silent. Starting playback on one device does not synchronize other devices.','src/main.js',['live-open','desk-score','cast-compare'],['Stopped','Loop playing','Comparing bars','Silent visual follow'],v=>{
      const on=v!=='Stopped'&&v!=='Silent visual follow',alt=v==='Comparing bars',quiet=v==='Silent visual follow';
      const now=alt?6:on?8:0;
      let meter='';for(let i=0;i<16;i++)meter+=g('position-'+(i+1),rect(25+i*44.5,213,40,26,now===i+1?G:'#d8d9c8',K,now===i+1?2:1)+t(45+i*44.5,231,String(i+1).padStart(2,'0'),10,700,K,mono,0,'middle'));
      return base('04','Local transport',v,cap(24,128,alt?'ROLE REHEARSAL / TWO-BAR AUDITION':'PLAYBACK / THIS DEVICE')+action(24,144,155,alt?'Stop comparison':on?'■ Stop':'▶ Play',!on)+t(198,171,alt?'Suggested bar · step 06':on?'Pulse · bar 1 · step 08':quiet?'Sound off · follow the score':'Transport stopped',20,700)+meter+fact(24,275,alt?'The suggested pass is temporary. Apply remains a separate decision.':quiet?'Visual note and pad labels remain usable before starting sound.':on?'The highlighted step also has a number.':'Loading or selecting a role must never imply playback.'),'The device owns its audio clock. Labels show whether the current pass is playing, paused or comparing.');
    }),
    component('change-strip','A/B change strip','Mark the boundary between a private audition and an applied local edit.','src/ensemble-view.js',['cast-note','cast-compare','cast-applied','cast-blocked'],['Proposed','Auditioning','Applied','Blocked destination'],v=>{
      const blocked=v==='Blocked destination',ap=v==='Applied',au=v==='Auditioning';
      const title=blocked?'Keys':'C♯4',after=blocked?'Bass':'D4';
      const sides=g('current-pass',rect(24,124,350,110,L,K,1.5)+cap(39,148,'A  /  ORIGINAL')+t(39,203,title,45,800,K,sans,-2))+g('alternative-pass',rect(374,124,358,110,blocked?O:ap?G:V,K,1.5)+cap(390,148,ap?'B  /  APPLIED':blocked?'B  /  BLOCKED DESTINATION':'B  /  SUGGESTED')+t(390,203,after,45,800,K,sans,-2));
      return base('05','A/B change strip',v,sides+action(24,248,143,au?'Stop comparison':'Compare bars',!ap)+
        (ap?t(186,274,'Applied: C♯4 → D4 · Keys, step 01',17,700):action(177,248,blocked?222:151,blocked?'Apply · permission required':'Apply suggestion',false,blocked)),'A preview changes no score. After Apply, the accepted pitch and step are readable without audio.');
    }),
    component('revision','Private-project docket','Pair the account’s project role with the revision and the state of its draft.','src/studio.js',['project-owner','project-editor','project-viewer','project-conflict','project-denied'],['Owner · clean','Editor · dirty','Viewer','Conflict','Denied'],v=>{
      const denied=v==='Denied',conf=v==='Conflict',edit=v.startsWith('Editor'),view=v==='Viewer',role=denied?'Unknown':conf||edit?'Editor':view?'Viewer':'Owner';
      const status=denied?'Project not opened':conf?'Draft preserved':edit?'Unsaved edits':'Saved';
      return base('06','Private-project docket',v,g('identity-header',rect(23,123,710,59,denied||conf?O:V,K,1.5)+t(39,160,denied?'Private project link':'First Four',28,800,K,sans,-1))+dt(23,192,'ROLE',role,170)+dt(201,192,'REVISION',denied?'Not disclosed':conf?'3 · stale base':'3',204)+dt(414,192,'STATE',status,319)+fact(24,274,denied?'Check the link, connection and browser grant. Do not reveal the score.':conf?'Save as new project to keep a copy, or load latest after explicit confirmation.':edit?'Save explicitly. A dirty score cannot capture a live jam.':view?'Viewer can inspect or play. Writing into this project is unavailable.':'Grant a browser user ID before sharing the project URL.'),'Private project roles are owner, editor or viewer. They do not confer a scoped rehearsal assignment.');
    }),
    component('invitation','Session invitation status','One QR or copyable URL points to the same invitation. A scan is not admission. The vector ticket carries no live token.','docs/data-and-schema.md',['session-invite','session-join','session-unavailable'],['Ready to share','Preview only','Unavailable'],v=>{
      const avail=v==='Ready to share',ok=v!=='Unavailable';
      return base('07','Session invitation status',v,g('status-ticket',rect(23,123,710,160,ok?L:'#eee6d7',K,1.5)+rect(23,123,12,160,ok?G:O,K,1)+cap(52,150,avail?'LEAD / INVITATION':ok?'GUEST / PREVIEW':'GUEST / UNAVAILABLE')+t(52,192,avail?'Invite people':ok?'First Four':'Invitation unavailable',33,800,K,sans,-1)+fact(52,222,avail?'QR and Copy join link encode the same destination.':ok?'Preview gives you the title only. Joining takes an explicit action.':'Ask the lead for a fresh link. The score, title and roster stay private.')+cap(52,260,avail?'SHARED LINK VALID FOR TWO HOURS':ok?'NOT A MEMBER YET':'NO ADMISSION')),'Proposed shared client. Joining grants listener membership; a note or instrument assignment is separate.');
    }),
    component('identity','Identity and permission chip','An address can identify an invitation, a private score or a rehearsal view. The chip names which one is open.','docs/data-and-schema.md',['project-share','cast-note','session-join','live-open'],['Local example','Private project','Guided session','Public live room'],v=>{
      const obj={'Local example':['THIS TAB','Demo user · Mira','One Keys note','Switching demo people changes the rehearsal lens.'], 'Private project':['BROWSER ID','Project editor','Score-level save','A direct project URL alone does not grant access.'], 'Guided session':['MEMBERSHIP','Joined as listener','No part yet','A guest is joined only after confirming the invitation.'], 'Public live room':['ONE CLAIM','Beat 05 · yours','Change sound or mute','Your pad is independent of session or project rights.']}[v];
      return base('08','Identity and permission chip',v,rect(23,122,710,103,K,K,1)+cap(41,146,obj[0],G)+t(41,194,obj[1],31,800,P,sans,-.9)+dt(23,239,'AVAILABLE TO YOU',obj[2],244)+fact(281,268,obj[3]),'Name the acting identity and its allowed scope together. Avoid color-only badges and anonymous ownership.');
    })
  ];
  window.BXB_KIT={items,tokens:[
    {name:'ink',value:K,use:'Primary text, owned-hit marker, borders and dark transport.'},
    {name:'score-paper',value:P,use:'Warm background for score plates and long-form instructions.'},
    {name:'sheet',value:L,use:'Quiet control surface against score paper.'},
    {name:'active-lime',value:G,use:'Selected step, confirmed change or primary action; always pair with a label.'},
    {name:'audition-violet',value:V,use:'Candidate pass and secondary part surfaces; a preview never implies a saved edit.'},
    {name:'exception-apricot',value:O,use:'Conflict, withheld action or unknown permission; write the recovery action.'},
    {name:'secondary-ink',value:M,use:'Explanatory text, captions and inactive labels.'},
    {name:'rule',value:R,use:'Subordinate dividers and empty-grid scaffolding.'}
  ]};
})();
