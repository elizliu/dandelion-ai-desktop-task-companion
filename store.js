const {isDeepStrictEqual:eq}=require('node:util')
const {randomUUID}=require('node:crypto')
const {reconcile,fields}=require('./sync')
function validDate(d){
 return typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
}
function validate(t){
 if(!t||t.type||String(t.id).startsWith('event-')||[t.manual,t.urgent,t.completedOnAssessmentDate].some(v=>v!=null&&typeof v!=='boolean')||typeof t.id!=='string'||!/^[-a-zA-Z0-9_:]{1,150}$/.test(t.id)||Object.hasOwn(Object.prototype,t.id)||
 !Number.isSafeInteger(t.rev)||t.rev<1||!Number.isFinite(Date.parse(t.updated))||
 !['open','done','dismissed'].includes(t.status)||![0,3,4,5,6].includes(t.kind)||
 typeof t.title!=='string'||!t.title.trim()||t.title.length>200||
 [t.note,t.url].some(v=>v!=null&&typeof v!=='string')||
 (t.links!=null&&(!Array.isArray(t.links)||t.links.some(v=>typeof v!=='string')))||
 (t.completedViews!=null&&(!Array.isArray(t.completedViews)||t.completedViews.some(i=>![0,1,2,3,6].includes(i))))||
 [t.date,t.next,t.snooze,t.completedDay].some(v=>v!=null&&v!==''&&!validDate(v))||
 (t.completedAt!=null&&!Number.isFinite(Date.parse(t.completedAt))))throw Error('Invalid task')
 return t
}
function client(endpoint,token,request=fetch){
 const u=new URL(endpoint)
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!token||/\s/.test(token))throw Error('Invalid connection')
 async function send(options={}){
  const res=await request(u,{...options,redirect:'error',credentials:'omit',signal:AbortSignal.timeout(10000),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...options.headers}})
  if(!res.ok)throw Error([401,403].includes(res.status)?'Authentication failed':[409,412].includes(res.status)?'Revision changed':'Store unavailable')
  const data=await res.json()
  if(data.version!==1||typeof data.store!=='string'||!data.store||!Array.isArray(data.tasks)||data.tasks.length>5000||
   new Set(data.tasks.map(t=>validate(t).id)).size!==data.tasks.length)throw Error('Invalid store')
  if(data.debriefs!==undefined){
   if(!Array.isArray(data.debriefs)||data.debriefs.length>1000||new Set(data.debriefs.map(n=>require('./debrief').valid(n).id)).size!==data.debriefs.length)throw Error('Invalid store')
   data.tasks.push(...data.debriefs)
  }
  return data
 }
 return {read:()=>send(),write:(store,task,rev,key)=>send({method:'PUT',headers:{'Idempotency-Key':key,'If-Match':'"'+rev+'"'},body:JSON.stringify(task.type==='debrief'?{store,debrief:task}:{store,task})})}
}
function project(t){if(t.type==='debrief'){const {rev,sourceRevision,...record}=t;return record}return Object.fromEntries(fields.filter(k=>Object.hasOwn(t,k)).map(k=>[k,t[k]]))}
function engine(data,save){
 // Only explicit desktop edits in this store enter the queue. Remote data never selects a destination.
 function enqueue(t){
  const old=data.pending.find(x=>x.local.id===t.id)
  data.pending=[...data.pending.filter(x=>x!==old),{base:old?old.base:data.base.find(x=>x.id===t.id),local:{...project(t),rev:t.rev},key:randomUUID()}]
 }
 async function run(api){
  const remote=await api.read()
  if(remote.store!==data.store)throw Error('Store changed')
  const conflicts=[]
  for(const item of [...data.pending]){
   if(!data.pending.includes(item))continue
   const {base}=item,local=project(item.local)
   const current=remote.tasks.find(x=>x.id===local.id)
   if(local.type==='debrief'&&!remote.debriefs)throw Error('Debriefs unsupported')
   const result=base?reconcile(base,local,current):current?{conflicts:['id']}:{merged:local}
   if(!current||!eq(project(current),local)){
    if(result.conflicts){conflicts.push(local.id);continue}
    const merged=project(result.merged)
    merged.updated=local.updated
    // Keep operation keys bound to exactly one payload and revision.
    const fingerprint=JSON.stringify([current?.rev||0,merged])
    if(item.fingerprint!==fingerprint){
     item.fingerprint=fingerprint;item.key=randomUUID();save()
    }
    const ack=await api.write(data.store,merged,current?.rev||0,item.key)
    if(ack.store!==data.store||!ack.tasks.some(t=>t.id===local.id&&t.rev>(current?.rev||0)))throw Error('Invalid receipt')
    // Always re-read after a write, including replay of a cached receipt.
    const fresh=await api.read()
    if(fresh.store!==data.store)throw Error('Store changed')
    remote.tasks=fresh.tasks
   }
   const next=data.pending.find(x=>x.local.id===local.id)
   if(next===item)data.pending=data.pending.filter(x=>x!==item)
   else if(next)next.base=current&&eq(project(current),local)?current:remote.tasks.find(t=>t.id===local.id&&eq(project(t),local))||next.base
   data.base=remote.tasks
   save()
  }
  data.base=remote.tasks;data.conflicts=conflicts
  data.last=new Date().toISOString();save()
 }
 return {enqueue,run}
}
module.exports={fields,client,engine,validate,project}
