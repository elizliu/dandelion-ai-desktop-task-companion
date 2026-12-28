const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),{randomUUID}=require('node:crypto'),path=require('node:path')
const {files}=require('./bridge'),{views}=require('./model')
test('delete via shared queue, stable retry and tombstone retained after verified receipt',async t=>{
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'deletion-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const io=files(dir),store=randomUUID(),task={id:'task-1',title:'Synthetic item',status:'open',kind:3,rev:1,manual:true,sourceRevision:'a'.repeat(64),updated:new Date().toISOString()}
 function pair(sequence,tasks,receipts=[]){
  io.write('snapshot',{version:1,store,sequence,updated:new Date().toISOString(),tasks,debriefs:[]});io.write('ack',{sequence,version:1,store,receipts})
 }
 pair(1,[task])
 const dot=require('./connection')({tasks:[]},()=>{},()=>{},{},dir)
 await dot.action('testBridge');await dot.action('connectBridge')
 const old=dot.records()[0];dot.edit({...old,status:'dismissed'});await dot.action('refresh')
 const [op]=io.read('outbox').operations
 assert.equal(op.record.status,'dismissed');assert.equal(op.base.sourceRevision,task.sourceRevision)
 assert.deepEqual(views(dot.records()[0]),[])
 await dot.action('refresh');assert.deepEqual(io.read('outbox').operations,[op])
 const closed={...op.record,rev:2,sourceRevision:'b'.repeat(64)}
 pair(2,[closed],[{operationId:op.operationId,status:'applied',rev:2}]);await dot.action('refresh')
 assert.equal(dot.snapshot().pending,0)
 pair(3,[closed]);await dot.action('refresh')
 assert.throws(()=>dot.edit({...old,title:'Out of date'}))
 assert.deepEqual(views(dot.records()[0]),[])
})
