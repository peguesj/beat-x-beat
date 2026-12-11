import {createClient} from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured=Boolean(url&&key)
export const sessionsEnabled=configured && import.meta.env.VITE_JAM_SESSIONS_ENABLED==='true'
let client
export async function connect(){
  if(!configured)throw Error('Cloud storage is not configured on this build.')
  client??=createClient(url,key)
  let {data,error}=await client.auth.getSession()
  if(error)throw error
  if(!data.session){const result=await client.auth.signInAnonymously();if(result.error)throw result.error;return result.data.user.id}
  return data.session.user.id
}
export async function rpc(name,args){const {data,error}=await client.rpc(name,args);if(error)throw error;return data}
export function watch(id,change){const channel=client.channel('studio:'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'projects',filter:'id=eq.'+id},change).subscribe();return ()=>client.removeChannel(channel)}
export async function library(){
  const {data,error}=await client.from('projects').select('id,title,revision').order('updated_at',{ascending:false})
  if(error)throw error
  return data
}

// An admitted member may read the session + roster. Do not fetch its private
// project to obtain a title, and do not treat a joined member as currently online.
export async function readJamSession(id) {
  const {data, error} = await client.from('jam_sessions')
    .select('id,lead_id,ended_at,jam_session_members(user_id,display_name,joined_at)')
    .eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) throw Object.assign(Error('This session is unavailable to the identity in this browser.'), {code:'SESSION_UNAVAILABLE'})
  return {
    id:data.id, status:data.ended_at ? 'closed' : 'open',
    members:[...data.jam_session_members].sort((a,b)=>a.joined_at.localeCompare(b.joined_at))
      .map(m=>({user_id:m.user_id, display_name:m.display_name, role:m.user_id===data.lead_id?'lead':'listener'}))
  }
}
