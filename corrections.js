'use strict'
const m=require('./model')
const {isDeepStrictEqual:eq}=require('node:util')
const digest=v=>require('node:crypto').createHash('sha256').update(JSON.stringify(v)).digest('hex')
function completion(records,store,ref,now=new Date()){
 const t=records.find(x=>x.id===ref.id&&!!x.cloud===!!ref.cloud)
 if(!t||t.status!=='done'||t.rev!==ref.rev||t.updated!==ref.updated||m.completed(t)!==ref.previous||
    (t.cloud&&(!store||store!==ref.store)))throw Error('Review the latest version first.')
 const day=ref.day
 const date=new Date(day+'T12:00:00')
 if(!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(+date)||m.day(0,date)!==day||day>m.day(0,now))throw Error('Choose a valid day through today.')
 if(day===ref.previous)return null
 const next={...t,completedDay:day}
 // Date-only records stay date-only. A missing spring-forward hour advances
 // by the local DST gap rather than silently changing the calendar day.
 if(t.completedAt){
  const time=new Date(t.completedAt)
  date.setHours(time.getHours(),time.getMinutes(),time.getSeconds(),time.getMilliseconds())
  if(!Number.isFinite(+date)||m.day(0,date)!==day)throw Error('Invalid completion time.')
  next.completedAt=date.toISOString()
 }
 return next
}
// No original receipt. Always require every source ID exactly once locally.
// A manual edit moves its record to the front. Only recognize that exception
// for one single-revision dismissal with all other fields still identical.
function dismissal(t,original){
 const {rev,updated}=t
 return original.status!=='dismissed'&&Number.isSafeInteger(rev)&&rev===(original.rev||0)+1&&
  typeof updated==='string'&&Number.isFinite(Date.parse(updated))&&updated!==original.updated&&
  eq(t,{...original,status:'dismissed',manual:true,rev,updated})
}
function review(s,old){
 if(s.restored!==true)return null
 if(s.importArchive?.length){
  const ids=new Set(s.importArchive.map(t=>t.id))
  const safe=ids.size===s.importArchive.length&&!s.tasks.some(t=>ids.has(t.id))
  return safe?{restore:true,count:s.importArchive.length,token:digest(['restore',s.importArchive])}:null
 }
 const source=old?.tasks
 if(!Array.isArray(source)||!source.length)return null
 const ids=new Set(source.map(t=>t?.id))
 if(ids.size!==source.length||[...ids].some(id=>typeof id!=='string'||!id.trim()||id.startsWith('dot/')))return null
 const local=new Map()
 for(const t of s.tasks){
  if(!ids.has(t.id))continue
  if(local.has(t.id))return null
  local.set(t.id,t)
 }
 if(local.size!==ids.size)return null
 const index=s.tasks.findIndex(t=>ids.has(t.id))
 const ordered=source.every((t,i)=>s.tasks[index+i]?.id===t.id)
 const records=source.map(t=>local.get(t.id))
 const originals=source.map(t=>({...t,cloud:false}))
 const exact=records.map((t,i)=>eq(t,originals[i]))
 if(!ordered){
  const count=exact.filter(Boolean).length
  if(count<2||count<records.length-1)return null
  const i=exact.indexOf(false)
  if(i>=0&&!dismissal(records[i],originals[i]))return null
 }
 const copies=records.filter((t,i)=>exact[i]&&
  !t.cloud&&!t.sharedId&&!t.chatKey&&t.origin!=='Messages'&&
  !(s.notes||[]).some(n=>n.taskIds?.includes(t.id))&&
  !(s.doneOnly||[]).some(([key])=>key===JSON.stringify(['local',null,t.id])))
 if(!copies.length)return null
 const token=digest(['archive',source,[...local.values()],copies.map(t=>t.id)])
 return {copies,count:copies.length,token,restore:false}
}
function apply(s,old,ref,save){
 const plan=review(s,old)
 if(!plan||plan.token!==ref.token||plan.restore!==ref.restore||plan.count!==ref.count)throw Error('Import changed. Review again.')
 const prior=s.tasks,archive=s.importArchive
 if(plan.restore){s.tasks=[...s.tasks,...archive];delete s.importArchive}
 else{s.importArchive=plan.copies;s.tasks=s.tasks.filter(t=>!plan.copies.includes(t))}
 try{save()}catch(e){s.tasks=prior;if(archive)s.importArchive=archive;else delete s.importArchive;throw e}
}
module.exports={completion,review,apply}
