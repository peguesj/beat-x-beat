import {makeInviteUrl} from './session-links.js'
import './session-host.css'

const TWO_HOURS = 2 * 60 * 60 * 1000
const fresh = () => ({
  sessionId:null, status:'new', members:[], identity:null,
  link:'', qr:'', issued:false, expiresAt:0, timer:null, busy:false, confirm:null
})

// This panel is scoped to one verified owner/project at a time. Re-rendering
// the arrangement, switching tabs or refreshing a roster must never issue a link.
export function installSessionHost({mount, cloud}) {
  const root = document.createElement('section')
  root.className = 'session-host'
  root.setAttribute('aria-labelledby','host-heading')
  root.innerHTML = `<p class="host-kicker">PRIVATE SESSION</p><h2 id="host-heading">Host a gathering</h2>
    <p>Invite people to <strong id="host-title"></strong> as listeners. Joining lets them see the gathering’s roster; your score stays private.</p>
    <form id="host-start-form">
      <label for="host-name">Your session name</label>
      <div class="host-row"><input id="host-name" required autocomplete="nickname" placeholder="Your name" aria-describedby="host-name-hint">
        <button id="host-start" type="submit">Start or reopen session</button></div>
      <small id="host-name-hint">1–24 characters. If a gathering is already open, this reopens it.</small>
    </form>
    <div id="host-session" hidden>
      <div class="host-roster-heading"><h3>Joined participants</h3><span id="host-state"></span></div>
      <ul id="host-roster" aria-label="Joined participants"></ul>
      <div class="host-row"><button id="host-refresh" type="button">Refresh roster</button>
        <button id="host-end" type="button">End session</button></div>
      <p id="host-roster-hint"><small>Membership records who joined. Refresh to see arrivals.</small></p>
      <div id="host-invitation" hidden><h3>Guest invitation</h3>
        <p id="host-invite-hint">Create a two-hour link and QR code. This replaces any invitation already issued for this gathering.</p>
        <button id="host-invite" type="button" aria-describedby="host-invite-hint">Invite people</button>
        <div id="host-share" hidden><div id="host-qr-wrap"><img id="host-qr" width="246" height="246" alt="Scan to join this session, or use the identical join link beside it." hidden></div>
          <div class="host-link-tools"><label for="host-link">Join link</label>
            <input id="host-link" type="url" readonly autocomplete="off" spellcheck="false">
            <button id="host-copy" type="button">Copy join link</button>
            <small>Guests preview the project and choose whether to join. Anyone with this link can use it until it expires, is replaced, or the session ends.</small>
          </div></div>
        <button id="host-replace" type="button" hidden>Replace invitation</button>
      </div>
      <div id="host-confirm" hidden><p id="host-confirm-hint"></p>
        <div class="host-row"><button id="host-confirm-replace" type="button" hidden>Confirm replacement</button>
          <button id="host-confirm-end" type="button" hidden>Confirm end session</button>
          <button id="host-cancel" type="button">Cancel</button></div></div>
    </div><p id="host-status" role="status" aria-live="polite"></p>`
  mount.replaceChildren(root); mount.hidden = true
  const el = id => root.querySelector('#host-' + id)
  let project = null, title = '', expectedIdentity = '', denied = null, state = fresh(), disposed = false
  const tell = text => { el('status').textContent = text }
  function clearInvite() {
    clearTimeout(state.timer); state.timer = null
    state.link = ''; state.qr = ''; state.expiresAt = 0
    el('link').value = ''; el('qr').removeAttribute('src')
  }
  function reset() {
    clearInvite(); state = fresh()
    el('name').value = ''; tell(''); el('roster').replaceChildren()
  }
  function draw() {
    const open = state.status === 'open', ended = state.status === 'closed'
    const hasSession = !!state.sessionId, hasLink = !!state.link
    el('title').textContent = title
    el('start-form').hidden = hasSession && !ended
    el('start').textContent = ended ? 'Start another session' : 'Start or reopen session'
    el('session').hidden = !hasSession
    el('state').textContent = ended ? 'Ended' : open ? 'Open' : 'Status unconfirmed'
    el('end').hidden = !open; el('invitation').hidden = !open
    el('invite').hidden = hasLink || state.issued
    el('share').hidden = !hasLink
    el('replace').hidden = !state.issued
    el('invite-hint').textContent = hasLink ? 'Display this code to your guests or share the same link.' :
      state.issued ? 'This tab has no current invitation to display. Replace the invitation to create a fresh link.' :
      'Create a two-hour link and QR code. This replaces any invitation already issued for this gathering.'
    el('link').value = state.link
    if (state.qr && el('qr').getAttribute('src') !== state.qr) el('qr').src = state.qr
    el('qr').hidden = !state.qr; el('qr-wrap').hidden = !state.qr
    const list = state.members.map(person => {
      const li = document.createElement('li')
      li.textContent = person.display_name + (['lead','leader','host','owner'].includes(person.role) ? ' · Host' : ' · Listener')
      return li
    })
    el('roster').replaceChildren(...list)
    el('confirm').hidden = !state.confirm
    el('confirm-end').hidden = state.confirm !== 'end'
    el('confirm-replace').hidden = state.confirm !== 'replace'
    el('confirm-hint').textContent = state.confirm === 'end' ? 'End this gathering for everyone? Its invitations will stop working.' :
      'Replace this invitation? Previously shared links and QR codes will stop working for new guests.'
    for (const btn of root.querySelectorAll('button,input')) btn.disabled = state.busy && btn.id !== 'host-link'
  }
  function refresh({projectId,role,title:nextTitle,identity = ''} = {}) {
    if (disposed) return
    const allowed = cloud.sessionsEnabled === true && role === 'owner' && !!projectId
    if (denied && (!allowed || denied.project !== projectId || denied.identity !== identity)) denied = null
    const id = allowed && !denied ? projectId : null
    if (id !== project || identity !== expectedIdentity) {
      reset(); project = id; expectedIdentity = identity
    }
    title = id ? nextTitle || 'this project' : ''; mount.hidden = !id; root.hidden = !id
    if (id) draw(); else el('title').textContent = ''
  }
  function current(scope) {return !disposed && !!project && state === scope}
  async function checkIdentity(scope) {
    const id = await cloud.connect()
    if (!current(scope)) return false
    if (!id || (expectedIdentity && id !== expectedIdentity) || (scope.identity && id !== scope.identity)) {
      denied = {project,identity:expectedIdentity}
      reset(); project = null; el('title').textContent = ''; mount.hidden = true; root.hidden = true
      return false
    }
    scope.identity = id
    return true
  }
  async function loadRoster(scope) {
    const result = await cloud.readJamSession(scope.sessionId)
    if (!current(scope) || !(await checkIdentity(scope))) return false
    if (!result || result.id !== scope.sessionId || !['open','closed'].includes(result.status) || !Array.isArray(result.members)) {
      clearInvite(); scope.status = 'unknown'; scope.members = []
      throw Error('Session unavailable.')
    }
    scope.status = result.status; scope.members = result.members
    if (scope.status === 'closed') {clearInvite(); scope.confirm = null}
    return true
  }
  async function action(kind) {
    const scope = state
    if (!current(scope) || scope.busy) return
    const name = el('name').value.trim()
    if (kind === 'start' && (!name || [...name].length > 24 || /[\u0000-\u001f\u007f-\u009f]/.test(name))) {
      tell('Enter a name of 1–24 characters.'); el('name').focus(); return
    }
    scope.busy = true; scope.confirm = null; draw()
    tell(({start:'Opening the session…',refresh:'Checking arrivals…',issue:'Preparing the invitation…',end:'Ending the gathering…'})[kind])
    const projectId = project
    try {
      if (!(await checkIdentity(scope))) return
      if (kind === 'start') {
        const id = await cloud.rpc('open_jam_session',{p_project_id:projectId,p_display_name:name})
        if (!current(scope) || !(await checkIdentity(scope))) return
        if (!id) throw Error('Session unavailable.')
        if (id !== scope.sessionId) {
          clearInvite(); scope.issued = false; scope.members = []
        }
        scope.sessionId = id; scope.status = 'unknown'
        if (await loadRoster(scope)) tell(scope.status === 'open' ? 'Session open. Invite people when you’re ready.' : 'This session has ended.')
      } else if (kind === 'refresh' && scope.sessionId) {
        if (await loadRoster(scope)) tell(scope.status === 'closed' ? 'This session has ended.' : 'Roster refreshed.')
      } else if (kind === 'issue' && scope.status === 'open') {
        // A failed response might already have invalidated the previous token.
        clearInvite(); scope.issued = true; draw()
        const started = Date.now()
        const token = await cloud.rpc('issue_jam_invite',{p_session_id:scope.sessionId})
        if (!current(scope) || !(await checkIdentity(scope))) return
        const link = makeInviteUrl(token)
        let image = ''
        try {
          const {default:QRCode} = await import('qrcode')
          image = await QRCode.toDataURL(link,{errorCorrectionLevel:'M',margin:4,width:320})
        } catch { /* Link can still be shared. */ }
        if (!current(scope) || !(await checkIdentity(scope))) return
        scope.link = link; scope.qr = image; scope.expiresAt = started + TWO_HOURS
        const expire = () => {
          if (!current(scope) || scope.link !== link) return
          clearInvite(); draw(); tell('This invitation has expired. Replace it to admit more guests.')
        }
        scope.timer = setTimeout(expire, Math.max(0, scope.expiresAt-Date.now()))
        tell(image ? 'Invitation ready. The QR code and join link have the same destination.' :
          'The QR code could not be drawn. You can still copy the join link.')
      } else if (kind === 'end' && scope.status === 'open') {
        // If the network loses the answer, stop advertising a possibly closed link.
        clearInvite(); scope.status = 'unknown'; draw()
        await cloud.rpc('end_jam_session',{p_session_id:scope.sessionId})
        if (!current(scope) || !(await checkIdentity(scope))) return
        scope.status = 'closed'
        tell('Session ended. Its links can no longer admit guests.')
      }
    } catch {
      if (current(scope)) {
        // A transport error is not evidence of closure. Hide the invitation while
        // status is unknown; a successful refresh can restore the same link.
        if (kind === 'refresh') {scope.status = 'unknown';scope.members = []}
        tell(kind === 'issue' ? 'Could not confirm a new invitation. Refresh the roster to check the session before replacing the link.' :
          kind === 'end' ? 'Could not confirm the session ended. Refresh the roster to check its status.' :
          kind === 'refresh' || scope.sessionId ? 'Could not load the session. Check your connection and refresh the roster.' :
          'Could not open the session. Check your connection and owner access, then try again.')
      }
    } finally {if (current(scope)) {scope.busy = false; draw()}}
  }
  async function copy() {
    const scope = state, link = scope.link
    if (!current(scope) || !link) return
    if (scope.expiresAt <= Date.now()) {
      clearInvite(); draw(); tell('This invitation has expired. Replace it to admit more guests.');return
    }
    try {
      if (!(await checkIdentity(scope)) || scope.link !== link) return
      await navigator.clipboard.writeText(link)
      if (current(scope) && scope.link === link) tell('Join link copied.')
    } catch {
      if (!current(scope) || scope.link !== link) return
      el('link').focus(); el('link').select(); tell('Select and copy the join link using your browser.')
    }
  }
  el('start-form').addEventListener('submit', e => {e.preventDefault(); void action('start')})
  el('refresh').onclick = () => action('refresh')
  el('invite').onclick = () => action('issue')
  el('copy').onclick = copy
  for (const kind of ['end','replace']) {
    el(kind).onclick = () => {state.confirm = kind; draw(); el('confirm-'+kind).focus()}
    el('confirm-'+kind).onclick = () => {if (state.confirm === kind) void action(kind === 'end' ? 'end' : 'issue')}
  }
  el('cancel').onclick = () => {const kind = state.confirm;state.confirm = null;draw();if (kind) el(kind).focus()}
  return {refresh,dispose(){disposed = true; reset();root.remove();mount.hidden = true}}
}
