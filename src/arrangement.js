const tracks = ['kick','snare','hat','clap'].map((sound,i)=>({id:sound,name:['Kick','Snare','Hi-hat','Clap'][i],sound,muted:false,solo:false}))
const patterns = [
  ['floor','Four on the floor',[0,4,8,12]],['back','Backbeat',[4,12]],['air','Offbeat',[2,6,10,14]],
  ['lift','Handclaps',[12,15]],['skip','Skipping kick',[0,3,8,10]],['rush','Driving hats',[0,2,4,6,8,10,12,14]]
].map(([id,name,steps])=>({id,name,steps}))
function seed(title,bpm,sections) {
  const movements=[], clips=[]
  sections.forEach(([name,bars,parts],i)=>{
    const movementId='m'+i
    movements.push({id:movementId,name,bars})
    parts.forEach((patternId,j)=>{if(patternId) clips.push({id:movementId+'c'+j,movementId,trackId:tracks[j].id,patternId,bar:0,repeats:bars})})
  })
  return {title,bpm,movements,tracks:structuredClone(tracks),patterns:structuredClone(patterns),clips}
}
export const seeds=[
 seed('First Four',112,[['Pulse',1,['floor']],['Pocket',1,['floor','back']],['Lift',1,['floor','back','air']],['Full band',1,['floor','back','air','lift']]]),
 seed('Switchback',124,[['Verse',2,['skip','back','air']],['Breakdown',2,[null,'back','air']],['Return',4,['skip','back','rush','lift']]]),
 seed('Relay',100,[['Call',2,['skip',null,'air']],['Response',2,[null,'back',null,'lift']],['Open bar',1,[]],['Together',2,['floor','back','air','lift']]])
]
export const fresh=i=>structuredClone(seeds[i])
export const uid=()=>crypto.randomUUID()
export function locate(doc,tick,loopId) {
  const ms=loopId?doc.movements.filter(m=>m.id===loopId):doc.movements
  const total=ms.reduce((n,m)=>n+m.bars*16,0)
  let pos=tick%total
  for(const m of ms){if(pos<m.bars*16)return {movement:m,bar:Math.floor(pos/16),step:pos%16};pos-=m.bars*16}
}
export function clipAt(doc,m,t,b){return doc.clips.find(c=>c.movementId===m&&c.trackId===t&&b>=c.bar&&b<c.bar+c.repeats)}
export function hits(doc,{movement,bar,step}){
  const solo=doc.tracks.some(t=>t.solo)
  return doc.tracks.filter(t=>{
    const clip=clipAt(doc,movement.id,t.id,bar)
    return !t.muted&&(!solo||t.solo)&&doc.patterns.find(p=>p.id===clip?.patternId)?.steps.includes(step)
  }).map(t=>t.sound)
}
export function duplicate(doc,id){
  const i=doc.movements.findIndex(m=>m.id===id), m={...doc.movements[i],id:uid(),name:doc.movements[i].name+' copy'}
  doc.movements.splice(i+1,0,m)
  doc.clips.push(...doc.clips.filter(c=>c.movementId===id).map(c=>({...c,id:uid(),movementId:m.id})))
  return m.id
}
