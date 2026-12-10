/* Synthetic viewing fixtures for the design atlas, not application authorization.
   Atlas data is bundled public design material. No identities, bearer tokens or live checks. */
(() => {
  'use strict';
  const fixture = (id, name, scope, description, screen) => Object.freeze({id, name, scope, description, screen});
  const fixtures = Object.freeze([
    fixture('specimen','Design reviewer','Synthetic design atlas','Explicit design-review lens for every registered specimen. It grants no runtime account, action or access.','desk-seeds'),
    fixture('public-spectator','Public room visitor','Public live room','Can inspect open and full rooms, the public guide, stage cues and the claim form. Has no pad or station.','live-open'),
    fixture('public-owner','Public beat owner · 05','Public live room','This fixture owns exactly pad 05, the Backbeat pad. It has no private-project or private-session grant.','live-claimed'),
    fixture('public-downbeat','Public beat owner · 01','Public live room','This separate performer owns pad 01 only. A diagram showing pad 05 as Yours belongs to a different fixture.','live-downbeat-owned'),
    fixture('stage-conductor','Conductor station holder','Public stage','Holds the projector station. The performance cue gives no ownership of a numbered beat, score or private gathering.','stage-conductor-owned'),
    fixture('stage-witness','Witness station holder','Public stage','Holds the observer station. A stage Witness is not thereby a member of a private gathering.','stage-witness-owned'),
    fixture('arranger','Local arrangement author','Local draft','Can shape the public sample score in this browser. No cloud membership or project ownership is assumed.','desk-score'),
    fixture('local-lead','Ada · rehearsal lead','Local one-bar rehearsal','Can assign parts in the fictional rehearsal in this tab. This is not an authenticated host.','cast-lead'),
    fixture('local-note','Mira · rehearsal note','Local one-bar rehearsal','Reviews Mira’s one-note controls and their local outcomes. Cannot view a private gathering by switching the example cast.','cast-note'),
    fixture('local-instrument','Theo · rehearsal instrument','Local one-bar rehearsal','Reviews the local Kick lane in the example bar. No other rehearsal grant or saved-score grant follows.','cast-instrument'),
    fixture('local-listener','Jo · rehearsal listener','Local one-bar rehearsal','Can follow the example bar without an editable part. This fixture has no real session membership.','cast-listener'),
    fixture('project-owner','Saved-project owner','Private saved project','Owns the synthetic saved-project specimen, with edit, grant and capture rights. An editor-labeled receipt depicts a separate fixture. This lens contains no private-session membership.','project-owner'),
    fixture('project-editor','Saved-project editor','Private saved project','Has an explicit Editor grant to the example private score, including save and capture. Cannot change grants or host the owner’s session.','project-editor'),
    fixture('project-viewer','Saved-project viewer','Private saved project','Has a read-only project grant. The specimen identity can read its own example library, but cannot save or capture.','project-viewer'),
    fixture('project-denied','Private link · no grant','Private link fallback','An address without a project grant reveals only access checking or a generic refusal, never a private score or an entitled library.','project-denied'),
    fixture('invite-guest','Invitation holder · not joined','Private invitation','Holds the synthetic current invite. Can preview its title and choose whether to join. There is no membership just from opening it.','session-join'),
    fixture('invite-expired','Invitation · unavailable','Private invitation fallback','Represents an expired, rotated, closed or unknown link with no separately verified membership. It receives the same generic fallback.','session-unavailable'),
    fixture('session-lead','Ada · gathering lead','Private gathering','Reviews host controls for this gathering and proposed part assignments. This explicit host journey includes its prerequisite project setup; it does not reveal unrelated studio desks.','session-open'),
    fixture('session-listener','Admitted session listener','Private gathering','Reviews listener-only membership states and the proposed silent witness view. Cast names in plates are examples of this permission, never identities used for sign-in.','session-member'),
    fixture('session-note','Mira · session note','Proposed shared bar','Has one checked occurrence in Pulse, bar 1. No instrument, whole-score, host or private-project editing grant follows.','session-preview'),
    fixture('session-instrument','Theo · session instrument','Proposed shared bar','Has only the Kick lane of this bar; does not own Mira’s note or another instrument.','session-kick'),
    fixture('session-revoked','Musician · assignment changed','Proposed shared bar','Previously held a note, but this fixture has no current editing part. Only a rejected preview and reloaded read-only state are shown.','session-reassigned'),
    fixture('session-ended','Past session member','Ended private gathering','Verified former participant may read the ended roster, never host or apply a new shared edit through this lens.','session-ended')
  ]);
  const publicRoles=['public-spectator','public-owner','public-downbeat','stage-conductor','stage-witness'];
  const cast=['local-lead','local-note','local-instrument','local-listener'];
  const projects=['project-owner','project-editor','project-viewer'];
  const rules=[
    ['Public room · arrival, status and help',publicRoles,'live-connecting live-offline'],
    ['Public room · unclaimed and full-room views',['public-spectator','stage-conductor','stage-witness'],'live-open live-full live-claim tour-guide-start tour-guide tour-guide-end'],
    ['Public room · change or mute pad 05',['public-owner'],'live-owned live-claimed live-voiced'],
    ['Public room · owned downbeat',['public-downbeat'],'live-downbeat-owned'],
    ['Stage · public cue sheets and role cards',publicRoles,'stage-soundcheck stage-script stage-cards stage-recovery stage-evidence stage-print stage-roster stage-roster-observed stage-conductor stage-downbeat stage-backbeat stage-witness stage-role-taken stage-role-checking stage-role-offline'],
    ['Stage · own Backbeat receipt',['public-owner'],'stage-role-owned'],
    ['Stage · own Downbeat receipt',['public-downbeat'],'stage-downbeat-owned'],
    ['Stage · conflicting numbered pad',['public-downbeat'],'stage-role-beat-limit'],
    ['Stage · own Conductor / another station held',['stage-conductor'],'stage-conductor-owned stage-role-seat-limit'],
    ['Stage · own Witness station',['stage-witness'],'stage-witness-owned'],
    ['Arrangement · editable local draft',['arranger'],'desk-seeds desk-score desk-pattern desk-empty desk-compose desk-switchback desk-relay project-offline'],
    ['Rehearsal · fictional cast picker',cast,'cast-picker'],
    ['Rehearsal · assign a local part',['local-lead'],'cast-lead'],
    ['Rehearsal · inspect one note and local receipts',['local-note'],'cast-note cast-compare cast-applied cast-blocked cast-waiting'],
    ['Rehearsal · inspect one instrument',['local-instrument'],'cast-instrument cast-instrument-compare cast-instrument-applied'],
    ['Rehearsal · silent listener',['local-listener'],'cast-listener'],
    ['Project · save an initial copy',['arranger','project-owner'],'project-save project-library-empty'],
    ['Project · accessible library',projects,'project-library'],
    ['Project · resolve private link',[...projects,'project-denied'],'project-loading'],
    ['Project · owner desk, grants and separately owned fork',['project-owner'],'project-owner project-share project-granted project-fork'],
    ['Project · editor desk, revision and draft recovery',['project-editor'],'project-editor project-saved project-conflict project-replace project-latest'],
    ['Project · capture and empty capture',['project-owner','project-editor'],'project-capture project-capture-empty'],
    ['Project · viewer desk',['project-viewer'],'project-viewer'],
    ['Project · no-grant refusal',['project-denied'],'project-denied'],
    ['Gathering · host setup, invitation, roster and close',['session-lead'],'session-project session-open session-ready session-invite session-copied session-roster session-close session-replace session-host-reconnect'],
    ['Invitation · known current link and unconfirmed join',['invite-guest'],'session-join session-reconnect'],
    ['Invitation · anonymous unavailable or missing link',['invite-expired','invite-guest'],'session-unavailable session-entry-help session-disabled'],
    ['Gathering · admitted listener roster',['session-listener'],'session-member'],
    ['Gathering · end confirmed to former member',['session-ended'],'session-ended'],
    ['Proposed gathering · assign musical scopes',['session-lead'],'session-assign'],
    ['Proposed gathering · edit one note',['session-note'],'session-preview session-note session-bar'],
    ['Proposed gathering · edit one instrument',['session-instrument'],'session-kick'],
    ['Proposed gathering · witness accepted changes',['session-listener'],'session-witness'],
    ['Proposed gathering · revoked/no assignment',['session-revoked'],'session-reassigned session-unassigned']
  ];
  const valid = new Set(fixtures.map(f=>f.id)), byScreen=new Map();
  for(const [,grants,ids] of rules) for(const id of ids.split(' ')) {
    const grant=byScreen.get(id)||new Set();grants.forEach(g=>grant.add(g));byScreen.set(id,grant);
  }
  const idOf = screen => typeof screen === 'string' ? screen : screen && typeof screen.id === 'string' ? screen.id : '';
  function allow(screen, fixtureId) {
    const permissions=byScreen.get(idOf(screen));
    return Boolean(permissions && valid.has(fixtureId) && (fixtureId==='specimen' || permissions.has(fixtureId)));
  }
  function why(screen, fixtureId) {
    if(!valid.has(fixtureId)) return 'Select an explicit review fixture. An unknown or missing fixture reveals no design plate.';
    if(!byScreen.has(idOf(screen))) return 'This screen has no registered fixture rule; its design is withheld.';
    if(allow(screen,fixtureId)) return fixtureId==='specimen'?'This synthetic design is visible to the design-review fixture. No runtime access is granted.':'This fixture explicitly covers this design state.';
    if(fixtureId==='project-editor' && idOf(screen)==='project-fork') return 'The fork receipt depicts ownership of a separate project. The editor fixture still describes the original project; select the saved-project owner fixture to inspect the new copy.';
    if(fixtureId==='invite-expired') return 'An unavailable invitation cannot reveal a private destination, roster or score. This fixture can see only generic invitation recovery.';
    if(fixtureId==='project-denied') return 'A project URL alone does not grant score access. This fixture may see only the access check and refusal.';
    if(fixtureId==='session-revoked') return 'This musician’s previous assignment is no longer valid. Only the refusal or refreshed read-only state is available here.';
    if(fixtureId==='session-ended') return 'This former member can inspect the ended roster only. The gathering no longer accepts joins or musical edits.';
    return 'This design is outside the selected fixture’s scope. Opening a storyboard, changing devices or following a link does not grant another role.';
  }
  // Matrix grants refer to review visibility, never permission to execute runtime operations.
  const matrix=Object.freeze(rules.map(([label,grants])=>Object.freeze({label,grants:Object.freeze(['specimen',...grants])})));
  const matrixLabel='Which fixtures may view each exact synthetic design. This is not a matrix of runtime operation grants.';
  window.BXB_ACCESS=Object.freeze({fixtures,allow,matrix,matrixLabel,why});
})();
