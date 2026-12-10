import { clipAt, fresh, seeds } from './arrangement.js'

// A one-bar, local rehearsal of a seed. No identity, assignment or proposed
// change in this module grants access to a room or a saved studio project.
const settings = [
  { names: ['Ada', 'Mira', 'Theo', 'Jo'], tonic: 0, mode: 'major', base: 60 },
  { names: ['Ren', 'Bea', 'Kit', 'Sol'], tonic: 2, mode: 'minor', base: 62 },
  { names: ['Imani', 'Paz', 'Jules', 'Lin'], tonic: 7, mode: 'major', base: 67 }
]
const pitchNames = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
const memberTypes = [['leader','leader'], ['note-player','musician'], ['instrument-player','musician'], ['listener','listener']]
const scales = { major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10] }
let nextSession = 0

export function describePitch(midi) {
  if (midi == null) return 'Unpitched'
  return pitchNames[midi % 12] + (Math.floor(midi / 12) - 1)
}

export function createEnsemble(seedIndex = 0) {
  if (!Number.isInteger(seedIndex) || !seeds[seedIndex] || !settings[seedIndex]) throw Error('Choose an available seed.')
  const score = fresh(seedIndex), movement = score.movements[0]
  const { names, tonic, mode, base } = settings[seedIndex]
  const tracks = [
    ...score.tracks.map(({ id, name, sound }) => ({ id, name, sound, pitched: false })),
    { id: 'keys', name: 'Keys', sound: 'keys', pitched: true },
    { id: 'bass', name: 'Bass', sound: 'bass', pitched: true }
  ]
  const notes = []
  const add = (trackId, step, pitch) => notes.push({ id: 's' + seedIndex + '-n' + notes.length, trackId, step, pitch })
  // Keep the original drums; the added Keys and Bass phrase makes key and
  // octave changes audible. Its first note is intentionally outside the key.
  for (const track of score.tracks) {
    const clip = clipAt(score, movement.id, track.id, 0)
    const pattern = score.patterns.find(p => p.id === clip?.patternId)
    for (const step of pattern?.steps ?? []) add(track.id, step, null)
  }
  add('keys', 0, base + 1)
  const firstMelody = notes.at(-1).id
  add('keys', 8, base + 7)
  add('bass', 4, base - 12)
  add('bass', 12, base - 5)
  return {
    title: score.title, movement: movement.name, bpm: score.bpm,
    key: { tonic, mode, label: pitchNames[tonic] + ' ' + mode },
    sessionId: ++nextSession, revision: 1,
    members: memberTypes.map(([id,role], i) => ({ id, role, name: names[i] })),
    tracks, notes,
    assignments: {
      'note-player': { kind: 'note', targetId: firstMelody },
      'instrument-player': { kind: 'instrument', targetId: 'kick' }
    }
  }
}

const member = (s, id) => s.members.find(m => m.id === id)
const note = (s, id) => s.notes.find(n => n.id === id)
const track = (s, id) => s.tracks.find(t => t.id === id)

function overlaps(s, a, b) {
  if (a.kind === b.kind) return a.targetId === b.targetId
  const [n, t] = a.kind === 'note' ? [a,b] : [b,a]
  return note(s, n.targetId)?.trackId === t.targetId
}

export function assignControl(s, actorId, memberId, kind, targetId) {
  if (member(s, actorId)?.role !== 'leader') throw Error('Only the project leader can assign controls.')
  if (member(s, memberId)?.role !== 'musician') throw Error('Choose a musician for this assignment.')
  const assignments = { ...s.assignments }, old = assignments[memberId]
  if (kind === 'none') {
    if (!old) return s
    delete assignments[memberId]
  } else {
    if (!(kind === 'note' ? note(s, targetId) : kind === 'instrument' && track(s, targetId))) {
      throw Error('Choose an existing note or instrument.')
    }
    if (old?.kind === kind && old?.targetId === targetId) return s
    const next = { kind, targetId }
    for (const [otherId, control] of Object.entries(assignments)) {
      if (otherId !== memberId && overlaps(s, next, control)) {
        throw Error('That control overlaps ' + member(s, otherId).name + '’s assignment. Release or change it first.')
      }
    }
    assignments[memberId] = next
  }
  return { ...s, revision: s.revision + 1, assignments }
}

export function canEditNote(s, actorId, noteId) {
  const n = note(s, noteId), who = member(s, actorId), scope = s.assignments[actorId]
  if (!n || !who) return false
  if (who.role === 'leader') return true
  return who.role === 'musician' && Boolean(scope && (scope.kind === 'note' ? scope.targetId === noteId : scope.targetId === n.trackId))
}

function restriction(s, actor, n, patch) {
  if (!canEditNote(s, actor, n.id)) {
    return member(s, actor)?.role === 'listener' ? 'Listeners can audition but cannot edit.' : 'This note is outside your assigned control.'
  }
  if (patch.trackId) {
    // A note grant follows the note; it must never overlap another player's lane.
    const noteOwner = Object.entries(s.assignments).find(([, a]) => a.kind === 'note' && a.targetId === n.id)
    const destOwner = Object.entries(s.assignments).find(([, a]) => a.kind === 'instrument' && a.targetId === patch.trackId)
    if (destOwner && (noteOwner || member(s, actor).role !== 'leader')) {
      return member(s, destOwner[0]).name + ' controls ' + track(s, patch.trackId).name + '. The leader must resolve the assignments first.'
    }
    if (member(s, actor).role !== 'leader' && s.assignments[actor]?.kind === 'instrument') {
      return 'Moving a note off your assigned instrument needs the leader.'
    }
  }
  const newTrack = patch.trackId ?? n.trackId, newStep = patch.step ?? n.step
  if (s.notes.some(other => other.id !== n.id && other.trackId === newTrack && other.step === newStep)) {
    return track(s, newTrack).name + ' already has a note at step ' + (newStep + 1) + '.'
  }
  return ''
}

const inKey = (k, p) => scales[k.mode].includes((p - k.tonic + 12) % 12)
function keyPitch(key, pitch) {
  for (let d = 1; d < 12; d++) {
    for (const p of [pitch + d, pitch - d]) if (p >= 0 && p <= 127 && inKey(key, p)) return p
  }
}

export function suggestChanges(s, actorId, noteId) {
  const n = note(s, noteId)
  if (!n || !member(s, actorId)) return []
  const t = track(s, n.trackId), suggestions = []
  const add = (kind, label, reason, patch) => {
    const blockedReason = restriction(s, actorId, n, patch)
    suggestions.push({ id: kind + ':' + Object.values(patch)[0], kind, noteId, label, reason, patch, baseRevision: s.revision, sessionId: s.sessionId, canApply: !blockedReason, blockedReason })
  }
  if (t.pitched) {
    const p = keyPitch(s.key, n.pitch), octave = n.pitch <= 115 ? n.pitch + 12 : n.pitch - 12
    add('key', describePitch(n.pitch) + ' → ' + describePitch(p), inKey(s.key, n.pitch)
      ? 'Try a neighboring note in ' + s.key.label + '.'
      : 'Resolve this note into ' + s.key.label + '.', { pitch: p })
    add('pitch', describePitch(n.pitch) + ' → ' + describePitch(octave),
      'Keep the same note name and move one octave ' + (octave > n.pitch ? 'higher.' : 'lower.'), { pitch: octave })
  }
  // Suggest the nearest open subdivision in this bar. Ties prefer the later
  // step; never wrap into a different bar or overwrite another event.
  const others = s.notes.filter(x => x.trackId === n.trackId && x.id !== n.id)
  const byDistance = Array.from({ length: 16 }, (_, step) => step).filter(i => i !== n.step)
    .sort((a,b) => Math.abs(a-n.step) - Math.abs(b-n.step) || b-a)
  const step = byDistance.find(i => !others.some(other => other.step === i)) ?? byDistance[0]
  add('location', 'Step ' + (n.step + 1) + ' → ' + (step + 1),
    s.movement + ', bar 1 · beat ' + (1 + Math.floor(step / 4)) + ', subdivision ' + (1 + step % 4) + ' of 4.', { step })
  for (const other of s.tracks.filter(x => x.pitched === t.pitched && x.id !== t.id)) {
    add('instrument', t.name + ' → ' + other.name,
      'Hear this one note on ' + other.name + ' at step ' + (n.step + 1) + (t.pitched ? ' without changing its pitch.' : '.'), { trackId: other.id })
  }
  return suggestions
}

export function applySuggestion(s, actorId, proposed) {
  if (!proposed || proposed.baseRevision !== s.revision || proposed.sessionId !== s.sessionId) {
    throw Error('The rehearsal or assignment changed. Refresh the suggestions.')
  }
  // Recompute the permitted edit locally rather than trusting a stale button
  // or caller-provided patch. This is local simulation, not server enforcement.
  const current = suggestChanges(s, actorId, proposed.noteId).find(c => c.id === proposed.id)
  const keys = Object.keys(current?.patch ?? {})
  if (!current || !proposed.patch || Object.keys(proposed.patch).length !== keys.length ||
      keys.some(k => proposed.patch[k] !== current.patch[k])) throw Error('This suggestion no longer matches the note.')
  if (!current.canApply) throw Error(current.blockedReason)
  return { ...s, revision: s.revision + 1, notes: s.notes.map(n => n.id === current.noteId ? { ...n, ...current.patch } : n) }
}

export function eventsAt(s, step) {
  return s.notes.filter(n => n.step === step).map(n => ({ ...n, sound: track(s, n.trackId).sound }))
}
