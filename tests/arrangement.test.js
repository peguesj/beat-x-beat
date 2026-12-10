import test from 'node:test'
import assert from 'node:assert/strict'
import {seeds,fresh,locate,hits,duplicate} from '../src/arrangement.js'

test('every movement starts on step one and every loop returns to the downbeat',()=>{
  for(const doc of seeds){let tick=0;for(const m of doc.movements){
    assert.deepEqual(locate(doc,tick),{movement:m,bar:0,step:0})
    tick+=m.bars*16;assert.deepEqual(locate(doc,tick-1),{movement:m,bar:m.bars-1,step:15})
    assert.deepEqual(locate(doc,m.bars*16,m.id),{movement:m,bar:0,step:0})
  }assert.deepEqual(locate(doc,tick),locate(doc,0))}
})
test('seeds contain real variation, repeated bars and intentional silence',()=>{
  const doc=fresh(2),empty=doc.movements[2]
  for(let i=0;i<16;i++)assert.deepEqual(hits(doc,locate(doc,i,empty.id)),[])
  const d=fresh(1);assert.deepEqual(hits(d,locate(d,4)),['snare'])
  assert.deepEqual(hits(d,locate(d,20)),['snare'])
  d.tracks[0].solo=true;assert.deepEqual(hits(d,locate(d,4)),[])
  assert.deepEqual(hits(d,locate(d,0)),['kick']);d.tracks[0].muted=true;assert.deepEqual(hits(d,locate(d,0)),[])
})
test('duplicating and reordering a movement keeps its clip references and protects the original seed',()=>{
  const d=fresh(0),id=duplicate(d,'m0');assert.equal(d.movements[1].id,id)
  d.movements.unshift(d.movements.pop());assert.equal(locate(d,0).movement.name,'Full band')
  assert.deepEqual(hits(d,locate(d,0,id)),['kick'])
  d.patterns[0].steps=[];assert.deepEqual(hits(d,locate(d,0,id)),[])
  assert.deepEqual(hits(seeds[0],locate(seeds[0],0)),['kick'])
})
