import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, hits } from '../src/arrangement.js'
import { createEnsemble, eventsAt, assignControl, canEditNote, suggestChanges, applySuggestion, describePitch } from '../src/ensemble.js'

const lead = 'leader', player = 'note-player', drummer = 'instrument-player'
const target = s => s.assignments[player].targetId
const card = (s, actor, id, kind, dest) => suggestChanges(s, actor, id)
  .find(c => c.kind === kind && (!dest || c.patch.trackId === dest))

test('each seed keeps its first-bar drum events and adds a distinct cast, key and two pitched voices', () => {
  const names = new Set(), keys = new Set()
  for (const i of [0,1,2]) {
    const s = createEnsemble(i), original = fresh(i)
    assert.equal(s.movement, original.movements[0].name)
    for (const m of s.members) names.add(m.name)
    keys.add(s.key.label)
    assert.deepEqual(s.tracks.filter(t => t.pitched).map(t => t.sound), ['keys','bass'])
    for (let step = 0; step < 16; step++) {
      assert.deepEqual(eventsAt(s, step).filter(x => x.pitch === null).map(x => x.sound),
        hits(original, { movement: original.movements[0], bar: 0, step }))
    }
    assert.equal(eventsAt(s, 0).find(x => x.id === target(s)).sound, 'keys')
    assert.ok(eventsAt(s, 4).some(x => x.sound === 'bass' && Number.isInteger(x.pitch)))
  }
  assert.equal(names.size, 12)
  assert.equal(keys.size, 3)
})

test('all four musical choices are initially usable; each changes just the assigned occurrence', () => {
  const s = createEnsemble(), id = target(s), before = structuredClone(s)
  const choices = suggestChanges(s, player, id)
  assert.deepEqual(choices.map(c => c.kind), ['key','pitch','location','instrument'])
  assert.ok(choices.every(c => c.canApply))
  const [inKey, octave, time, sound] = choices
  assert.equal(describePitch(inKey.patch.pitch), 'D4')
  assert.equal(describePitch(octave.patch.pitch), 'C♯5')
  assert.equal(time.patch.step, 1)
  assert.match(time.reason, /Pulse, bar 1 · beat 1, subdivision 2/)
  assert.equal(sound.patch.trackId, 'bass')
  for (const c of choices) {
    const after = applySuggestion(s, player, c)
    assert.equal(after.revision, s.revision + 1)
    assert.deepEqual(after.notes.filter(n => n.id !== id), s.notes.filter(n => n.id !== id))
    assert.deepEqual(after.assignments, s.assignments)
    assert.deepEqual(after.notes.find(n => n.id === id), { ...s.notes.find(n => n.id === id), ...c.patch })
    assert.ok(canEditNote(after, player, id))
    assert.equal(eventsAt(after, c.patch.step ?? 0).find(n => n.id === id).sound, c.patch.trackId ?? 'keys')
  }
  assert.deepEqual(s, before, 'preview and apply must leave the original snapshot intact')
})

test('only the leader can assign either type; explicit release prevents simultaneous overlapping control', () => {
  const s = createEnsemble(), id = target(s), kick = s.notes.find(n => n.trackId === 'kick').id
  for (const actor of [player, drummer, 'listener', 'unknown']) {
    assert.throws(() => assignControl(s, actor, drummer, 'instrument', 'bass'), /leader/)
  }
  assert.throws(() => assignControl(s, lead, 'listener', 'note', id), /musician/)
  assert.throws(() => assignControl(s, lead, player, 'instrument', 'missing'), /existing/)
  assert.throws(() => assignControl(s, lead, player, 'note', kick), /overlaps/)
  assert.throws(() => assignControl(s, lead, drummer, 'instrument', 'keys'), /overlaps/)
  assert.throws(() => assignControl(s, lead, drummer, 'note', id), /overlaps/)
  const released = assignControl(s, lead, drummer, 'none')
  assert.equal(canEditNote(released, drummer, kick), false)
  const newNote = assignControl(released, lead, drummer, 'note', kick)
  const switched = assignControl(newNote, lead, player, 'instrument', 'keys')
  assert.equal(canEditNote(switched, player, id), true)
  assert.equal(canEditNote(switched, drummer, kick), true)
  assert.equal(canEditNote(switched, drummer, id), false)
  assert.deepEqual(s.assignments[drummer], { kind: 'instrument', targetId: 'kick' })
})

test('destination grants, lane boundaries, and occupied cells are checked at application', () => {
  const s = createEnsemble(), id = target(s), protectedBass = assignControl(s, lead, drummer, 'instrument', 'bass')
  for (const actor of [player, lead]) {
    const c = card(protectedBass, actor, id, 'instrument', 'bass')
    assert.equal(c.canApply, false)
    assert.throws(() => applySuggestion(protectedBass, actor, c), /controls Bass/)
  }
  const bass = protectedBass.notes.find(n => n.trackId === 'bass').id
  assert.ok(canEditNote(protectedBass, drummer, bass))
  assert.throws(() => applySuggestion(protectedBass, drummer, card(protectedBass, drummer, bass, 'instrument')), /off your assigned/)
  assert.throws(() => applySuggestion(protectedBass, drummer, card(protectedBass, drummer, id, 'pitch')), /outside your assigned/)
  let atFour = s
  for (let i = 0; i < 4; i++) atFour = applySuggestion(atFour, player, card(atFour, player, id, 'location'))
  assert.equal(atFour.notes.find(n => n.id === id).step, 4)
  const occupied = card(atFour, player, id, 'instrument', 'bass')
  assert.equal(occupied.canApply, false)
  assert.throws(() => applySuggestion(atFour, player, occupied), /already has a note at step 5/)
})

test('percussion stays unpitched; listeners can hear a score but cannot change it', () => {
  const s = createEnsemble(), id = target(s), kick = s.notes.find(n => n.trackId === 'kick').id
  const kinds = [...new Set(suggestChanges(s, drummer, kick).map(c => c.kind))]
  assert.deepEqual(kinds, ['location','instrument'])
  assert.ok(eventsAt(s, 0).length > 0)
  assert.equal(canEditNote(s, 'listener', id), false)
  assert.throws(() => applySuggestion(s, 'listener', card(s, lead, id, 'pitch')), /Listeners/)
})

test('new score, reassignment, changed revision and altered card all require fresh suggestions', () => {
  const s = createEnsemble(), id = target(s), c = card(s, player, id, 'pitch')
  for (const next of [createEnsemble(), assignControl(s, lead, player, 'none'), applySuggestion(s, player, c)]) {
    assert.throws(() => applySuggestion(next, player, c), /changed/)
  }
  assert.throws(() => applySuggestion(s, player, { ...c, patch: { pitch: 256, step: 22 } }), /no longer matches/)
})
