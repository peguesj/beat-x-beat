// Drawings of private-session surfaces. No credentials, QR payloads, network or audio.
(() => {
  const gated = 'Gated candidate', planned = 'Proposed flow';
  const contract = 'docs/data-and-schema.md', journey = 'docs/demo-session-journeys.md', parts = 'docs/musical-control.md';
  const paper = (label, content, tone = '') => '<section class="ss-box '+tone+'"><div class="ss-lab">'+label+'</div>'+content+'</section>';
  const field = (label, value, hint = '') => '<div class="ss-field"><span>'+label+'</span><strong>'+value+'</strong>'+(hint?'<small>'+hint+'</small>':'')+'</div>';
  const target = (id,word) => id ? ' data-atlas-to="'+id+'" data-atlas-label="'+word.replaceAll('"','&quot;')+'"' : '';
  const actions = (main, alt = '', primaryTo = '', secondTo = '') => '<div class="ss-actions">'+(main?'<b class="ss-primary"'+target(primaryTo,main)+'>'+main+' <i aria-hidden="true">↗</i></b>':'')+(alt?'<span class="ss-secondary"'+target(secondTo,alt)+'>'+alt+'</span>':'')+'</div>';
  const pair = (key,val) => '<div class="ss-pair"><span>'+key+'</span><strong>'+val+'</strong></div>';
  const textNote = (title,body) => '<div class="ss-note"><b>'+title+'</b><p>'+body+'</p></div>';
  const capsule = (t) => '<span class="ss-chip">'+t+'</span>';
  const lab = (s) => '<div class="ss-lab">'+s+'</div>';
  const steps = (items,current) => '<div class="ss-steps">'+items.map((x,i)=>'<span class="'+(i+1===current?'now':'')+'"><em>'+String(i+1).padStart(2,'0')+'</em>'+x+'</span>').join('')+'</div>';
  const names = [['A','Ada','Host'],['M','Mira','Listener'],['T','Theo','Listener'],['J','Jo','Listener']];
  const roster = (assigned = false, me = '', who = names) => '<div class="ss-people">'+who.map(([initial,n,role],i)=>'<div><i class="ss-av av-'+i+'">'+initial+'</i><strong>'+n+(n===me?'<small> · You</small>':'')+'</strong><span>'+(assigned?['Lead','Keys · 1 note','Kick · 1 instrument','Listener'][i]:role)+'</span></div>').join('')+'</div>';
  const seedArt = () => '<div class="ss-seed" aria-label="First Four movement artwork: one instrument layer enters in each successive movement.">'+
    ['Pulse','Pocket','Lift','Full band'].map((m,i)=>'<div><div class="ss-seed-bars">'+Array.from({length:i+1},(_,j)=>'<i style="--h:'+(32+j*13)+'%;--c:'+['#d8ff55','#bab5ff','#fdc3a7','#f7f4e8'][j]+'"></i>').join('')+'</div><span>0'+(i+1)+' / '+m+'</span></div>').join('')+'</div>';
  const ticket = () => '<div class="ss-ticket"><div>'+lab('SESSION INVITATION')+'<strong>First Four<br>rehearsal</strong></div><div class="ss-ticket-foot"><span>ADMIT AS LISTENER</span><span>01 / GUEST</span></div></div>';
  const ticketBack = () => '<div class="ss-ticket ss-torn">'+lab('SESSION INVITATION')+'<div class="ss-tear" aria-hidden="true">×</div><div class="ss-ticket-foot"><span>UNAVAILABLE</span><span>NO ADMISSION</span></div></div>';
  const route = () => '<div class="ss-route"><span>01 <b>Private project</b></span><i aria-hidden="true">↓</i><span>02 <b>One gathering</b></span><i aria-hidden="true">↓</i><span>03 <b>Listener invitation</b></span></div>';
  const bars = (label, hits, accent = 0, ghost = 0) => '<div class="ss-lane"><div><b>'+label+'</b><span>16 STEPS</span></div><div class="ss-notes" aria-label="'+label+' steps: '+hits.join(', ')+'">'+Array.from({length:16},(_,n)=>{const i=n+1;return '<i aria-hidden="true" class="'+[hits.includes(i)?'hit':'',i===accent?'accent':'',i===ghost?'ghost':''].join(' ')+'"><span>'+((i-1)%4===0||i===accent||i===ghost?i:'')+'</span></i>'}).join('')+'</div></div>';
  const compare = (from,to,loc) => '<div class="ss-compare"><div><span>Was</span><strong>'+from+'</strong></div><i aria-hidden="true">→</i><div><span>Now</span><strong>'+to+'</strong></div></div><div class="ss-compare-loc">'+loc+'</div>';
  const history = () => '<div class="ss-changes"><div><small>02</small><b>Theo</b><span>Kick’s second hit moved from step 5 to step 6.</span></div><div><small>01</small><b>Mira</b><span>Keys at step 1 changed from C♯4 to D4.</span></div></div>';
  const qr = () => '<div class="ss-qrwrap"><div class="ss-spec" data-atlas-to="session-join" data-atlas-label="Simulate opening this invitation as a guest" role="img" aria-label="Illustration of the invitation area. No scannable QR is present."><i></i><i></i><i></i><i></i><strong>QR</strong><span>ILLUSTRATION</span></div><small>Design specimen · cannot be scanned</small></div>';
  const def = (id,n,title,phase,persona,status,source,goal,cue,next,layouts,hero,canvas,tools,foot) =>
    ({id:'session-'+id,family:'Shared session',title,persona,goal,cue,next,status,source,layouts:{mobile:layouts[0],tablet:layouts[1],web:layouts[2]},html:v=>{
      const person=['join','unavailable','reconnect','entry-help','disabled'].includes(id)?'Guest':persona.split(' · ')[0], counter=String(n).padStart(2,'0');
      const guestIDs=['join','member','unavailable','reconnect','entry-help','disabled','ended'];
      const sequence=status===planned?['Gathering','Your part','Shared bar']:guestIDs.includes(id)?['Invitation','Decision','Joined roster']:['Project','Gathering','Invitation','Joined roster'];
      const marker=status===planned?(id==='witness' || id==='bar'?2:1):guestIDs.includes(id)?(['member','ended'].includes(id)?2:id==='reconnect'?1:0):id==='project'?0:['invite','copied','replace'].includes(id)?2:['roster','close'].includes(id)?3:1;
      const trail=v==='mobile'?'':'<aside class="ss-trail" aria-label="Gathering guide"><div>'+lab('SESSION GUIDE')+'<strong>'+(status===planned?'Play together':guestIDs.includes(id)?'Guest entry':'Host desk')+'</strong></div><ol>'+sequence.map((item,i)=>'<li class="'+(i===marker?'is-active':'')+'"'+(i===marker?' aria-current="step"':'')+'><i>'+String(i+1).padStart(2,'0')+'</i><span>'+item+'</span></li>').join('')+'</ol></aside>';
      return '<div class="ss-page ss-'+v+' ss-'+id+'"><div class="ss-mast"><span class="ss-sign" aria-hidden="true">B<span>/</span>B</span><span>BEAT BY BEAT</span><span class="ss-mast-cut">/</span><span>PRIVATE SESSION</span><b>'+person+'</b></div>'+trail+'<div class="ss-body"><div class="ss-heading"><div class="ss-index"><span aria-hidden="true"></span> '+phase+'</div><h2>'+hero[0]+'</h2><p>'+hero[1]+'</p></div><div class="ss-grid"><div class="ss-a">'+canvas+'</div><div class="ss-b">'+tools+'</div></div><div class="ss-foot"><span>'+foot+'</span><i>S / '+counter+'</i></div></div></div>';
    }});
  const list = [];
  list.push(def('project',1,'Name the score','HOST DESK / PREPARATION','Ada · lead',gated,journey,
    'Save an owned First Four project before starting a gathering.','112 BPM and the project title appear next to the explicit save. Opening a seed has created nothing.','Continue to the host panel for this saved project.',
    ['Put the title and save action immediately after a compact four-movement cover.','Split the cover and naming form so Ada can review both in portrait.','Pair the full score cover with a persistent project brief and save action.'],
    ['Give the room a score.','Start from First Four. Name your own copy before you bring people in.'],
    paper('SEED 01 / ARRANGEMENT',seedArt()+pair('First Four','112 BPM')+pair('4 movements','4 bars'),'ss-ink'),
    paper('PROJECT SETUP',field('Project title','First Four rehearsal')+pair('Owner','Ada · this browser')+actions('Save as new project','','session-open'))+textNote('Your project is private.','Saving keeps this score. Opening a session is a separate step.'),
    'First Four · unsaved copy'));
  list.push(def('open',2,'Open one gathering','HOST DESK / START','Ada · lead',gated,contract,
    'Open the session for the saved project without accidentally creating duplicates.','Ada sees which project she owns and the name that will appear in the joined roster.','Confirm the host name; then create an invitation.',
    ['Put the host field and start action first; summarize the invitation path underneath.','Place the host controls beside the three-stage map on a stand.','Keep the open-session form in the working column and a project/session explainer alongside it.'],
    ['Host a gathering.','The music lives in the project. This session is for the people joining it today.'],
    paper('SAVED PROJECT',pair('First Four rehearsal','Owner')+field('Your session name','Ada','1–24 characters')+actions('Start or reopen session','','session-ready')),
    paper('HOW IT WORKS',route(),'ss-ink')+textNote('Already open?','This returns you to the same gathering. Guests start as listeners.'),
    'Saved project · owner controls'));
  list.push(def('invite',3,'Hand over the invitation','HOST DESK / INVITATION','Ada · lead',gated,contract,
    'Give the room one invitation that works by QR or link.','The share field and QR have one destination. A copy confirmation does not count as a joined guest.','A guest opens the preview; the host checks the roster for actual joins.',
    ['Show the invitation illustration first, with the link directly below for a no-camera path.','Keep QR and copy action beside one another while a tablet is passed around.','Reserve the left field for a projection-size invitation, with a link and replacement guidance on the right.'],
    ['Come make a bar.','First Four rehearsal · Use either invitation to reach the same gathering.'],
    paper('THE GUEST INVITATION',qr(),'ss-ink'),
    paper('SEND THE SAME INVITATION',field('Join link','Private link hidden in this atlas')+actions('Copy join link','Replace invitation','session-copied','session-replace')+pair('Validity','2 hours from issue'))+textNote('Replacing a link affects everyone.','Confirm before replacing it. The previous link and QR stop admitting guests.'),
    'Open session · invitation ready'));
  list.push(def('join',4,'Preview, then join','GUEST ENTRY / PREVIEW','Invited guest',gated,contract,
    'Check the destination before sending a name or joining.','Only the project title is revealed. The score and roster stay out of the preview.','Choose Join as listener to see the joined roster.',
    ['Show the invitation title once, then the name field, then the explicit join.','Arrange the guest invitation beside the name form so both remain visible.','Use a ticket on the left and a short join form on the right; hide score and roster entirely.'],
    ['Is this your room?','Read the project name before deciding whether to join. Your camera and microphone can stay off.'],
    ticket(),
    paper('INVITATION PREVIEW',field('Display name','Your name','1–24 characters · shown to other members')+actions('Join as listener','','session-member')+steps(['Preview','Join','Roster'],1)),
    'Not joined · preview only'));
  list.push(def('roster',5,'Read the joined roster','HOST DESK / ARRIVALS','Ada · lead',gated,contract,
    'Know who has joined without treating an invitation or a stale roster as presence.','A refreshed roster lists Ada as host and each admitted guest as listener. It says nothing about playback or online status.','For the proposed musical session, choose a listener and an available part.',
    ['List the four people first; place Refresh roster next to its explanation.','Give the roster the larger pane and keep refresh/invitation actions in the other.','Present a roster ledger large enough for the room with host actions in a separate rail.'],
    ['Who made it in?','First Four rehearsal · Joined people, as of the last roster refresh.'],
    paper('JOINED PARTICIPANTS / 04',roster(false,'Ada')),
    paper('HOST CONTROLS',pair('Session','Open')+pair('Membership','1 host / 3 listeners')+actions('Refresh roster','End session','','session-close'),'ss-lilac')+textNote('Joined ≠ currently online.','A name confirms admission. It does not confirm a part, a live connection, or sound on that device.'),
    'First Four rehearsal · host view'));
  list.push(def('member',6,'Land as a listener','GUEST ENTRY / ADMITTED','Guest · admitted listener',gated,contract,
    'Confirm admission without taking a part or granting access to a private score.','The confirmation identifies the joining guest as Listener · You. Refresh reads membership; it does not submit another join.','Stay a listener. In the proposed shared bar Mira may later receive a musical part from Ada.',
    ['Start with a short receipt above the two names so a guest finds their own role.','Place the admission receipt beside the roster for quick reference.','Use a clear personal receipt and a separate roster ledger with an explicit refresh.'],
    ['You’re in.','You joined First Four rehearsal as a listener. This browser can return to the roster.'],
    paper('SESSION ROSTER / 02',roster(false,'Guest',[names[0],['G','Guest','Listener']])),
    paper('YOUR ADMISSION',capsule('Listener')+pair('Display name','Guest')+pair('Project access','Not granted')+actions('Refresh roster'),'ss-ink')+textNote('No part needed.','Listening is a valid way to take part. Joining does not turn on audio.'),
    'Joined as listener · You'));
  list.push(def('assign',7,'Give each player a part','HOST DESK / MUSICAL ASSIGNMENT','Ada · lead',planned,parts,
    'Assign exactly one playable scope to each musician and preserve Jo’s choice to listen.','A note assignment is tied to its occurrence; an instrument assignment covers its hits only in this bar.','Mira opens her single Keys note. Theo opens the Kick lane.',
    ['Show the selected person and proposed scope first; list the other parts underneath.','Keep the proposed assignment and a labeled people ledger side by side.','Place the allocation form beside a permanent ledger; the scope is readable before confirmation.'],
    ['One part each.','Choose who plays which part of Pulse, bar 1. Jo can stay in the room without an instrument.'],
    paper('ASSIGNMENT / REVIEW',field('Musician','Mira')+field('Scope','One note · Keys · step 1 · C♯4')+pair('Movement / bar','Pulse / 1')+actions('Assign this note','','session-preview')),
    paper('CURRENT PARTS',roster(true,'Ada',[names[0],['M','Mira','Listener'],names[2],names[3]]).replace('Keys · 1 note','Listener · selected'),'ss-lilac')+textNote('Occupied part?','Show its owner. Ada must release or change the existing assignment before granting an overlapping part.'),
    'First Four rehearsal · Pulse · bar 1'));
  list.push(def('note',8,'Accept one pitch change','PLAYER / ONE NOTE','Mira · one-note player',planned,parts,
    'Move one note into C major without changing the whole Keys part.','After a checked apply returns, the accepted state names the old pitch, new pitch, exact step and unchanged G4.','Theo takes his turn; Jo reads the accepted change on another device.',
    ['Place the two large pitches and the change receipt above the compact Keys lane.','Keep the pitch pair and the labeled Keys lane in adjoining work areas.','Use a large before/after pitch readout with the precise note location and a separate acceptance receipt.'],
    ['One note landed.','Mira’s change was accepted in Pulse, bar 1. Previewing alone would not change this bar.'],
    paper('KEYS / STEP 01',compare('C♯4','D4','One semitone higher · now in C major')+bars('Keys',[1,9],1),'ss-ink'),
    paper('ACCEPTED CHANGE',pair('Changed by','Mira')+pair('Changed note','Keys · step 1')+pair('Other Keys note','G4 · step 9 · unchanged')+actions('Back to the bar','','session-bar'))+textNote('One occurrence.','The linked downbeat in Pocket stays unchanged.'),
    'First Four rehearsal · accepted'));
  list.push(def('kick',9,'Move the second kick','PLAYER / ONE INSTRUMENT','Theo · instrument player',planned,parts,
    'Preview a one-sixteenth timing change and then apply it only to Kick.','Before has hits on 1, 5, 9, 13; preview has 1, 6, 9, 13. The other three remain.','Only a successful Apply change adds Theo’s move to Jo’s readback.',
    ['Stack the two labeled patterns above the Apply change action.','Give the patterns the larger pane; put the outcome and apply action beside them.','Stretch both step rulers across the comparison desk with a distinct private-preview rail.'],
    ['Let the kick lean.','Move Kick’s second hit one sixteenth later. Compare it privately before changing the shared bar.'],
    paper('KICK / TIMING COMPARISON',bars('Original · beat 2', [1,5,9,13],5)+bars('Your preview',[1,6,9,13],6,5)+pair('Exact location','Step 5 → step 6'),'ss-ink'),
    paper('PREVIEW ONLY',pair('Your part','Kick · all four hits')+pair('Untouched','Steps 1, 9 and 13')+actions('Apply change','Compare bars','session-witness',''))+textNote('Only this instrument.','The note stays on Kick. Moving Mira’s Keys note is outside this assignment.'),
    'First Four rehearsal · no change sent'));
  list.push(def('witness',10,'Follow the bar in silence','LISTENER / CHANGE READBACK','Jo · listener',planned,journey,
    'Recognize both accepted changes from a separate device, even with sound off.','Text attributes each change to its player. Jo’s view has no apply control.','Tell Ada what changed; continue observing or end the performance.',
    ['Read the two text changes before the instrument lanes; audio stays optional.','Set the two-line change log beside the labeled score for touch inspection.','Use the score and event ledger together, with large names and values readable on a room display.'],
    ['You can see the beat.','Pulse, bar 1 · Two accepted changes. Your sound is off on this device.'],
    paper('ACCEPTED CHANGES / LATEST FIRST',history(),'ss-lilac'),
    paper('BAR READBACK / 112 BPM',bars('Keys · D4 at 1',[1,9],1)+bars('Kick · second hit at 6',[1,6,9,13],6)+actions('Play on this device'),'ss-ink'),
    'Jo · listener · sound off'));
  list.push(def('close',11,'Close the gathering','HOST DESK / CONFIRM END','Ada · lead',gated,contract,
    'End this gathering deliberately while keeping the private project accessible to its owner.','Confirmation explains what stops working. A network timeout is not labeled as a confirmed closure.','After a confirmed close, existing members can still refresh the ended roster.',
    ['Keep the specific room name and Cancel immediately beside the end action.','Place the consequence panel beside the last joined roster.','Make the confirmation distinct from the roster; show that closing does not save session music.'],
    ['End this gathering?','First Four rehearsal · Its invitation will stop working for every new guest.'],
    paper('HOST CONFIRMATION',pair('Gathering','First Four rehearsal')+pair('New joins after close','Unavailable')+pair('Existing members','May read ended roster')+actions('Confirm end session','Cancel','session-ended','session-roster')),
    paper('LAST JOINED ROSTER',roster(false,'Ada'),'ss-ink')+textNote('The project remains.','Closing this session does not save new session material into the arrangement.'),
    'Open until confirmed · host only'));
  list.push(def('ended',12,'Read an ended roster','GUEST / AFTER THE GATHERING','Jo · listener',gated,contract,
    'Distinguish a confirmed end visible to past members from a generic unavailable invite.','The member sees Ended and a retained roster; no guest is invited to join this closed session.','For a later gathering, request its own invitation from the lead.',
    ['Put Ended above the people list and keep the end explanation short.','Separate the end receipt and final roster.','Display the final membership ledger alongside a receipt for this gathering only.'],
    ['This session ended.','The lead closed First Four rehearsal. You can still see who joined.'],
    paper('JOINED PARTICIPANTS / FINAL',roster(false,'Jo')),
    paper('ENDED GATHERING',pair('Your role','Listener')+pair('New joins','Closed')+pair('Private project access','Unchanged'),'ss-lilac')+textNote('Coming back next time?','Ask the lead for the next gathering’s invitation.'),
    'First Four rehearsal · member view'));
  list.push(def('unavailable',13,'Handle an unavailable invitation','GUEST ENTRY / NO ADMISSION','Mira · one-note player',gated,contract,
    'Recover from a stale or invalid invitation without disclosing session details.','Unknown, rotated, expired and closed invites share one unavailable message. No project title or roster is disclosed.','Ask the lead for a current QR or link; a local demo is a separate experience.',
    ['Lead with the recovery sentence; keep the abstract torn ticket compact.','Pair the unavailable ticket with a plain explanation in the second column.','Use an anonymous ticket without title or names next to the recovery instructions.'],
    ['Invitation unavailable.','Ask the lead for a current invitation. A fresh QR code and its link open the same destination.'],
    ticketBack(),paper('HOW TO RETURN',textNote('Get a fresh invitation.','The old link may have expired, been replaced, or belong to a gathering that ended.')+textNote('No camera?','Open the complete link the lead gives you instead.')+actions('Explore the local demo','','desk-seeds')),
    'No admission · no private score shown'));
  list.push(def('reconnect',14,'Recover an uncertain join','GUEST ENTRY / CONNECTION LOST','Mira · one-note player',gated,contract,
    'Find out whether a join succeeded before mistaking a network interruption for refusal.','The client reports an unconfirmed result. Returning in the same browser preserves one membership and its initial name.','Reopen the preview once connected; recheck the invitation before retrying.',
    ['Put the uncertainty and one retry path in the first screenful.','Show where the reply was lost beside the recovery action.','Keep submitted and confirmed states distinct on a handoff trace opposite the retry instructions.'],
    ['Did my join go through?','This browser did not receive confirmation. Check the connection, then reopen the preview.'],
    paper('JOIN HANDOFF',steps(['Previewed','Submitted','Confirmed?'],2)+pair('Result','Unknown')+pair('Next step','Check connection'),'ss-ink'),
    paper('RETURN SAFELY',textNote('Use this browser.','Joining again from this identity keeps one membership and the original joined name.')+actions('Try again','','session-join'))+textNote('If the join was confirmed…','A later roster-load error calls for a roster refresh. Do not submit another join just to reload names.'),
    'Join confirmation · unavailable'));
  list.push(def('reassigned',15,'Recover after a part changes','PLAYER / ASSIGNMENT CHANGED','Mira · one-note player',planned,parts,
    'Prevent a preview from writing after the lead changes the musician’s part.','The old suggestion is labeled unapplied; no accepted score or witness event is shown.','Reload the current part, then preview again if it is editable.',
    ['Show the refusal and Reload current part before the old proposal.','Keep old-preview context beside the clear refusal and recovery action.','Contrast the previous proposal with current-ownership feedback without presenting an active apply control.'],
    ['Your part changed.','The lead changed your assignment before this preview could be applied. The shared bar did not change.'],
    paper('PREVIOUS PREVIEW / NOT APPLIED',compare('C♯4','D4','Keys · previous step 1 assignment'),'ss-ink'),
    paper('CURRENT PART',textNote('Find your new assignment.','Reload your part before previewing another change. If you are now a listener, you can still follow along.')+actions('Reload current part','','session-unassigned')),
    'No edit accepted · no score change'));
  list.push(def('entry-help',16,'Enter without a usable link','GUEST ENTRY / FALLBACK','Jo · listener',gated,contract,
    'Help a visitor who opened the enabled join route without an invitation.','The missing-link state asks for the complete link or QR. It does not search private projects or match names.','Open a complete invitation from the lead; if sessions are disabled, use the published session address supplied by the lead.',
    ['Place the two ways in above any separate local-demo exit.','Display scan and direct-link instructions together instead of prioritizing a camera.','Show two equal entry methods and explain the distinct unavailable-site case in a separate supporting panel.'],
    ['You need an invitation.','Ask the lead for the invitation they are showing the room. You can read its title before you join.'],
    paper('TWO WAYS IN',pair('01 / Scan','Use your camera app')+pair('02 / Open','Use the complete join link'),'ss-ink'),
    paper('BEFORE YOU JOIN',textNote('Nothing to install.','The join page will not ask for your microphone or camera. You choose when to submit your name.')+actions('Explore the local demo','','desk-seeds')),
    'No invitation · separate local demo available'));
  list.push(def('disabled',17,'Recognize a site without sessions','GUEST ENTRY / FEATURE OFF','Jo · listener',gated,contract,
    'Tell a visitor this site cannot accept session invitations without suggesting that their link is invalid.','No admission calls or private details are shown; the local demo is labeled separately.','Ask the lead for their published session address, or deliberately enter a local rehearsal.',
    ['Place the site-level explanation and local-demo escape above the fold.','Separate the address recovery and local rehearsal choices.','Offer two explicitly different destinations; never render a fake invitation, roster, or score.'],
    ['Sessions aren’t available here.','Ask the lead for their shared session address. This site cannot check or admit an invitation.'],
    paper('01 / RETURN TO THE GATHERING',textNote('Check the address with the lead.','Use the session site the lead provides. Nothing has been submitted here.'),'ss-ink'),
    paper('02 / REHEARSE ON YOUR OWN',textNote('Try the local demo.','Explore an example cast in this tab without joining anyone’s gathering.')+actions('Explore the local demo','','desk-seeds')),
    'Invitations disabled on this site'));
  list.push(def('ready',18,'Open the host roster','HOST DESK / SESSION OPEN','Ada · lead',gated,contract,
    'Keep the freshly opened gathering and the unissued invitation distinct.','The first membership is Ada alone. There is no invitation until the host explicitly asks for one.','Create the invitation once; keep this same session open.',
    ['Show the open result and Invite people together; the solitary host is visible below.','Place the host ledger beside invitation issuance.','Give the open session its own roster and issuance controls without inventing guest presence.'],
    ['You’re the first one in.','First Four rehearsal is open. Create an invitation when you are ready for listeners.'],
    paper('GUEST INVITATION',textNote('Ready when you are.','Create a two-hour link and QR code. This replaces any invitation already issued for this gathering.')+actions('Invite people','','session-invite')),
    paper('JOINED PARTICIPANTS / 01',roster(false,'Ada',names.slice(0,1))+pair('Gathering','Open'),'ss-ink'),
    'Open session · Ada is the host'));
  list.push(def('copied',19,'Confirm the link handoff','HOST DESK / LINK COPIED','Ada · lead',gated,contract,
    'Know the link was copied without mistaking it for someone arriving.','Copy success leaves the roster unchanged. The QR still has the identical destination.','In the storyboard, follow the guest opening the copied invitation.',
    ['Place the copy receipt beside the retained link; keep projection below.','Show the code and the text receipt together.','Keep the code on display while the host sees a copy receipt and can refresh the roster.'],
    ['Join link copied.','Send the link to your guests. They will preview the title and choose whether to join.'],
    paper('ON DISPLAY',qr(),'ss-ink'),
    paper('INVITATION READY',field('Join link','Private link hidden in this atlas')+pair('Clipboard','Copied')+actions('Refresh roster','Replace invitation','session-roster','session-replace'))+textNote('No guest confirmed here.','Look for a name in the refreshed joined roster.'),
    'Same invitation · no member count change'));
  list.push(def('replace',20,'Confirm invitation replacement','HOST DESK / REPLACE INVITATION','Ada · lead',gated,contract,
    'Replace the invitation only when the old one should stop admitting guests.','The confirmation identifies which people are affected: future arrivals, not people who already joined.','Confirm to show the fresh invitation, or cancel to retain the current one.',
    ['Pair the two decisions directly below the consequence.','Keep a replacement warning apart from current members.','Put the consequences and confirmation beside an unaffected-member ledger.'],
    ['Replace the invitation?','The previous link and QR will stop working for new guests. People who joined stay members.'],
    paper('CONFIRM REPLACEMENT',pair('Previous invitation','Stops admitting guests')+pair('New invitation','Valid for two hours')+actions('Confirm replacement','Cancel','session-invite','session-invite')),
    paper('MEMBERSHIP',textNote('Same gathering.','Existing members do not need to leave or scan the new code. This changes only the invitation.'),'ss-ink'),
    'Old invitation stays current until confirmed'));
  list.push(def('preview',21,'Compare a single note','PLAYER / PRIVATE PREVIEW','Mira · one-note player',planned,parts,
    'Decide by ear or by reading before a checked write applies anything to the shared bar.','The original and suggestion are explicitly labeled. Mira can discard without creating a shared event.','Apply the pitch once, then read the separate acceptance receipt.',
    ['Put original and suggested pitch side by side above Apply change.','Place the pitch comparison across from its scope and action.','Keep a generous two-pitch comparison desk beside note ownership and the explicit commit control.'],
    ['Try a different note.','Keys · step 1 is yours. Try D4 in C major, one semitone above the current note.'],
    paper('ONLY YOUR PREVIEW',compare('C♯4','D4','Keys · step 1 · Pulse · bar 1').replace('Was</span>','Original</span>').replace('Now</span>','Suggested</span>')+bars('Keys',[1,9],1),'ss-ink'),
    paper('YOUR ONE NOTE',pair('Musician','Mira')+pair('Other Keys note','G4 at step 9 · unchanged')+actions('Apply change','Compare bars','session-note',''))+textNote('Nothing sent yet.','Compare privately. Only Apply change asks to update this occurrence.'),
    'Preview only · shared score unchanged'));
  list.push(def('unassigned',22,'Return without an editing part','PLAYER / PART RELOADED','Mira · one-note player',planned,parts,
    'Show Mira her new state after Ada took back a part.','A refreshed assignment shows no editing scope; the refused preview is gone.','Wait for a new part from the lead, or continue following as a listener.',
    ['Place the new part status above the available read-only path.','Separate ownership status and the follow-along path.','Retain a clear read-only part receipt with a separate path back to the bar.'],
    ['You can still follow.','You are in First Four rehearsal. You currently have no editing part in this bar.'],
    paper('CURRENT ASSIGNMENT',pair('Member','Mira')+pair('Part','No editing assignment')+pair('Old preview','Not applied'),'ss-lilac'),
    paper('PULSE / BAR 1',textNote('Wait or listen.','Ada can give you another part. You can inspect accepted changes without editing.')+actions('Follow the bar','','session-witness')),
    'Assignment reloaded · no part'));
  list.push(def('host-reconnect',23,'Reconcile an uncertain session','HOST DESK / STATUS UNCONFIRMED','Ada · lead',gated,contract,
    'Find the existing gathering after losing the response to a host or refresh action.','The host page does not announce an end or show an invitation while it cannot confirm status.','Refresh the known roster; if no session was acquired, use the same owned project to start or reopen its one open session.',
    ['Put Status unconfirmed next to a single refresh action; keep the invite out of view.','Separate the known saved project from the unknown gathering state.','Use two distinct receipts for project ownership and uncertain session status; never show stale admission controls.'],
    ['Check the gathering.','The connection dropped while checking this session. Its current status is unconfirmed.'],
    paper('KNOWN PROJECT',pair('Saved project','First Four rehearsal')+pair('Owner','Ada')+pair('Current session','Status unconfirmed'),'ss-ink'),
    paper('NEXT STEP',textNote('Refresh this roster.','The known session can be checked again. Do not issue an invitation or make a second project copy.')+actions('Refresh roster','','session-roster')),
    'Session status unconfirmed · invitation hidden'));
  list.push(def('bar',24,'Return to the changed bar','PLAYER / SHARED BAR','Mira · one-note player',planned,parts,
    'Verify the accepted pitch in the bar before another player acts.','Keys step 1 is D4 and step 9 remains G4. Kick is still on steps 1, 5, 9 and 13.','Theo makes a separate change to Kick while Mira retains ownership of her Keys occurrence.',
    ['Stack Keys and Kick lanes; keep the changed pitch readable as text.','Pair both lanes with the change receipt.','Show the complete two-lane readback beside Mira’s note-only assignment.'],
    ['Back in the bar.','First Four rehearsal · Pulse, bar 1. Only one pitch has changed so far.'],
    paper('SHARED BAR / 112 BPM',bars('Keys · D4 at step 1',[1,9],1)+bars('Kick · second hit still at 5',[1,5,9,13]),'ss-ink'),
    paper('ACCEPTED CHANGE',pair('Mira · Keys','C♯4 → D4')+pair('Step 9','G4 · unchanged')+pair('Mira’s part','One note only')),
    'Mira · one accepted change'));
  const order = ['project','open','ready','invite','copied','join','member','roster','assign','preview','note','bar','kick','witness','close','ended','replace','unavailable','host-reconnect','reconnect','reassigned','unassigned','entry-help','disabled'];
  list.sort((a,b)=>order.indexOf(a.id.slice(8))-order.indexOf(b.id.slice(8)));
  window.BXB_ATLAS.push(...list);
})();
