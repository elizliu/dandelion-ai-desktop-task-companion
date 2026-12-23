const test=require('node:test'),assert=require('node:assert/strict'),m=require('./model')
test('calendar boundaries and overlapping categories',()=>{
 const d=new Date(2026,11,30,12)
 for(const [n,v] of [[-1,0],[0,0],[1,1],[2,2],[8,2],[9,null]]){
 const t={kind:5,status:'open',date:m.day(n,d)}
 assert.deepEqual(m.views(t,d),v===null?[]:[v])
 assert.deepEqual(m.views({...t,kind:6},d),[6])
 assert.deepEqual(m.views({...t,status:'done'},d),[7])
 }
 assert.deepEqual(m.views({status:'open',kind:3,date:m.day(6,d),next:m.day(0,d)},d),[3,2,0])
})
test('stale edit cannot undo completion',()=>{
 const tasks=require('./fixtures')(),first=tasks[0],done=m.apply(tasks,{...first,status:'done'})
 assert.throws(()=>m.apply(done,first));assert.equal(done.length,tasks.length)
 assert.deepEqual(m.views(m.apply(done,{...done[0],status:'open'})[0]),[3,2,0])
})
test('drag onto left display, unplug, relaunch with either saved coordinate',()=>{
 const place=require('./geometry'),main={x:0,y:30,width:1280,height:760},second={...main,x:-1280,y:-400}
 const moved=place({x:-1240,y:-387},second)
 assert.equal(moved.pos.x,-1240)
 const restored=place(moved.pos,main)
 for(const [layout,a] of [[moved,second],[restored,main],[place(restored.pos,main),main],[place(moved.pos,main),main],[place(null,main),main]]){
 for(const [x,y,w,h] of [[layout.pos.x,layout.pos.y,136,132],[...layout.panel,736,546]])assert.ok(x>=a.x&&y>=a.y&&x+w<=a.x+a.width&&y+h<=a.y+a.height)
 }
})
test('only recent direct requests; no bodies returned; later outgoing recognized',()=>{
 const {DatabaseSync}=require('node:sqlite'),fs=require('fs'),dir=fs.mkdtempSync('fixture-'),file=dir+'/db',db=new DatabaseSync(file),{check}=require('./messages')
 try{
 db.exec("CREATE TABLE handle(id); INSERT INTO handle VALUES('sample'),('other'); CREATE TABLE chat_handle_join(chat_id,handle_id); INSERT INTO chat_handle_join VALUES(1,1),(2,1),(2,2); CREATE TABLE chat_message_join(chat_id,message_id);CREATE TABLE message(guid,is_from_me,text,date,associated_message_type,item_type,error)")
 const add=(id,mine,text,chat=1,age=0)=>{
 db.prepare("INSERT INTO message VALUES(?,?,?,?,0,0,0)").run(String(id),mine,text,(Date.now()-978307200000-age+id*1000)*1e6)
 db.prepare("INSERT INTO chat_message_join VALUES(?,?)").run(chat,id)
 }
 add(1,0,'Can you send secret?',2);add(2,0,'Can you send password?');add(3,0,'Are you free?',1,72*3600000)
 assert.equal(check(file,'sample').id,undefined)
 add(4,0,'Could you send the workbook?')
 const r=check(file,'sample');assert.equal(r.answered,false);assert.ok(!JSON.stringify(r).includes('workbook'))
 add(5,1,"I'll send it to you");assert.equal(check(file,'sample').answered,true)
 assert.equal(check(file,'sample').promise.action,'Follow through · send')
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM message').get().n,5)
 }finally{db.close();fs.unlinkSync(file);fs.rmdirSync(dir)}
})

test('completed items stay in original groups today only, then Done alone',()=>{
 const a=require('./fixtures')(),t=a[0],done=m.apply(a,{...t,status:'done'})
 assert.deepEqual(m.views(done[0]),[7,...m.views(t)])
 assert.deepEqual(m.views(done[0],new Date(m.day(1)+'T00:00:00')),[7,3])
 const reopened=m.apply(done,{...done[0],status:'open'})
 assert.equal(reopened[0].completedDay,undefined)
 assert.deepEqual(m.views(reopened[0]),m.views(t))
})

test('follow-ups and waiting use regular lists without separate tabs',()=>{
 for(const kind of [4,5]){
 const t={kind,status:'open'}
 assert.deepEqual(m.views(t),[0])
 assert.deepEqual(m.views({...t,next:m.day(1)}),[1])
 assert.deepEqual(m.views({...t,date:m.day(5)}),[2])
 }
})

test('lion faces the close panel on both sides of a display',()=>{
 const place=require('./geometry')
 for(const x of [0,-1512]){
  const a={x,y:25,width:1512,height:850}
  const right=place(null,a),left=place({x:x+12,y:700},a)
  assert.equal(right.panel[0]+736-right.pos.x,22)
  assert.equal(right.faceLeft,true)
  assert.equal(left.pos.x+136-left.panel[0],7)
  assert.equal(left.faceLeft,false)
  assert.equal(right.panel[1]+546,right.pos.y+132)
 }
})
