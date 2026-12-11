// A personal run shares no role rows with the public jam. Its high-entropy
// room code separates rehearsals; it is not a database privacy policy.
const seats = Object.freeze({
  conductor: {index:14, label:'Conductor', sound:'kick', musician:false},
  downbeat: {index:0, label:'Downbeat', sound:'kick', musician:true},
  backbeat: {index:4, label:'Backbeat', sound:'snare', musician:true},
  witness: {index:15, label:'Witness', sound:'kick', musician:false}
})
const columns = 'room_id,step_index,owner_id,active,sound,updated_at'
const emptySlots = () => Object.fromEntries(Object.keys(seats).map(slug => [slug,null]))
const unavailable = () => new Error('Reconnect to this rehearsal before changing a role.')
const result = response => {
  if (response.error) throw response.error
  return response.data
}
const explain = error => {
  if (error?.code === '23505' || /already taken|duplicate key/i.test(error?.message || '')) {
    return new Error('Another device already has that role. Choose an open one.')
  }
  if (/already control/i.test(error?.message || '')) return new Error('This device already has a role. Check the refreshed roster.')
  return error instanceof Error ? error : new Error('Could not save that change. Check the roster and try again.')
}

export async function connectPersonalRoom({supabase,roomCode,onState}) {
  if (typeof roomCode !== 'string' || roomCode.length !== 35 || !/^dm-[0-9a-f]{32}$/.test(roomCode)) {
    throw new Error('Invalid personal rehearsal link.')
  }
  let status = 'loading', myRole = null, rows = [], roomId = null, userId
  let channel = null, wire = 'connecting', closed = false, writing = false
  let reading = null, reread = false, poll = null
  function publish(nextStatus) {
    if (closed) return
    status = nextStatus === 'live' && globalThis.navigator?.onLine === false ? 'offline' : nextStatus
    const slots = emptySlots()
    myRole = null
    for (const [slug,seat] of Object.entries(seats)) {
      const row = rows.find(row => row.step_index === seat.index && row.owner_id)
      if (!row) continue
      const mine = row.owner_id === userId
      slots[slug] = {mine,active:seat.musician && row.active === true}
      if (mine) myRole = slug
    }
    onState({status,slots,myRole})
  }
  publish('loading')
  try {
    const existing = result(await supabase.auth.getSession())
    const session = existing?.session || result(await supabase.auth.signInAnonymously())?.session
    if (!session?.user?.id) throw new Error('Missing rehearsal identity')
    userId = session.user.id
  } catch {
    publish('offline')
    throw new Error('Could not connect this device to the rehearsal.')
  }

  function watch(id) {
    if (channel || closed) return
    channel = supabase.channel('personal-' + id)
    channel.on('postgres_changes', {event:'*',schema:'public',table:'beat_steps',filter:'room_id=eq.'+id}, () => {
      void refresh() // PK moves and lost events reconcile through authoritative snapshots.
    }).subscribe(next => {
      if (closed) return
      wire = next
      if (next === 'SUBSCRIBED') void refresh()
      else publish('offline')
    })
  }
  async function read() {
    if (closed) return
    try {
      if (!roomId) {
        const room = result(await supabase.from('beat_rooms').select('id').eq('code',roomCode).maybeSingle())
        if (closed) return
        if (!room) { rows = []; publish('live'); return } // Empty room is watched by code until the first claim.
        if (!room.id) throw unavailable()
        roomId = room.id
        watch(roomId)
      }
      const remote = result(await supabase.from('beat_steps').select(columns).eq('room_id',roomId))
      if (closed) return
      if (!Array.isArray(remote) || remote.some(row => row.room_id !== roomId)) throw unavailable()
      rows = remote
      publish(wire === 'SUBSCRIBED' ? 'live' : wire === 'connecting' ? 'loading' : 'offline')
    } catch { publish('offline') }
  }
  function refresh() {
    if (closed) return Promise.resolve()
    if (reading) { reread = true; return reading }
    reading = Promise.resolve().then(async () => {
      do { reread = false; await read() } while (reread && !closed)
    }).finally(() => { reading = null })
    return reading
  }
  function schedulePoll() {
    if (closed) return
    poll = setTimeout(async () => {
      if (!globalThis.document?.hidden) await refresh()
      schedulePoll()
    }, roomId ? 8000 : 1000)
    poll.unref?.()
  }
  const onVisible = () => { if (!globalThis.document?.hidden) void refresh() }
  const onOffline = () => publish('offline')
  globalThis.window?.addEventListener('online',onVisible)
  globalThis.window?.addEventListener('offline',onOffline)
  globalThis.document?.addEventListener('visibilitychange',onVisible)

  // Guard both identity and the exact row just read. A rejected switch keeps
  // the original role; a different device cannot be evicted by the update.
  async function editOwn(row, changes) {
    if (!roomId || row?.room_id !== roomId || row.owner_id !== userId || !row.updated_at) throw unavailable()
    const changed = result(await supabase.from('beat_steps')
      .update({...changes,updated_at:new Date().toISOString()})
      .eq('room_id',roomId).eq('owner_id',userId).eq('step_index',row.step_index)
      .eq('updated_at',row.updated_at).eq('active',row.active).select(columns).maybeSingle())
    if (!changed) throw new Error('The role changed on another tab. Check the roster and try again.')
  }
  async function change(fn) {
    if (closed || status !== 'live' || globalThis.navigator?.onLine === false) throw unavailable()
    if (writing) throw new Error('A change is still saving.')
    writing = true
    try { await fn() }
    catch (error) { throw explain(error) }
    finally { try { await refresh() } finally { writing = false } }
  }
  function choose(slug) {
    return change(async () => {
      if (!Object.hasOwn(seats,slug)) throw new Error('Unknown rehearsal role.')
      if (slug === myRole) return
      const seat = seats[slug]
      if (rows.some(row => row.step_index === seat.index && row.owner_id)) {
        throw new Error('Another device already has that role. Choose an open one.')
      }
      if (myRole) {
        await editOwn(rows.find(row => row.owner_id === userId), {
          step_index:seat.index, sound:seat.sound, active:seat.musician, display_name:seat.label
        })
        return
      }
      const claimed = result(await supabase.rpc('claim_beat_step',{
        p_room_code:roomCode, p_step_index:seat.index, p_display_name:seat.label
      }))
      const row = Array.isArray(claimed) ? claimed[0] : claimed
      // The initial RPC always starts on Kick. Verify the requested room's
      // identity before applying an owner-only default to that new row.
      await refresh()
      if (!row || row.room_id !== roomId || row.owner_id !== userId || row.step_index !== seat.index) {
        throw new Error('The role claim could not be confirmed. Check the roster before trying again.')
      }
      if (row.sound !== seat.sound || row.active !== seat.musician) {
        try { await editOwn(row,{sound:seat.sound,active:seat.musician}) }
        catch { throw new Error('Your role was claimed, but its initial settings were not confirmed. Check the roster.') }
      }
    })
  }
  function toggle() {
    return change(async () => {
      if (!seats[myRole]?.musician) throw new Error('Choose a musical role to mute or unmute it.')
      const row = rows.find(row => row.owner_id === userId)
      await editOwn(row,{active:!row.active})
    })
  }
  function close() {
    if (closed) return
    closed = true
    clearTimeout(poll)
    globalThis.window?.removeEventListener('online',onVisible)
    globalThis.window?.removeEventListener('offline',onOffline)
    globalThis.document?.removeEventListener('visibilitychange',onVisible)
    if (channel) void supabase.removeChannel(channel)
  }
  await refresh()
  schedulePoll()
  return {choose,toggle,close,refresh}
}
