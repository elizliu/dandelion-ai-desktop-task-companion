const fields='id title kind date next snooze note url links status completedDay completedAt completedViews completedOnAssessmentDate updated urgent manual'.split(' ')
const {isDeepStrictEqual:eq}=require('node:util')
function reconcile(base,local,remote){
 if(!base||!remote)return {conflicts:['missing']}
 if(local.type==='debrief'){
  if(base.rev!==remote.rev)return {conflicts:['debrief']}
  return {merged:local}
 }
 const merged={...remote},conflicts=[]
 for(const key of new Set([...Object.keys(base),...Object.keys(local)])){
 if(!fields.includes(key))continue
 if(['id','rev','updated','hint','views'].includes(key)||eq(base[key],local[key]))continue
 if(!eq(remote[key],base[key])&&!eq(local[key],remote[key]))conflicts.push(key)
 else if(Object.hasOwn(local,key))merged[key]=local[key]
 else delete merged[key]
 }
 // Never silently replay a pending edit against a newly closed or snoozed item.
 for(const key of ['status','snooze']){
 if(!eq(remote[key],base[key])&&!eq(local[key],remote[key])&&!conflicts.includes(key))conflicts.push(key)
 }
 return conflicts.length?{conflicts}:{merged}
}
async function sync(cache,transport,persist){
 const remote=await transport.read()
 let state={...cache,tasks:remote.tasks,conflicts:[]}
 for(const entry of cache.pending){
 const current=state.tasks.find(t=>t.id===entry.local.id)
 const result=entry.base?reconcile(entry.base,entry.local,current):current?{conflicts:['id']}:{merged:entry.local}
 if(result.conflicts){state.conflicts.push({entry,fields:result.conflicts});continue}
 const ack=await transport.compareAndSet(result.merged,entry.operationId)
 state={...state,tasks:[ack,...state.tasks.filter(t=>t.id!==ack.id)],pending:state.pending.filter(e=>e.operationId!==entry.operationId)}
 await persist(state)
 }
 if(!state.conflicts.length)state.lastSync=new Date().toISOString()
 await persist(state)
 return state
}
module.exports={fields,reconcile,sync}
