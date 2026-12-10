import './session-join.css'
import * as cloud from './cloud.js'
import {readInviteToken} from './session-links.js'
import {installTour} from './tour.js'

const el = id => document.getElementById(id)
const screen = el('join-screen'), title = el('join-title'), status = el('join-status')
const form = el('join-form'), nameField = el('join-name'), submit = el('join-submit')
const retry = el('join-retry'), refresh = el('join-refresh'), roster = el('join-roster')
const receiptKey = 'beat-by-beat:joined-session:v1'
const isUuid = v => typeof v === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v)
let invite, previewTitle = '', joined, version = 0, retryAction
const tour = installTour({route:'join', mount:el('join-guide'), context:()=>({state:screen.dataset.state})})

// Never put the bearer token in a receipt, log, query parameter, or HTML.
function validReceipt(value) {
  return value && isUuid(value.id) && typeof value.title === 'string' && value.title.length <= 240 ?
    {id:value.id,title:value.title} : null
}
function previousJoin() {
  const fromEntry = validReceipt(history.state?.joinedSession)
  if (fromEntry) return fromEntry
  try { return validReceipt(JSON.parse(sessionStorage.getItem(receiptKey))) } catch { return null }
}
function keepJoin(receipt) {
  history.replaceState({joinedSession:receipt}, '', location.pathname)
  try { sessionStorage.setItem(receiptKey, JSON.stringify(receipt)) } catch { /* History supports reload in this tab. */ }
}

function view(state, label, heading, explanation, feedback = '') {
  const active = document.activeElement
  screen.dataset.state = state
  const index = {preview:0,joining:1,roster:2,closed:2}[state]
  el('join-progress').hidden = index == null
  Array.from(el('join-progress').children).forEach((item,i) => {
    if(i === index) item.setAttribute('aria-current','step'); else item.removeAttribute('aria-current')
  })
  el('join-label').textContent = label
  title.textContent = heading
  el('join-explanation').textContent = explanation
  status.textContent = feedback
  form.hidden = state !== 'preview' && state !== 'joining'
  nameField.disabled = submit.disabled = state === 'joining'
  el('join-members').hidden = state !== 'roster' && state !== 'closed'
  if (el('join-members').hidden) roster.replaceChildren()
  retry.hidden = true; retryAction = undefined
  // Keep a keyboard user at the result when their form or action disappears.
  if (screen.contains(active) && (active.disabled || active.closest('[hidden]'))) title.focus()
  tour.refresh()
}
function offerRetry(action) {
  retryAction = action
  retry.hidden = false
}
retry.onclick = () => { const repeat = retryAction; if (repeat) repeat() }
document.querySelector('.join-skip').onclick = e => { e.preventDefault(); title.focus() }

function inviteUnavailable() {
  previewTitle = ''
  view('unavailable', 'SESSION INVITATION', 'Invitation unavailable.', 'The link may have expired, been replaced, or belong to a session that has ended. Ask the lead for a current invitation.')
}
function isUnavailable(error) {
  return ['42501','PGRST116','SESSION_UNAVAILABLE'].includes(error?.code) || error?.status === 403
}
// A late reply must not replace the screen for a newer invite or a retry.
// A timed-out join can have succeeded; only a deliberate retry may issue it again.
async function request(task, slowMessage, success, failure) {
  const operation = ++version
  let deadline
  const slow = setTimeout(() => { if (operation === version) status.textContent = slowMessage }, 5000)
  try {
    const timeout = new Promise((_, reject) => { deadline = setTimeout(() => reject(Error('timeout')), 25000) })
    const result = await Promise.race([task(), timeout])
    if (operation === version) success(result)
  } catch (e) {
    if (operation === version) failure(e)
  } finally { clearTimeout(slow); clearTimeout(deadline) }
}

function preview() {
  const token = invite
  if (!token) return
  previewTitle = ''
  view('loading', 'SESSION INVITATION', 'Checking invitation…', 'Looking up the destination before you decide whether to join.')
  request(async () => {
    await cloud.connect()
    const result = await cloud.rpc('preview_jam_invite', {p_token:token})
    if (typeof result !== 'string' || !result.trim()) throw Error('Unexpected invitation response')
    return result
  }, 'Still checking the invitation. No join request has been sent.', projectTitle => {
    previewTitle = projectTitle
    view('preview', 'INVITATION PREVIEW', projectTitle,
      'The lead invited you to this session. Join as a listener to see who has joined. Your microphone and camera are not needed.',
      'Preview only. Join when you’re ready.')
  }, e => {
    if (isUnavailable(e)) return inviteUnavailable()
    view('error', 'SESSION INVITATION', 'Couldn’t check this invitation.', cloud.configured
      ? 'Check your connection and try the invitation again.' : 'Shared sessions are not configured on this site. Ask the lead for the published join link.')
    if (cloud.configured) offerRetry(preview)
  })
}

function memberRole(member) { return ['lead','leader'].includes(member.role) ? 'Lead' : 'Listener' }
function displayRoster(session, actorId, receipt) {
  const self = session?.members?.find(m => m.user_id === actorId)
  if (!self || session.id !== receipt.id || !['open','closed'].includes(session.status)) {
    view('unavailable', 'SESSION MEMBERSHIP', 'Session unavailable.', 'This browser could not verify membership. Open a current invitation from the lead.')
    return
  }
  const closed = session.status === 'closed'
  view(closed ? 'closed' : 'roster', closed ? 'SESSION ENDED' : 'SESSION ROSTER', receipt.title,
    closed ? 'The lead ended this session. Its joined roster is still available to its members.'
      : 'This is the joined roster for this session. Refresh it to see more arrivals.',
    closed ? 'This session is closed.' : 'Joined as ' + memberRole(self).toLowerCase() + ' · ' + self.display_name)
  const fragment = document.createDocumentFragment()
  for (const member of session.members) {
    const row = document.createElement('li'), who = document.createElement('strong'), role = document.createElement('span')
    who.textContent = member.display_name
    role.textContent = memberRole(member) + (member.user_id === actorId ? ' · You' : '')
    row.append(who, role); fragment.append(row)
  }
  roster.replaceChildren(fragment)
}
function readRoster(justJoined = false) {
  const receipt = joined
  if (!receipt) return
  view('loading', 'SESSION MEMBERSHIP', 'Checking your session…', 'Loading membership for the identity in this browser.',
    justJoined ? 'Join confirmed. Loading the roster…' : '')
  request(async () => {
    const actor = await cloud.connect()
    const session = await cloud.readJamSession(receipt.id)
    return {actor,session}
  }, 'Still checking membership and loading the joined list.', ({actor,session}) => {
    displayRoster(session, actor, receipt)
  }, e => {
    if (isUnavailable(e)) {
      view('unavailable', 'SESSION MEMBERSHIP', 'Session unavailable.', 'The session is unavailable to this browser. Ask the lead for a current invitation.')
      return
    }
    view('error', 'SESSION MEMBERSHIP', 'Couldn’t load the roster.', 'Check your connection and refresh. Reloading the roster does not submit another join request.',
      justJoined ? 'Your join was confirmed before the roster failed to load.' : '')
    offerRetry(() => readRoster())
  })
}

form.addEventListener('submit', event => {
  event.preventDefault()
  if (screen.dataset.state !== 'preview' || !invite || !previewTitle) return
  const name = nameField.value.trim()
  if (!name || [...name].length > 24 || /[\u0000-\u001f\u007f-\u009f]/u.test(name)) {
    nameField.setAttribute('aria-invalid','true')
    el('join-name-error').textContent = 'Enter a display name of 1–24 characters without control characters.'
    nameField.focus(); return
  }
  nameField.removeAttribute('aria-invalid')
  el('join-name-error').textContent = ''
  const token = invite, projectTitle = previewTitle
  view('joining', 'SESSION INVITATION', projectTitle, 'Submitting your name and checking that the invitation is still open.', 'Joining as listener…')
  request(() => cloud.rpc('join_jam_session', {p_token:token,p_display_name:name}),
    'Waiting for join confirmation. Keep this tab open.', sessionId => {
      if (!isUuid(sessionId)) throw Error('Unexpected join response')
      joined = {id:sessionId,title:projectTitle}
      keepJoin(joined); invite = null; previewTitle = ''
      nameField.value = ''
      readRoster(true)
    }, e => {
      if (isUnavailable(e)) return inviteUnavailable()
      if (e?.code === '22023') {
        view('preview', 'INVITATION PREVIEW', projectTitle, 'Review your name, then choose Join as listener.')
        el('join-name-error').textContent = 'Enter a display name of 1–24 characters without control characters.'
        nameField.setAttribute('aria-invalid','true'); nameField.focus(); return
      }
      view('error', 'JOIN CONFIRMATION', 'Couldn’t confirm your join.', 'Check your connection, then reopen the preview here. Joining again in this browser keeps one membership and the original joined name.')
      offerRetry(preview)
    })
})
nameField.addEventListener('input', () => { nameField.removeAttribute('aria-invalid'); el('join-name-error').textContent = '' })
refresh.onclick = () => readRoster()

function openLocation() {
  version++; invite = null; previewTitle = ''; joined = null
  el('join-name-error').textContent = ''; nameField.removeAttribute('aria-invalid'); nameField.value = ''
  if (!cloud.sessionsEnabled) {
    view('disabled', 'SESSION INVITATION', 'Session invitations aren’t available here.', 'Ask the lead for their shared session address, or explore the separate local demo below.')
    return
  }
  if (location.hash) {
    invite = readInviteToken(location.hash)
    if (invite) return preview()
    return inviteUnavailable()
  }
  if (location.search) return inviteUnavailable()
  joined = previousJoin()
  if (joined) return readRoster()
  view('missing', 'SESSION INVITATION', 'You need an invitation.', 'Scan the QR code shown by the lead or open the complete join link they shared. You can read the project title before joining.')
}
window.addEventListener('hashchange', openLocation)
window.addEventListener('pageshow', event => { if (event.persisted) openLocation() })
openLocation()
