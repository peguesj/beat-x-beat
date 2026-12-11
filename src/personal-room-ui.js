import { openPersonal } from './personal-connection.js'
import { hit } from './audio.js'
import './personal-room.css'

const parts = {
  conductor: {name:'Conductor', tag:'LEAD', cue:'Start audio here only. Cue the kick, then the snare.', job:'Run the loop on this device.', index:'01'},
  downbeat: {name:'Downbeat', tag:'KICK', cue:'Leave the kick audible to anchor the bar. Try muting it and watch the other screen.', job:'Give the bar its first pulse.', index:'02'},
  backbeat: {name:'Backbeat', tag:'SNARE', cue:'Mute the snare for one turn, then bring it back. Ask the Witness what changed.', job:'Drop the snare out and back in.', index:'03'},
  witness: {name:'Witness', tag:'WATCH', cue:'Keep this device silent. Watch the Backbeat card and call out when it changes to Muted.', job:'Watch the change on a silent screen.', index:'04'}
}
const $ = id => document.getElementById(id)
const put = (node, value) => { if (node.textContent !== value) node.textContent = value }
const isPlayer = slug => slug === 'downbeat' || slug === 'backbeat'
const fresh = () => ({status:'loading', myRole:null, slots:{}})
let snapshot = fresh(), api = null, token = '', version = 0, working = false
let soundCtx, timer = null, step = -1, starting = false, playVersion = 0

const cards = Object.entries(parts).map(([slug, part]) => {
  const card = document.createElement('article')
  card.setAttribute('data-slot', slug)
  card.innerHTML = '<div class="me-role-id"><span>' + part.index + '</span> / ' + part.tag + '</div>' +
    '<h3>' + part.name + '</h3><p class="me-job">' + part.job + '</p>' +
    '<p class="me-role-state">Checking…</p><p data-role-label></p>' +
    '<button type="button" data-choose="' + slug + '" aria-pressed="false">Choose ' + part.name + '</button>'
  $('me-slots').append(card)
  const btn = card.querySelector('button')
  btn.addEventListener('click', async () => {
    if (btn.getAttribute('aria-disabled') === 'true') return
    const saved = await change(() => api.choose(slug))
    // On a phone the action can be below the four role cards. Only move
    // focus as a result of this device's own selection.
    if (saved && snapshot.myRole === slug && document.activeElement === btn) {
      $(isPlayer(slug) ? 'me-toggle' : slug === 'conductor' ? 'me-play' : 'me-listen-title').focus()
    }
  })
  return {slug, card, btn, state:card.querySelector('.me-role-state'), label:card.querySelector('[data-role-label]')}
})
const cells = Array.from({length:16}, (_, i) => {
  const cell = document.createElement('span')
  cell.textContent = i === 0 ? 'K' : i === 4 ? 'S' : '·'
  $('me-grid').append(cell)
  return cell
})

function paint() {
  const live = snapshot.status === 'live', mine = snapshot.myRole
  $('me-room-status').dataset.state = snapshot.status
  put($('me-room-status'), live ? 'Connected' : snapshot.status === 'offline' ? 'Disconnected' : 'Connecting…')
  $('me-retry').hidden = snapshot.status !== 'offline'
  for (const {slug,card,btn,state,label} of cards) {
    const slot = snapshot.slots[slug], mineHere = !!slot?.mine
    card.dataset.occupied = String(!!slot)
    card.dataset.mine = String(mineHere)
    if (!live || !slot) delete card.dataset.active
    else card.dataset.active = String(!!slot.active)
    put(state, !live ? (snapshot.status === 'offline' ? 'Status unavailable' : 'Checking…') :
      !slot ? 'Available' : isPlayer(slug) ? (slot.active ? 'Audible' : 'Muted') : 'Assigned')
    put(label, !live || !slot ? '' : mineHere ? 'This device' : 'Another device')
    btn.setAttribute('aria-pressed', String(mineHere))
    btn.setAttribute('aria-disabled', String(!live || working || !api || !!slot))
    put(btn, mineHere ? 'Your role' : slot ? 'Already taken' : (mine ? 'Switch to ' : 'Choose ') + parts[slug].name)
  }
  put($('me-cue'), !live ? 'Connect to check the role assignments.' : mine ? parts[mine].cue : 'Choose a role to begin.')
  $('me-toggle').hidden = !live || !isPlayer(mine)
  $('me-toggle').setAttribute('aria-disabled', String(!live || working || !api))
  if (isPlayer(mine)) put($('me-toggle'), snapshot.slots[mine]?.active ? 'Mute my part' : 'Unmute my part')
  $('me-play').hidden = !live || mine !== 'conductor'
  $('me-play').setAttribute('aria-pressed', String(timer !== null))
  $('me-play').setAttribute('aria-disabled', String(!live || starting || working || !api))
  put($('me-play'), timer === null ? 'Start this device’s loop' : 'Stop this device’s loop')
  cells[0].classList.toggle('sounding', !!(live && snapshot.slots.downbeat?.active))
  cells[4].classList.toggle('sounding', !!(live && snapshot.slots.backbeat?.active))
}

function stop() {
  ++playVersion
  clearInterval(timer); timer = null; starting = false
  if (step >= 0) cells[step].classList.remove('now')
  step = -1
  put($('me-playing'), 'Local transport stopped · 112 BPM')
}
function tick() {
  if (step >= 0) cells[step].classList.remove('now')
  step = (step + 1) % cells.length; cells[step].classList.add('now')
  if (step === 0 && snapshot.slots.downbeat?.active) hit(soundCtx, 'kick', soundCtx.currentTime)
  if (step === 4 && snapshot.slots.backbeat?.active) hit(soundCtx, 'snare', soundCtx.currentTime)
}
$('me-play').addEventListener('click', async () => {
  if (starting || working || snapshot.status !== 'live' || snapshot.myRole !== 'conductor') return
  if (timer !== null) { stop(); paint(); return }
  const op = ++playVersion; starting = true; paint()
  try {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) throw Error('Audio is unavailable in this browser. The roster still works.')
    soundCtx ||= new Context()
    await soundCtx.resume()
    if (op !== playVersion || snapshot.myRole !== 'conductor' || snapshot.status !== 'live') return
    tick(); timer = setInterval(tick, 60000/112/4)
    put($('me-playing'), 'Playing on this device · 112 BPM')
  } catch (e) { if (op === playVersion) { stop(); put($('me-error'), e.message || 'Audio could not start.') } }
  finally { if (op === playVersion) starting = false; paint() }
})
$('me-toggle').addEventListener('click', () => {
  if (isPlayer(snapshot.myRole)) change(() => api.toggle())
})
async function change(action) {
  if (!api || !token || working || snapshot.status !== 'live') return
  const run = version; working = true; put($('me-error'), ''); paint()
  try { await action(); return run === version }
  catch (e) { if (run === version) put($('me-error'), e.message || 'The role changed. Check the room and try again.') }
  finally { if (run === version) { working = false; paint() } }
}
function fullLink() {
  const link = new URL('/demo-me/', location.origin)
  link.hash = 'room=' + token
  return link.href
}
$('me-copy').addEventListener('click', async () => {
  const input = $('me-link')
  try { if (!navigator.clipboard?.writeText) throw Error(); await navigator.clipboard.writeText(input.value); put($('me-copy-status'),'Link copied.') }
  catch { input.focus(); input.select(); put($('me-copy-status'),'Link selected. Use your device’s Copy command.') }
})
$('me-start').addEventListener('click', () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  location.hash = 'room=' + [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('')
})
document.querySelector('.me-skip').addEventListener('click', e => { e.preventDefault(); $('me-main').focus() })
$('me-retry').addEventListener('click', () => openRoom())
window.addEventListener('hashchange', openRoom)
function dispose() {
  ++version; token=''; working=false; stop()
  const prev=api; api=null
  if (prev) Promise.resolve(prev.close()).catch(()=>{})
}
async function openRoom() {
  dispose()
  const run=version, match=/^#room=([a-f0-9]{32})$/.exec(location.hash)
  snapshot=fresh(); put($('me-error'),''); put($('me-copy-status'),'')
  $('me-intro').hidden=!!match; $('me-room').hidden=!match; $('me-invalid').hidden=!location.hash || !!match
  if (!match) return
  token=match[1]; $('me-link').value=fullLink()
  const local = ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  $('me-link-note').hidden=!local
  put($('me-link-note'), local ? 'This localhost link works on this computer only. To share, open the rehearsal from a network address your other devices can reach.' : '')
  $('me-title').focus({preventScroll:true}); paint()
  try {
    const connected=await openPersonal({roomCode:'dm-'+token,onState(next) {
      if (run!==version) return
      snapshot=next
      if (next.status !== 'live' || next.myRole !== 'conductor') stop()
      paint()
    }})
    if (run!==version) { await connected.close(); return }
    api=connected; paint()
  } catch(e) {
    if(run!==version) return
    snapshot={...fresh(),status:'offline'}; paint(); put($('me-error'),e.message || 'Could not connect to the rehearsal.')
  }
}
window.addEventListener('pagehide', e=>{ if (e.persisted) { stop(); paint() } else dispose() })
window.addEventListener('pageshow', e=>{ if (e.persisted) openRoom() })
openRoom()
