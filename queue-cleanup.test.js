'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const bridge=require('./bridge'),{clean}=require('./queue-cleanup')
const {randomUUID}=require('node:crypto')
function setup(t){
 const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'empty-edits-'))
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}))
 const io=bridge.files(dir),store=randomUUID(),updated=new Date().toISOString()
 const tasks=['a','b','c'].map(id=>({id,status:'open',manual:true,title:'Example',kind:0,snooze:'2026-12-24',updated,rev:7,sourceRevision:id.repeat(64)}))
 const base={version:1,store,sequence:9}
 io.write('snapshot',{...base,tasks,updated,debriefs:[]});io.write('ack',{...base,receipts:[]})
 const d={store,mode:'bridge',enabled:true,base:[],pending:[],sequence:0,conflicts:[]}
 const state={started:true,tasks:[],dot:d}
 bridge.sync(io,d,()=>{})
 for(const task of tasks){
  const {sourceRevision,...local}=task
  local.rev++;local.links=[];local.note='';local.updated=new Date(Date.now()+1000).toISOString()
  if(task.id==='c')local.snooze='2026-12-25'
  d.pending.push({key:randomUUID(),local,base:structuredClone(task)})
 }
 bridge.sync(io,d,()=>{})
 const run=(save=()=>{})=>clean(state,dir,save)
 return {dir,d,io,run,state}
}
test('two existing empty snoozes retired durably, real operation and remote files unchanged',t=>{
 const {d,io,run,dir}=setup(t)
 const remote=[io.read('snapshot'),io.read('ack')],real=structuredClone(d.published.c)
 assert.equal(d.published.a.base.snooze,d.published.a.record.snooze)
 let saved
 assert(run(()=>saved=JSON.stringify(d)))
 assert.deepEqual(io.read('outbox').operations,[real])
 const restarted=JSON.parse(saved)
 bridge.sync(io,restarted,()=>{})
 assert.deepEqual(restarted.pending.map(x=>x.local.id),['c'])
 assert.deepEqual([io.read('snapshot'),io.read('ack')],remote)
 assert.deepEqual(io.read('outbox').operations,[real])
 assert(!clean({started:true,dot:restarted},dir,()=>assert.fail()))
})
test('frozen empty predecessor releases newer cumulative edit unchanged; no rebase',t=>{
 const {d,io,run}=setup(t)
 const newer=d.pending[0]
 newer.key=randomUUID();newer.local.snooze='2026-12-28';newer.local.rev+=4
 const copy=structuredClone(newer)
 assert(run());assert.deepEqual(d.pending[0],copy)
 bridge.sync(io,d,()=>{})
 assert.equal(d.published.a.operationId,copy.key)
 assert.equal(d.published.a.record.snooze,'2026-12-28')
 assert.deepEqual(d.published.a.base,copy.base)
 assert.equal(io.read('outbox').operations.length,2)
})
test('changed fields, uncertain base, conflict, held, runner lock, receipt or disconnected outbox prevent removal',t=>{
 for(const mutate of [
  ({d})=>d.pending[0].local.next='2026-12-30',
  ({d})=>d.pending[0].base.rev++,
  ({d})=>d.pending[0].base.sourceRevision='e'.repeat(64),
  ({d})=>d.pending[0].local.urgent=true,
  ({d})=>d.pending[0].local.links=['https://example.org'],
  ({d})=>d.pending[0].local.completedViews=[0],
  ({d})=>d.held.push('a'),
  ({d})=>d.conflicts.push('a'),
  ({d})=>d.enabled=false,
  ({dir})=>fs.mkdirSync(dir+'/.site-sync.lock'),
  ({io})=>io.write('outbox',{...io.read('outbox'),active:false}),
  ({io})=>io.write('outbox',{...io.read('outbox'),operations:[]}),
  ({io,d})=>{
   io.write('ack',{...io.read('ack'),receipts:[{operationId:d.published.a.operationId,status:'conflict'}]})
   d.hash=bridge.inspect(io).hash
  },
  ({io,d})=>{
   d.published.a.base={...d.published.a.base,sourceRevision:'e'.repeat(64)}
   bridge.publish(io,d,true)
  }
 ]){
  const sample=setup(t),{d,run,io}=sample
  d.conflicts.push('b');mutate(sample)
  const before=structuredClone(d),box=io.read('outbox')
  assert.equal(run(()=>assert.fail()),false)
  assert.deepEqual(d,before);assert.deepEqual(io.read('outbox'),box)
 }
})
test('failed profile commit rolls back; restart repairs interruption before outbox publish',t=>{
 const {d,io,run}=setup(t)
 const before=structuredClone(d),box=io.read('outbox')
 assert.throws(()=>run(()=>{throw Error('disk')}))
 assert.deepEqual(d,before);assert.deepEqual(io.read('outbox'),box)
 let persisted
 assert(run(()=>persisted=structuredClone(d)))
 io.write('outbox',box)
 bridge.sync(io,persisted,()=>{})
 assert.deepEqual(io.read('outbox').operations,[before.published.c])
})
