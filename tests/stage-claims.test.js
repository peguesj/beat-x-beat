import test from 'node:test'
import assert from 'node:assert/strict'
import { createStageClaims, stageRoleState } from '../src/stage-claims.js'

const roomCode = 'beat-by-beat'
const claimed = { room_id: 'room-id', step_index: 4, owner_id: 'm', display_name: 'Mira', sound: 'kick', updated_at: 'stamp' }

test('actual pad owners and station reservations never masquerade as each other', () => {
  const jamSteps = [claimed, { ...claimed, step_index: 11, owner_id: 't' }]
  const stageSteps = [{ step_index: 0, owner_id: 'a', display_name: 'Ada' }, { step_index: 1, owner_id: null }]
  const { roles, ownedBeat } = stageRoleState({ jamSteps, stageSteps, userId: 'm' })
  assert.deepEqual(roles, {
    downbeat: null, backbeat: {ownerName:'Mira', mine:true}, conductor: {ownerName:'Ada', mine:false}, witness:null
  })
  assert.equal(ownedBeat, true)
  assert.equal(stageRoleState({ jamSteps, stageSteps, userId:'t' }).ownedBeat, true)
  const unknown = stageRoleState({ jamSteps:null, stageSteps, userId:'m' })
  assert.equal(Object.hasOwn(unknown.roles, 'downbeat'), false)
  assert.equal(unknown.ownedBeat, null)
})

test('looking up an unused station room performs no setup writes or fallback to the jam', async () => {
  const client = { from(table) {
    assert.equal(table, 'beat_rooms')
    return { select: () => ({ eq: (key, code) => {
      assert.equal(key, 'code'); assert.notEqual(code, roomCode)
      return { maybeSingle: async () => ({data:null, error:null}) }
    } }) }
  } }
  assert.deepEqual(await createStageClaims({supabase:client, roomCode}).load(), {roomId:null, steps:[]})
})

test('the four links target unique slots; both stage-only roles stay out of the audible jam', async () => {
  const destinations = []
  const client = { rpc: async (name, p) => {
    assert.equal(name,'claim_beat_step')
    assert.equal(p.p_display_name, 'Mira')
    destinations.push([p.p_room_code, p.p_step_index])
    return {data:{...claimed,sound:'snare'}}
  } }
  const adapter = createStageClaims({supabase:client, roomCode})
  for (const slug of ['conductor', 'downbeat', 'backbeat', 'witness']) await adapter.claim(slug, ' Mira ', 'm')
  assert.deepEqual(destinations, [[adapter.stageCode,0], [roomCode,0], [roomCode,4], [adapter.stageCode,1]])
  assert.notEqual(roomCode, adapter.stageCode)
  assert.match(createStageClaims({supabase:client,roomCode:'a'.repeat(40)}).stageCode, /^[a-z0-9-]{3,40}$/)
  assert.notEqual(createStageClaims({supabase:client,roomCode:'a'.repeat(40)}).stageCode,
    createStageClaims({supabase:client,roomCode:'a'.repeat(39)+'b'}).stageCode)
})

test('losing a concurrent claim does not touch the winner’s sound or look for a substitute beat', async () => {
  let requests = 0
  const client = { rpc: async () => { requests++; return {error:{message:'that beat is already taken'}} } }
  const adapter = createStageClaims({supabase:client,roomCode})
  await assert.rejects(adapter.claim('backbeat', 'Mira', 'm'), /taken/)
  assert.equal(requests,1)
})

test('a new Backbeat claim sets Snare only on the returned owner and version; a failed sound update retains the seat', async () => {
  for (const result of [{data:{sound:'snare'}}, {error:{message:'connection lost'}}, {data:null}]) {
    const predicates = []
    const query = {
      eq(key,value) { predicates.push([key,value]); return this },
      select() { return this }, maybeSingle() { return result }
    }
    const client = {
      rpc: async () => ({data:claimed}),
      from(table) {
        assert.equal(table, 'beat_steps')
        return { update(changes) { assert.equal(changes.sound, 'snare'); return query } }
      }
    }
    const response = await createStageClaims({supabase:client,roomCode}).claim('backbeat', 'Mira', 'm')
    assert.deepEqual(Object.fromEntries(predicates),{room_id:'room-id',step_index:4,owner_id:'m',updated_at:'stamp'})
    if (result.data?.sound === 'snare') assert.deepEqual(response,{})
    else assert.match(response.warning,/Backbeat is yours/)
  }
})
