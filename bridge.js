'use strict'
const fs=require('node:fs'),path=require('node:path')
const {randomUUID,createHash}=require('node:crypto')
const {isDeepStrictEqual:eq}=require('node:util')
const {validate,project,fields}=require('./store')
const {valid}=require('./debrief')
const {reconcile}=require('./sync')
const max=8*1024*1024
function guard(ok){if(!ok)throw Error('Invalid bridge')}
function shape(obj,keys){guard(obj&&Object.keys(obj).sort().join(' ')===keys.split(' ').sort().join(' '))}
function privatePath(stat,dir=false){
 guard(stat.uid===process.getuid()&&(dir?stat.isDirectory():stat.isFile()&&stat.nlink===1)&&(stat.mode&0o777)===(dir?0o700:0o600))
}
function files(dir){
 function locate(name){
  guard(['snapshot','ack','outbox'].includes(name))
  privatePath(fs.lstatSync(dir),true)
  return path.join(dir,name+'.json')
 }
 function read(name){
  const file=locate(name)
  privatePath(fs.lstatSync(file))
  const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
  try{
   const stat=fs.fstatSync(fd);privatePath(stat);guard(stat.size<=max)
   return JSON.parse(fs.readFileSync(fd,'utf8'))
  }finally{fs.closeSync(fd)}
 }
 function write(name,data){
  const file=locate(name),tmp=path.join(dir,'.'+randomUUID())
  try{privatePath(fs.lstatSync(file))}catch(e){if(e.code!=='ENOENT')throw e}
  const raw=JSON.stringify(data);guard(Buffer.byteLength(raw)<=max)
  const fd=fs.openSync(tmp,'wx',0o600)
  try{
   try{fs.writeFileSync(fd,raw);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
   fs.renameSync(tmp,file)
   const parent=fs.openSync(dir,fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW)
   try{fs.fsyncSync(parent)}finally{fs.closeSync(parent)}
  }catch(e){try{fs.unlinkSync(tmp)}catch{}throw e}
 }
 return {read,write}
}
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s)
const source=s=>s===undefined||typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s)
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s
function inspect(io,d){
 const ack=io.read('ack'),s=io.read('snapshot')
 shape(s,'version store sequence updated tasks debriefs');shape(ack,'version store sequence receipts')
 guard(s.version===1&&ack.version===1&&uuid(s.store)&&ack.store===s.store&&s.sequence===ack.sequence&&Number.isSafeInteger(s.sequence)&&s.sequence>0)
 guard(iso(s.updated)&&Date.parse(s.updated)<=Date.now()+300000)
 guard(Array.isArray(s.tasks)&&s.tasks.length<=5000&&Array.isArray(s.debriefs)&&s.debriefs.length<=1000&&Array.isArray(ack.receipts))
 const hash=createHash('sha256').update(JSON.stringify([s,ack])).digest('hex')
 const records=new Map(),receipts=new Map()
 for(const t of s.tasks){
  validate(t);guard(Object.keys(t).every(k=>fields.includes(k)||k==='rev'||k==='sourceRevision')&&iso(t.updated)&&source(t.sourceRevision))
  for(const link of [t.url,...(t.links||[])].filter(Boolean)){
   const url=new URL(link);guard(url.protocol==='https:'&&!url.username&&!url.password)
  }
  guard(!records.has(t.id));records.set(t.id,t)
 }
 for(const n of s.debriefs){const {sourceRevision,...note}=n;guard(source(sourceRevision));valid(note);guard(!records.has(n.id)&&iso(n.updated)&&(n.taskIds||[]).every(id=>records.has(id)&&!records.get(id).type));records.set(n.id,n)}
 for(const r of ack.receipts){
  shape(r,r.status==='applied'?'operationId status rev':'operationId status')
  guard(uuid(r.operationId)&&!receipts.has(r.operationId)&&(r.status==='conflict'||r.status==='applied'&&Number.isSafeInteger(r.rev)&&r.rev>0))
  receipts.set(r.operationId,r)
 }
 if(d){
  guard(d.store===s.store&&d.mode==='bridge'&&s.sequence>=d.sequence&&(s.sequence!==d.sequence||d.hash===hash))
  guard(!d.last||s.updated>=d.last)
  for(const old of d.base){
   const next=records.get(old.id)
   guard(next&&next.rev>=old.rev&&(next.rev!==old.rev||eq(old,next)))
   guard(!old.sourceRevision||next.sourceRevision)
   guard(old.status!=='deleted'||next.status==='deleted')
   guard(old.status!=='dismissed'||next.status==='dismissed')
   if(old.type!=='debrief'&&(old.status!=='open'||old.snooze||old.manual)&&!next.manual){
    guard(next.status===old.status&&next.snooze===old.snooze&&!old.manual)
   }
  }
 }
 return {store:s.store,sequence:s.sequence,last:s.updated,records,receipts,hash}
}
function publish(io,d,active){
 const operations=active?Object.values(d.published||{}):[]
 const outgoing={version:1,store:d.store,sequence:d.sequence,active,operations}
 try{
  const existing=io.read('outbox')
  guard(existing.store===d.store&&existing.sequence<=d.sequence)
  if(eq(existing,outgoing))return
 }catch(e){if(e.code!=='ENOENT')throw e}
 io.write('outbox',outgoing)
}
function sync(io,d,save){
 const {records,receipts,sequence,last,hash}=inspect(io,d)
 const next=structuredClone(d)
 next.published??={}
 const pending=[],held=[],conflicts=new Set(d.conflicts)
 for(const entry of next.pending){
  const id=entry.local.id,current=records.get(id),sent=next.published[id]
  if(sent){
   const receipt=receipts.get(sent.operationId)
   if(!receipt){
    // Keep retry identity, but do not cover a newer closure with a stale local draft.
    if(current&&current.rev!==(sent.base?.rev||0)&&
      (current.status!=='open'||current.snooze||current.type==='debrief'))held.push(id)
    pending.push(entry);continue
   }
   delete next.published[id]
   if(receipt.status==='conflict')conflicts.add(id)
   else{
    guard(current&&current.rev>=receipt.rev&&receipt.rev>(sent.base?.rev||0))
    if(entry.key===sent.operationId)continue
    // A newer local edit waits behind the immutable operation.
    entry.base={...sent.record,rev:receipt.rev}
   }
  }
  pending.push(entry)
  if(conflicts.has(id))continue
  const local=project(entry.local)
  const result=entry.base?reconcile(entry.base,local,current):current?{conflicts:['id']}:{merged:local}
  if(result.conflicts){conflicts.add(id);continue}
  const record={...project(result.merged),updated:local.updated}
  if(record.type==='debrief')valid({...record,rev:1})
  else{validate({...record,rev:1});guard(record.manual===true)}
  next.published[id]={operationId:entry.key,base:current||null,record}
 }
 Object.assign(next,{pending,held,conflicts:[...conflicts],base:[...records.values()],sequence,last,hash})
 const old={...d}
 Object.assign(d,next)
 try{save()}catch(e){Object.assign(d,old);throw e}
 // Durable intent precedes publication. A crash replays identical operations.
 publish(io,d,true)
}
module.exports={files,inspect,publish,sync}
