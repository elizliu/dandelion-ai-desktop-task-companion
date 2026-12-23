'use strict'
const {Worker}=require('node:worker_threads')
const {key,windowMs}=require('./local-scan')
const model=require('./model')
function sourceId(t){
 if(t.origin!=='Messages')return null
 if(t.chatKey)return t.id
 const old=/^[0-9a-f]{64}:(?:promise:)?(.+)$/i.exec(t.id)
 return old?key(old[1]):null
}
function choices(raw){
 return [...new Set(String(raw||'').split(',').map(x=>x.trim()).filter(x=>/^[\p{L}][\p{L} .’'-]{0,30}$/u.test(x)))].slice(0,12)
}
const protectedTask=t=>t.manual||t.sharedId||t.status!=='open'||!!t.snooze
function reduce(tasks,events){
 const byId=new Map(),pending=new Map()
 for(const t of tasks){
  const id=sourceId(t)
  if(!id)continue
  byId.set(id,t)
  if(t.chatKey&&!protectedTask(t)&&!t.group&&t.kind===4){
   const other=pending.get(t.chatKey)
   if(!other||other.observed<t.observed)pending.set(t.chatKey,t)
  }
 }
 function apply(id,v){
  tasks=model.apply(tasks,v)
  byId.set(id,tasks[0])
  return tasks[0]
 }
 for(const e of events){
  const old=byId.get(e.id)
  if(e.mine&&e.answer){
   const target=e.parent?byId.get(e.parent):!e.group?pending.get(e.chatKey):null
   if(target&&target.kind===4&&target.chatKey===e.chatKey&&!protectedTask(target)&&
     e.time>=target.observed&&e.row>target.sourceRow&&
     (e.parent||(!target.group&&e.previous===target.sourceRow&&e.time-target.observed<=6*3600000))&&
     (e.parent||e.answer==='availability'&&target.summary==='Confirm availability'||
      e.answer==='done'&&target.summary==='Send requested item'||
      e.answer==='promise'&&target.summary==='Send requested item'&&/^Follow through · (send|share|email)$/.test(e.summary))){
    apply(target.id,{...target,status:'done'})
    if(pending.get(e.chatKey)?.id===target.id)pending.delete(e.chatKey)
   }
  }
  if(old&&(!old.chatKey||protectedTask(old)))continue
  if(!e.summary){
   if(old){apply(e.id,{...old,status:'dismissed'});if(pending.get(e.chatKey)?.id===e.id)pending.delete(e.chatKey)}
   continue
  }
  if(old?.summary===e.summary&&!old.reviewSource)continue
  const stamp=new Date(e.time).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
  const origin=(e.group?'Group ':'Chat ')+e.chatKey.slice(0,5).toUpperCase()
  const t=apply(e.id,{id:e.id,rev:old?.rev,origin:'Messages',chatKey:e.chatKey,group:e.group,sourceRow:e.row,
   observed:e.time,summary:e.summary,kind:e.mine?0:4,status:'open',date:'',
   title:e.summary+' · '+origin+' · '+stamp})
  if(!e.mine&&!e.group)pending.set(e.chatKey,t)
 }
 return tasks
}
function watch(s,file,save,update){
 let running=null,count=0,unreadable=0,failed=false
 function state(){
  const w=s.allMessages||{}
  return {mode:w.mode||'off',names:(w.names||[]).join(', '),excluded:w.excluded||[],last:w.checkpoint?.last,
   running:!!running,failed,count:running?count:w.count||0,unreadable:running?unreadable:w.unreadable||0,gap:w.gap}
 }
 function stop(){
  if(running){const w=running;running=null;void w.terminate()}
 }
 function start(){
  const w=s.allMessages
  if(running||w?.mode!=='on')return
  failed=false;count=unreadable=0
  const now=Date.now()
  // Track only active suggestions, never an index of the conversation history.
  const unseen=new Set(s.tasks.filter(t=>t.chatKey&&!protectedTask(t)&&t.observed>=now-windowMs&&!w.excluded.includes(t.chatKey)).map(t=>t.id))
  if(w.checkpoint?.last&&now-w.checkpoint.last>windowMs)w.gap=true
  let worker
  function fail(){
   if(running!==worker)return
   failed=true;stop();update()
  }
  try{
   worker=new Worker(require.resolve('./local-scan'),{workerData:{file,names:w.names,excluded:w.excluded,now,checkpoint:w.checkpoint}})
   running=worker
  }catch{failed=true;update();return}
  worker.on('error',fail)
  worker.on('exit',()=>{if(worker===running)fail()})
  worker.on('message',r=>{
   if(worker!==running)return
   if(r.failed){fail();return}
   const previous=s.tasks,backup={...w}
   try{
    count+=r.count;unreadable+=r.unreadable
    for(const event of r.events)unseen.delete(event.id)
    s.tasks=reduce(s.tasks,r.events)
    if(r.done&&r.full&&unseen.size){
     // A missing or unreadable source is not evidence of completion.
     for(const t of s.tasks)if(unseen.has(t.id)&&!t.reviewSource&&!protectedTask(t)){
      s.tasks=model.apply(s.tasks,{...t,reviewSource:true})
     }
    }
    if(r.done)Object.assign(w,{checkpoint:r.checkpoint,count,unreadable})
    if(r.done||previous!==s.tasks)save()
   }catch{
    s.tasks=previous;Object.assign(w,backup);w.checkpoint=backup.checkpoint;fail();return
   }
   if(r.done){running=null;update()}
   else{if(count%512===0)update();worker.postMessage('next')}
  })
  update()
 }
 function control(action,value){
  const old=s.allMessages
  let next=old?structuredClone(old):{names:[],excluded:[]}
  if(action==='enable')next={...next,names:choices(value),mode:'on',checkpoint:null,gap:false}
  else if(action==='off')next=undefined
  else if(!old)return
  else if(action==='pause')next.mode='paused'
  else if(action==='resume')next.mode='on'
  else if(action==='refresh'){next.checkpoint=null;next.gap=false}
  else if(action==='exclude'&&s.tasks.some(t=>t.origin==='Messages'&&t.chatKey===value)&&value){
   next.excluded=[...new Set([...next.excluded,value])]
  }else if(action==='include'){
   next.excluded=next.excluded.filter(x=>x!==value);next.checkpoint=null
  }else return
  stop();failed=false;s.allMessages=next
  try{save()}catch(e){s.allMessages=old;throw e}
  update();start()
 }
 return {start,stop,state,control}
}
module.exports={watch,reduce,choices,sourceId}
