// Substituted only by "npm run demo:me". No cloud SDK, keys or event data.
export async function openPersonal({roomCode,onState}) {
  if (!/^dm-[0-9a-f]{32}$/.test(roomCode)) throw Error('Invalid rehearsal link.')
  const api = '/_personal/'+roomCode
  const empty = {conductor:null,downbeat:null,backbeat:null,witness:null}
  let state={status:'loading',myRole:null,slots:empty}, stream, closed=false, last=-1
  const emit = s => { if (!closed) onState(state=s) }
  const apply = s => { if (s.version>=last) {last=s.version; emit(s)} }
  async function call(path, payload) {
    const res=await fetch(api+path,{method:payload?'POST':'GET',cache:'no-store',credentials:'same-origin',
      ...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})})
    const data=await res.json()
    if (!res.ok) throw Error(data.message||'Could not reach your rehearsal.')
    apply(data)
  }
  async function refresh(){try {await call('/state')}catch {emit({...state,status:'offline'})}}
  // Establish a device cookie before opening the stream, so the read and all
  // subsequent role choices come from the same device, including on refresh.
  await refresh()
  stream=new EventSource(api+'/events')
  stream.onmessage=e=>{ try {apply(JSON.parse(e.data))}catch {emit({...state,status:'offline'})} }
  stream.onerror=()=>emit({...state,status:'offline'})
  const change=async payload=>{try {await call('/action',payload)}catch(e){await refresh();throw e}}
  return {choose:role=>change({choose:role}),toggle:()=>change({toggle:true}),refresh,
    close(){closed=true;stream.close()}}
}
