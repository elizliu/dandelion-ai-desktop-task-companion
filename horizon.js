'use strict'
// "today" is the local day supplied by the desktop. Work with calendar components,
// not elapsed milliseconds, so a daylight-saving transition cannot shift a boundary.
function horizon(today){
 const date=new Date(today+'T12:00:00Z')
 function after(days,from=date){
  const result=new Date(from)
  result.setUTCDate(result.getUTCDate()+days)
  return result.toISOString().slice(0,10)
 }
 const anniversary=new Date(date)
 anniversary.setUTCFullYear(date.getUTCFullYear()+1)
 if(anniversary.getUTCMonth()!==date.getUTCMonth())anniversary.setUTCDate(0)
 const end=[today,after(1),after(8),after(30),after(0,anniversary)]
 const ids=[0,1,2,8,9,10]
 const start={0:today,1:end[1],2:after(2),8:after(9),9:after(31),10:after(1,anniversary)}
 function group(d){
  const index=end.findIndex(limit=>d<=limit)
  return index<0?10:ids[index]
 }
 function dates(t){
  return [t.snooze,...[t.date,t.next].filter(d=>d&&(!t.snooze||d>t.snooze))].filter(Boolean).sort()
 }
 function inGroup(t,i){return dates(t).find(d=>group(d)===i)||'9999-12-31'}
 return {group,start,dates,inGroup,ids}
}
if(typeof module!=='undefined')module.exports=horizon
