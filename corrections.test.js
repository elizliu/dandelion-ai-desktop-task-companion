const test=require('node:test'),assert=require('node:assert/strict')
const c=require('./corrections'),m=require('./model'),fs=require('node:fs'),path=require('node:path')
const stamp='2024-03-11T15:23:57.444Z'
const task={id:'essay',title:'Fictional essay',note:'Keep this',date:'2024-03-18',next:'2024-03-04',snooze:'2024-03-16',updated:stamp,kind:3,rev:1,completedDay:'2024-03-11',completedAt:stamp,status:'done'}
const ref=(t,day)=>({...t,previous:m.completed(t),day})
const fixture=()=>{
 const old={tasks:Array.from({length:12},(_,i)=>({...task,id:'item-'+i}))}
 const s={tasks:[task,...old.tasks.map(x=>({...x,cloud:false}))],restored:true,dot:{pending:[1],base:[]}}
 return {old,s}
}
test('exact import removal, repeat rejection, archived restart, reversible recovery and source preservation',()=>{
 const {old,s}=fixture(),before=structuredClone(s),source=structuredClone(old)
 const plan=c.review(s,old)
 assert.equal(plan.count,12)
 c.apply(s,old,plan,()=>{})
 assert.deepEqual(s.tasks,[task]);assert.deepEqual(s.dot,before.dot)
 assert.throws(()=>c.apply(s,old,plan,()=>{}))
 const restarted=JSON.parse(JSON.stringify(s))
 c.apply(restarted,null,c.review(restarted),()=>{})
 assert.deepEqual(restarted,before);assert.deepEqual(old,source)
})
test('protect changed, shared, linked and unrelated tasks and reject ambiguous IDs and stale reviews',()=>{
 const {s,old}=fixture(),plan=c.review(s,old)
 s.tasks[1].title='Edited'
 s.tasks[2].sharedId='shared'
 s.tasks[3].cloud=true
 s.notes=[{taskIds:['item-3']}]
 assert.throws(()=>c.apply(s,old,plan,()=>{}))
 const safe=c.review(s,old),before=structuredClone(s)
 assert.equal(safe.count,8)
 assert.throws(()=>c.apply(s,old,safe,()=>{throw Error('Disk')}))
 assert.deepEqual(s,before)
 c.apply(s,old,safe,()=>{})
 assert.deepEqual(s.tasks,before.tasks.slice(0,5))
 const ambiguous=fixture()
 ambiguous.s.tasks.unshift({...ambiguous.s.tasks[1]})
 assert(!c.review(ambiguous.s,ambiguous.old))
})
test('local calendar dates preserve local time across DST and year boundaries',()=>{
 for(const day of ['2024-03-09','2024-11-04','2023-12-31','2024-02-29']){
  const result=c.completion([task],null,ref(task,day))
  const date=new Date(result.completedAt)
  assert.equal(m.day(0,date),day)
  assert.equal(date.getHours(),new Date(stamp).getHours())
  assert.equal(date.getMilliseconds(),444)
  assert.deepEqual(result,{...task,completedDay:day,completedAt:result.completedAt})
  assert.deepEqual(m.views(result),[7,3])
 }
 const dated={...task,completedAt:undefined,completedDay:undefined,completedOnAssessmentDate:true}
 assert.equal(c.completion([dated],null,ref(dated,'2024-02-28')).completedAt,undefined)
 for(const day of ['2024-02-30','2023-02-29','2100-01-01',''])assert.throws(()=>c.completion([task],null,ref(task,day)))
 assert.throws(()=>c.completion([{...task,status:'open'}],null,ref(task,'2024-02-28')))
 assert.throws(()=>c.completion([{...task,rev:2}],null,ref(task,'2024-02-28')))
 assert.equal(c.completion([task],null,ref(task,task.completedDay)),null)
})
test('offline correction → restart → exact date-only CAS → conflict review rejects stale discard and never posts',async t=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'day-edit-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const io=require('./bridge').files(dir),store=crypto.randomUUID()
 const current={...task,manual:true,sourceRevision:'a'.repeat(64)}
 function write(sequence,tasks,receipts=[]){
  io.write('snapshot',{version:1,sequence,store,updated:new Date().toISOString(),tasks,debriefs:[]})
  io.write('ack',{version:1,sequence,store,receipts})
 }
 write(1,[current])
 let s={tasks:[]},saved
 const open=()=>require('./connection')(s,()=>saved=JSON.stringify(s),()=>{},{},dir)
 let app=open()
 await app.action('testBridge');await app.action('connectBridge')
 const record=app.records()[0]
 const change=c.completion([record],store,{...ref(record,'2024-03-09'),store})
 fs.renameSync(path.join(dir,'ack.json'),path.join(dir,'offline'))
 app.edit(change);await app.action('refresh')
 assert.equal(app.snapshot().pending,1)
 s=JSON.parse(saved);app=open()
 assert.equal(app.records()[0].completedDay,'2024-03-09')
 write(2,[current]);await app.action('refresh')
 const op=io.read('outbox').operations[0]
 assert.equal(op.base.sourceRevision,current.sourceRevision)
 assert.equal(op.record.completedDay,change.completedDay)
 assert.equal(op.record.completedAt,change.completedAt)
 for(const field of ['title','note','date','next','snooze','status'])assert.equal(op.record[field],current[field])
 assert.equal(typeof op.operationId,'string')
 await app.action('refresh')
 assert.deepEqual(io.read('outbox').operations,[op])
 write(3,[{...current,rev:2,sourceRevision:'b'.repeat(64)}],[{operationId:op.operationId,status:'conflict'}])
 await app.action('refresh')
 const conflict=app.snapshot().conflicts[0]
 assert.throws(()=>app.edit(change))
 s.dot.base[0].note='Newer version'
 assert.equal(await app.action('remote',conflict),false)
 assert.equal(app.snapshot().pending,1)
 assert(await app.action('remote',app.snapshot().conflicts[0]))
 assert.equal(app.snapshot().pending,0);assert.deepEqual(io.read('outbox').operations,[])
})

function reordered(){
 const {old,s}=fixture()
 const [copy]=s.tasks.splice(6,1)
 s.tasks.unshift({...copy,status:'dismissed',rev:2,manual:true,updated:'2024-03-12T12:00:00Z'})
 s.tasks.push(s.tasks.splice(3,1)[0])
 return {old,s}
}
test('reordered import archives only 11 exact records; dismissed record and unrelated task survive restart and recovery',()=>{
 const {old,s}=reordered(),before=structuredClone(s),source=structuredClone(old)
 const plan=c.review(s,old)
 assert.equal(plan.count,11)
 let saved
 c.apply(s,old,plan,()=>{saved=JSON.stringify(s)})
 assert.deepEqual(s.tasks,before.tasks.slice(0,2))
 assert.deepEqual(s.importArchive,old.tasks.filter(t=>t.id!=='item-5').map(t=>({...t,cloud:false})))
 assert.deepEqual(s.dot,before.dot)
 const restart=JSON.parse(saved),restore=c.review(restart)
 assert.equal(restore.count,11)
 assert.throws(()=>c.apply(restart,null,restore,()=>{throw Error('Disk')}))
 assert.deepEqual(restart,s)
 c.apply(restart,null,restore,()=>{})
 const sorted=tasks=>tasks.slice().sort((a,b)=>a.id.localeCompare(b.id))
 assert.deepEqual(sorted(restart.tasks),sorted(before.tasks))
 assert.deepEqual(restart.dot,before.dot)
 assert.deepEqual(old,source)
 assert.equal(c.review(restart,old).count,11)
 assert.throws(()=>c.apply(restart,null,restore,()=>{}))
})
test('missing, replaced, duplicate or ambiguous IDs and unverified edits block reordered import',()=>{
 for(const mutate of [
  (s)=>s.restored=false,(s)=>s.restored=1,(s)=>s.tasks.pop(),
  (s)=>s.tasks[0].id='replacement',(s)=>s.tasks.push({...s.tasks[2]}),
  (s)=>s.tasks[3].id=s.tasks[2].id,(s,o)=>o.tasks[0].id=o.tasks[1].id,
  (s)=>s.tasks[0].note='different',(s)=>s.tasks[0].manual=false,
  (s)=>s.tasks[0].rev++,(s)=>s.tasks[0].updated='invalid',(s)=>s.tasks[4].sharedId='linked',
  (s)=>s.tasks[4].cloud=true,(s)=>s.tasks[4].title='edited'
 ]){
  const {s,old}=reordered()
  mutate(s,old)
  assert.equal(c.review(s,old),null)
 }
})
test('recheck source, excluded record, count, digest and links before moving any copies',()=>{
 for(const mutate of [
  (s,o,p)=>p.count--,(s,o,p)=>p.token='bad',(s,o,p)=>p.restore=true,
  (s,o)=>o.tasks[5].updated='2024-03-10T12:00:00Z',
  s=>s.tasks[0].updated='2024-03-13T12:00:00Z',
  s=>s.notes=[{taskIds:['item-0']}],s=>s.doneOnly=[[JSON.stringify(['local',null,'item-1']),stamp]]
 ]){
  const {s,old}=reordered(),plan=c.review(s,old)
  mutate(s,old,plan)
  const before=structuredClone(s)
  let saved=false
  assert.throws(()=>c.apply(s,old,plan,()=>{saved=true}),/Review again/)
  assert(!saved);assert.deepEqual(s,before)
 }
})
test('linked and hidden copies stay local; duplicate archive or restore collisions block restore',()=>{
 const {s,old}=reordered()
 s.notes=[{taskIds:['item-0']}]
 s.doneOnly=[[JSON.stringify(['local',null,'item-1']),stamp]]
 const plan=c.review(s,old)
 assert.equal(plan.count,9)
 c.apply(s,old,plan,()=>{})
 assert(s.tasks.some(t=>t.id==='item-0')&&s.tasks.some(t=>t.id==='item-1'))
 s.tasks.push({...s.importArchive[0]})
 assert.equal(c.review(s),null)
 s.tasks.pop()
 s.importArchive.push({...s.importArchive[0]})
 assert.equal(c.review(s),null)
})
