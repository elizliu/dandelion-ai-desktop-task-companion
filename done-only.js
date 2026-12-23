'use strict'
const model=require('./model')
const horizon=require('./horizon')
let cachedDay,ranges

// Desktop presentation only. Never attach visibility flags to a task or its outbox entry.
function key(t,store){
 return JSON.stringify([t.cloud?'cloud':'local',t.cloud?store:null,t.id])
}
function instance(t){
 if(t.status!=='done')return null
 if(t.completedAt&&Number.isFinite(Date.parse(t.completedAt)))return 'at:'+Date.parse(t.completedAt)
 // Imported assessments can have only a calendar date. An observed reopen clears it.
 return 'day:'+(model.completed(t)||'unknown')
}
function visible(t,store,hidden,now){
 if(t.status==='done'&&hidden.get(key(t,store))===instance(t))return [7]
 const views=model.views(t,now)
 const today=model.day(0,now)
 if(t.kind===6||!(t.status==='open'||t.status==='done'&&model.completed(t)===today))return views
 if(cachedDay!==today){ranges=horizon(today);cachedDay=today}
 // Display-only extensions. Never write new view IDs into completedViews or sync.
 for(const date of ranges.dates(t)){
  const i=ranges.group(date)
  if(i>=8&&!views.includes(i))views.push(i)
 }
 return views
}
function prune(entries,records,store){
 const hidden=new Map(entries)
 for(const t of records){
  const k=key(t,store)
  if(hidden.has(k)&&hidden.get(k)!==instance(t))hidden.delete(k)
 }
 return [...hidden]
}
function move(state,records,ref,save){
 const store=state.dot?.store
 const t=records.find(item=>item.id===ref.id&&!!item.cloud===!!ref.cloud)
 if(!t||!t.id||t.status!=='done'||(t.cloud&&(!store||store!==ref.store))||
    t.rev!==ref.rev||t.updated!==ref.updated||instance(t)!==instance(ref))throw Error('Task changed. Reopen its latest version.')
 const before=state.doneOnly
 state.doneOnly=[...new Map(before).set(key(t,store),instance(t))]
 try{save()}catch(error){state.doneOnly=before;throw error}
}
module.exports={visible,prune,move}
