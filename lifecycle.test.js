'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync(require.resolve('./main'),'utf8')
const events=['display-added','display-removed','display-metrics-changed']
async function harness(){
 const screen=new EventEmitter(),powerMonitor=new EventEmitter(),app=new EventEmitter()
 const windows=[],timers=new Set()
 const stats={writes:0,placements:0}
 const handlers={}
 let started
 Object.assign(app,{getPath:()=>'/synthetic',setPath(){},dock:{hide(){}},whenReady:()=>({then:f=>{started=f()}}),
 exit(){assert(app.quitting);assert.equal(screen.listenerCount(events[0]),0);stats.exited=true}})
 screen.getPrimaryDisplay=screen.getDisplayNearestPoint=()=>({workArea:{x:0,y:0,width:1200,height:800}})
 class BrowserWindow extends EventEmitter{
  constructor(){
   super();windows.push(this)
   this.contents=Object.assign(new EventEmitter(),{setWindowOpenHandler(){},isDestroyed:()=>!!this.gone,isLoading:()=>true,isCrashed:()=>false,send(){}})
  }
  get webContents(){if(this.dead)throw Error('Object has been destroyed');return this.contents}
  isDestroyed(){return !!this.dead}
  setPosition(){if(this.dead||this.gone)throw Error('Object has been destroyed');stats.placements++;this.during?.()}
  isVisible(){return false} isFocusable(){return false} isFocused(){return false} setIgnoreMouseEvents(){} setAlwaysOnTop(){} setVisibleOnAllWorkspaces(){} showInactive(){} loadFile(){}
 }
 const fake={
  electron:{app,screen,powerMonitor,BrowserWindow,ipcMain:{handle(){},on(){}}},
  fs:{existsSync:f=>String(f).endsWith('discovery-qa.js'),mkdtempSync:()=>'/synthetic',writeFileSync(){stats.writes++},renameSync(){}},
  './panel-health':{create:()=>({record(){}})},
  './connection':()=>({records:()=>[],action:async()=>{},paired:()=>true}),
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
test('production panel restores native input and focus without reloading or changing the draft',()=>{
 const actions=[],panel={visible:true,focusable:false,ignoring:true,
  isVisible(){return this.visible},hide(){actions.push('hide');this.visible=false},
  setIgnoreMouseEvents(value){this.ignoring=value;actions.push('mouse')},
  isFocusable(){return this.focusable},setFocusable(value){this.focusable=value;actions.push('enable')},
  show(){actions.push('show');this.visible=true},focus(){actions.push('focus')},
  webContents:{focus(){actions.push('content')}}
 }
 const text=source.slice(source.indexOf('function showPanel('),source.indexOf('function toggle('))
 const show=vm.runInNewContext(text+';showPanel',{panel,test:false,ready:()=>true})
 show(true)
 assert.deepEqual(actions,['hide','mouse','enable','show','focus','content'])
 assert(panel.visible&&panel.focusable&&!panel.ignoring)
 actions.length=0;show(false)
 assert.deepEqual(actions,['mouse','show','focus','content'])
})
