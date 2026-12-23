'use strict'
const fs=require('node:fs'),path=require('node:path')
const {isDeepStrictEqual:eq}=require('node:util')
const bridge=require('./bridge')
const {validate,fields}=require('./store')
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
function semantics(t){
 const copy={...t}
 delete copy.updated;delete copy.rev;delete copy.sourceRevision
 for(const k of ['note','url','date','next','snooze','completedDay'])if(copy[k]==='')delete copy[k]
 if(Array.isArray(copy.links)&&!copy.links.length)delete copy.links
 return copy
}
function duplicate(op){
 const {base,record}=op
 if(!base||base.type||base.status!=='open'||base.manual!==true||base.urgent||
    !/^[a-f0-9]{64}$/i.test(base.sourceRevision||'')||!uuid(op.operationId)||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(base.id)||!Object.keys(record).every(k=>fields.includes(k)))return false
 validate({...record,rev:1})
 return eq(semantics(record),semantics(base))
}
function plan(d,io){
 const info=bridge.inspect(io,d)
 if(info.sequence!==d.sequence||info.hash!==d.hash||info.last!==d.last||
    !eq([...info.records.values()],d.base))return []
 const ops=Object.values(d.published)
 if(!eq(io.read('outbox'),{version:1,active:true,store:d.store,sequence:d.sequence,operations:ops}))return []
 const pending=new Map(d.pending.map(e=>[e.local.id,e]))
 const keys=new Set(d.pending.map(e=>e.key))
 if(pending.size!==d.pending.length||keys.size!==pending.size||
    new Set(ops.map(o=>o.operationId)).size!==ops.length)return []
 const result=[]
 for(const op of ops){
  const id=op.record.id,e=pending.get(id)
  if(!e||d.published[id]!==op||!uuid(e.key))return []
  if(!duplicate(op)||!eq(op.base,info.records.get(id))||d.held.includes(id)||d.conflicts.includes(id)||
     info.receipts.has(op.operationId)||info.receipts.has(e.key))continue
  // After a receipt the app anchors the next draft to the sent record + numeric rev.
  // The immutable published base must still match the full current source revision.
  if(e.base?.rev!==op.base.rev||('sourceRevision' in e.base&&e.base.sourceRevision!==op.base.sourceRevision)||
     !eq(semantics(e.base),semantics(op.base)))continue
  validate(e.local)
  if('sourceRevision' in e.local||!Object.keys(e.local).every(k=>k==='rev'||fields.includes(k)))continue
  const sameKey=e.key===op.operationId
  if(sameKey?!eq(semantics(e.local),semantics(op.record)):keys.has(op.operationId))continue
  result.push({id,sameKey})
 }
 return result
}
function clean(state,dir,save){
 const d=state.dot
 if(!state.started||!d?.enabled||d.mode!=='bridge'||d.secret||!d.pending?.length||
    !Object.values(d.published||{}).some(duplicate))return false
 const io=bridge.files(dir)
 // Validate owner and directory permissions before touching the runner's exclusion lock.
 io.read('outbox')
 const lock=path.join(dir,'.site-sync.lock')
 try{fs.mkdirSync(lock,{mode:0o700})}catch(e){if(e.code==='EEXIST')return false;throw e}
 try{
  const removals=plan(d,io)
  if(!removals.length)return false
  const published={...d.published},drop=new Set()
  for(const {id,sameKey} of removals){
   delete published[id]
   // A different key is a later edit. Leave its exact payload, key and base for normal CAS.
   if(sameKey)drop.add(id)
  }
  const before={pending:d.pending,published:d.published}
  d.pending=d.pending.filter(e=>!drop.has(e.local.id))
  d.published=published
  // As in bridge.sync, the profile commits first. A failed publication is repaired
  // from that durable intent by the next normal refresh, including after restart.
  try{save()}catch(error){Object.assign(d,before);throw error}
  bridge.publish(io,d,true)
  return true
 }finally{fs.rmdirSync(lock)}
}
module.exports={clean}
