'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {day,views}=require('./model'),{visible,move}=require('./done-only'),horizon=require('./horizon')
const card={id:'example',kind:5,status:'open'}
const show=(t,now)=>visible(t,null,new Map(),now)
test('date windows are adjacent across DST, New Year and leap day in local time',()=>{
 const before=process.env.TZ
 try{
  for(const zone of ['America/New_York','Asia/Tokyo','Europe/London','Pacific/Honolulu']){
   process.env.TZ=zone
   for(const [start,end] of [['2026-12-23','2027-12-23'],['2027-03-01','2028-03-01'],['2028-02-29','2029-02-28'],['2026-03-07','2027-03-07'],['2026-10-31','2027-10-31']]){
    const now=new Date(start+'T23:59:00'),h=horizon(day(0,now))
    assert.equal(h.start[10],day(1,new Date(end+'T12:00:00')))
    for(let n=-2;n<=370;n++){
     const date=day(n,now),expected=n<=0?0:n===1?1:n<=8?2:n<=30?8:date<=end?9:10
     assert.deepEqual(show({...card,date},now),[expected])
    }
    for(const i of h.ids)assert.equal(h.group(h.start[i]),i)
   }
  }
 }finally{if(before==null)delete process.env.TZ;else process.env.TZ=before}
})
test('per-window deduplication, snoozes, waiting, follow-ups and assessments',()=>{
 const now=new Date('2026-12-23T08:00:00'),date=day(20,now),next=day(15,now)
 for(const kind of [0,4,5]){
  const t={...card,kind,date,next}
  assert.deepEqual(show(t,now),[8])
  assert.deepEqual(show({...t,snooze:day(31,now)},now),[9])
  assert.deepEqual(show({...t,date:day(370,now)},now),[8,10])
  assert.deepEqual(show({...t,next:day(0,now)},now),[0,8])
  assert.deepEqual(show({...t,status:'dismissed'},now),[])
 }
 assert.deepEqual(show({...card,kind:3,date,next},now),[3,8])
 assert.deepEqual(show({...card,kind:6,date,next},now),[6])
 assert.deepEqual(show(card,now),[0])
 const h=horizon(day(0,now))
 assert.equal(h.inGroup({date,next},8),next)
 assert.equal(h.inGroup({date,next:day(0,now)},8),date)
})
test('long-term completion stays today, dismiss hides all copies, no new wire view codes',()=>{
 const now=new Date('2026-12-23T12:00:00')
 const t={...card,kind:3,date:day(55,now),status:'done',completedDay:day(0,now),completedViews:[3]}
 assert.deepEqual(views(t,now),[7,3])
 assert.deepEqual(show(t,now),[7,3,9])
 assert.deepEqual(show(t,new Date('2026-12-24T12:00:00')),[7,3])
 const state={}
 move(state,[t],t,()=>{})
 assert.deepEqual(visible(t,null,new Map(state.doneOnly),now),[7])
 assert.deepEqual(t.completedViews,[3])
})
