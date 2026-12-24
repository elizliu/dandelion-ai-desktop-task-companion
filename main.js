// Floating two-window layout adapted from Aditi Rajvanshi's bee-todo.
const {app,BrowserWindow,ipcMain,screen,Menu,Tray,nativeImage,Notification,powerMonitor,shell}=require('electron')
const path=require('path'),fs=require('fs'),m=require('./model')
const doneOnly=require('./done-only')
const snooze=require('./snooze')
if(app.isPackaged){
 for(const option of ['remote-debugging-port','remote-debugging-pipe'])app.commandLine.removeSwitch(option)
}
const test=process.argv.includes('--smoke')
// Keep unexpected smoke failures visible to the test runner, never in a native dialog.
if(test)process.setUncaughtExceptionCaptureCallback(error=>{console.error(error);process.exit(1)})
const launch=test&&process.argv.includes('--onboard')&&fs.existsSync(path.join(__dirname,'launch.js'))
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
const file=path.join(app.getPath('userData'),'tasks.json')
let s=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{tasks:[],quiet:false,bow:true,hours:0,start:8,end:21,sent:{}}
if(launch&&!fs.existsSync(file))require('./launch').legacy(s)
const dot=require('./connection')(s,save,update)
let alerts='Enabled · delivery unconfirmed'
const chats=require('./conversations').list()
const watch=require('./watch').watch(s,test?path.join(app.getPath('userData'),'synthetic.db'):path.join(app.getPath('home'),'Library/Messages/chat.db'),save,update)
let faceLeft=false
let pet,panel,tray,drag,opening=false,hidden=false
function save(){
 const entries=s.doneOnly?.length?doneOnly.prune(s.doneOnly,dot.records(),s.dot?.store):s.doneOnly
 const tmp=file+'.'+require('node:crypto').randomUUID()
 fs.writeFileSync(tmp,JSON.stringify({...s,doneOnly:entries}),{mode:0o600,flag:'wx',flush:true})
 fs.renameSync(tmp,file)
 s.doneOnly=entries
}
function snapshot(effect){
 const hidden=new Map(s.doneOnly)
 const tasks=(dot.paired()?dot.records():[]).map(t=>({...t,views:doneOnly.visible(t,s.dot?.store,hidden),hint:m.reminder(t)}))
 const {dot:privateData,allMessages:localScanner,doneOnly:privateVisibility,...local}=s
 return {...local,visibilityStore:s.dot?.store,monitor:watch.state(),notes:dot.paired()?dot.notes():[],started:dot.paired(),connection:dot.snapshot(),alerts:s.hours?alerts:'Notifications off',faceLeft,tasks,effect,names:m.names,today:m.day(),tomorrow:m.day(1),open:opening,chats:chats.view(),login:app.getLoginItemSettings().openAtLogin}
}
function alive(w){return w&&!w.isDestroyed()&&w.webContents&&!w.webContents.isDestroyed()}
function ready(){return !app.quitting&&alive(pet)&&alive(panel)}
function update(effect){
 if(!ready())return
 const view=snapshot(effect)
 for(const w of [pet,panel])if(ready())w.webContents.send('state',view)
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
function toggle(on=!opening){
 if(!ready())return
 opening=on;update(on?'wake':'sleep')
 if(!ready())return
 if(on){hidden=false;pet.showInactive();if(ready())test?panel.showInactive():panel.show()}
 else panel.hide()
}
function hide(){toggle(false);if(ready()){pet.hide();hidden=true}}
function menu(){return Menu.buildFromTemplate([
 {label:hidden?'Show lion':'Hide lion',click:()=>!ready()?undefined:hidden?(hidden=false,pet.showInactive()):hide()},
 {label:'Show & Reset Position',click:()=>{if(place(null)){save();toggle(true)}}},
 {label:'Task list',click:()=>toggle(true)},
 {label:'Quiet mode',type:'checkbox',checked:s.quiet,click:()=>{s.quiet=!s.quiet;save();update()}},
 {label:'Quit DandeLion',click:()=>app.quit()}])}
async function refresh(){
 await dot.action('refresh')
 if(!dot.active()||!s.dot?.enabled||s.dot.mode!=='bridge'||app.quitting)return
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
function messages(){
 if(!dot.paired())return
 if(s.allMessages){watch.start();return}
 if(!chats.view().length)return
 const read=person=>require('./messages').check(path.join(app.getPath('home'),'Library/Messages/chat.db'),person)
 // No smoke profile can query a real conversation.
 const fixture=person=>({id:'synthetic-'+person,key:'sample',action:'Reply in Messages',answered:false})
 chats.scan(test?fixture:read,(r,alias)=>{
  const alreadyFound=id=>id&&s.tasks.some(t=>t.id===id||t.id===require('./watch').sourceId({id,origin:'Messages'}))
  if(r.promise&&!alreadyFound(r.promise.id)){
   commit({id:r.promise.id,summary:r.promise.action,origin:'Messages',kind:0,title:r.promise.action+' · '+alias,date:'',status:'open'},'new')
  }
  const prior=s.tasks.find(t=>t.id===r.id)
  if(r.answered&&prior?.status==='open'&&!prior.manual&&!prior.sharedId&&prior.messageKey===r.key){
   commit({...prior,status:'done'},'bounce')
  }else if(!r.answered&&r.id&&!prior&&!alreadyFound(r.id)){
   commit({id:r.id,summary:r.action,origin:'Messages',messageKey:r.key,kind:4,title:r.action+' · '+alias,date:'',status:'open'},'new')
  }
 })
 update()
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
 if(!dot.paired()&&!['get','toggle','start','move','stop','hide','testBridge','connectBridge','test','forgetTest','connect'].includes(a))throw Error('Connect your Dot store first')
 switch(a){
 case 'note':if(e.sender===panel.webContents)dot.note(v);break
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
 case 'monitor':
  if(e.sender!==panel.webContents)return
  if(v.action==='enable')chats.clear()
  watch.control(v.action,v.value);break
 case 'check':if(s.allMessages)return;chats.add(v.person,v.alias);messages();break
 case 'stopChat':chats.remove(v);update();break
 case 'resumeChat':chats.resume(v);messages();break
 case 'stopAll':chats.clear();update();break
 case 'shareSummary':if(e.sender===panel.webContents)await dot.share(v.id,v.rev);break
 case 'url':{
 if(test)return
 const u=new URL(v)
 if(u.protocol==='https:'&&!u.username&&!u.password)await shell.openExternal(u.href)
 break
 }
 }
 return snapshot()
})
function windowFor(p){
 const w=new BrowserWindow({...(test?{focusable:false,opacity:0}:{}),width:p?136:736,height:p?132:546,frame:false,transparent:true,resizable:false,show:false,hasShadow:!p,fullscreenable:false,alwaysOnTop:true,webPreferences:{backgroundThrottling:!test,devTools:test||!app.isPackaged,sandbox:true,contextIsolation:true,nodeIntegration:false,preload:path.join(__dirname,'preload.js')}})
 if(test)w.setIgnoreMouseEvents(true)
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
 for(const dispose of disposers.splice(0))dispose()
 watch.stop()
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
 listen(powerMonitor,'resume',()=>{if(!place())return;messages();void refresh().then(tick)})
 if(!test){listen(app,'second-instance',()=>toggle(true));listen(app,'activate',()=>{if(!opening)toggle(true)})}
 await Promise.all([pet.loadFile('index.html',{hash:'pet'}),panel.loadFile('index.html')])
 if(!ready())return
 pet.showInactive();if(dot.paired())watch.start();repeat(tick,60000);repeat(messages,300000)
 if(!test){
  if(!dot.paired())toggle(true)
  const poll=()=>{if(dot.active())void refresh().then(tick)}
  poll();repeat(poll,60000)
 }
 if(test&&!dot.paired())toggle(true)
 if(launch){require('./launch')(pet,panel,qaApp)}
 else if(test)require('./smoke')(pet,panel,qaApp,place)
})
