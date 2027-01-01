// Floating two-window layout adapted from Aditi Rajvanshi's bee-todo.
const {app,BrowserWindow,ipcMain,screen,Menu,Tray,nativeImage,Notification,powerMonitor,shell}=require('electron')
const path=require('path'),fs=require('fs'),m=require('./model')
const doneOnly=require('./done-only')
const snooze=require('./snooze')
const discoveries=require('./discoveries')
if(app.isPackaged){
 for(const option of ['remote-debugging-port','remote-debugging-pipe'])app.commandLine.removeSwitch(option)
}
const test=process.argv.includes('--smoke')
const qaAvailable=fs.existsSync(path.join(__dirname,'discovery-qa.js'))
const seededQA=test&&qaAvailable&&!process.argv.includes('--onboard')
// Keep unexpected smoke failures visible to the test runner, never in a native dialog.
if(test)process.setUncaughtExceptionCaptureCallback(error=>{console.error(error);process.exit(1)})
const launch=test&&qaAvailable&&process.argv.includes('--onboard')
if(launch){
 const key=process.argv.find(a=>/^qa-[a-f0-9-]{36}$/i.test(a))
 if(!key)throw Error('Missing QA id')
 app.commandLine.appendSwitch('force-prefers-reduced-motion')
 const dir=path.join(app.getPath('temp'),key)
 if(!process.argv.includes('--again'))fs.mkdirSync(dir,{mode:0o700})
 else if(!fs.existsSync(path.join(dir,'first.txt')))throw Error('Missing test')
 app.setPath('userData',dir)
}else if(test)app.setPath('userData',fs.mkdtempSync(path.join(app.getPath('temp'),'lion-test-')))
else{
 const dir=path.join(app.getPath('appData'),'DandeLion Desktop')
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const stat=fs.lstatSync(dir)
 if(!stat.isDirectory()||stat.uid!==process.getuid()||(stat.mode&0o077))throw Error('Expected a private application directory')
 app.setPath('userData',dir)
}
app.setPath('sessionData',app.getPath('userData'))
const file=path.join(app.getPath('userData'),qaAvailable&&test?'preview.json':'tasks.json')
const health=require('./panel-health').create(app.getPath('userData'))
let s=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{tasks:seededQA?m.seed():[],quiet:false,bow:true,hours:0,start:8,end:21,sent:{}}
const healthQA=test&&qaAvailable&&process.argv.includes('--health-stress')
const discoveryQA=test&&qaAvailable&&(process.argv.includes('--discoveries')||healthQA)
if(launch&&!discoveryQA&&process.argv.includes('--settings')&&!fs.existsSync(file))require('./settings-qa').seed(s,app.getPath('userData'))
// Do not load or retain old scanner configuration. Historical task objects stay unchanged.
delete s.allMessages
s.discoveries=discoveries.observe(s.discoveries,s.dot)
const corrections=require('./corrections')
function legacySource(){
 if(!s.restored||s.importArchive)return
 if(!test||!qaAvailable)return
 const source=path.join(app.getPath('userData'),'legacy-fixture.json')
 try{
  const stat=fs.lstatSync(source)
  if(!stat.isFile()||stat.uid!==process.getuid()||stat.size>8*1024*1024)return
  return JSON.parse(fs.readFileSync(source,'utf8'))
 }catch{return}
}
const dot=require('./connection')(s,save,update)
let alerts='Enabled · delivery unconfirmed',discoveryAlerts='New discoveries appear inside DandeLion'
let faceLeft=false
let pet,panel,tray,drag,opening=false,hidden=false
let deliveryScheduled=false
let healthPending=null,healthSerial=0
function nativeHealth(){
 if(!ready())return {}
 return {visible:panel.isVisible(),focusable:panel.isFocusable(),focused:panel.isFocused(),opened:opening,crashed:panel.webContents.isCrashed()}
}
function healthPoll(kind){
 if(!ready())return
 health.record(kind,nativeHealth())
 if(!panel.isVisible()||healthPending)return
 const token=++healthSerial,start=Date.now()
 const timer=setTimeout(()=>{if(healthPending?.token===token){healthPending=null;health.record('timeout',{...nativeHealth(),lagMs:Date.now()-start})}},2500)
 healthPending={token,start,timer}
 panel.webContents.send('panel-health-ping',token)
}
ipcMain.on('panel-health-pong',(e,response)=>{
 if(!ready()||e.sender!==panel.webContents||!response||!Number.isSafeInteger(response.token)||response.token!==healthPending?.token)return
 const {start,timer}=healthPending;clearTimeout(timer);healthPending=null
 health.record('pong',{...response,...nativeHealth(),lagMs:Date.now()-start})
})
function save(){
 const previous=s.discoveries
 s.discoveries=discoveries.observe(s.discoveries,s.dot)
 const entries=s.doneOnly?.length?doneOnly.prune(s.doneOnly,dot.records(),s.dot?.store):s.doneOnly
 const tmp=file+'.'+require('node:crypto').randomUUID()
 try{fs.writeFileSync(tmp,JSON.stringify({...s,doneOnly:entries}),{mode:0o600,flag:'wx',flush:true});fs.renameSync(tmp,file)}
 catch(e){s.discoveries=previous;throw e}
 s.doneOnly=entries
 scheduleDiscoveryAlert()
}
function scheduleDiscoveryAlert(){
 if((test&&!discoveryQA)||deliveryScheduled||!ready()||s.quiet||!s.discoveries.unread.some(x=>!x.attempted))return
 deliveryScheduled=true
 setImmediate(()=>{
  deliveryScheduled=false
  if(!ready()||s.quiet)return
  const old=s.discoveries,{ledger,batch}=discoveries.reserve(old)
  if(!batch.length)return
  // Record the discovery batch once. The separate unread queue survives a restart;
  // the renderer shows its own non-modal in-app notification.
  s.discoveries=ledger
  try{save()}catch{s.discoveries=old;return}
  if(discoveryQA){
   fs.appendFileSync(path.join(app.getPath('userData'),'notifications-test.jsonl'),JSON.stringify({count:batch.length,...discoveries.alert(batch)})+'\n',{mode:0o600})
   update();return
  }
  // Discovery popups are shown inside the application, not as macOS
  // banners. Keep the ordinary scheduled reminder route unchanged.
  update('new')
 })
}
function snapshot(effect,includeNew=false){
 const hidden=new Map(s.doneOnly)
 const tasks=(seededQA||dot.paired()?dot.records():[]).map(t=>({...t,views:doneOnly.visible(t,s.dot?.store,hidden),hint:m.reminder(t)}))
 const {importArchive:privateArchive,dot:privateData,doneOnly:privateVisibility,discoveries:privateDiscovery,...local}=s
 const newItems=includeNew?discoveries.view(s.discoveries,tasks,s.dot?.store):undefined
 return {...local,importAvailable:!!(qaAvailable&&test&&(s.restored||s.importArchive)),visibilityStore:s.dot?.store,notes:seededQA||dot.paired()?dot.notes():[],started:seededQA||dot.paired(),connection:dot.snapshot(),alerts:s.hours?alerts:'Reminders off',discoveryAlerts,faceLeft,tasks,effect,names:m.names,today:m.day(),tomorrow:m.day(1),open:opening,newCount:s.discoveries.unread.length,...(includeNew?{newItems}:{}),login:app.getLoginItemSettings().openAtLogin}
}
function panelView(view){return {...view,newItems:discoveries.view(s.discoveries,view.tasks,s.dot?.store)}}
function alive(w){return w&&!w.isDestroyed()&&w.webContents&&!w.webContents.isDestroyed()}
function ready(){return !app.quitting&&alive(pet)&&alive(panel)}
function update(effect,resetPosition=false){
 if(!ready())return
 const view=snapshot(effect)
 if(resetPosition)view.resetPosition=true
 for(const w of [pet,panel])if(ready())w.webContents.send('state',w===panel?panelView(view):view)
}
function place(p=s.pos){
 if(!ready())return
 const a=(p?screen.getDisplayNearestPoint(p):screen.getPrimaryDisplay()).workArea
 const layout=require('./geometry')(p,a)
 if(!ready())return
 pet.setPosition(layout.pos.x,layout.pos.y)
 if(!ready())return
 panel.setPosition(...layout.panel)
 if(!ready())return
 s.pos=layout.pos
 if(faceLeft!==layout.faceLeft){
  faceLeft=layout.faceLeft
  if(!pet.webContents.isLoading()&&pet.webContents.getURL())pet.webContents.send("state",snapshot())
 }
 return true
}
// Re-establish native input on explicit opens, never from a background refresh.
// The tray can re-order the same window without reloading an unfinished form.
function showPanel(restore){
 if(!ready())return
 if(restore&&panel.isVisible())panel.hide()
 if(!ready())return
 if(test){panel.showInactive();return}
 panel.setIgnoreMouseEvents(false)
 if(!panel.isFocusable())panel.setFocusable(true)
 panel.show()
 if(!ready())return
 panel.focus()
 if(ready())panel.webContents.focus()
}
function toggle(on=!opening,resetPosition=false,restore=false){
 if(!ready())return
 const newlyOpened=on&&!opening
 opening=on;update(on?'wake':'sleep',resetPosition)
 if(!ready())return
 if(on){hidden=false;pet.showInactive();showPanel(restore||resetPosition);if(newlyOpened&&!test&&dot.active())void refresh();healthPoll(restore?'restore-after':'open')}
 else{panel.hide();health.record('close',nativeHealth())}
}
function hide(){toggle(false);if(ready()){pet.hide();hidden=true}}
function resetPosition(){
 if(!ready())return
 drag=null
 if(place(null)){save();toggle(true,true)}
}
function menu(){return Menu.buildFromTemplate([
 {label:hidden?'Show lion':'Hide lion',click:()=>!ready()?undefined:hidden?(hidden=false,pet.showInactive()):hide()},
 {label:'Restore panel input',click:()=>{
  if(!ready())return
  health.record('restore-before',nativeHealth())
  drag=null
  for(const w of [pet,panel])w.webContents.send('restore-input')
  toggle(true,false,true)
 }},
 {label:'Show & Reset Position',click:resetPosition},
 {label:'Task list',click:()=>toggle(true)},
 {label:'Quiet mode',type:'checkbox',checked:s.quiet,click:()=>{s.quiet=!s.quiet;save();update()}},
 {label:'Quit DandeLion',click:()=>app.quit()}])}
async function refresh(){
 await dot.action('refresh')
 if(!s.dot?.enabled||s.dot.mode!=='bridge'||app.quitting)return
 try{
  if(require('./queue-cleanup').clean(s,path.join(app.getPath('userData'),'bridge'),save))await dot.action('refresh')
 }catch{ /* Leave uncertain entries to the regular bridge retry. */ }
}
function commit(t,effect){
 if(t.cloud||(!t.id&&dot.paired())){
  dot.edit(t);update(effect);void refresh();return
 }
 const old=s.tasks;s.tasks=m.apply(old,t)
 try{save()}catch(err){s.tasks=old;throw err}
 update(effect)
}
function tick(){
 if(!ready())return
 update()
 const now=new Date()
 if(test||!dot.paired())return
 if(!Notification.isSupported()){alerts='Notifications unavailable';return}
 const t=require('./alerts').candidate(s,dot.records(),now)
 if(!t||Date.now()-(s.lastAlert||0)<15*60000)return
 const n=new Notification({title:'DandeLion · '+m.reminder(t),body:'Open your list to review a task.',silent:true,actions:t.kind===6?[]:[{type:'button',text:'Done'},{type:'button',text:'Snooze +1 day'}]})
 n.on('click',()=>toggle(true));n.on('action',(_,i)=>{
 snooze.notificationAction(i,t,dot.records(),commit,()=>toggle(true))
 })
 n.on('failed',()=>{alerts='Delivery failed · check macOS notification settings';update()})
 alerts='Sent to macOS · delivery unconfirmed';n.show();s.lastAlert=s.sent[t.id]=Date.now();save()
}
ipcMain.handle('desk',async (e,a,v)=>{
 if(!ready())return
 if(![pet.webContents,panel.webContents].includes(e.sender))return
 if(!seededQA&&!dot.paired()&&!['get','toggle','start','move','stop','hide','testBridge','connectBridge','test','forgetTest','connect'].includes(a))throw Error('Connect your Dot store first')
 switch(a){
 case 'note':
   if(e.sender===panel.webContents){
     if(v.cloud&&(!v.store||v.store!==s.dot?.store))throw Error('Reopen the current store')
     dot.note(v)
   }
   break
 case 'started':if(dot.active()&&s.dot?.last){s.started=true;save();update()}break
 case 'importReview':{
  if(e.sender!==panel.webContents)return
  const plan=corrections.review(s,legacySource())
  return plan?{count:plan.count,restore:plan.restore,token:plan.token}:null
 }
 case 'importUndo':
  if(e.sender!==panel.webContents)return
  corrections.apply(s,legacySource(),v,save);update();return true
 case 'completionDay':{
  if(e.sender!==panel.webContents)return
  const changed=corrections.completion(dot.records(),s.dot?.store,v)
  if(changed)commit(changed)
  return true
 }
 case 'testBridge':case 'connectBridge':case 'test':case 'forgetTest':case 'connect':case 'disconnect':case 'refresh':case 'remote':
  if(e.sender===panel.webContents)return a==='refresh'?refresh():dot.action(a,v)
  break
 case 'toggle':toggle();break
 case 'start':drag=v;break
 case 'move':if(drag){const p=test?{x:s.pos.x+v.x,y:s.pos.y+v.y}:screen.getCursorScreenPoint();place({x:Math.round(p.x-drag.x),y:Math.round(p.y-drag.y)})}break
 case 'stop':drag=null;save();break
 case 'moveDone':if(e.sender===panel.webContents){doneOnly.move(s,dot.records(),v,save);update()}break
 case 'snooze':if(e.sender===panel.webContents)snooze.press(dot.records(),v,commit);break
 case 'edit':if(v.id&&!dot.records().some(x=>x.id===v.id&&!!x.cloud===!!v.cloud))throw Error('Invalid task source');commit({...v,manual:true},v.status==='done'?'bounce':!v.rev?'new':'');break
 case 'prefs':for(const k of ['quiet','bow','hours','start','end'])if(k in v)s[k]=v[k];if(v.hours)alerts='Enabled · delivery unconfirmed';save();update();break
 case 'hide':hide();break
 case 'login':if(app.isPackaged&&!test)app.setLoginItemSettings({openAtLogin:!!v});update();break
 case 'seenNew':
  if(e.sender===panel.webContents){
   const old=s.discoveries;s.discoveries=discoveries.markSeen(old,v)
   try{save()}catch(err){s.discoveries=old;throw err}
   update()
  }
  break
 case 'url':{
 const u=new URL(v)
 if(u.protocol==='https:'&&!u.username&&!u.password)await shell.openExternal(u.href)
 break
 }
 }
 return e.sender===panel.webContents?panelView(snapshot()):snapshot()
})
function windowFor(p){
 const w=new BrowserWindow({...(test?{focusable:false,opacity:0}:{}),width:p?136:736,height:p?132:546,frame:false,transparent:p,...(!p?{backgroundColor:'#c7dcea',acceptFirstMouse:true}:{}),resizable:false,show:false,hasShadow:!p,fullscreenable:false,alwaysOnTop:true,webPreferences:{backgroundThrottling:!test,devTools:test||!app.isPackaged,sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.js')}})
 if(test)w.setIgnoreMouseEvents(true)
 if(!p){
  for(const name of ['unresponsive','responsive'])w.on(name,()=>health.record(name,nativeHealth()))
  w.webContents.on('render-process-gone',()=>health.record('renderer-exited',nativeHealth()))
  w.webContents.on('did-finish-load',()=>health.record('renderer-loaded',nativeHealth()))
 }
 w.setAlwaysOnTop(true,'floating',p?1:0);w.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true})
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));w.webContents.on('will-navigate',e=>e.preventDefault())
 w.once('closed',shutdown)
 w.on('close',e=>{if(ready()){e.preventDefault();p?hide():toggle(false)}})
 return w
}
const disposers=[]
function listen(source,event,handler){
 source.on(event,handler)
 disposers.push(()=>source.removeListener(event,handler))
}
function repeat(fn,delay){
 const timer=setInterval(()=>{if(ready())fn()},delay)
 disposers.push(()=>clearInterval(timer))
}
function shutdown(){
 if(app.quitting)return
 app.quitting=true
 if(healthPending){clearTimeout(healthPending.timer);healthPending=null}
 for(const dispose of disposers.splice(0))dispose()
}
// app.exit skips before-quit, so dispose listeners before starting smoke teardown.
const qaApp=test&&{getPath:key=>app.getPath(key),exit(code){shutdown();app.exit(code)}}
app.once('before-quit',shutdown)
if(!test&&!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(async()=>{
 if(app.quitting)return
 app.dock.hide();pet=windowFor(true);panel=windowFor(false);place(test?{x:240,y:175}:s.pos);save()
 if(!test){
 tray=new Tray(nativeImage.createEmpty());tray.setTitle('♌︎');tray.setToolTip('DandeLion')
 for(const event of ['click','right-click'])tray.on(event,()=>tray.popUpContextMenu(menu()))
 pet.webContents.on('context-menu',()=>menu().popup())
 }
 for(const event of ['display-added','display-removed','display-metrics-changed'])listen(screen,event,()=>{if(place())save()})
 listen(powerMonitor,'resume',()=>{if(!place())return;void refresh().then(tick)})
 if(!test){listen(app,'second-instance',()=>toggle(true));listen(app,'activate',()=>{if(!opening)toggle(true)})}
 await Promise.all([pet.loadFile('index.html',{hash:'pet',search:process.argv.includes("--preview-pair")?"pair=1":process.argv.includes("--preview-yawn")?"yawn=1":process.argv.includes('--preview-tail')?'tail=1':process.argv.includes('--preview-bound')?'bound=1':''}),panel.loadFile('index.html')])
 if(!ready())return
 pet.showInactive();repeat(tick,60000);scheduleDiscoveryAlert()
 repeat(()=>{if(panel.isVisible())healthPoll('periodic')},30000)
 if(!test){
  if(!dot.paired())toggle(true)
  const poll=()=>{if(dot.active())void refresh().then(tick)}
  poll();repeat(poll,60000)
 }
 if(healthQA){if(!dot.paired())toggle(true);require('./health-qa')(pet,panel,qaApp,{toggle,menu,healthPoll})}
 else if(discoveryQA){if(!dot.paired())toggle(true);require('./discovery-qa')(pet,panel,qaApp)}
 else if(launch){if(!dot.paired())toggle(true);require('./launch')(pet,panel,qaApp)}
 else if(test&&qaAvailable&&process.argv.includes('--check-reset'))require('./reset-check')(pet,panel,qaApp,{place,menu,s,update,toggle,hide,dragging:()=>!!drag})
 else if(test){if(!seededQA&&!dot.paired())toggle(true);require('./smoke')(pet,panel,qaApp,place)}
})
