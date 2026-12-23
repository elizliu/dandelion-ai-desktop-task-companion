const day=(n=0,now=new Date())=>{
 const d=new Date(now); d.setDate(d.getDate()+n)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
const names=['Today','Tomorrow','Next 7 Days','Exams/Quizzes/Essays','Follow-ups','Waiting','Opportunities','Done']
function completed(t){
 if(t.completedDay)return t.completedDay
 if(Number.isFinite(Date.parse(t.completedAt)))return day(0,new Date(t.completedAt))
 return t.kind===3&&t.completedOnAssessmentDate===true?t.date||'':''
}
function views(t,now=new Date()){
 if(t.status==='done')return [...new Set([7,...(completed(t)===day(0,now)?t.completedViews||[]:[]),...(t.kind===3?[3]:[])])]
 if(t.status!=='open')return []
 if(t.kind===6)return [6]
 const out=t.kind===3?[3]:[]
 const dates=t.snooze?[t.snooze,...[t.date,t.next].filter(d=>d>t.snooze)]:[t.date,t.next]
 if(!dates.some(Boolean))out.push(0)
 for(const d of dates.filter(Boolean)){
 const i=d<=day(0,now)?0:d===day(1,now)?1:d<=day(8,now)?2:-1
 if(i>=0&&!out.includes(i))out.push(i)
 }
 return out
}
function apply(tasks,t){
 const old=tasks.find(x=>x.id===t.id)
 if((old?.rev||0)!==(t.rev||0))throw Error('Changed elsewhere. Reopen the latest version before editing.')
 if(!t.title?.trim()||t.title.length>200||![0,3,4,5,6].includes(t.kind))throw Error('Check the title or category')
 const {views:unusedViews,hint:unusedHint,...fields}=t
 const record={...fields,id:t.id||crypto.randomUUID(),rev:(t.rev||0)+1,updated:new Date().toISOString()}
 if(record.status==='done'&&old?.status==='open'){
  record.completedDay=day()
  record.completedAt=record.updated
  record.completedViews=views(old)
 }else if(record.status==='open'){
  delete record.completedOnAssessmentDate;delete record.completedDay;delete record.completedAt;delete record.completedViews
 }
 return [record,...tasks.filter(x=>x.id!==record.id)]
}
function reminder(t){
 if(t.status!=='open'||t.snooze>day())return ''
 const d=[t.next,t.date].filter(Boolean).sort()[0]||t.snooze
 if(t.urgent&&t.kind!==6)return 'Urgent'
 if(t.kind===4&&(!d||d<=day()))return 'Reply needed'
 if(t.kind===5&&(!d||d<=day()))return 'Check in'
 if(t.kind===6)return d&&d>=day()&&d<=day(7)?'Opportunity closing':''
 if(!d||d>day(t.kind===3?7:1))return ''
 return d<day()?'Overdue':d===day()?'Today':t.kind===3?'Start preparing':'Tomorrow'
}
module.exports={completed,day,names,apply,views,reminder}
