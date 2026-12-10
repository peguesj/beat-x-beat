import { createClient } from '@supabase/supabase-js'
import './style.css'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const roomCode = import.meta.env.VITE_ROOM_CODE || 'beat-by-beat'
const supabase = createClient(url, key)

const state = { user: null, room: null, steps: [], playing: false, cursor: -1, timer: null, audio: null }
const sounds = ['kick', 'snare', 'hat', 'clap']
const colors = ['#ff5c35', '#ffd23f', '#25c2a0', '#7c6cff', '#ed77a8', '#6eb8ff']

document.querySelector('#app').innerHTML = `
  <header><a class="mark" href="/" aria-label="Beat by Beat home">B/B</a><p>ONE LOOP · SIXTEEN PEOPLE</p><span id="live">CONNECTING</span></header>
  <section class="hero">
    <p class="kicker">A SOCIAL DRUM MACHINE</p>
    <h1>Beat<br><em>by</em> Beat</h1>
    <p class="lede">Everyone controls one beat.<br>Together, you make the loop.</p>
  </section>
  <section class="transport" aria-label="Loop controls">
    <button id="play" class="play">▶ <span>START THE LOOP</span></button>
    <div><strong id="bpm">112</strong><small>BPM</small></div>
    <div><strong id="claimed">0/16</strong><small>BEATS CLAIMED</small></div>
  </section>
  <section class="board">
    <div class="board-head"><h2>Pick your moment.</h2><p>You get exactly one.</p></div>
    <div id="grid" class="grid" aria-live="polite"></div>
  </section>
  <dialog id="claim-dialog">
    <form method="dialog">
      <button class="close" value="cancel" aria-label="Close">×</button>
      <p class="kicker">CLAIM BEAT <span id="claim-number"></span></p>
      <h2>Make it yours.</h2>
      <label>Your name<input id="name" maxlength="24" placeholder="Ada" required></label>
      <input id="step-index" type="hidden">
      <button id="claim" value="default" class="primary">CLAIM THIS BEAT</button>
      <p id="claim-error" class="error"></p>
    </form>
  </dialog>
  <footer><span>LIVE VIA SUPABASE</span><span>ROOM · ${roomCode.toUpperCase()}</span></footer>`

const $ = selector => document.querySelector(selector)

function render() {
  const byIndex = new Map(state.steps.map(step => [step.step_index, step]))
  $('#claimed').textContent = `${state.steps.filter(s => s.owner_id).length}/16`
  $('#bpm').textContent = state.room?.bpm || 112
  $('#grid').innerHTML = Array.from({ length: 16 }, (_, index) => {
    const step = byIndex.get(index)
    const owned = step?.owner_id === state.user?.id
    const claimed = Boolean(step?.owner_id)
    return `<article class="step ${claimed ? 'claimed' : ''} ${owned ? 'mine' : ''} ${state.cursor === index ? 'current' : ''}" style="--beat:${step?.color || '#d8d3c8'}">
      <button class="pad" data-index="${index}" ${claimed && !owned ? 'disabled' : ''} aria-label="${claimed ? `Beat ${index + 1}, ${step.display_name}` : `Claim beat ${index + 1}`}">
        <span class="number">${String(index + 1).padStart(2, '0')}</span>
        <i></i><strong>${claimed ? step.display_name : 'OPEN'}</strong>
        <small>${claimed ? step.sound.toUpperCase() : 'CLAIM BEAT'}</small>
      </button>
      ${owned ? `<div class="edit"><button data-action="sound" data-index="${index}">CHANGE SOUND</button><button data-action="toggle" data-index="${index}">${step.active ? 'MUTE' : 'UNMUTE'}</button></div>` : ''}
    </article>`
  }).join('')
}

function hit(sound, at) {
  const ctx = state.audio
  const gain = ctx.createGain(); gain.connect(ctx.destination)
  if (sound === 'kick') {
    const osc = ctx.createOscillator(); osc.connect(gain); osc.frequency.setValueAtTime(150, at); osc.frequency.exponentialRampToValueAtTime(45, at + .13); gain.gain.setValueAtTime(.9, at); gain.gain.exponentialRampToValueAtTime(.001, at + .18); osc.start(at); osc.stop(at + .2)
  } else {
    const size = ctx.sampleRate * .12; const buffer = ctx.createBuffer(1, size, ctx.sampleRate); const data = buffer.getChannelData(0)
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource(); const filter = ctx.createBiquadFilter(); source.buffer = buffer; filter.type = sound === 'hat' ? 'highpass' : 'bandpass'; filter.frequency.value = sound === 'hat' ? 6500 : 1300; source.connect(filter); filter.connect(gain); gain.gain.setValueAtTime(sound === 'clap' ? .42 : .55, at); gain.gain.exponentialRampToValueAtTime(.001, at + (sound === 'hat' ? .07 : .16)); source.start(at)
  }
}

function startLoop() {
  state.audio ||= new AudioContext()
  if (state.audio.state === 'suspended') state.audio.resume()
  state.playing = true; $('#play').innerHTML = '■ <span>STOP THE LOOP</span>'
  const tick = () => {
    state.cursor = (state.cursor + 1) % 16
    const step = state.steps.find(s => s.step_index === state.cursor)
    if (step?.active) hit(step.sound, state.audio.currentTime)
    render()
  }
  tick(); state.timer = setInterval(tick, 60000 / (state.room?.bpm || 112) / 4)
}

function stopLoop() { clearInterval(state.timer); state.timer = null; state.playing = false; state.cursor = -1; $('#play').innerHTML = '▶ <span>START THE LOOP</span>'; render() }

async function load() {
  const { data: room, error: roomError } = await supabase.from('beat_rooms').select('*').eq('code', roomCode).maybeSingle()
  if (roomError) throw roomError
  state.room = room
  if (!room) { state.steps = []; render(); return }
  const { data, error } = await supabase.from('beat_steps').select('*').eq('room_id', room.id).order('step_index')
  if (error) throw error
  state.steps = data; render()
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
}

$('#play').addEventListener('click', () => state.playing ? stopLoop() : startLoop())
$('#grid').addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return
  const index = Number(button.dataset.index); const step = state.steps.find(s => s.step_index === index)
  if (button.dataset.action === 'sound') {
    const next = sounds[(sounds.indexOf(step.sound) + 1) % sounds.length]; await updateMine(index, { sound: next, color: colors[(index + sounds.indexOf(next)) % colors.length] })
  } else if (button.dataset.action === 'toggle') await updateMine(index, { active: !step.active })
  else if (!step?.owner_id) { $('#step-index').value = index; $('#claim-number').textContent = String(index + 1).padStart(2, '0'); $('#claim-error').textContent = ''; $('#claim-dialog').showModal(); $('#name').focus() }
})
$('#claim').addEventListener('click', async event => {
  event.preventDefault(); const name = $('#name').value.trim(); if (!name) return
  try { await claim(Number($('#step-index').value), name); $('#claim-dialog').close(); $('#name').value = '' }
  catch (error) { $('#claim-error').textContent = error.message }
})

async function boot() {
  if (!url || !key) throw new Error('Supabase environment is missing')
  let { data: { session } } = await supabase.auth.getSession()
  if (!session) { const result = await supabase.auth.signInAnonymously(); if (result.error) throw result.error; session = result.data.session }
  state.user = session.user
  await load()
  const channel = supabase.channel(`room-${roomCode}`).on('postgres_changes', { event: '*', schema: 'public', table: 'beat_steps' }, payload => {
    if (!state.room || payload.new?.room_id === state.room.id || payload.old?.room_id === state.room.id) load()
  }).subscribe(status => { $('#live').textContent = status === 'SUBSCRIBED' ? '● LIVE' : status })
  window.addEventListener('beforeunload', () => { channel.unsubscribe(); supabase.removeChannel(channel) })
}

boot().catch(error => { $('#live').textContent = 'OFFLINE'; $('#grid').innerHTML = `<p class="error">${error.message}</p>` })
