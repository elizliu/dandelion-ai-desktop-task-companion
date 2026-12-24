const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http')
const {client,engine,validate}=require('./store'),m=require('./model'),{candidate}=require('./alerts')
const sample=()=>({...require('./fixtures')()[0],id:'fixture',rev:1})
test('loopback server, account binding, auth, CAS, offline restart, lost acknowledgment and closed records',async ctx=>{
 const credential=crypto.randomUUID()
 let tasks=[sample()],writes=0,drop=false,store='one'
 const keys=new Set()
 const server=http.createServer(async(req,res)=>{
  if(req.headers.authorization!=='Bearer '+credential){res.writeHead(401);return res.end()}
  if(req.method==='PUT'){
   let body=''
   for await(const chunk of req)body+=chunk
   const {task,store:id}=JSON.parse(body)
   const key=req.headers['idempotency-key']
   const old=tasks.find(t=>t.id===task.id)
   if(!key||id!==store||req.headers['if-match']!=='"'+(old?.rev||0)+'"'){res.writeHead(412);return res.end()}
   if(!keys.has(key)){
    keys.add(key);writes++
    tasks=[{...task,rev:(old?.rev||0)+1},...tasks.filter(t=>t.id!==task.id)]
   }
   if(drop){req.socket.destroy();return}
  }
  res.end(JSON.stringify({version:1,store,tasks}))
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 ctx.after(()=>server.close())
 const request=(_,opts)=>fetch('http://127.0.0.1:'+server.address().port,opts)
 const connect=token=>client('https://fixture.invalid/v1',token,request)
 assert.throws(()=>client('http://fixture.invalid','x'))
 assert.throws(()=>client('https://fixture.invalid/?token=x','x'))
 await assert.rejects(connect('wrong').read(),/Authentication/)
 const api=connect(credential)
 await assert.rejects(api.write(store,tasks[0],0,'wrong'),/Revision/)
 let d={store,base:[],pending:[],conflicts:[]},saved
 const make=()=>engine(d,()=>saved=JSON.stringify(d))
 await make().run(api)
 make().enqueue({...tasks[0],title:'User override',messageKey:'private',manual:true})
 d=JSON.parse(JSON.stringify(d))
 await assert.rejects(make().run({read:async()=>{throw Error('offline')}}))
 store='other';await assert.rejects(make().run(api),/Store changed/);store='one'
 tasks[0].note='Web note';tasks[0].rev++
 await make().run(api)
 assert.equal(tasks[0].note,'Web note');assert.equal(tasks[0].title,'User override')
 assert(!saved.includes('private'))
 const fresh={...sample(),id:'desktop'}
 make().enqueue(fresh);drop=true
 await assert.rejects(make().run(api));assert.equal(d.pending.length,1)
 drop=false;await make().run(api)
 assert.equal(writes,2);assert.equal(d.pending.length,0)
 for(const patch of [{status:'done'},{status:'dismissed'},{snooze:m.day(1)}]){
  const baseline=sample();tasks=[baseline];d.base=structuredClone(tasks);d.pending=[]
  make().enqueue({...baseline,title:'offline'})
  tasks=[{...baseline,...patch,rev:2}]
  await make().run(api)
  assert.deepEqual(d.conflicts,['fixture']);assert.equal(writes,2)
 }
})
test('reject invalid dates, invalid links array and missing revision',()=>{
 for(const patch of [{date:'2026-02-30'},{links:'oops'},{rev:undefined}])assert.throws(()=>validate({...sample(),...patch}))
})
test('confirmed assessment history, DST midnight and unsubmitted work',()=>{
 const before=new Date(2026,2,8,23,59),after=new Date(2026,2,9,0,1)
 const t={...sample(),date:m.day(0,before),next:'',status:'done',completedAt:before.toISOString(),completedViews:[0,3]}
 assert.deepEqual(m.views(t,before),[7,0,3])
 assert.deepEqual(m.views(t,after),[7,3])
 assert.equal(m.completed(t),t.date)
 const missing={...t,completedAt:undefined}
 assert.equal(m.completed(missing),'')
 assert.equal(m.completed({...missing,completedOnAssessmentDate:true}),t.date)
 assert.deepEqual(m.views({...missing,status:'open'},after),[3,0])
})
test('notification eligibility, quiet hours, frequency and opt-in',()=>{
 const s={hours:2,start:0,end:24,sent:{}},t={...sample(),urgent:true}
 assert.equal(candidate(s,[t]),t)
 for(const p of [{quiet:true},{hours:0},{end:0},{lastAlert:Date.now()},{sent:{fixture:Date.now()}}])assert(!candidate({...s,...p},[t]))
 for(const p of [{status:'dismissed'},{status:'done'},{snooze:m.day(1)}])assert(!candidate(s,[{...t,...p}]))
 for(const [kind,hint] of [[3,'Start preparing'],[4,'Reply needed'],[5,'Check in'],[6,'Opportunity closing']]){
 const r={...t,urgent:false,kind,next:'',date:m.day(kind===3||kind===6?5:0)}
 assert.equal(m.reminder(r),hint)
 }
})
test('debrief confirmation, separate wire format, stable links, edits, deletion and stale notes',async()=>{
 const {change,valid}=require('./debrief')
 const draft={date:m.day(),title:'Synthetic workshop',people:'Alex',takeaways:'Example',commitments:'Review',uncertainty:'Time unclear',taskIds:['fixture'],status:'pending'}
 assert.throws(()=>change(null,draft,['fixture']))
 const first=change(null,{...draft,confirmed:true},['fixture'])
 const done=change(first,{...first,status:'completed'},['fixture'])
 assert.equal(done.id,first.id)
 assert.throws(()=>change(done,first,['fixture']))
 const deleted=change(done,{...done,status:'deleted'},[])
 assert.equal(deleted.takeaways,undefined)
 assert.throws(()=>valid({...deleted,title:'leak'}))
 let debriefs=[],requests=0
 const api=client('https://fixture.invalid','test',async(_,options)=>{
  if(options.body){
   const {task,debrief}=JSON.parse(options.body)
   assert(!task);requests++
   debriefs=[valid({...debrief,rev:requests})]
  }
  return Response.json({version:1,store:'demo',tasks:[sample()],debriefs})
 })
 const state={store:'demo',pending:[],base:[]},e=engine(state,()=>{})
 for(const record of [first,done,deleted]){
  e.enqueue(record);await e.run(api);assert.equal(state.pending.length,0)
 }
 assert.equal(requests,3)
 assert(!JSON.stringify(state).includes('Synthetic workshop'))
 assert.equal(state.base.filter(t=>!t.type).length,1)
})

test('required HTTPS pairing validates again, protects legacy tasks and survives offline restart',async()=>{
 const account={endpoint:'https://fixture.invalid/v1',token:crypto.randomUUID()}
 const state={started:true,tasks:[sample()]}
 const storage={isEncryptionAvailable:()=>true,encryptString:()=>Buffer.from('sealed'),decryptString:()=>account.token}
 let store='alpha',online=false,failSave=false,writes=0,saved
 const tasks=[]
 const request=async(_,options)=>{
  assert.equal(options.headers.Authorization,'Bearer '+account.token)
  if(!online)return new Response('',{status:401})
  if(options.method==='PUT'){
   writes++
   tasks.push({...JSON.parse(options.body).task,rev:1})
  }
  return Response.json({version:1,store,tasks})
 }
 const open=s=>require('./connection')(s,()=>{
  if(failSave)throw Error('write failed')
  saved=structuredClone(s)
 },()=>{},storage,null,request)
 const app=open(state)
 assert(!app.paired())
 await app.action('test',account);await app.action('connect',account)
 assert(!app.paired()&&!state.dot)
 online=true
 assert(await app.action('test',account))
 assert(!app.paired()&&!state.dot)
 store='another'
 await app.action('connect',account)
 assert(!app.paired()&&!state.dot)
 store='alpha';failSave=true
 await app.action('test',account);await app.action('connect',account)
 assert(!app.paired()&&!state.dot)
 failSave=false
 await app.action('test',account);await app.action('connect',account)
 assert(app.paired()&&app.active())
 assert(!JSON.stringify(saved).includes(account.token))
 assert.equal(writes,0)
 online=false
 app.edit({title:'Offline test',kind:0,status:'open'})
 await app.action('refresh')
 assert.equal(app.snapshot().pending,1)
 assert.equal(app.records().length,2)
 await app.action('disconnect')
 const reopened=open(structuredClone(saved))
 assert(reopened.paired()&&!reopened.active())
 reopened.edit({...reopened.records().find(t=>t.cloud),title:'Edit after restart'})
 assert.equal(reopened.snapshot().pending,1)
 online=true;store='another'
 await reopened.action('test',account);await reopened.action('connect',account)
 assert(!reopened.active()&&!writes)
 store='alpha'
 await reopened.action('test',account);await reopened.action('connect',account)
 assert(reopened.active())
 assert.equal(writes,1);assert.equal(tasks[0].title,'Edit after restart')
 assert.equal(reopened.snapshot().pending,0)
 assert.deepEqual(saved.tasks,state.tasks)
})
test('a changed or invalid bridge pair cannot unlock setup or replace existing data',async t=>{
 const fs=require('node:fs'),path=require('node:path')
 const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pair-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const files=require('./bridge').files(root)
 const state={tasks:[sample()]},original=structuredClone(state)
 const app=require('./connection')(state,()=>{},()=>{},{},root)
 const pair={version:1,store:crypto.randomUUID(),sequence:1}
 const snapshot={...pair,updated:new Date().toISOString(),tasks:[],debriefs:[]}
 files.write('snapshot',snapshot)
 await app.action('testBridge')
 assert(!app.paired())
 files.write('ack',{...pair,receipts:[]})
 assert(await app.action('testBridge'))
 files.write('snapshot',{...snapshot,tasks:[sample()]})
 await app.action('connectBridge')
 assert.deepEqual(state,original);assert(!app.paired())
 assert(!fs.existsSync(path.join(root,'outbox.json')))
})
