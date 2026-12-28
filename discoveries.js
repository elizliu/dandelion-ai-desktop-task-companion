'use strict'
// Local-only discovery ledger. Nothing here alters Dot's task/sync contract.
const {createHash}=require('node:crypto')
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const empty=()=>({version:1,stores:[],unread:[]})
const valid=d=>d&&d.version===1&&Array.isArray(d.stores)&&Array.isArray(d.unread)
const category=t=>({0:'Task',3:'Exam / essay',4:'Follow-up',5:'Waiting',6:'Opportunity'}[t.kind]||'Task')
function source(t){
 for(const value of [t.url,...(t.links||[])])try{
  const u=new URL(value)
  if(u.protocol!=='https:'||u.username||u.password)continue
  const h=u.hostname
  if(h==='mail.google.com')return 'Gmail'
  if(h==='calendar.google.com')return 'Google Calendar'
  if(h==='app.slack.com'||h.endsWith('.slack.com'))return 'Slack'
  if(h==='courseworks.columbia.edu'||h==='canvas.columbia.edu')return 'CourseWorks'
  if(h==='docs.google.com')return 'Google Docs'
  return h.slice(0,70)
 }catch{}
 return 'Dot'
}
// A same-ID record is already known forever in this store; fingerprint also
// suppresses duplicate exports under new IDs with identical core identity.
const fingerprint=t=>hash([String(t.title).trim().replace(/\s+/g,' ').toLowerCase(),t.kind,t.date||'',t.next||'',t.url||'',...(t.links||[])])
function observe(previous,dot,now=new Date().toISOString()){
 const ledger=valid(previous)?previous:empty()
 if(!dot?.store||!dot.last||!Number.isFinite(Date.parse(dot.last))||!Array.isArray(dot.base))return ledger
 const store=String(dot.store),old=ledger.stores.find(x=>x.store===store)
 const known=new Set(old?.known||[]),fingerprints=new Set(old?.fingerprints||[])
 const all=dot.base.filter(t=>!t.type&&typeof t.id==='string')
 const pending=new Set((dot.pending||[]).map(e=>e.local?.id).filter(Boolean))
 for(const id of pending)known.add(id)
 const result=[]
 // The first stored snapshot on a new installation/upgrade is baseline,
 // not a set of newly found records. Imported local tasks are never scanned.
 for(const t of all){
  const fp=fingerprint(t)
  // The existing Site adapter marks every record manual:true and uses snapshot
  // sequence for rev. New external identities still count, while pending local
  // creation IDs and all previous IDs are remembered before their receipts.
  // Site record clocks can be behind the local bridge export by hours. The
  // validated bridge identity and unseen ID, not wall-clock order, define novelty.
  const fromSite=dot.mode==="bridge"&&typeof t.sourceRevision==="string"&&/^[a-f0-9]{64}$/i.test(t.sourceRevision)
  if(old&&!known.has(t.id)&&!fingerprints.has(fp)&&!pending.has(t.id)&&
     (fromSite||t.rev===1&&t.manual!==true)&&t.status==='open'&&!t.snooze&&
     Number.isFinite(Date.parse(t.updated))&&(fromSite||Date.parse(t.updated)>=Date.parse(old.last))){
   result.push({key:hash([store,t.id]),store,id:t.id,title:t.title,kind:t.kind,category:category(t),date:t.date||t.next||'',source:source(t),foundAt:now,attempted:false})
  }
  known.add(t.id);fingerprints.add(fp)
 }
 const current={store,known:[...known],fingerprints:[...fingerprints],last:dot.last}
 const next={version:1,stores:[...ledger.stores.filter(x=>x.store!==store),current],unread:[...ledger.unread,...result]}
 // Keep completed discoveries reviewable, but discard only dismissals from
 // unread display: task records and known history remain entirely untouched.
 const dismissed=new Set(all.filter(t=>t.status==='dismissed').map(t=>t.id))
 next.unread=next.unread.filter(x=>x.store!==store||!dismissed.has(x.id))
 return next
}
function reserve(ledger){
 const unread=ledger.unread||[],batch=unread.filter(x=>!x.attempted)
 if(!batch.length)return {ledger,batch:[]}
 const keys=new Set(batch.map(x=>x.key))
 return {ledger:{...ledger,unread:unread.map(x=>keys.has(x.key)?{...x,attempted:true}:x)},batch}
}
function markSeen(ledger,keys){
 const set=new Set(Array.isArray(keys)?keys.filter(k=>typeof k==='string'):[])
 return {...ledger,unread:ledger.unread.filter(x=>!set.has(x.key))}
}
function view(ledger,records,store){
 return (ledger?.unread||[]).map(({attempted,...x})=>{
  const task=store===x.store?records.find(t=>t.cloud&&t.id==='dot/'+x.id):null
  return {...x,...(task?{title:task.title,kind:task.kind,category:category(task),date:task.date||task.next||'',source:source(task)}:{}),available:!!task,status:task?.status||'open'}
 })
}
function alert(batch){let opps=batch.filter(x=>x.kind===6).length,tasks=batch.length-opps
 const noun=[tasks&&tasks+' new '+(tasks===1?'task':'tasks'),opps&&opps+' new '+(opps===1?'opportunity':'opportunities')].filter(Boolean).join(' and ')
 return {title:'DandeLion · '+noun,body:'Open your companion to review what Dot found.'}
}
module.exports={empty,observe,reserve,markSeen,view,alert,source,fingerprint}
