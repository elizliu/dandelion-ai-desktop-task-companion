const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const {database,rich}=require('./watch-fixture')
const {classify,open,limit,key,windowMs,attributed}=require('./local-scan')
const {watch,reduce}=require('./watch')
const {summary}=require('./conversations')
const model=require('./model')
function fixture(t){
 const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'watch-check-'))
 const file=dir+'/synthetic.db'
 const {db,add}=database(file)
 t.after(()=>{db.close();fs.rmSync(dir,{recursive:true,force:true})})
 return {db,add,file}
}
function scan(file,{tasks=[],checkpoint=null,names=['Example'],excluded=[],now=Date.now()}={}){
 const reader=open(file,now,names,excluded,checkpoint)
 let pages=0,count=0,unreadable=0,packet
 try{
  do{
   packet=reader.page();pages++
   assert(packet.count<=limit)
   assert(!/mock-guid|CONFIDENTIAL|workbook|example.org|raw-marker/.test(JSON.stringify(packet)))
   tasks=reduce(tasks,packet.events)
   count+=packet.count;unreadable+=packet.unreadable
  }while(!packet.done)
 }finally{reader.close()}
 return {tasks,pages,count,unreadable,checkpoint:packet.checkpoint}
}
test('SMS and iMessage across 205 chats, 48h boundary, paging, cursor, late arrivals and replay',t=>{
 const {file,add}=fixture(t)
 add(900,'Please send the workbook',{age:windowMs+60000})
 for(let i=0;i<205;i++)add(i+1,'Please send the workbook',{service:i%2?'SMS':'iMessage'})
 const a=scan(file);assert.equal(a.count,205);assert.equal(a.pages,4);assert.equal(a.tasks.length,205)
 assert.equal(new Set(a.tasks.map(x=>x.chatKey)).size,205)
 const b=scan(file,JSON.parse(JSON.stringify(a)));assert.equal(b.count,0)
 add(206,'Can you call tomorrow?',{age:7200000})
 const c=scan(file,b);assert.equal(c.count,1);assert.equal(c.tasks.length,206)
 const d=scan(file,{tasks:c.tasks});assert.deepEqual(d.tasks,c.tasks)
 assert(!JSON.stringify(d.tasks).includes('workbook'))
 assert(d.tasks.every(t=>!t.date&&t.origin==='Messages'&&!t.cloud))
})
test('groups need a personal cue, reply parent or own commitment; unrelated posts do not close',t=>{
 const {file,add}=fixture(t),group={group:true}
 add(1,'Can you help?',group);add(1,'@Someone can you send the workbook?',group)
 const mine=add(1,'This is a comment',{...group,mine:true})
 const a=add(1,'@Example, could you review this?',group)
 const b=add(1,'Could you call?',{...group,parent:mine})
 add(1,"I'll bring snacks",{...group,mine:true})
 add(1,'Sent',{...group,mine:true})
 const start=scan(file);assert.equal(start.tasks.length,3);assert(start.tasks.every(t=>t.status==='open'))
 add(1,'Done',{...group,mine:true,parent:a})
 const end=scan(file,start)
 assert.equal(end.tasks.find(t=>t.id===key(a)).status,'done')
 assert.equal(end.tasks.find(t=>t.id===key(b)).status,'open')
 assert.equal(end.tasks.filter(t=>t.status==='open').length,2)
 assert.equal(scan(file,{names:[]}).tasks.length,2)
})
test('direct replies use matching evidence and do not cancel a later commitment',t=>{
 const {file,add}=fixture(t)
 const id=add(1,'Please send the workbook')
 add(1,'Something else entirely',{mine:true})
 const a=scan(file);assert.equal(a.tasks[0].status,'open')
 add(1,"I'll send it",{mine:true,parent:id})
 const b=scan(file,a)
 assert.equal(b.tasks.find(t=>t.id===key(id)).status,'done')
 assert.equal(b.tasks.filter(t=>t.status==='open').length,1)
 assert.equal(b.tasks.find(t=>t.status==='open').summary,'Follow through · send')
})
test('only bounded attributed strings decode; no binary text guessing',t=>{
 const {file,add}=fixture(t)
 const big='Could you share '+'x'.repeat(160)
 assert.equal(attributed(rich(big)),big)
 for(const b of [Buffer.from('bplist00Please send the workbook'),rich(big).subarray(0,-1),Buffer.alloc(17000),Buffer.concat([rich('Yes'),rich('No')])])assert.equal(attributed(b),'')
 add(1,null,{body:rich('Please send the workbook')});add(2,null,{body:Buffer.from('Please send it')})
 add(3,'\ufffc',{body:rich('Are you free?')});add(4,null)
 const r=scan(file);assert.equal(r.unreadable,2);assert.equal(r.tasks.length,2)
})
test('edits, withdrawals, snoozed, manual, completed and deleted suggestions are stable',t=>{
 const {file,add,db}=fixture(t)
 const ids=Array.from({length:6},(_,i)=>add(i+1,'Can you send the workbook?'))
 let {tasks}=scan(file)
 for(const [i,patch] of [{status:'dismissed'},{status:'done'},{manual:true,title:'Hand edited'},{snooze:'2030-12-31'}].entries()){
  const old=tasks.find(t=>t.id===key(ids[i]))
  tasks=model.apply(tasks,{...old,...patch})
 }
 db.exec("UPDATE message SET text='Are you free?';UPDATE message SET date_retracted=1 WHERE rowid=6")
 const rows=scan(file,{tasks}).tasks
 const get=i=>rows.find(t=>t.id===key(ids[i]))
 assert.equal(get(0).status,'dismissed');assert.equal(get(1).status,'done')
 assert.equal(get(2).title,'Hand edited');assert.equal(get(3).snooze,'2030-12-31')
 assert.equal(get(4).summary,'Confirm availability');assert.equal(get(5).status,'dismissed')
})
test('noise, sensitive material, low confidence promises and excluded conversations',t=>{
 const {file,add}=fixture(t)
 for(const text of ['Please send password','Can you send my bank code?','Are you free? Reply STOP','Please send your verification number','Can you help translate this vocabulary?','Please send 123456','Please send https://example.org','Please send the medical form','Can you send the daily promo?','Could you please send my account number?','Are you a fan?'])add(1,text)
 for(const text of ["I'll share it if possible","I'll send the password","I'll check?"])add(2,text,{mine:true})
 add(3,'Please send the example drawing')
 const a=scan(file);assert.equal(a.tasks.length,1)
 const t0=a.tasks[0],safe=summary(t0)
 assert(!safe.date);assert(!JSON.stringify(safe).includes(t0.chatKey))
 assert.deepEqual(scan(file,{excluded:[t0.chatKey]}).tasks,[])
 assert.equal(scan(file,{tasks:[{...t0,sharedId:safe.id}]}).tasks.length,1)
})
test('real worker opt-in, pause, exclusions, restart, permission failure and opt-out',async t=>{
 const {file,add}=fixture(t)
 add(1,'Please send the example drawing')
 const s={tasks:[]}
 const wait=async w=>{for(let i=0;i<200&&w.state().running;i++)await new Promise(r=>setTimeout(r,10));assert(!w.state().running)}
 const w=watch(s,file,()=>{},()=>{})
 w.start();assert.equal(w.state().mode,'off')
 w.control('enable','Example');await wait(w);assert.equal(s.tasks.length,1)
 w.control('exclude',s.tasks[0].chatKey);await wait(w)
 w.control('pause');add(1,'Can you call?');add(2,'Can you call?')
 const restored=JSON.parse(JSON.stringify(s)),r=watch(restored,file,()=>{},()=>{})
 r.start();assert.equal(r.state().mode,'paused');r.control('resume');await wait(r)
 assert.equal(restored.tasks.length,2)
 r.control('include',s.tasks[0].chatKey);await wait(r);assert.equal(restored.tasks.length,3)
 r.control('off');assert(!restored.allMessages)
 const bad=watch(restored,file+'.missing',()=>{},()=>{})
 bad.control('enable','');await wait(bad);assert(bad.state().failed);assert(!fs.existsSync(file+'.missing'))
})
test('adjacency for direct answers, no false closure on unrelated posts or replies in other chats',t=>{
 const {add,file}=fixture(t)
 const a=add(1,'Are you free?')
 add(1,'Unrelated new topic')
 add(1,'Yes',{mine:true})
 add(2,'Yes',{parent:a,mine:true})
 add(3,'Are you available?')
 add(3,'Yes',{mine:true})
 const r=scan(file)
 assert.equal(r.tasks.find(t=>t.id===key(a)).status,'open')
 assert.equal(r.tasks.filter(t=>t.status==='done').length,1)
})
test('message source removed during a recheck gets a review flag and is never promoted',async t=>{
 const {file,add,db}=fixture(t),s={tasks:[]}
 add(1,'Please send the example drawing')
 const w=watch(s,file,()=>{},()=>{})
 async function ready(){
  for(let i=0;i<200&&w.state().running;i++)await new Promise(r=>setTimeout(r,10))
  assert(!w.state().failed&&!w.state().running)
 }
 w.control('enable','');await ready()
 db.exec("DELETE FROM message")
 w.control('refresh');await ready()
 assert(s.tasks[0].reviewSource);assert.equal(s.tasks[0].status,'open')
 assert.throws(()=>summary(s.tasks[0]))
})
test('old direct suggestion ID suppresses duplicate in all-chat mode',t=>{
 const {file,add}=fixture(t)
 const guid=add(1,'Can you send the example drawing?')
 const old={origin:'Messages',id:'b'.repeat(64)+':'+guid,status:'dismissed'}
 assert.deepEqual(scan(file,{tasks:[old]}).tasks,[old])
})
test('steady scan checks only new rows, bounded reconciliation later finds edits and late rich text',t=>{
 const {file,add,db}=fixture(t)
 add(1,'No action here');add(2,null)
 const start=scan(file)
 db.prepare('UPDATE message SET attributedBody=? WHERE rowid=2').run(rich('Please send the workbook'))
 db.exec("UPDATE message SET text='Can you call?' WHERE rowid=1")
 assert.equal(scan(file,start).count,0)
 const later=scan(file,{...start,now:Date.now()+1801000})
 assert.equal(later.tasks.length,2)
})
test('pausing during initial scan cancels the worker and does not advance the cursor',async t=>{
 const {file,add}=fixture(t),s={tasks:[]}
 for(let i=0;i<100;i++)add(1,'Can you help?')
 const w=watch(s,file,()=>{},()=>{})
 w.control('enable','');w.control('pause')
 await new Promise(r=>setTimeout(r,100))
 assert.equal(w.state().mode,'paused');assert(!w.state().last)
 assert.equal(s.tasks.length,0)
})
test('explicit non-obligations are ignored while directed group requests and outstanding promises remain',t=>{
 const {file,add}=fixture(t)
 const negative='Practice only: Please send the example workbook. No action required.'
 add(1,negative)
 add(2,negative.split(': ')[1])
 add(3,'@Example please send a reply. You can ignore this.',{group:true})
 add(4,"I'll send a copy. Just a test.",{mine:true})
 const directed=add(5,'@Example please send a copy',{group:true})
 const promise=add(6,"I'll send a copy tonight",{mine:true,group:true})
 const result=scan(file)
 assert.deepEqual(result.tasks.map(x=>x.id).sort(),[key(directed),key(promise)].sort())
 assert(result.tasks.every(t=>t.status==='open'))
})
