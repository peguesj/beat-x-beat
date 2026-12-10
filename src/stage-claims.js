// The two musicians own real jam pads. The other two stage stations are
// reservations only: their rows must never enter the transport's step list.
const seats = {
  conductor: { room: 'stage', index: 0 },
  downbeat: { room: 'jam', index: 0 },
  backbeat: { room: 'jam', index: 4 },
  witness: { room: 'stage', index: 1 }
}

function reservationCode(roomCode) {
  // The deployed beat_rooms.code constraint allows at most 40 characters.
  const prefix = 'stage-261210-'
  if (prefix.length + roomCode.length <= 40) return prefix + roomCode
  let hash = 2166136261
  for (const char of roomCode) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return prefix + roomCode.slice(0, 18) + '-' + (hash >>> 0).toString(16).padStart(8, '0')
}

export function stageRoleState({ jamSteps, stageSteps, userId }) {
  const roles = {}
  for (const [role, seat] of Object.entries(seats)) {
    const steps = seat.room === 'jam' ? jamSteps : stageSteps
    if (!Array.isArray(steps)) continue // Unknown is distinct from a verified open slot (null).
    const step = steps.find(row => row.step_index === seat.index)
    roles[role] = step?.owner_id ? {
      ownerName: step.display_name || 'Participant', mine: step.owner_id === userId
    } : null
  }
  const ownedBeat = userId && Array.isArray(jamSteps)
    ? jamSteps.some(step => step.owner_id === userId) : null
  return { roles, ownedBeat }
}

export function createStageClaims({ supabase, roomCode }) {
  const stageCode = reservationCode(roomCode)

  async function load() {
    const room = await supabase.from('beat_rooms').select('id').eq('code', stageCode).maybeSingle()
    if (room.error) throw room.error
    if (!room.data) return { roomId: null, steps: [] } // Claim RPC creates the room on first use.
    const result = await supabase.from('beat_steps').select('step_index,owner_id,display_name').eq('room_id', room.data.id)
    if (result.error) throw result.error
    if (!Array.isArray(result.data)) throw Error('Stage reservations are unavailable.')
    return { roomId: room.data.id, steps: result.data }
  }

  async function claim(slug, name, userId) {
    if (!Object.hasOwn(seats, slug)) throw Error('Unknown stage role.')
    if (!userId) throw Error('Connect to the live room before choosing a role.')
    const displayName = typeof name === 'string' ? name.trim() : ''
    if (!displayName || [...displayName].length > 24) throw Error('Use a name between 1 and 24 characters.')
    const seat = seats[slug]
    const { data, error } = await supabase.rpc('claim_beat_step', {
      p_room_code: seat.room === 'jam' ? roomCode : stageCode,
      p_step_index: seat.index,
      p_display_name: displayName
    })
    if (error) {
      if (/already taken/i.test(error.message)) throw Error('Another participant has taken this role.')
      if (/already control one beat/i.test(error.message)) {
        throw Error(seat.room === 'jam' ? 'You already own a beat in this room.' : 'You already hold a stage station.')
      }
      throw error
    }

    // Only a successful NEW Backbeat claim reaches this point. If the separate
    // sound update fails, the reservation has already committed and stays valid.
    if (slug === 'backbeat') {
      const step = Array.isArray(data) ? data[0] : data
      const fallback = { warning: 'Backbeat is yours. Check pad 05 and choose Snare with Change sound if needed.' }
      if (!step?.room_id || step.step_index !== seat.index || step.owner_id !== userId) return fallback
      if (step.sound === 'snare') return {}
      try {
        const result = await supabase.from('beat_steps').update({ sound: 'snare', updated_at: new Date().toISOString() })
          .eq('room_id', step.room_id).eq('step_index', seat.index).eq('owner_id', userId)
          .eq('updated_at', step.updated_at).select('sound').maybeSingle()
        if (result.error || result.data?.sound !== 'snare') return fallback
      } catch { return fallback }
    }
    return {}
  }
  return { stageCode, load, claim }
}
