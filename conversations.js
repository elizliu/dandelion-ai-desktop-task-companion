const {randomUUID}=require('node:crypto')
const summaries=['Reply in Messages','Confirm availability','Send requested item',
 ...'send share email bring book check submit finish call confirm'.split(' ').map(x=>'Follow through · '+x)]
function list(){
 const choices=new Map()
 function add(person,alias){
  person=person.trim()
  if(!/^(?:\+?\d{5,18}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(person)||person.length>180)throw Error('Enter an exact phone number or email')
  if(choices.size>=8)throw Error('Up to eight direct chats per session')
  if([...choices.values()].some(c=>c.person.toLowerCase()===person.toLowerCase()))throw Error('Chat already selected')
  const id=randomUUID()
  choices.set(id,{id,person,alias:alias?.trim().slice(0,30)||'Chat '+(choices.size+1),status:'Waiting',paused:false})
 }
 function scan(read,accept){
  for(const c of choices.values()){
   if(c.paused)continue
   try{
    const r=read(c.person)
    accept(r,c.alias)
    c.status='Checked '+new Date().toLocaleTimeString()+(r.partial?' · some unreadable':'')+(r.answered&&r.id?' · reply detected':!r.id&&!r.promise?' · no clear request':'')
   }catch{
    c.paused=true;c.status='Paused · check access, database or local storage · '+new Date().toLocaleTimeString()
   }
  }
 }
 return {add,scan,remove:id=>choices.delete(id),clear:()=>choices.clear(),resume:id=>{if(choices.has(id))choices.get(id).paused=false},
  view:()=>[...choices.values()].map(({person,...rest})=>rest)}
}
function summary(t){
 if(!t||t.origin!=='Messages'||t.status!=='open'||t.reviewSource||t.sharedId||!summaries.includes(t.summary))throw Error('Unavailable summary')
 // Fresh ID, fixed vocabulary and today's date only. Never spread the source task.
 return {id:randomUUID(),title:t.summary,kind:t.summary.startsWith('Follow through')?0:4,date:'',status:'open',manual:true,rev:1,updated:new Date().toISOString()}
}
module.exports={list,summary}
