import './demo-cast.css'
import { createEnsemble } from './ensemble.js'
import { mountEnsemble } from './ensemble-view.js'
import { installTour } from './tour.js'

// This controller only receives a seed index and the real studio's display mode.
// Rehearsals have no cloud client, saved score, credentials or project identifier.
export function installDemoCast({ studioState, stopDesk }) {
  const el = id => document.getElementById(id)
  const banner = el('cast-banner'), picker = el('cast-user'), room = el('role-rehearsal')
  const desk = el('arrangement-desk'), seedLabel = el('seed-label')
  const sessions = new Map()
  let seedIndex = -1, actorId = '', dispose
  const getSession = i => {
    if (!sessions.has(i)) sessions.set(i, createEnsemble(i))
    return sessions.get(i)
  }
  function part(state, member) {
    if (member.role === 'leader') return 'Project leader'
    if (member.role === 'listener') return 'Listener'
    const a = state.assignments[member.id]
    if (!a) return 'Awaiting a part'
    const note = a.kind === 'note' && state.notes.find(n => n.id === a.targetId)
    const track = state.tracks.find(t => t.id === (note ? note.trackId : a.targetId))
    return a.kind === 'note' ? `One note · ${track.name}, step ${note.step + 1}` : `Instrument · ${track.name}`
  }
  function options(state) {
    picker.replaceChildren(new Option('Arrangement desk', ''), ...state.members.map(member =>
      new Option(member.name + ' — ' + part(state, member), member.id)))
    picker.value = actorId
  }
  const tour = installTour({ route:'studio', mount:el('studio-guide'), context:() => {
    const actual = studioState()
    if (actual.mode !== 'local') return actual
    const session = getSession(actual.seed), member = session.members.find(m => m.id === actorId)
    return { ...actual, seedTitle:session.title, rehearsalAvailable:true, personaName:member?.name,
      personaRole:member?.role, assignmentKind:session.assignments[actorId]?.kind,
      assignmentLabel:member ? part(session, member) : undefined }
  }})
  function leave() {
    dispose?.(); dispose = undefined; actorId = ''
    room.replaceChildren(); room.hidden = true
    el('studio-skip').href = '#work'
  }
  function refresh() {
    const {mode, seed, busy} = studioState()
    const local = mode === 'local'
    if (!local || seedIndex !== seed) leave()
    const unavailable = mode === 'loading' || mode === 'denied'
    desk.hidden = !!actorId || unavailable
    el('project-gate').hidden = !unavailable
    if (unavailable) {
      el('gate-label').textContent = mode === 'loading' ? 'Opening the shared project…' : 'This project could not be opened.'
      el('gate-hint').textContent = mode === 'loading' ? 'Checking access for this browser.' : 'Check the link, your connection, and whether the owner granted access to this browser’s user ID.'
      el('gate-retry').hidden = busy
    }
    banner.hidden = !local
    const holder = local ? el('cast-seed') : el('saved-seed')
    if (seedLabel.parentElement !== holder) holder.append(seedLabel)
    picker.disabled = busy
    if (local && (seedIndex !== seed || !picker.options.length)) options(getSession(seed))
    seedIndex = local ? seed : -1
    tour.refresh()
  }
  picker.addEventListener('change', () => {
    const {mode, busy, seed} = studioState()
    if (mode !== 'local' || busy) return
    const id = picker.value
    leave()
    if (id) {
      stopDesk()
      const session = getSession(seed)
      actorId = id
      desk.hidden = true; room.hidden = false
      el('studio-skip').href = '#role-rehearsal'
      dispose = mountEnsemble(room, {session, actorId:id, onChange(next) {
        sessions.set(seed, next); options(next); tour.refresh()
      }})
    } else desk.hidden = false
    el('cast-message').textContent = id ? 'Rehearsing as ' + picker.selectedOptions[0].textContent : 'Back at the arrangement desk.'
    tour.refresh()
    // Swapping workspaces can leave the visitor halfway down a different score.
    // Keep focus on the picker so another part is one keystroke away.
    window.scrollTo(0, 0)
  })
  const size = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--cast-height', banner.getBoundingClientRect().height + 'px')
  })
  size.observe(banner)
  window.addEventListener('pagehide', () => { dispose?.(); dispose = undefined })
  window.addEventListener('pageshow', e => {
    if (e.persisted && actorId) picker.dispatchEvent(new Event('change'))
  })
  return {refresh}
}
