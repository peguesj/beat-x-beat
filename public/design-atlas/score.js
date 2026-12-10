(function(){
 const {stories}=window.BXB_STORY, screens=new Map(window.BXB_ATLAS.map(s=>[s.id,s])); const one=id=>stories.find(s=>s.id===id);
 const add=(j,from,id,label,sequence,back)=>{const story=one(j);story.branches.push({id,from,label,back:back??null,outcome:back?'recover':'terminal',frames:sequence.map(screen=>{const s=screens.get(screen);if(!s)throw Error('Missing screen '+screen);return {id:'inspect-'+screen,screen,stateId:screen,actor:s.persona,actorKind:'person',action:s.goal,result:s.cue,handoff:s.next}})})};
 const step=(j,idx,screen,id,actor,action,result,handoff='')=>one(j).steps.splice(idx,0,{id,screen,stateId:screen,actor,actorKind:'person',action,result,handoff});
 const fp=one('first-bar');fp.branches[2].frames[0].screen=fp.branches[2].frames[0].stateId='session-host-reconnect';
 const cb=one('one-note').branches[0];cb.label='Destination belongs to someone else';cb.frames[0].action='Try moving Mira’s Keys note to a Bass part owned by Theo.';cb.frames[0].result='The destination is protected; the original note stays on Keys.';
 step('first-bar',5,'session-preview','preview-pitch','Mira','Compare the original with D4 privately.','A preview is audible only by choice and has no shared effect.');
 step('own-a-beat',2,'live-claimed','see-claim','Backbeat','Check the pad is marked Yours.','A claimed pad starts on Kick.');
 step('own-a-beat',3,'live-voiced','choose-snare','Backbeat','Cycle the sound to Snare.','The voice label changes without transferring the beat.');
 add('host-session','host-open','host-panel','After the session opens',['session-ready'],'host-invite');
 add('host-session','host-invite','copy-ticket','Copy instead of scanning',['session-copied'],'verify-roster');
 add('host-session','host-invite','rotate-ticket','Replace an invitation',['session-replace'],'host-invite');
 add('silent-seat','arrive','feature-off','Sessions disabled on this site',['session-disabled'],null);
 add('silent-seat','admit','join-uncertain','Join response interrupted',['session-reconnect'],'arrive');
 add('one-note','locate-note','await-part','No part assigned',['cast-waiting','cast-lead'],'locate-note');
 add('first-bar','mira-changes-note','check-bar','Check the other occurrence',['session-bar'],'theo-moves-hit');
 add('first-bar','seat-players','no-part','No editing part available',['session-unassigned'],'seat-players');
 add('own-a-beat','find-pad','connecting','Room data is still loading',['live-connecting'],'find-pad');
 add('own-a-beat','find-pad','guided-entry','Take the optional tour',['tour-guide-start','tour-guide','tour-guide-end'],'find-pad');
 add('stage-run','soundcheck','paper-cues','Use printed cues',['stage-cards','stage-print'],'pick-role');
 add('stage-run','pick-role','take-conductor','Conductor takes the projector',['stage-conductor','stage-conductor-owned'],'prove-change');
 add('stage-run','pick-role','take-downbeat','Downbeat takes the kick',['stage-downbeat','stage-downbeat-owned','live-downbeat-owned'],'prove-change');
 add('stage-run','get-cue','confirm-station','Confirm Backbeat',['stage-role-owned'],'prove-change');
 add('stage-run','pick-role','take-witness','Witness chooses to observe',['stage-witness','stage-witness-owned'],'prove-change');
 add('stage-run','pick-role','occupied-station','Backbeat is already taken',['stage-roster-observed','stage-role-taken'],'pick-role');
 add('stage-run','pick-role','waiting-station','Availability is unknown',['stage-role-checking','stage-role-offline'],'soundcheck');
 add('stage-run','get-cue','existing-pad','Already holding a different beat',['stage-role-beat-limit'],'pick-role');
 add('stage-run','get-cue','existing-seat','Already holding another station',['stage-role-seat-limit'],'pick-role');
 // Keep this single-tab performance separate from the cross-device acceptance story.
 const frame=(id,screen,actor,action,result,handoff='')=>({id,screen,stateId:screen,actor,actorKind:'person',action,result,handoff});
 const kick=one('kick-part');
 kick.name='Move one Kick hit.';
 kick.premise='Theo moves Kick’s second quarter-note hit one sixteenth later in the local First Four rehearsal. Then Jo switches to a read-only lens in the same tab.';
 kick.steps=kick.steps.slice(0,2).concat([
   frame('audition-kick','cast-instrument-compare','Theo','Compare step 05 against step 06.','The two bars use the same Kick sound; auditioning has not moved the hit.'),
   frame('apply-kick','cast-instrument-applied','Theo','Apply the timing change in this rehearsal.','Kick now hits at 1, 6, 9 and 13. No saved score or remote device was updated.','Theo → Jo, same tab'),
   frame('jo-watches','cast-listener','Jo','Switch the demo user to Jo and use Inspect note with sound off.','This listener can inspect or compare but cannot apply. The accepted Kick positions are on the preceding timing receipt; this example listener card has Keys selected.')
 ]);
 add('kick-part','audition-kick','stop-timing-preview','Stop without moving the hit',['cast-instrument'],'locate-hits');

 // Creation, permission and optimistic revision writes are separate moments.
 const privateScore=one('save-score');
 privateScore.premise='Ada keeps and shares a score. Later, an editor saves changes to an existing revision; a stale draft can be forked, reloaded or retained.';
 const original=new Map(privateScore.steps.map(s=>[s.id,s]));
 privateScore.steps=[
   frame('select-seed','desk-seeds','Ada','Compare the seed sleeves and choose First Four.','The local arrangement opens paused; switching an edited seed requires confirmation.'),
   original.get('arrange'),original.get('edit-linked'),
   frame('persist','project-save','Ada','Save the local arrangement as a new project.','This creates a private score; the local rehearsal cast and demo notes do not become members or project data.'),
   frame('owner-receipt','project-owner','Ada','Check the owner role and first saved revision.','The new copy starts at revision 1 and has its own project URL.'),
   original.get('grant'),
   frame('grant-receipt','project-granted','Ada','Grant the collaborator’s browser ID editor access, then share the URL.','The grant and the URL are separate. The editor can open the existing project in that browser.','Ada → project editor'),
   frame('edit-saved','project-editor','Project editor','Later, edit a copy of revision 3 and choose Save changes.','The tab holds unsaved changes. The save checks the base revision; capture is unavailable while the draft is dirty.'),
   frame('save-existing','project-saved','Project editor','Read the save receipt.','With a matching base, the editor’s changes are now saved at revision 4. The clean score can be captured.'),
   frame('capture','project-capture','Project editor','Capture the audible occupied steps from the live room.','One movement is appended as a snapshot. Future room edits do not change it.')
 ];
 privateScore.branches=privateScore.branches.filter(b=>b.id==='denied');
 add('save-score','select-seed','alternate-switchback','Explore Switchback’s repeating Verse',['desk-switchback'],'select-seed');
 add('save-score','select-seed','alternate-relay','Explore Relay’s intentional rest',['desk-relay','desk-empty'],'select-seed');
 add('save-score','edit-linked','compose-score','Change structure instead of a step',['desk-compose'],'arrange');
 add('save-score','select-seed','project-switch','Open an existing private project instead',['project-library','project-loading'],'edit-saved');
 add('save-score','persist','first-save','First visit to the library',['project-library-empty'],'persist');
 add('save-score','persist','offline-project','No cloud configuration',['project-offline'],'arrange');
 add('save-score','grant','viewer-receipt','Grant viewer access instead',['project-granted','project-viewer'],null);
 add('save-score','capture','nothing-audible','No audible occupied steps',['project-capture-empty'],'capture');

 // Branches are flat in the viewer. Repeat the conflict receipt before each distinct decision
 // so a direct link to any alternative retains its precondition.
 const decision=(id,label,frames,back)=>privateScore.branches.push({id,label,from:'edit-saved',frames,back:back??null,outcome:back?'recover':'terminal'});
 const stale=()=>frame('reject-stale-save','project-conflict','Project editor','Try saving after another editor has advanced the saved revision.','The revision check refuses the stale write. The local draft is still available; the current saved project is unchanged.');
 const replace=()=>frame('inspect-replace','project-replace','Project editor','Choose Load latest version.','A confirmation explains that replacing this draft discards its unsaved changes.');
 decision('save-conflict','Revision changed · keep the draft as a new project',[stale(),frame('save-fork','project-fork','Project editor','Save as new project.','A separate private copy starts at revision 1 with a new owner and URL. The original score and grants are unchanged.')],null);
 decision('replace-draft','Revision changed · load the latest saved score',[stale(),replace(),frame('reload-latest','project-latest','Project editor','Confirm replacement and inspect the current revision.','The old draft was discarded and the existing saved revision loaded. Reload created no revision and did not save this editor’s changes.')],'capture');
 decision('keep-draft','Revision changed · cancel replacement',[stale(),replace(),frame('cancel-replace','project-conflict','Project editor','Cancel instead of replacing the draft.','The unsaved draft is still in this tab. Make a copy or reapply after reviewing the latest version; no write occurred.')],null);
})();
