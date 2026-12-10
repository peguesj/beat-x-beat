import {createClient} from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const configured=Boolean(url&&key)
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
