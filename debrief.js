const {randomUUID}=require('node:crypto')
const fields='id type rev updated status date title note people takeaways commitments uncertainty taskIds confirmed'.split(' ')
function valid(d){
 if(!d||d.type!=='debrief'||!/^event-[-A-Za-z0-9_:]{1,140}$/.test(d.id)||!Number.isSafeInteger(d.rev)||d.rev<1||
 !Number.isFinite(Date.parse(d.updated))||Object.keys(d).some(k=>!fields.includes(k)))throw Error('Invalid event')
 if(d.status==='deleted'){
  if(Object.keys(d).length!==5)throw Error('Deletion must remove note fields')
  return d
 }
 if(!['pending','skipped','completed'].includes(d.status)||typeof d.confirmed!=='boolean'||(d.note!==undefined&&(typeof d.note!=='string'||d.note.length>5000))||
 !/^\d{4}-\d\d-\d\d$/.test(d.date)||!Number.isFinite(Date.parse(d.date))||!new Date(d.date).toISOString().startsWith(d.date)||
 ![d.title,d.people,d.takeaways,d.commitments,d.uncertainty].every(x=>typeof x==='string'&&x.length<=5000)||
 !d.title.trim()||d.title.length>200||!Array.isArray(d.taskIds)||d.taskIds.length>100||
 d.taskIds.some(x=>typeof x!=='string'||!x||x.length>150)||new Set(d.taskIds).size!==d.taskIds.length)throw Error('Check event details')
 return d
}
function change(old,v,available){
 if(v.id&&(!old||old.id!==v.id||old.rev!==v.rev||old.updated!==v.updated||old.status==='deleted'))throw Error('Reopen the current note')
 const meta={type:'debrief',id:old?.id||'event-'+randomUUID(),rev:(old?.rev||0)+1,updated:new Date().toISOString(),status:v.status}
 if(old&&v.status==='deleted')return valid(meta)
 if(v.confirmed!==true)throw Error('Confirm the details first')
 const record=valid({...v,...meta})
 if(record.taskIds.some(id=>!available.includes(id)&&!old?.taskIds.includes(id)))throw Error('Unknown follow-up')
 return record
}
module.exports={fields,valid,change}
