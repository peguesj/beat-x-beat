// Print the Markdown inventory or check that the published inventory still matches.
import { readFileSync } from 'node:fs'
import { seeds, hits, locate } from '../src/arrangement.js'
import { createEnsemble, describePitch } from '../src/ensemble.js'

const sum = values => values.reduce((a, b) => a + b, 0)
const uniq = values => [...new Set(values)]
const cell = v => String(v).replaceAll('|', '\\|').replaceAll('\n', ' ')
const row = cells => '| ' + cells.map(cell).join(' | ') + ' |'
const table = (heads, rows) => [row(heads), row(heads.map(() => '---')), ...rows.map(row)].join('\n')

const stats = seeds.map(d => {
  const bars = sum(d.movements.map(m => m.bars))
  const audible = sum(Array.from({length: bars * 16}, (_, i) => hits(d, locate(d, i)).length))
  return [d.title, d.bpm, d.movements.length, bars, d.tracks.length, d.patterns.length,
    new Set(d.clips.map(c => c.patternId)).size, sum(d.patterns.map(p => p.steps.length)),
    d.clips.length, audible]
})
const allTracks = uniq(seeds.flatMap(d => d.tracks.map(t => t.name)))
const movements = seeds.flatMap(d => d.movements.map(m => [d.title, m.name, m.bars, ...allTracks.map(name => {
  const track = d.tracks.find(t => t.name === name)
  return d.clips.filter(c => c.movementId === m.id && c.trackId === track?.id).map(c => {
    const label = d.patterns.find(p => p.id === c.patternId).name
    return c.bar === 0 && c.repeats === m.bars ? label : label + ' (bar ' + (c.bar + 1) + ', ×' + c.repeats + ')'
  }).join('; ') || '—'
})]))
const definitions = new Map()
for (const d of seeds) for (const p of d.patterns) {
  const key = JSON.stringify(p)
  if (!definitions.has(key)) definitions.set(key, {p, titles: []})
  definitions.get(key).titles.push(d.title)
}
const patterns = [...definitions.values()].map(({p,titles}) =>
  [p.id, p.name, p.steps.join(', '), p.steps.map(x => x + 1).join(', '),
    titles.length === seeds.length ? 'All' : titles.join(', ')])
const casts = seeds.map((d, i) => {
  const s = createEnsemble(i)
  const describePart = member => {
    const a = s.assignments[member.id]
    if (a?.kind === 'instrument') return member.name + ' · ' + s.tracks.find(t => t.id === a.targetId).name
    const n = a?.kind === 'note' && s.notes.find(n => n.id === a.targetId)
    return n ? member.name + ' · ' + s.tracks.find(t => t.id === n.trackId).name + ', step ' + (n.step + 1) + ', ' + describePitch(n.pitch) : member.name
  }
  return [d.title, s.movement, s.key.label, s.tracks.length, s.notes.length,
    ...[m => m.role === 'leader', m => s.assignments[m.id]?.kind === 'note',
      m => s.assignments[m.id]?.kind === 'instrument', m => m.role === 'listener']
      .map(predicate => s.members.filter(predicate).map(describePart).join('; ') || '—')]
})
const out = [
  '### Arrangement totals',
  table(['Score','BPM','Movements','Bars','Tracks','Patterns stored','Patterns used','Stored steps','Clips','Hits per pass'], stats),
  '### What plays in each movement',
  'Each named pattern repeats for the full movement unless a bar range is given. A dash means no clip on that track.',
  table(['Score','Movement','Bars', ...allTracks], movements),
  '### Pattern library',
  table(['ID','Pattern','Stored indices (0–15)','Visible steps (1–16)','Available in'], patterns),
  '### One-bar role rehearsal',
  table(['Score','Opening bar','Key','Tracks','Note events','Lead','One note','Instrument','Listener'], casts),
].join('\n\n')

if (process.argv.length === 2) console.log(out)
else if (process.argv.length === 3 && process.argv[2] === '--check') {
  const doc = readFileSync(new URL('../docs/seed-catalog.md', import.meta.url), 'utf8')
  const block = doc.match(/<!-- seed-tables:start -->\n([\s\S]*?)\n<!-- seed-tables:end -->/)
  if (block?.[1] !== out) { console.error('Seed tables differ. Run node scripts/seed-catalog.mjs and refresh the marked block.'); process.exitCode = 1 }
  else console.log('Seed catalog matches the score and ensemble sources (' + seeds.length + ' examples).')
} else { console.error('Usage: node scripts/seed-catalog.mjs [--check]'); process.exitCode = 2 }
