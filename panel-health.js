'use strict'
// Bounded, local-only diagnostics. Never record task content, keys, URLs,
// window coordinates, raw events, stack traces or user identifiers.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const kinds=new Set(['open','restore-before','restore-after','close','periodic','pong','timeout','unresponsive','responsive','renderer-exited','renderer-loaded'])
const bits=['visible','focused','focusable','crashed','opened','mainVisible','dialogOpen','pressing','deferred','dragging','rendererVisible']
const counts=['rows','nav','wheel','pointer','click','lagMs']
const limit=80,ttl=48*60*60*1000
function clean(raw,now=Date.now()){
 if(!raw||!kinds.has(raw.kind)||!Number.isFinite(raw.at)||raw.at>now+1000||raw.at<now-ttl)return null
 const safe={at:Math.round(raw.at),kind:raw.kind}
 for(const k of bits)if(typeof raw[k]==='boolean')safe[k]=raw[k]
 for(const k of counts)if(Number.isFinite(raw[k]))safe[k]=Math.min(100000,Math.max(0,Math.round(raw[k])))
 return safe
}
function create(dir,clock=Date.now){
 const file=path.join(dir,'panel-health.json')
 let entries=[]
 try{
  const st=fs.lstatSync(file)
  if(!st.isFile()||st.uid!==process.getuid()||st.size>128*1024)throw Error('unsafe health file')
  entries=JSON.parse(fs.readFileSync(file,'utf8')).map(x=>clean(x,clock())).filter(Boolean).slice(-limit)
 }catch{}
 function record(kind,data={}){
  try{
   const e=clean({...data,kind,at:clock()},clock());if(!e)return
   entries=[...entries.filter(x=>x.at>=clock()-ttl),e].slice(-limit)
   if(fs.existsSync(file)){const st=fs.lstatSync(file);if(!st.isFile()||st.uid!==process.getuid())return}
   const temp=file+'.'+crypto.randomUUID()+'.tmp'
   try{fs.writeFileSync(temp,JSON.stringify(entries),{mode:0o600,flag:'wx'});fs.renameSync(temp,file)}
   finally{try{fs.unlinkSync(temp)}catch{}}
  }catch{} // never block the task pane or alter app behavior because logging failed
 }
 return {record,read:()=>entries.map(x=>({...x}))}
}
module.exports={create,clean,limit,ttl}
