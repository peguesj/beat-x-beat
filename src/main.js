import { createClient } from '@supabase/supabase-js'
import { hit } from './audio.js'
import './style.css'
import {installTour} from './tour.js'
import {installBuilderRoles} from './builder-role-picker.js'
import {createStageClaims, stageRoleState} from './stage-claims.js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const roomCode = import.meta.env.VITE_ROOM_CODE || 'beat-by-beat'
const supabase = url && key ? createClient(url, key) : null
const stageClaims = createStageClaims({supabase, roomCode})
let stageRoom = null, stageSteps = null, jamRead = false, roleStatus = 'loading', streamStatus = 'connecting'
let readNumber = 0, appliedRead = 0

const state = { user: null, room: null, steps: [], playing: false, cursor: -1, timer: null, audio: null }
const sounds = ['kick', 'snare', 'hat', 'clap']
const colors = ['#ff5c35', '#ffd23f', '#25c2a0', '#7c6cff', '#ed77a8', '#6eb8ff']

document.querySelector('#app').innerHTML = `
  <a class="skip" href="#board">Skip to beat pads</a><header><a class="mark" href="/" aria-label="Beat by Beat home">B/B</a><p>ONE LOOP · SIXTEEN PEOPLE</p><button type="button" id="stage-roles-open" aria-haspopup="dialog">Demo roles</button><a class="demo-link" href="/demo/">Try the demo →</a><span id="live" role="status">CONNECTING</span></header>
  <section class="hero">
    <div id="jam-guide"></div><p class="kicker">A SOCIAL DRUM MACHINE</p>
    <h1>Beat<br><em>by</em> Beat</h1>
    <p class="lede">Everyone controls one beat.<br>Together, you make the loop.</p>
  </section>
  <section class="transport" aria-label="Loop controls">
    <button id="play" class="play">▶ <span>START THE LOOP</span></button>
    <div><strong id="bpm">112</strong><small>BPM</small></div>
    <div><strong id="claimed">0/16</strong><small>BEATS CLAIMED</small></div>
  </section>
  <section class="board" id="board" tabindex="-1">
    <div class="board-head"><h2>Pick your moment.</h2><p>You get exactly one.</p></div>
    <div id="grid" class="grid"></div>
  <p id="feedback" role="status"></p></section>
  <dialog id="claim-dialog" aria-labelledby="claim-title">
    <form method="dialog">
      <button class="close" type="button" aria-label="Close">×</button>
      <p class="kicker">CLAIM BEAT <span id="claim-number"></span></p>
      <h2 id="claim-title">Make it yours.</h2>
      <label>Your name<input id="name" maxlength="24" aria-describedby="claim-error" placeholder="Ada" required></label>
      <input id="step-index" type="hidden">
      <button id="claim" value="default" class="primary">CLAIM THIS BEAT</button>
      <p id="claim-error" class="error" role="alert"></p>
    </form>
  </dialog>
  <footer><a href="/builder-day/">Builder Day runbook</a><span>ROOM · <span id="room-code"></span></span></footer>`

const $ = selector => document.querySelector(selector)

$('#room-code').textContent = roomCode.toUpperCase()
const pads = Array.from({ length: 16 }, (_, index) => {
  const el = document.createElement('article')
  el.className = 'step'
  el.innerHTML = `<button class="pad" data-index="${index}"><span class="number">${String(index + 1).padStart(2, '0')}</span><i aria-hidden="true"></i><strong></strong><small></small></button>
    <div class="edit" hidden><button data-action="sound" data-index="${index}">Change sound</button><button data-action="toggle" data-index="${index}">Mute</button></div>`
  $('#grid').append(el)
  return el
})

const jamTour=installTour({route:'jam',mount:$('#jam-guide'),context:()=>({
  ownsPad:state.steps.some(s=>s.owner_id&&s.owner_id===state.user?.id),
  roomFull:state.steps.filter(s=>s.owner_id).length===16,
  offline:$('#live').textContent==='OFFLINE'
})})
const rolePicker = installBuilderRoles({
  opener: $('#stage-roles-open'),
  async onClaim(slug, name) {
    if (roleStatus !== 'ready' || !navigator.onLine) throw Error('Reconnect to the live room before claiming.')
    let result
    try { result = await stageClaims.claim(slug, name, state.user?.id) }
    finally { await load() } // A losing claimant must see the winner, too.
    return result
  },
  onEnter(slug) {
    const target = {conductor:'#play', downbeat:'.pad[data-index="0"]', backbeat:'.pad[data-index="4"]', witness:'#board'}[slug]
    $(target)?.focus()
  }
})
function renderRoles() {
  rolePicker.update({status:roleStatus, ready:roleStatus === 'ready', ...stageRoleState({
    userId:state.user?.id, jamSteps:jamRead ? state.steps : null, stageSteps
  })})
}
function render() {
  jamTour.refresh()
  renderRoles()
  const byIndex = new Map(state.steps.map(step => [step.step_index, step]))
  const count = state.steps.filter(s => s.owner_id).length
  $('#claimed').textContent = `${count}/16`
  $('#bpm').textContent = state.room?.bpm || 112
  const ownsAny = state.steps.some(s => s.owner_id && s.owner_id === state.user?.id)
  pads.forEach((el, index) => {
    const step = byIndex.get(index)
    const claimed = Boolean(step?.owner_id)
    const owned = claimed && step.owner_id === state.user?.id
    const btn = el.querySelector('.pad')
    el.classList.toggle('claimed', claimed)
    el.classList.toggle('mine', owned)
    el.style.setProperty('--beat', colors.includes(step?.color) ? step.color : '#d8d3c8')
    btn.disabled = !state.user || !jamRead || (!owned && (claimed || ownsAny))
    const info = claimed ? `${step.sound}${step.active ? '' : ' · muted'}` : 'Claim beat'
    btn.setAttribute('aria-label', claimed ? `Beat ${index + 1}, ${owned ? 'yours' : step.display_name}, ${info}${owned ? '. Preview sound' : ''}` : `Claim beat ${index + 1}`)
    btn.querySelector('strong').textContent = claimed ? step.display_name : 'OPEN'
    btn.querySelector('small').textContent = info.toUpperCase()
    el.querySelector('.edit').hidden = !owned
    el.querySelector('[data-action="toggle"]').textContent = step?.active ? 'Mute' : 'Unmute'
  })
}

function cursor(next) {
  pads[state.cursor]?.classList.remove('current')
  state.cursor = next
  pads[next]?.classList.add('current')
}

function startLoop() {
  state.audio ||= new AudioContext()
  if (state.audio.state === 'suspended') state.audio.resume()
  state.playing = true; $('#play').innerHTML = '■ <span>STOP THE LOOP</span>'
  const tick = () => {
    cursor((state.cursor + 1) % 16)
    const step = state.steps.find(s => s.step_index === state.cursor)
    if (step?.owner_id && step.active) hit(state.audio, step.sound, state.audio.currentTime)
  }
  tick(); state.timer = setInterval(tick, 60000 / (state.room?.bpm || 112) / 4)
}

function stopLoop() { clearInterval(state.timer); state.timer = null; state.playing = false; cursor(-1); $('#play').innerHTML = '▶ <span>START THE LOOP</span>'; render() }

async function readJam() {
  const { data: room, error: roomError } = await supabase.from('beat_rooms').select('*').eq('code', roomCode).maybeSingle()
  if (roomError) throw roomError
  if (!room) return {room:null, steps:[]}
  const { data, error } = await supabase.from('beat_steps').select('*').eq('room_id', room.id).order('step_index')
  if (error) throw error
  return {room, steps:data}
}

async function load() {
  const ticket = ++readNumber
  const [jam, stations] = await Promise.allSettled([readJam(), stageClaims.load()])
  if (ticket < appliedRead) return
  appliedRead = ticket
  jamRead = jam.status === 'fulfilled'
  if (jamRead) { state.room = jam.value.room; state.steps = jam.value.steps }
  if (stations.status === 'fulfilled') { stageRoom = stations.value.roomId; stageSteps = stations.value.steps }
  else { stageSteps = null }
  roleStatus = !jamRead || stageSteps === null || !navigator.onLine ? 'offline' :
    streamStatus === 'SUBSCRIBED' ? 'ready' : streamStatus === 'connecting' ? 'loading' : 'offline'
  render()
}

async function claim(index, name) {
  const { error } = await supabase.rpc('claim_beat_step', { p_room_code: roomCode, p_step_index: index, p_display_name: name })
  if (error) throw error
  await load()
}

async function updateMine(index, changes) {
  const step = state.steps.find(s => s.step_index === index)
  const { error } = await supabase.from('beat_steps').update({ ...changes, updated_at: new Date().toISOString() }).eq('room_id', step.room_id).eq('step_index', index)
  if (error) throw error
  await load()
}

$('#play').addEventListener('click', () => state.playing ? stopLoop() : startLoop())
$('#grid').addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return
  const index = Number(button.dataset.index); const step = state.steps.find(s => s.step_index === index)
  try {
  if (button.dataset.action === 'sound') {
    const next = sounds[(sounds.indexOf(step.sound) + 1) % sounds.length]; await updateMine(index, { sound: next, color: colors[(index + sounds.indexOf(next)) % colors.length] })
      $('#feedback').textContent = `Beat ${index + 1}: ${next}.`
  } else if (button.dataset.action === 'toggle') { await updateMine(index, { active: !step.active }); $('#feedback').textContent = `Beat ${index + 1} ${step.active ? 'muted' : 'unmuted'}.` }
  else if (!step?.owner_id) { $('#step-index').value = index; $('#claim-number').textContent = String(index + 1).padStart(2, '0'); $('#claim-error').textContent = ''; $('#claim-dialog').showModal(); $('#name').focus() }
  else if (step.owner_id === state.user?.id) { state.audio ||= new AudioContext(); await state.audio.resume(); hit(state.audio, step.sound, state.audio.currentTime) }
  } catch (error) { $('#feedback').textContent = error.message }
})
$('#claim-dialog .close').addEventListener('click', () => $('#claim-dialog').close())
$('#claim-dialog form').addEventListener('submit', async event => {
  event.preventDefault(); const name = $('#name').value.trim(); if (!name) { $('#claim-error').textContent = 'Enter a name to claim your beat.'; $('#name').focus(); return }
  try { await claim(Number($('#step-index').value), name); $('#claim-dialog').close(); $('#name').value = ''; $('#feedback').textContent = `Beat ${Number($('#step-index').value) + 1} is yours.` }
  catch (error) { $('#claim-error').textContent = error.message }
})

async function boot() {
  if (!url || !key) throw new Error('Supabase environment is missing')
  let { data: { session } } = await supabase.auth.getSession()
  if (!session) { const result = await supabase.auth.signInAnonymously(); if (result.error) throw result.error; session = result.data.session }
  state.user = session.user
  void load()
  const channel = supabase.channel(`room-${roomCode}`).on('postgres_changes', { event: '*', schema: 'public', table: 'beat_steps' }, payload => {
    const changedRoom = payload.new?.room_id || payload.old?.room_id
    if (!changedRoom || !state.room || !stageRoom || changedRoom === state.room.id || changedRoom === stageRoom) void load()
  }).subscribe(status => {
    streamStatus = status
    $('#live').textContent = status === 'SUBSCRIBED' ? '● LIVE' : status
    if (status === 'SUBSCRIBED') void load() // Also backfill changes missed while reconnecting.
    else { roleStatus = 'offline'; renderRoles() }
  })
  const refresh = () => { if (!document.hidden && navigator.onLine) void load() }
  // Reconcile a visible cast even if a notification was missed.
  const fallback = setInterval(() => { if ($('#builder-role-dialog')?.open) refresh() }, 12000)
  document.addEventListener('visibilitychange', refresh)
  $('#stage-roles-open').addEventListener('click', refresh)
  window.addEventListener('online', refresh)
  window.addEventListener('offline', () => { roleStatus = 'offline'; renderRoles() })
  window.addEventListener('beforeunload', () => { clearInterval(fallback); channel.unsubscribe(); supabase.removeChannel(channel) })
}

render()
// Optional typefaces must never gate the board or its offline guide.
const typefaces = document.createElement('link')
typefaces.rel = 'stylesheet'
typefaces.href = 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;700;800&display=swap'
document.head.append(typefaces)
boot().catch(error => { roleStatus = 'offline'; $('#live').textContent = 'OFFLINE'; $('#feedback').textContent = `Live room unavailable: ${error.message}. Try the demo instead.`; $('#play').disabled = true; jamTour.refresh(); renderRoles() })
