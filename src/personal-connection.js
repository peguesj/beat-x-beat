import { createClient } from '@supabase/supabase-js'
import { connectPersonalRoom } from './personal-room-store.js'

let client
export async function openPersonal({roomCode, onState}) {
  const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw Error('The rehearsal service is not configured on this build.')
  client ||= createClient(url, key)
  return connectPersonalRoom({supabase:client, roomCode, onState})
}
