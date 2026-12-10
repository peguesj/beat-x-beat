(function(){
 const people=[
 ['ada','Ada','Lead','“I need to know who made it in before I count us off.”','Distinguishes invited, joined and assigned before giving the count-in.','session-open','01'],
 ['mira','Mira','One-note player','“Can I hear my idea before everyone else gets it?”','Tries the opening Keys note privately. Step 9 stays G4.','cast-note','02'],
 ['theo','Theo','Instrument player','“Give me the whole kick pattern and tell me where someone else’s part begins.”','Moves a single hit on Kick, without changing another instrument.','cast-instrument','03'],
 ['jo','Jo','Listener','“Can I follow along without the room hearing my phone?”','Names the accepted change with sound off, without claiming a part.','cast-listener','04']
 ];
 const f=(id,screen,actor,action,result,handoff='')=>({id,screen,actor,action,result,handoff,stateId:screen,actorKind:actor==='Room'?'system':'person'});
 const j=(id,name,premise,persona,steps,branches=[])=>({id,name,premise,persona,steps,branches});
 const b=(id,from,label,frames,back)=>({id,from,label,frames,back,outcome:back?'recover':'terminal'});
 const stories=[
 j('first-bar','One bar, four people.','Follow one bar of First Four from Ada’s invitation to Jo’s silent readback. The cast rehearsal works locally; this multi-device story is the intended experience.','ensemble',[
 f('choose-piece','session-project','Ada','Name a copy of First Four.','First Four rehearsal is a private project at 112 BPM; there is no guest list yet.'),
 f('open-gathering','session-open','Ada','Open the first session.','One gathering is tied to this project.'),
 f('invite-players','session-invite','Ada','Show the private invitation and offer the same link.','The group can reach the same entry screen. No one has joined by seeing it.','Ada → guests'),
 f('arrive-as-listener','session-join','Mira','Confirm the invitation as a listener.','Membership is distinct from holding a musical part.','Guests → Ada'),
 f('seat-players','session-assign','Ada','Give Mira one Keys occurrence and Theo the Kick instrument.','The two scopes are visible. Jo remains a listener.','Ada → musicians'),
 f('mira-changes-note','session-note','Mira','Preview C♯4 → D4, then apply on step 1.','The changed note is identified by step and pitch. G4 at step 9 stays untouched.','Mira → Theo'),
 f('theo-moves-hit','session-kick','Theo','Move Kick’s second hit from step 5 to step 6.','Steps 1, 9 and 13 are unaffected.','Theo → Jo'),
 f('read-the-change','session-witness','Jo','Read both changes with sound off.','Jo identifies who changed what on another device; this is the proposed acceptance test.')],[
 b('invite-expired','arrive-as-listener','Invitation unavailable',[f('show-unavailable','session-unavailable','Mira','Open an unavailable invitation.','No private project title or participant list appears.'),f('ask-for-link','session-entry-help','Mira','Ask Ada for another link.','The failed invitation grants no session access.','Mira → Ada')],'invite-players'),
 b('part-changed','mira-changes-note','Part was reassigned',[f('reject-stale','session-reassigned','Mira','Try to apply after losing the part.','The old proposal cannot be applied; an updated assignment must be reviewed.')],'seat-players'),
 b('connection-lost','open-gathering','Connection interrupted',[f('recheck-session','session-reconnect','Ada','Check session status before trying again.','The host reconciles the existing session instead of creating a duplicate.')],'open-gathering')]),
 j('host-session','Count the room in.','Ada needs to know who joined, not just who received a link.','ada',[
 f('save-seed','session-project','Ada','Prepare the project.','A saved score can hold one gathering.'),
 f('host-open','session-open','Ada','Confirm the gathering.','The host sees the open session.'),
 f('host-invite','session-invite','Ada','Offer QR and URL together.','Guests need not use a camera.','Ada → guests'),
 f('verify-roster','session-roster','Ada','Check names and membership.','Joined listeners are distinct from active players.'),
 f('assign-parts','session-assign','Ada','Assign non-overlapping parts.','Jo can remain a listener.'),f('end-gathering','session-close','Ada','Close admission when the rehearsal ends.','The session ends without deleting the saved score.')]),
 j('one-note','Change one note.','Mira wants to hear an idea before applying it. The local rehearsal is separate from the saved project and public room.','mira',[
 f('pick-mira','cast-picker','Mira','Choose Mira in First Four.','The local role picker opens the one-note rehearsal.'),
 f('locate-note','cast-note','Mira','Find Keys at step 1.','The scope is one note, not the entire Keys track.'),
 f('compare-note','cast-compare','Mira','Compare C♯4 with D4.','Auditioning leaves the rehearsal unchanged.'),f('commit-note','cast-applied','Mira','Apply the suggestion.','The changed opening note is visible in this rehearsal.','Mira → Jo'),f('silent-readback','cast-listener','Jo','Read the accepted note.','Jo can inspect the result without an Apply action.')],[
 b('outside-note','locate-note','Inspect a part you do not own',[f('scope-denial','cast-blocked','Mira','Inspect another player’s note.','The out-of-scope change cannot be applied.')],'locate-note')]),
 j('kick-part','Shift the backbeat.','Theo thinks in a whole instrument pattern. Ownership ends at the edge of the Kick track.','theo',[
 f('select-instrument','cast-picker','Theo','Choose Theo in First Four.','The role is a musician with an instrument assignment.'),
 f('locate-hits','cast-instrument','Theo','Inspect steps 1, 5, 9 and 13.','Four hits form one instrument part.'),
 f('propose-kick','session-kick','Theo','In the proposed shared flow, move hit 5 to 6.','Other hits remain in place.','Theo → Jo'),f('jo-watches','session-witness','Jo','Read the accepted hit change.','The next observer can describe the difference without audio.')]),
 j('silent-seat','Listen with your eyes.','Jo wants a place in the session without performing, surrendering sound control, or acquiring project editor rights.','jo',[
 f('arrive','session-join','Jo','Open the invitation.','Previewing the invitation does not join it.'),f('admit','session-member','Jo','Confirm listener membership.','Membership is visible; no part is assigned.'),f('observe','session-witness','Jo','Follow the change list on mute.','The before/after labels are legible without hearing the bar.'),f('ended','session-ended','Jo','Return after the host closes the session.','The closed state offers no edit or claim action.')],[
 b('closed-invite','arrive','Invite has closed',[f('closed-door','session-unavailable','Jo','Open a closed invitation.','No admission or private session metadata is offered.')],null)]),
 j('own-a-beat','Give the room a snare.','A separate public-room journey. One browser claims one numbered beat; each device runs its own transport.','public',[
 f('find-pad','live-open','Backbeat','Find an open numbered pad.','An available place has a number and an open label.'),
 f('name-pad','live-claim','Backbeat','Choose a name and claim the beat.','An explicit claim is required even after selecting a stage role.'),
 f('edit-sound','live-owned','Backbeat','Change the sound and mute the owned pad.','Other people can read its name and mute status.','Backbeat → Witness'),
 f('watch-room','stage-witness','Witness','Follow the room on a quiet device.','Manual observation is distinct from guaranteed synchronized audio.')],[
 b('offline','find-pad','No room connection',[f('no-connection','live-offline','Room','Report the unavailable live room.','No shared writes are offered.'),f('continue-locally','desk-seeds','Backbeat','Open the local example.','The rehearsal is labeled local; no live proof is claimed.')],null),
 b('all-taken','find-pad','All 16 beats are taken',[f('full-room','live-full','Backbeat','Observe without taking a pad.','Existing participants retain ownership.')],null)]),
 j('save-score','Keep a working score.','An editor makes an explicit save; an overlapping revision must preserve the stale draft.','studio',[
 f('arrange','desk-score','Ada','Open Pulse in the arrangement.','The linked pattern and selected bar are identified.'),f('edit-linked','desk-pattern','Ada','Inspect or toggle a pattern step.','Reused clips refer to the same pattern.'),f('persist','project-save','Ada','Save a private copy of the score.','The copy has a project identity.'),f('grant','project-share','Ada','Grant access before sharing the URL.','Project permissions apply to the recipient’s browser identity.'),f('capture','project-capture','Ada','Capture the jam from a clean saved project.','The movement is a snapshot, not a permanent live mirror.')],[
 b('save-conflict','persist','Another editor saved first',[f('keep-draft','project-conflict','Ada','Inspect the conflicting revision.','The draft remains available to fork or reapply.')],'persist'),
 b('denied','grant','Link opened without a grant',[f('deny-project','project-denied','Jo','Open a project URL without permission.','Private score and editing controls remain absent.')],null)]),
 j('stage-run','Ninety seconds on stage.','A visible mute on another browser is the cue for the live demonstration. The arrangement that follows is authored example material.','stage',[
 f('soundcheck','stage-soundcheck','Conductor','Prepare the projector and independent participants.','Only the intended output device plays.'),
 f('pick-role','stage-roster','Backbeat','Choose the Backbeat cue.','Choosing or scanning a card assigns no beat.'),
 f('get-cue','stage-backbeat','Backbeat','Read the role-specific instruction.','The participant still must claim an available beat.'),
 f('prove-change','stage-script','Witness','Watch the remote mute during the timed script.','The witness records what actually changed.'),
 f('report','stage-evidence','Conductor','Review evidence and known limits.','Service checks, technical rehearsal, human rehearsal and submission remain separate.')],[
 b('sound-fails','prove-change','The room or audio fails',[f('recover-stage','stage-recovery','Conductor','Use the visible labels and named local fallback.','No failed remote event is reported as a live success.')],'report')])];
 window.BXB_STORY={people,stories};
})();
