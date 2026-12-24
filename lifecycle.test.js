'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync(require.resolve('./main'),'utf8')
const events=['display-added','display-removed','display-metrics-changed']
async function harness(){
 const screen=new EventEmitter(),powerMonitor=new EventEmitter(),app=new EventEmitter()
 const windows=[],timers=new Set()
 const stats={writes:0,stops:0,placements:0}
 const handlers={}
 let started
 Object.assign(app,{getPath:()=>'/synthetic',setPath(){},getLoginItemSettings:()=>({}),dock:{hide(){}},whenReady:()=>({then:f=>{started=f()}}),
 exit(){assert(app.quitting);assert.equal(screen.listenerCount(events[0]),0);stats.exited=true}})
 screen.getPrimaryDisplay=screen.getDisplayNearestPoint=()=>({workArea:{x:0,y:0,width:1200,height:800}})
 class BrowserWindow extends EventEmitter{
  constructor(){
   super();windows.push(this)
   this.contents=Object.assign(new EventEmitter(),{setWindowOpenHandler(){},isDestroyed:()=>!!this.gone,isLoading:()=>true,send(){}})
  }
  get webContents(){if(this.dead)throw Error('Object has been destroyed');return this.contents}
  isDestroyed(){return !!this.dead}
  setPosition(){if(this.dead||this.gone)throw Error('Object has been destroyed');stats.placements++;this.during?.()}
  setIgnoreMouseEvents(){} setAlwaysOnTop(){} setVisibleOnAllWorkspaces(){} showInactive(){} loadFile(){}
 }
 const fake={
  electron:{app,screen,powerMonitor,BrowserWindow,ipcMain:{handle(){}}},
  fs:{existsSync:()=>false,mkdtempSync:()=>'/synthetic',writeFileSync(){stats.writes++},renameSync(){}},
  './connection':()=>({paired:()=>false,active:()=>false,records:()=>[],notes:()=>[],snapshot:()=>({}),action:async()=>{}}),'./conversations':{list:()=>({view:()=>[]})},
  './watch':{watch:()=>({state:()=>({}),start(){},stop(){stats.stops++}})},
  './smoke':(pet,panel,qa,place)=>Object.assign(handlers,{qa,place})
 }
 vm.runInNewContext(source,{__dirname,require:k=>fake[k]||require(k),
  process:{argv:['qa','--smoke'],setUncaughtExceptionCaptureCallback(){}},
  setInterval:f=>{timers.add(f);return f},clearInterval:f=>timers.delete(f)})
 await started
 return {screen,powerMonitor,app,windows,stats,timers,...handlers}
}
test('late display and resume callbacks cannot touch a destroyed window or renderer',async()=>{
 for(const index of [0,1])for(const field of ['dead','gone']){
  const {windows,screen,powerMonitor,stats,place}=await harness()
  const before={...stats}
  windows[index][field]=true
  for(const event of events)screen.emit(event)
  powerMonitor.emit('resume');place()
  assert.deepEqual(stats,before)
 }
})
test('teardown between position calls stops placement; unrelated errors surface',async()=>{
 const {windows,screen,stats}=await harness()
 assert.equal(stats.placements,2)
 screen.emit(events[0]);assert.equal(stats.placements,4)
 windows[0].during=()=>{throw Error('unrelated')}
 assert.throws(()=>screen.emit(events[1]),/unrelated/)
 windows[0].during=()=>{windows[1].dead=true}
 const before={...stats}
 screen.emit(events[2])
 assert.equal(stats.placements,before.placements+1)
 assert.equal(stats.writes,before.writes)
})
test('quit, window destruction and direct QA exit detach handlers and timers exactly once',async()=>{
 for(const mode of ['quit','closed','direct']){
  const {windows,screen,powerMonitor,stats,timers,qa,app}=await harness()
  const callbacks=[...screen.listeners(events[2]),...powerMonitor.listeners('resume'),...timers]
  assert.equal(callbacks.length,4)
  if(mode==='direct')qa.exit(0)
  else if(mode==='closed')windows[0].emit('closed')
  else app.emit('before-quit')
  assert.equal(stats.stops,1)
  if(mode==='direct')assert(stats.exited)
  assert.equal(timers.size,0)
  for(const event of events)assert.equal(screen.listenerCount(event),0)
  assert.equal(powerMonitor.listenerCount('resume'),0)
  const before={...stats}
  for(const f of callbacks)f()
  windows[1].emit('closed');app.emit('before-quit')
  assert.deepEqual(stats,before)
 }
})
