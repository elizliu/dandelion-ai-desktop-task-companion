'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const m=require('./model'),{advance,press,notificationAction}=require('./snooze')
const task={id:'sample',title:'Example',status:'open',kind:0,rev:1,updated:new Date().toISOString()}
const now=new Date('2026-12-23T23:55:00')
test('today, overdue, expired snooze, next action and future due use the effective date',()=>{
 for(const [fields,expected] of [
  [{},'2026-12-24'],[{date:'2026-12-20'},'2026-12-24'],
  [{date:'2026-12-30',snooze:'2026-12-22'},'2026-12-24'],
  [{date:'2026-12-30'},'2026-12-31'],[{next:'2026-12-31'},'2027-01-01'],
  [{date:'2026-12-30',next:'2026-12-26'},'2026-12-27'],
  [{date:'2026-12-26',next:'2026-12-30'},'2026-12-27'],
  [{date:'2026-12-20',next:'2026-12-30'},'2026-12-24'],
  [{snooze:'2026-12-26',date:'2026-12-30'},'2026-12-27']]){
  const original={...task,...fields}
  assert.deepEqual(advance(original,now),{...original,manual:true,snooze:expected})
 }
})
test('local midnight, spring and autumn clock changes, leap day and year rollover',()=>{
 const prior=process.env.TZ
 try{
  for(const zone of ['America/New_York','Europe/London','Asia/Tokyo','Pacific/Honolulu']){
   process.env.TZ=zone
   for(const [start,end] of [['2026-03-08','2026-03-09'],['2026-11-01','2026-11-02'],['2026-03-29','2026-03-30'],['2026-10-25','2026-10-26'],['2028-02-28','2028-02-29'],['2026-12-31','2027-01-01']]){
    for(const time of ['00:01','23:59'])assert.equal(advance(task,new Date(start+'T'+time)).snooze,end)
   }
  }
 }finally{if(prior==null)delete process.env.TZ;else process.env.TZ=prior}
})
test('Today to Tomorrow to Next 7 Days, completion and reopening',()=>{
 let rows=[{...task,date:m.day(-2)}]
 const save=t=>{rows=m.apply(rows,t)}
 assert.deepEqual(m.views(rows[0]),[0])
 for(const bucket of [1,2,2]){
  press(rows,task,save)
  assert.deepEqual(m.views(rows[0]),[bucket])
 }
 save({...rows[0],status:'done'})
 assert.throws(()=>press(rows,task,save))
 save({...rows[0],status:'open'})
 assert.equal(rows[0].snooze,m.day(3))
 press(rows,task,save)
 assert.equal(rows[0].snooze,m.day(4))
 assert.equal(rows[0].date,m.day(-2))
})
test('native action advances existing snooze, stale delivery and unavailable items require review',()=>{
 let reviewed=0,rows=[{...task,snooze:m.day(2)}]
 const save=t=>{rows=m.apply(rows,t)}
 const action=(i,t)=>notificationAction(i,t,rows,save,()=>reviewed++)
 const before=rows[0]
 action(1,before);assert.equal(rows[0].snooze,m.day(3))
 action(1,before);assert.equal(reviewed,1)
 action(1,rows[0]);assert.equal(rows[0].snooze,m.day(4))
 action(0,rows[0]);assert.equal(rows[0].status,'done')
 for(const fields of [{kind:6},{status:'dismissed'},{status:'done'}]){
  rows=[{...task,...fields}]
  action(1,rows[0]);assert.throws(()=>press(rows,task,save))
  assert.deepEqual(rows,[{...task,...fields}])
 }
 assert.equal(reviewed,4)
 assert.throws(()=>press([task],{...task,cloud:true},save))
})
test('pending increments survive delayed receipt, restart and concurrent edits without rebasing a conflict',async t=>{
 const fs=require('node:fs'),dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'snooze-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const io=require('./bridge').files(dir),store=crypto.randomUUID()
 function publish(sequence,record,receipts=[]){
  const header={version:1,store,sequence}
  io.write('snapshot',{...header,updated:new Date().toISOString(),tasks:[record],debriefs:[]})
  io.write('ack',{...header,receipts})
 }
 const first={...task,date:m.day(-1),next:m.day()}
 publish(1,first)
 let state={tasks:[]},saved
 const open=()=>require('./connection')(state,()=>saved=JSON.stringify(state),()=>{},{},dir)
 let dot=open()
 await dot.action('testBridge');await dot.action('connectBridge')
 const ref=dot.records()[0],tap=()=>press(dot.records(),ref,dot.edit)
 tap();await dot.action('refresh')
 const frozen=io.read('outbox').operations[0]
 assert.equal(frozen.record.snooze,m.day(1))
 dot.edit({...dot.records()[0],title:'Concurrent local title'})
 tap();tap();await dot.action('refresh')
 state=JSON.parse(saved);dot=open();await dot.action('refresh')
 assert.deepEqual(io.read('outbox').operations,[frozen])
 assert.equal(dot.records()[0].snooze,m.day(3))
 publish(2,{...frozen.record,rev:2},[{operationId:frozen.operationId,status:'applied',rev:2}])
 await dot.action('refresh')
 const queued=io.read('outbox').operations[0]
 assert.equal(queued.base.rev,2);assert.notEqual(queued.operationId,frozen.operationId)
 assert.equal(queued.record.snooze,m.day(3));assert.equal(queued.record.title,'Concurrent local title')
 assert.equal(queued.record.date,first.date);assert.equal(queued.record.next,first.next)
 publish(3,{...frozen.record,rev:3,snooze:m.day(7)},[{operationId:queued.operationId,status:'conflict'}])
 await dot.action('refresh')
 assert.equal(dot.snapshot().conflicts.length,1)
 assert.equal(dot.records()[0].snooze,m.day(7))
 assert.equal(state.dot.pending[0].local.snooze,m.day(3))
 assert.throws(tap)
 assert.equal(io.read('outbox').operations.length,0)
})
