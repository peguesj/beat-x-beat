// Local rehearsal runner. Serves only a compiled /demo-me, never the source
// checkout, project .env, Supabase, or the public jam. All roles live in RAM.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {networkInterfaces,tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises'
import {build} from 'vite'

const args=process.argv.slice(2)
if(args.includes('--help')) {
  console.log('npm run demo:me -- [--host <loopback or this Mac’s private IPv4>] [--port 4177]\nCtrl-C stops the server and clears every rehearsal.');process.exit(0)
}
let host='127.0.0.1',port=4177
for(let i=0;i<args.length;i+=2) {
  if(args[i]==='--host') host=args[i+1]
  else if(args[i]==='--port' && /^\d{1,5}$/.test(args[i+1])) port=Number(args[i+1])
  else throw Error('Use --host <private IPv4> and/or --port <0–65535>.')
}
const ownIPs=Object.values(networkInterfaces()).flat().map(x=>x?.address)
if(!host || port>65535 || (host!=='127.0.0.1' && (!ownIPs.includes(host) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)))) {
  throw Error('Bind to 127.0.0.1 or one specific private IPv4 address assigned to this computer. Wildcard and public binds are disabled.')
}
const root=fileURLToPath(new URL('../',import.meta.url)), out=await mkdtemp(join(tmpdir(),'bxb-personal-preview-'))
const roles=['conductor','downbeat','backbeat','witness']
const music=role=>role==='downbeat'||role==='backbeat'
const rooms=new Map(), devices=new Set()
let server,origins=new Set()
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
function snapshot(room,id) {
  const slots=Object.fromEntries(roles.map(role=>{const s=room.seats[role];return [role,s?{mine:s.owner===id,active:s.active}:null]}))
  return {version:room.version,status:'live',slots,myRole:roles.find(r=>slots[r]?.mine)??null}
}
const broadcast=room=>{ for(const [res,id] of room.watchers) res.write('data: '+JSON.stringify(snapshot(room,id))+'\n\n') }
function device(req,res) {
  const id=/(?:^|;\s*)me_device=([0-9a-f]{48})(?:;|$)/.exec(req.headers.cookie||'')?.[1]
  if(id&&devices.has(id))return id
  const fresh=randomBytes(24).toString('hex');devices.add(fresh)
  res.setHeader('Set-Cookie','me_device='+fresh+'; Path=/_personal/; HttpOnly; SameSite=Strict')
  return fresh
}
try {
  await build({root,configFile:false,envDir:false,publicDir:false,logLevel:'warn',
    resolve:{alias:[{find:'./personal-connection.js',replacement:resolve(root,'scripts/personal-preview-client.js')}]},
    build:{outDir:out,rollupOptions:{input:resolve(root,'demo-me/index.html')}}})
  const staticFiles=new Map([['/demo-me/',[await readFile(join(out,'demo-me/index.html')),'text/html; charset=utf-8']]])
  for(const name of await readdir(join(out,'assets'))){
    if(!/[.](?:css|js)$/.test(name))continue
    staticFiles.set('/assets/'+name,[await readFile(join(out,'assets',name)),name.endsWith('.js')?'application/javascript':'text/css'])
  }
  server=createServer(async(req,res)=>{try {
    const origin='http://'+req.headers.host
    if(!origins.has(origin)||(req.headers.origin&&req.headers.origin!==origin))return json(res,403,{message:'Use this local rehearsal address.'})
    const path=new URL(req.url,origin).pathname
    res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
    if(path==='/demo-me'||path==='/'){res.writeHead(302,{Location:'/demo-me/'});return res.end()}
    const asset=staticFiles.get(path)
    if(asset&&req.method==='GET'){res.writeHead(200,{'Content-Type':asset[1],'Cache-Control':'no-store'});return res.end(asset[0])}
    const match=/^\/_personal\/(dm-[0-9a-f]{32})\/(state|events|action)$/.exec(path)
    if(!match)return json(res,404,{message:'Unknown rehearsal path.'})
    const [,key,op]=match
    if(req.method!==(op==='action'?'POST':'GET'))return json(res,405,{message:'Method not allowed.'})
    if(op==='action'&&(req.headers.origin!==origin||req.headers['content-type']!=='application/json'))return json(res,403,{message:'Use the rehearsal controls.'})
    if(!rooms.has(key)){
      if(rooms.size>=128)return json(res,429,{message:'This runner has reached its room limit. Restart it to clear the rooms.'})
      rooms.set(key,{seats:Object.create(null),watchers:new Map(),version:0})
    }
    const room=rooms.get(key),id=device(req,res)
    if(op==='events'){
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
      room.watchers.set(res,id);res.write('data: '+JSON.stringify(snapshot(room,id))+'\n\n')
      res.on('close',()=>room.watchers.delete(res));return
    }
    if(op==='action'){
      let body='';for await(const chunk of req){body+=chunk;if(body.length>250)return json(res,413,{message:'Action too large.'})}
      let action;try {action=JSON.parse(body)}catch{return json(res,400,{message:'Invalid action.'})}
      const current=roles.find(r=>room.seats[r]?.owner===id)
      if(roles.includes(action?.choose)){
        if(room.seats[action.choose]&&current!==action.choose)return json(res,409,{message:'Another device has that role.'})
        if(current!==action.choose){if(current)delete room.seats[current];room.seats[action.choose]={owner:id,active:music(action.choose)}}
      }else if(action?.toggle===true && music(current))room.seats[current].active=!room.seats[current].active
      else return json(res,400,{message:'Choose a musical role before toggling its sound.'})
      room.version++;broadcast(room)
    }
    json(res,200,snapshot(room,id))
  } catch {if(!res.headersSent)json(res,400,{message:'Unable to read rehearsal request.'});else res.end()}})
  await new Promise((yes,no)=>{server.once('error',no);server.listen(port,host,yes)})
  const address='http://'+host+':'+server.address().port
  origins.add(address)
  if(host==='127.0.0.1')origins.add('http://localhost:'+server.address().port)
  console.log('Personal rehearsal: '+address+'/demo-me/\nLocal disposable room. Ctrl-C to stop and clear all roles.')
  await new Promise(done=>{process.once('SIGINT',done);process.once('SIGTERM',done)})
} finally {
  for(const room of rooms.values())for(const res of room.watchers.keys())res.end()
  server?.close();server?.closeAllConnections()
  await rm(out,{force:true,recursive:true})
}
