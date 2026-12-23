const test=require('node:test'),assert=require('node:assert/strict')
const {move,visible,prune}=require('./done-only')
const m=require('./model')
const now=new Date('2026-12-23T12:00:00')
const task={id:'assessment',title:'Synthetic',status:'done',completedDay:'2026-12-23',completedAt:now.toISOString(),date:'2026-12-24',next:'2026-12-23',kind:3,completedViews:[0,1,3],rev:2,updated:now.toISOString()}
const views=(s,t,d=now)=>visible(t,s.dot?.store,new Map(s.doneOnly),d)
test('completed local and shared records move independently, persist, never mutate task or outbox',()=>{
 const shared={...task,cloud:true},records=[task,shared]
 const s={dot:{store:'fixture',pending:[],base:[shared]},tasks:[task]}
 const before=JSON.stringify(s)
 assert.deepEqual(views(s,task),[7,0,1,3])
 move(s,records,task,()=>{})
 assert.deepEqual(views(s,task),[7]);assert.deepEqual(views(s,shared),[7,0,1,3])
 move(s,records,{...shared,store:'fixture'},()=>{})
 move(s,records,{...shared,store:'fixture'},()=>{})
 const restart=JSON.parse(JSON.stringify(s))
 assert.equal(restart.doneOnly.length,2)
 assert.deepEqual(views(restart,{...shared,rev:3,updated:'2026-12-24T00:00:00Z'}),[7])
 assert.deepEqual(views(restart,task,new Date('2026-12-24T12:00:00')),[7])
 assert.equal(m.completed(restart.tasks[0]),task.completedDay)
 assert.deepEqual(views({...restart,dot:{store:'other'}},shared),[7,0,1,3])
 delete s.doneOnly;assert.equal(JSON.stringify(s),before)
})
test('never move an open, dismissed, stale or foreign record and roll back failed saves',()=>{
 const s={dot:{store:'one'}}
 for(const record of [{...task,status:'open'},{...task,status:'dismissed'},{...task,rev:4},{...task,completedAt:'2026-12-23T02:01:00Z'}]){
  assert.throws(()=>move(s,[record],task,()=>{}))
 }
 assert.throws(()=>move(s,[{...task,cloud:true}],{...task,cloud:true,store:'two'},()=>{}))
 assert.throws(()=>move(s,[task],task,()=>{throw Error('disk')}))
 assert.deepEqual(views(s,task),[7,0,1,3])
})
test('same-day re-completion is independent, including legacy date-only assessments after observed reopen',()=>{
 const s={}
 move(s,[task],task,()=>{})
 assert.deepEqual(views(s,{...task,completedAt:'2026-12-23T23:59:59.000Z'}),[7,0,1,3])
 const legacy={...task,completedAt:undefined,completedDay:undefined,completedOnAssessmentDate:true,date:'2026-12-23'}
 move(s,[legacy],legacy,()=>{})
 assert.deepEqual(views(s,legacy),[7])
 const open={...legacy,status:'open'}
 s.doneOnly=prune(s.doneOnly,[open])
 assert.deepEqual(views(s,open),[3,0])
 assert.deepEqual(views(s,legacy),[7,0,1,3])
 assert.deepEqual(views(s,legacy,new Date('2026-12-24T12:00:00')),[7,3])
})
