import './ensemble-view.css'
import {hit} from './audio.js'
import {assignControl, applySuggestion, describePitch, eventsAt, suggestChanges} from './ensemble.js'

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const stepLabel = step => String(step + 1).padStart(2, '0')
const kinds = {key:'In key', pitch:'Pitch', location:'Position', instrument:'Instrument'}
const option = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`

function soundNote(context, track, pitch, at) {
  if (!track) return
  if (!track.pitched || pitch == null) return hit(context, track.sound, at)
  const voice = context.createOscillator(), envelope = context.createGain()
  const bass = track.sound === 'bass', duration = bass ? .3 : .34
  voice.type = bass ? 'sine' : 'triangle'
  voice.frequency.setValueAtTime(440 * 2 ** ((pitch - 69) / 12), at)
  envelope.gain.setValueAtTime(.001, at)
  envelope.gain.exponentialRampToValueAtTime(bass ? .48 : .26, at + .012)
  envelope.gain.exponentialRampToValueAtTime(.001, at + duration)
  voice.connect(envelope); envelope.connect(context.destination)
  voice.start(at); voice.stop(at + duration + .005)
}

/** A rehearsal lives only in the demo page. Mutations replace the session and
 * notify its owner, who may switch the lens without discarding the score. */
export function mountEnsemble(container, {session, actorId, onChange = () => {}}) {
  let state = session, disposed = false, transport = null
  const actor = state.members.find(person => person.id === actorId)
  if (!actor) throw new Error('Choose a person from this rehearsal.')
  const musicians = state.members.filter(person => person.role === 'musician')
  const instrument = id => state.tracks.find(track => track.id === id)
  const findNote = id => state.notes.find(note => note.id === id)
  const own = state.assignments[actorId]
  let selectedId = (own?.kind === 'note' ? own.targetId : null) ??
    (own?.kind === 'instrument' ? state.notes.find(n => n.trackId === own.targetId)?.id : null) ??
    state.notes.find(n => state.tracks.find(t => t.id === n.trackId)?.pitched)?.id ?? state.notes[0]?.id
  let selectedKind = 'key', selectedCandidateId, candidates = []
  let musicianId = musicians[0]?.id, grantKind, grantTarget
  const scoped = selector => container.querySelector(selector)
  const noteName = n => `${instrument(n.trackId)?.name}${n.pitch == null ? '' : ' · '+describePitch(n.pitch)} · step ${stepLabel(n.step)}`
  const ownersOf = (kind, targetId) => musicians.filter(person => {
    const grant = state.assignments[person.id]
    return grant?.kind === kind && grant.targetId === targetId
  })
  const chip = person => String(musicians.indexOf(person) + 1)
  function grantSummary(person) {
    const grant = state.assignments[person.id]
    if (grant?.kind === 'note' && findNote(grant.targetId)) return 'One note: ' + noteName(findNote(grant.targetId))
    if (grant?.kind === 'instrument') return 'Instrument: ' + instrument(grant.targetId)?.name
    return 'No part assigned'
  }
  function readGrant() {
    const grant = state.assignments[musicianId]
    grantKind = grant?.kind ?? 'none'; grantTarget = grant?.targetId ?? ''
  }
  readGrant()
  const root = document.createElement('div')
  root.className = 'ensemble-workbench'
  root.innerHTML = `<div class="ens-heading"><div><p class="ens-kicker">FIRST MOVEMENT / BAR 01</p>
    <h1 id="ens-title">Rehearse the bar<span>.</span></h1>
    <p class="ens-intro"></p></div><div class="ens-transport">
    <button type="button" id="ens-play">▶ Play bar</button><output id="ens-clock" aria-live="off">Stopped · 16 steps</output></div></div>
    <div id="ens-score"></div><div id="ens-actions"></div><p id="ens-status" role="status" aria-live="polite"></p>`
  container.replaceChildren(root)
  const status = value => { if (!disposed) scoped('#ens-status').textContent = value }
  scoped('.ens-intro').textContent = `${state.title} · ${state.movement} · ${state.bpm} BPM · ${state.key.label}. Changes stay in this example and follow you when you switch people.`
  function readCandidates() {
    candidates = selectedId ? suggestChanges(state, actorId, selectedId) : []
    const current = candidates.find(c => c.id === selectedCandidateId) ?? candidates.find(c => c.kind === selectedKind) ?? candidates[0]
    selectedCandidateId = current?.id
    selectedKind = current?.kind
    return current
  }
  function orderedNotes() {
    return [...state.notes].sort((a,b) => a.step - b.step || state.tracks.indexOf(instrument(a.trackId)) - state.tracks.indexOf(instrument(b.trackId)))
  }
  function score() {
    const stepSlots = Array.from({length:16}, (_,i) => i)
    const numbers = `<div class="ens-lane ens-numbers" aria-hidden="true"><span>STEP</span>${stepSlots.map(i => `<b data-at="${i}">${stepLabel(i)}</b>`).join('')}</div>`
    const rows = state.tracks.map(track => {
      const laneOwners = ownersOf('instrument', track.id)
      return `<div class="ens-lane"><div class="ens-lane-name">${esc(track.name)}${laneOwners.map(p => `<small>${esc(p.name)} · entire lane</small>`).join('')}</div>${stepSlots.map(i => {
        const n = state.notes.find(note => note.trackId === track.id && note.step === i)
        const where = `data-track="${esc(track.id)}" data-step="${i}"`
        if (!n) return `<span class="ens-rest" ${where} aria-hidden="true"></span>`
        const noteOwners = ownersOf('note', n.id)
        const who = [...noteOwners, ...laneOwners].map(p => p.name).join(', ')
        const marker = ['①','②'][musicians.indexOf(noteOwners[0])]
        const text = (n.pitch == null ? 'Hit' : describePitch(n.pitch)) + (marker ? ' '+marker : '')
        return `<button type="button" class="ens-hit" ${where} data-note-id="${esc(n.id)}" aria-label="${esc(noteName(n)+(who ? ' · '+who : ' · unassigned'))}" aria-pressed="${n.id === selectedId}">${esc(text)}</button>`
      }).join('')}</div>`
    }).join('')
    return `<section aria-label="First bar score"><div class="ens-section-title"><h2>The score</h2><span>4 / 4 &nbsp; · &nbsp; sixteenth notes</span></div>
      <div class="ens-roster">${musicians.map(p => `<span><b>${chip(p)} · ${esc(p.name)}</b> &nbsp;${esc(grantSummary(p))}</span>`).join('')}</div>
      <div class="ens-score-scroll" role="region" aria-label="Score grid; select a hit, or use the note picker below" tabindex="0"><div class="ens-grid">${numbers}${rows}</div></div>
      <p class="ens-caption">Choose a hit in the score or use the note picker below. A circled number marks a single musician’s note.</p></section>`
  }
  function suggestions() {
    const chosen = readCandidates(), n = findNote(selectedId)
    const notePicker = orderedNotes().map(x => option(x.id, noteName(x), selectedId)).join('')
    const choices = candidates.map(c => `<button type="button" data-suggestion-id="${esc(c.id)}" data-suggestion-kind="${esc(c.kind)}" aria-pressed="${c.id === chosen?.id}"><small>${esc(kinds[c.kind] ?? c.kind)}</small><span>${esc(c.label)}</span></button>`).join('')
    const detail = chosen && n ? `<div class="ens-detail"><p><b>Before</b> ${esc(noteName(n))} <span aria-hidden="true">→</span> <b>After</b> ${esc(noteName({...n,...chosen.patch}))}</p>
      <p>${esc(chosen.reason)}</p>${chosen.blockedReason && actor.role !== 'listener' ? `<p class="ens-limit">${esc(chosen.blockedReason)}</p>` : ''}
      <div class="ens-buttons"><button type="button" id="ens-preview">Compare bars</button>
      ${actor.role !== 'listener' ? `<button type="button" id="ens-apply" ${chosen.canApply ? '' : 'disabled'}>Apply suggestion</button>` : ''}</div></div>` : '<p>No suggestions are available for this note.</p>'
    return `<section aria-label="Note suggestions" id="ens-suggestions"><div class="ens-section-title"><h2>Note suggestions</h2></div>
      <label class="ens-field" for="ens-note">Inspect note<select id="ens-note">${notePicker}</select></label>
      <p class="ens-caption">${actor.role === 'listener' ? 'As a listener, you can inspect the score and compare sounds. Only a musician with control or the leader can apply a change.' : 'Choose a change to see why it fits. Compare bars plays the current version, then the suggestion.'}</p>
      <div id="ens-candidates">${choices}</div>${detail}</section>`
  }
  function assignments() {
    if (actor.role !== 'leader' || !musicians.length) return ''
    let entries = []
    if (grantKind === 'note') entries = orderedNotes().map(n => [n.id, noteName(n)])
    if (grantKind === 'instrument') entries = state.tracks.map(track => [track.id, track.name])
    if (entries.length && !entries.some(([id]) => id === grantTarget)) grantTarget = entries[0][0]
    return `<section aria-label="Assign parts" id="ens-assignment"><p class="ens-kicker">LEADER'S DESK</p><h2>Assign a part</h2>
      <p class="ens-caption">Give each musician one note or one whole instrument. Release an overlapping part before assigning it to someone else.</p>
      <form id="ens-grants"><label class="ens-field">Musician<select id="ens-player">${musicians.map(p => option(p.id,p.name,musicianId)).join('')}</select></label>
      <label class="ens-field">Control<select id="ens-kind">${[['note','One note'],['instrument','One instrument'],['none','No assignment']].map(([v,l]) => option(v,l,grantKind)).join('')}</select></label>
      ${entries.length ? `<label class="ens-field">Part<select id="ens-target">${entries.map(([v,l]) => option(v,l,grantTarget)).join('')}</select></label>` : ''}
      <button type="submit" id="ens-assign">${grantKind === 'none' ? 'Release part' : 'Assign part'}</button></form></section>`
  }
  function render(returnTo) {
    const hadFocus = root.contains(document.activeElement) ? document.activeElement : null
    const focusId = returnTo || hadFocus?.id
    const noteFocus = hadFocus?.dataset.noteId, choiceFocus = hadFocus?.dataset.suggestionId
    const scroll = scoped('.ens-score-scroll')?.scrollLeft || 0
    scoped('#ens-score').innerHTML = score()
    scoped('#ens-actions').innerHTML = suggestions() + assignments()
    scoped('.ens-score-scroll').scrollLeft = scroll
    const target = focusId ? scoped('#'+focusId) : [...root.querySelectorAll('[data-note-id],[data-suggestion-id]')].find(b => noteFocus ? b.dataset.noteId === noteFocus : choiceFocus && b.dataset.suggestionId === choiceFocus)
    target?.focus({preventScroll:true})
    paintPlayback()
  }
  function paintPlayback(position) {
    const job = transport, playButton = scoped('#ens-play'), previewButton = scoped('#ens-preview')
    playButton.textContent = job?.type === 'loop' ? '■ Stop' : '▶ Play bar'
    playButton.setAttribute('aria-pressed', String(job?.type === 'loop'))
    if (previewButton) {
      previewButton.textContent = job?.type === 'compare' ? 'Stop comparison' : 'Compare bars'
      previewButton.setAttribute('aria-pressed', String(job?.type === 'compare'))
    }
    const tick = position ?? job?.shown
    const suggested = job?.type === 'compare' && tick >= 16
    const stage = job?.type === 'compare' ? (suggested ? 'Suggested bar' : 'Current bar') : 'Bar 1'
    scoped('#ens-clock').textContent = !job ? 'Stopped · 16 steps' : tick == null || tick < 0 ? 'Starting…' : stage+' · step '+stepLabel(tick % 16)
    for (const meter of root.querySelectorAll('[data-at]')) meter.classList.toggle('ens-current', !!job && tick >= 0 && Number(meter.dataset.at) === tick % 16)
    const oldMark = scoped('[data-preview-label]')
    if (suggested && !oldMark) {
      const from = findNote(job.candidate.noteId), to = {...from, ...job.candidate.patch}
      const cell = (id, step) => root.querySelector(`[data-track="${CSS.escape(id)}"][data-step="${step}"]`)
      const source = cell(from.trackId, from.step), dest = cell(to.trackId, to.step)
      if (dest) dest.dataset.previewLabel = to.pitch == null ? 'Hit' : describePitch(to.pitch)
      if (source && source !== dest) source.classList.add('ens-vacated')
    } else if (!suggested && oldMark) {
      delete oldMark.dataset.previewLabel; scoped('.ens-vacated')?.classList.remove('ens-vacated')
    }
  }
  function stop() {
    if (!transport) return
    const old = transport; transport = null
    clearInterval(old.timer)
    if (old.ctx && old.ctx.state !== 'closed') old.ctx.close().catch(() => {})
    if (!disposed) paintPlayback()
  }
  async function play(type, candidate) {
    if (transport?.type === type) { stop(); status('Playback stopped.'); return }
    stop()
    const job = {type, candidate, ctx:null, shown:-1}; transport = job; paintPlayback()
    const original = state
    let preview = original
    if (type === 'compare') preview = {...original, notes:original.notes.map(n => n.id === candidate.noteId ? {...n,...candidate.patch} : n)}
    let silent = false
    try {
      const Context = window.AudioContext || window.webkitAudioContext
      job.ctx = new Context()
      if (job.ctx.state !== 'running') await job.ctx.resume()
    } catch { silent = true }
    if (disposed || transport !== job) return
    const now = silent ? () => performance.now()/1000 : () => job.ctx.currentTime
    const start = now()+.05, interval = 60/original.bpm/4
    let next = 0
    status((type === 'loop' ? 'Looping the current bar.' : 'Comparing two bars: current, then suggested. The score is unchanged.')+
      (silent ? ' Audio unavailable; follow the numbered steps.' : ''))
    function update() {
      const time = now(), shown = Math.floor((time-start)/interval)
      if (type === 'compare' && shown >= 32) { stop(); status('Comparison finished. The score is unchanged.'); return }
      // A suspended/backgrounded tab must not burst-play overdue notes.
      next = Math.max(next, Math.ceil((time-start-.015)/interval))
      while (start+next*interval < time+.06 && (type === 'loop' || next < 32)) {
        const snapshot = type === 'compare' && next >= 16 ? preview : original
        if (!silent) for (const event of eventsAt(snapshot, next % 16)) {
          soundNote(job.ctx, instrument(event.trackId), event.pitch, Math.max(time,start+next*interval))
        }
        next++
      }
      if (shown !== job.shown) {job.shown = shown; paintPlayback(shown)}
    }
    update(); if (transport === job) job.timer = setInterval(update, 24)
  }
  function selectNote(id) {
    if (!findNote(id)) return
    if (transport?.type === 'compare') stop()
    selectedId = id; selectedCandidateId = undefined; render()
  }
  function changed(next, message, focusId) {
    stop(); state = next; selectedCandidateId = undefined; readGrant()
    render(focusId); status(message); onChange(next)
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return
    const candidate = candidates.find(c => c.id === selectedCandidateId)
    if (b.dataset.noteId) return selectNote(b.dataset.noteId)
    if (b.dataset.suggestionId) {
      if (transport?.type === 'compare') stop()
      selectedCandidateId = b.dataset.suggestionId; render(); return
    }
    if (b.id === 'ens-play') {void play('loop'); return}
    if (b.id === 'ens-preview' && candidate) {void play('compare', candidate); return}
    if (b.id === 'ens-apply' && candidate) {
      try { changed(applySuggestion(state, actorId, candidate), 'Applied: '+candidate.label+'.', 'ens-preview') }
      catch (error) {status(error.message)}
    }
  })
  root.addEventListener('change', e => {
    const {id, value} = e.target
    if (id === 'ens-note') return selectNote(value)
    if (id === 'ens-player') { musicianId = value; readGrant(); render() }
    if (id === 'ens-kind') { grantKind = value; grantTarget = value === 'note' ? selectedId : findNote(selectedId)?.trackId; render() }
    if (id === 'ens-target') grantTarget = value
  })
  root.addEventListener('submit', e => {
    e.preventDefault()
    if (e.target.id !== 'ens-grants') return
    try {
      const next = assignControl(state, actorId, musicianId, grantKind, grantTarget)
      const person = musicians.find(p => p.id === musicianId)
      if (next === state) return status('The assignment for '+person.name+' is already set this way.')
      changed(next, grantKind === 'none' ? person.name+'’s part was released.' : 'Updated the part for '+person.name+'.', 'ens-assign')
    } catch (error) {status(error.message)}
  })
  const hide = () => {if (document.hidden) stop()}
  document.addEventListener('visibilitychange', hide)
  window.addEventListener('pagehide', stop)
  render()
  return () => {
    disposed = true; stop()
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', stop)
    root.remove()
  }
}
