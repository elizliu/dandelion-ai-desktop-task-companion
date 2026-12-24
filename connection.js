const {client,engine,project}=require('./store')

const m=require('./model')
module.exports=function(s,save,update,safeStorage=require('electron').safeStorage,bridgePath,request){
 const bridge=require('./bridge')
 const io=()=>bridge.files(bridgePath||require('node:path').join(require('electron').app.getPath('userData'),'bridge'))
 const local=()=>s.dot?.mode==='bridge'
 let busy=false,status='',tested,testing=0
 // A persisted successful read also identifies existing 0.1.0 pairings.
 // Neither an old welcome flag nor a saved credential is proof of a read.
 const paired=()=>!!(s.dot?.store&&Array.isArray(s.dot.base)&&Number.isFinite(Date.parse(s.dot.last)))
 const active=()=>paired()&&(local()?!!s.dot.enabled:!!s.dot.secret)
 function install(next){
  const old=s.dot,started=s.started
  s.dot=next;s.started=true
  try{save()}catch(e){s.dot=old;s.started=started;throw e}
 }
 function cloudRecords(){
  if(!paired())return []
  const d=s.dot
  const pending=d.pending.filter(e=>!d.conflicts.includes(e.local.id)&&!d.held?.includes(e.local.id)).map(e=>e.local)
  const tasks=[...pending,...d.base.filter(t=>!pending.some(p=>p.id===t.id))]
  return tasks
 }
 function records(){
  return [...s.tasks.filter(t=>!t.sharedId),...cloudRecords().filter(t=>t.type!=='debrief').map(t=>({...project(t),...(local()?{urgent:!!s.dot.urgentIds?.includes(t.id)}:{}),rev:t.rev,id:'dot/'+t.id,cloud:true,completedOnAssessmentDate:t.completedOnAssessmentDate===true}))]
 }
 function notes(){
  return [...(s.notes||[]),...cloudRecords().filter(t=>t.type==='debrief').map(n=>({...n,cloud:true}))].filter(n=>n.status!=='deleted')
 }
 function note({cloud,record}){
  if(cloud&&(!paired()||s.dot.conflicts.includes(record.id)||s.dot.held?.includes(record.id)))throw Error('Store unavailable')
  const old=notes().find(n=>n.id===record.id&&!!n.cloud===cloud)
  const ids=records().filter(t=>!!t.cloud===cloud).map(t=>cloud?t.id.slice(4):t.id)
  const next=require('./debrief').change(old,record,ids)
  const previous=s.notes,pending=s.dot?.pending
  if(cloud)engine(s.dot,save).enqueue(next)
  else s.notes=[next,...(s.notes||[]).filter(n=>n.id!==next.id)]
  try{save()}catch(err){s.notes=previous;if(cloud)s.dot.pending=pending;throw err}
  if(cloud)void action('refresh')
  update()
 }
 function snapshot(){
  const d=s.dot
  return {bridge:local(),connected:active(),busy,status:status||(active()?'Checking':paired()?'Disconnected · cached':'Pairing required'),last:d?.last,pending:d?.pending.length||0,
   conflicts:active()?d.pending.filter(x=>d.conflicts.includes(x.local.id)).map(x=>({id:x.local.id,title:x.local.title,note:x.local.note,date:x.local.date,status:x.local.status})):[]}
 }
 function share(id,rev){
  if(!active()||busy)throw Error('Connect your store and wait for sync')
  const t=s.tasks.find(x=>x.id===id&&x.rev===rev)
  const clean=require('./conversations').summary(t)
  if(t.snooze||t.manual)throw Error('Only unchanged active suggestions can be shared')
  const previous=s.dot.pending
  engine(s.dot,save).enqueue(clean)
  t.sharedId=clean.id
  try{save()}catch(e){delete t.sharedId;s.dot.pending=previous;throw e}
  update()
  return action('refresh')
 }
 function edit(t){
  const d=s.dot,id=t.id?.slice(4)
  if(!paired()||d.conflicts.includes(id)||d.held?.includes(id))throw Error('Check Dot settings before editing')
  const old=records().find(x=>x.id===t.id)
  if(t.id&&(!old?.cloud||old.updated!==t.updated))throw Error('Reopen the latest version')
  const record=m.apply(old?[old]:[],{...t,manual:true})[0]
  if(id)record.id=id
  const before=d.pending,priorUrgent=d.urgentIds
  let queue=true
  if(local()){
   const flags=new Set(d.urgentIds)
   if(record.urgent&&record.status==='open')flags.add(record.id)
   else flags.delete(record.id)
   d.urgentIds=[...flags]
   delete record.urgent
   // Changing the local reminder alone must never issue a Site mutation.
   const comparable=x=>{
    const copy=project(x)
    for(const k of ['updated','urgent','manual'])delete copy[k]
    for(const k of ['url','note','date','next','snooze'])if(!copy[k])delete copy[k]
    if(!copy.links?.length)delete copy.links
    if(!copy.completedOnAssessmentDate)delete copy.completedOnAssessmentDate
    return copy
   }
   if(old&&require('node:util').isDeepStrictEqual(comparable({...old,id}),comparable(record)))queue=false
  }
  if(queue)engine(d,save).enqueue(record)
  try{save()}catch(e){d.pending=before;d.urgentIds=priorUrgent;throw e}
 }
 async function action(mode,v){
  if(mode==='forgetTest'){testing++;tested=null;return}
  if(busy)return
  busy=true
  try{
   if(mode==='testBridge'){
    if(active())return
    tested=null
    const result=bridge.inspect(io(),s.dot)
    tested={bridge:true,store:result.store,hash:result.hash}
    status='Store ID\n'+result.store+'\n'+result.records.size+' records · '+new Date(result.last).toLocaleString()
    return true
   }
   if(mode==='connectBridge'){
    if(active()||!tested?.bridge)return
    const result=bridge.inspect(io(),s.dot)
    if(result.hash!==tested.hash||result.store!==tested.store)throw Error('Retest local files')
    const initial=!paired(),files=io()
    if(initial){
     try{files.read('outbox');throw Error('Unrecognized outbox')}
     catch(e){if(e.code!=='ENOENT')throw e}
    }
    const draft=structuredClone({base:[],pending:[],conflicts:[],sequence:0,...s.dot,store:result.store,mode:'bridge',enabled:true})
    const expected=tested.hash
    tested=null
    bridge.sync(files,draft,()=>{
     if(draft.hash!==expected)throw Error('Retest local files')
     install(draft)
    })
    status=draft.conflicts.length?'Review conflicts':Date.now()-Date.parse(draft.last)>900000?'Bridge · stale':draft.pending.length?'Bridge · awaiting Dot':'Bridge · updated'
    return true
   }
   if(mode==='disconnect'){
    if(!active())return
    const paused={...s.dot}
    if(local()){
     bridge.publish(io(),s.dot,false)
     paused.enabled=false
    }
    delete paused.secret
    install(paused)
    tested=null;status='Disconnected · cached';return
   }
   if(mode==='remote'){
    const d=s.dot
    if(!active()||!d.conflicts.includes(v))return
    d.pending=d.pending.filter(x=>x.local.id!==v);d.conflicts=d.conflicts.filter(x=>x!==v);save()
   }
   if(mode==='test'){
    if(active())return
    tested=null
    const {endpoint,token}=v
    const seq=++testing
    const result=await client(endpoint,token,request).read()
    if(seq!==testing)return
    if(!result.store.trim()||result.store.length>200||/[\x00-\x1f\x7f]/.test(result.store))throw Error('Invalid store')
    if(s.dot&&(s.dot.store!==result.store||s.dot.endpoint!==endpoint))throw Error('Store changed')
    tested={endpoint,token,store:result.store}
    status='Test passed · '+result.store+' · '+result.tasks.length+' records'
    return true
   }
   if(mode==='connect'){
    if(active()||!tested||tested.bridge||tested.endpoint!==v.endpoint||tested.token!==v.token)return
    if(!safeStorage.isEncryptionAvailable())throw Error('Keychain unavailable')
    const {endpoint,store,token}=tested,seq=++testing
    tested=null
    // Recheck the identity with a read before saving credentials or sending edits.
    const remote=await client(endpoint,token,request).read()
    if(seq!==testing)return
    if(remote.store!==store)throw Error('Store changed')
    const secret=safeStorage.encryptString(token).toString('base64')
    const initial=!paired()
    install({pending:[],conflicts:[],...s.dot,endpoint,store,secret,
     ...(initial?{base:remote.tasks,last:new Date().toISOString()}:{})})
    if(initial){status='Synced';return true}
   }
   if(!active())return
   const d=s.dot
   if(local()){
    bridge.sync(io(),d,save)
    status=d.conflicts.length?'Review conflicts':Date.now()-Date.parse(d.last)>900000?'Bridge · stale':d.pending.length?'Bridge · awaiting Dot':'Bridge · updated'
    return
   }
   await engine(d,save).run(client(d.endpoint,safeStorage.decryptString(Buffer.from(d.secret,'base64')),request))
   status=d.conflicts.length?'Review conflicts':'Synced'
  }catch(e){
   tested=null
   if(mode==='testBridge'||mode==='connectBridge'||local()){
    status=mode==='disconnect'?'Could not pause outbox · stop Dot job first':'Bridge offline · check files, owner, revisions and pairing'
    return
   }
   status=['Authentication failed','Revision changed','Store changed','Keychain unavailable','Invalid store','Invalid connection','Debriefs unsupported'].includes(e.message)?e.message:'Offline or unavailable'
  }finally{busy=false;update()}
 }
 return {share,notes,note,snapshot,records,edit,action,active,paired}
}
