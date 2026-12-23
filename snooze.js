'use strict'
const {day}=require('./model')

// Use local calendar dates. Adding 24 hours can skip a date at a DST transition.
function advance(task,now=new Date()){
 if(!task||task.status!=='open'||task.kind===6)throw Error('This task is no longer available to snooze.')
 const today=day(0,now)
 const effective=task.snooze||[task.date,task.next].filter(Boolean).sort()[0]||today
 const base=effective>today?effective:today
 const date=new Date(base+'T12:00:00')
 if(!Number.isFinite(+date)||day(0,date)!==base||base==='9999-12-31')throw Error('Check the task date before snoozing.')
 return {...task,manual:true,snooze:day(1,date)}
}

// Resolve each press against the latest local draft, even before the panel repaints.
function press(records,ref,commit){
 const task=records.find(t=>t.id===ref.id&&!!t.cloud===!!ref.cloud)
 commit(advance(task),'')
}

function notificationAction(index,shown,records,commit,review){
 const live=records.find(t=>t.id===shown.id&&!!t.cloud===!!shown.cloud)
 if(!live||live.rev!==shown.rev||live.updated!==shown.updated||live.status!=='open'||live.kind===6)return review()
 try{
  if(index===1)return press(records,live,commit)
  if(index===0)return commit({...live,manual:true,status:'done'},'bounce')
 }catch{ /* A held edit or a conflict needs review in the panel. */ }
 return review()
}
module.exports={advance,press,notificationAction}
