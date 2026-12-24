const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const m=require('./model')
module.exports=async(panel,ui,wait,dir,restart)=>{
 assert(!panel.isFocused()&&!panel.isFocusable()&&panel.getOpacity()===0)
 const driver=panel.webContents.debugger
 driver.attach('1.3')
 const fire=(type,params)=>driver.sendCommand('Input.dispatch'+type+'Event',params)
 const point=selector=>ui(`(()=>{const el=document.querySelector(${JSON.stringify(selector)}),r=el.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);if(document.elementFromPoint(x,y)!==el)throw Error('Covered');return {x,y}})()`)
 async function click(selector,mid){
  const p=await point(selector)
  for(const type of ['mousePressed','mouseReleased']){
   await fire('Mouse',{...p,type,button:'left',clickCount:1})
   if(type==='mousePressed'&&mid)await mid()
  }
  await wait(100)
 }
 const scroll=async deltaY=>{await fire('Mouse',{type:'mouseWheel',x:180,y:164,deltaX:0,deltaY});await wait(60)}
 const enter=async()=>{
  for(const type of ['rawKeyDown','char','keyUp'])await fire('Key',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='char'?{text:'\r'}:{})})
  await wait(180)
 }
 const input=async value=>{
  for(const part of value.split(' ')){
   await driver.sendCommand('Input.insertText',{text:part+' '})
   await wait(50)
  }
 }
 const io=require('./bridge').files(path.join(dir,'bridge'))
 const pause=async()=>{await ui("desk.call('refresh')");await wait(55)}
 try{
  await driver.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true})
  if(restart){
   await ui("desk.call('toggle')");await pause()
   assert(await ui("$('#view9').textContent.includes('Future workshop')"))
   assert(await ui("state.connection.pending===6 && state.tasks.some(t=>t.title==='Quick keyboard') && state.tasks.some(t=>t.title==='Quick mouse') && state.tasks.some(t=>t.title==='Section edited')"))
   assert(await ui("state.tasks.filter(t=>(t.title==='Local assessment'||t.id==='dot/row-65')&&t.views.join()==='7'&&t.completedDay===state.today).length===2"))
   await ui("document.querySelector('nav button:last-child').click()")
   assert(await ui("['Local assessment','Synthetic item 65'].every(title=>[...document.querySelectorAll('#view7 article div button')].filter(b=>b.textContent.startsWith(title)).length===1)&&$('#view7 h3').dataset.day===state.today"))
   assert(await ui("!$('#view7 .rowAction') && !$('#view7 .moveDone')"))
   await ui("$('#view7 article[data-id=\"dot/row-65\"] div button').click()")
   assert(await ui("$('#brief .resource').title==='https://example.org/resource'"))
   await ui("$('#editor').close()")
   await ui("[...document.querySelectorAll('#view7 article')].find(r=>r.textContent.includes('Local assessment')).firstElementChild.click()")
   await wait(160)
   await ui("document.querySelector('nav button').click()")
   assert(await ui("state.tasks.some(t=>t.title==='Local assessment'&&t.status==='open'&&t.views.includes(0)&&t.views.includes(3))"))
   await ui("[...document.querySelectorAll('#view0 article')].find(r=>r.textContent.includes('Local assessment')).firstElementChild.click()")
   await wait(150)
   await ui("brief(state.tasks.find(t=>t.title==='Local assessment'))")
   await click('#brief .moveDone')
   assert(await ui("state.tasks.find(t=>t.title==='Local assessment').views.join()==='7' && !$('#editor').open"))
   assert.equal(io.read('outbox').operations.length,6)
   assert.equal(await ui("state.tasks.find(t=>t.title==='Quick keyboard').snooze"),m.day(4))
   return
  }
  fs.mkdirSync(path.join(dir,'bridge'),{mode:0o700})
  const store=require('node:crypto').randomUUID()
  const tasks=Array.from({length:134},(_,i)=>({id:'row-'+i,title:'Synthetic item '+i,kind:i<10||i===65?3:0,date:m.day(i<110?0:i<120?1:3),rev:1,updated:new Date().toISOString(),status:i>=65&&i<110?'done':'open',...(i>=65&&i<110?{completedViews:[0],completedDay:m.day()}:{})}))
  for(const i of [0,1,65,66])tasks[i].title+=' — '+('wrapped example title '.repeat(5)).trim()
  for(const i of [0,65,120])tasks[i].url='https://example.org/resource'
  io.write('snapshot',{version:1,store,sequence:1,updated:new Date().toISOString(),tasks,debriefs:[]})
  io.write('ack',{version:1,store,sequence:1,receipts:[]})
  await ui("$('#begin').click()");await ui("desk.call('testBridge')");await ui("desk.call('connectBridge')")
  await ui("$('#finish').click()");await wait(100)
  await ui("desk.call('edit',{...state.tasks.find(t=>t.title==='Local assessment'),status:'done'})")
  for(const [i,n] of [[8,9],[9,31],[10,null]]){
   await ui("$('#view"+i+"').previousElementSibling.querySelector('button').click()")
   const date=await ui("$('#edit').elements.date.value")
   if(n)assert.equal(date,m.day(n))
   else assert(date>=m.day(366)&&date<=m.day(367))
   assert.equal(await ui("$('#edit').elements.kind.value"),'0')
   await ui("$('#cancel').click()")
  }
  await ui("$('#quickDate').value='"+m.day(60)+"';$('#quickDate').dispatchEvent(new Event('input'));$('#quick input').value='Future workshop'")
  await pause()
  await ui("$('#quick').requestSubmit()")
  await wait(180)
  assert(await ui("$('#view9').textContent.includes('Future workshop') && $('#quickDate').value===state.today"))
  await ui("$('#dates').scrollTop=0")
  const created=io.read('outbox').operations
  assert.equal(created.length,1)
  tasks.push({...created[0].record,rev:1})
  io.write('snapshot',{version:1,store,sequence:2,updated:new Date().toISOString(),tasks,debriefs:[]})
  io.write('ack',{version:1,store,sequence:2,receipts:[{operationId:created[0].operationId,status:'applied',rev:1}]})
  await pause()
  for(let i=0;i<3;i++)await ui("desk.call('edit',{title:'Pending "+i+"',kind:0,status:'open',date:state.today})")
  const dbFile=path.join(dir,'synthetic.db')
  const {populate,database}=require('./watch-fixture')
  populate(dbFile)
  const {add,db}=database(dbFile)
  for(let i=0;i<512;i++)add(i+200,'Synthetic small talk')
  db.close()
  await ui("desk.call('monitor',{action:'enable',value:'Example'})")
  for(let i=0;i<100&&!await ui('state.monitor.count>=512 && !state.monitor.running');i++)await wait(50)
  assert(await ui("state.connection.pending===3 && state.monitor.count>=512 && $('#dates').scrollHeight>2000"))
  const geometry=await ui(`(()=>{
   const center=r=>r.y+r.height/2
   const sets=['#dates','#view3'].map(selector=>{
    const rows=[...document.querySelectorAll(selector+' article')]
    const xs=[],ys=[],checks=[]
    let wrapped=0
    for(const row of rows){
     const arrow=row.querySelector('.rowAction'),title=row.querySelector(':scope > div > button')
     const label=row.classList.contains('finished')?'Dismiss from Overview · Keep in Done':'Snooze +1 day'
     if(!arrow||arrow.title!==label||!arrow.getAttribute('aria-label').startsWith(label)||arrow.firstElementChild.textContent!=='↗︎'||row.querySelectorAll(':scope > button').length!==2||getComputedStyle(arrow).opacity!=='1')throw Error('Unexpected action')
     const r=arrow.getBoundingClientRect(),t=title.getBoundingClientRect()
     if(r.width<26||r.height<26||r.x<t.right)throw Error('Hit area')
     if(t.height>30)wrapped++
     xs.push(arrow.firstElementChild.getBoundingClientRect().x);ys.push(Math.abs(center(r)-t.y-parseFloat(getComputedStyle(title).lineHeight)/2))
     checks.push(Math.abs(center(r)-center(row.firstElementChild.getBoundingClientRect())))
    }
    return {count:rows.length,wrapped,spread:Math.max(...xs)-Math.min(...xs),line:Math.max(...ys),check:Math.max(...checks)}
   })
   return sets
  })()`)
  console.log('Arrow alignment in CSS pixels',geometry)
  for(const column of geometry)assert(column.wrapped>=3&&column.spread===0&&column.line<1&&column.check===0)
  const mouse=(x,y)=>fire('Mouse',{type:'mouseMoved',x:Math.round(x),y:Math.round(y)})
  const media=value=>driver.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value}]})
  const readHover=()=>ui(`(()=>{
   const b=$('#qaHover'),icon=b.firstElementChild,label=b.lastElementChild
   const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}
   const row=b.parentElement,title=row.querySelector(':scope > div > button')
   return {icon:rect(icon)[0],label:label.textContent,opacity:+getComputedStyle(label).opacity,
    layout:[rect(row),rect(title),rect(b),$('#view3').scrollTop,$('#view3').scrollHeight],
    duration:getComputedStyle(icon).transitionDuration,
    clear:icon.getBoundingClientRect().right-5<=label.getBoundingClientRect().left&&label.scrollWidth<=label.clientWidth,
    hover:b.matches(':hover'),keyboard:b.matches(':focus-visible')}
  })()`)
  // Hidden windows can composite later than the nominal transition duration.
  async function settledHover(x,y,opacity){
   for(let i=0;i<30;i++){
    await mouse(x+i%2,y)
    await wait(45)
    const sample=await readHover()
    if(sample.hover===!!opacity&&sample.opacity===opacity)return sample
   }
   throw Error('Hover did not settle')
  }
  for(const [index,expected] of [[0,'Snooze'],[65,'Dismiss']]){
   await mouse(10,10)
   await ui(`document.querySelector('#view3 article[data-id="dot/row-${index}"] .rowAction').id='qaHover';$('#qaHover').scrollIntoView({block:'center'})`)
   await wait(150)
   const rest=await readHover(),[x,y,w,h]=rest.layout[2]
   assert.equal(rest.opacity,0);assert.equal(rest.label,expected);assert.equal(rest.duration,'0s')
   assert(rest.layout[1][3]>30)
   const shown=await settledHover(x+w-14,y+h/2,1)
   assert(shown.hover&&shown.opacity===1&&shown.clear&&rest.icon-shown.icon===42)
   assert.deepEqual(shown.layout,rest.layout)
   for(const dx of [40,22,11]){
    await mouse(x+dx,y+h/2);await wait(35)
    assert(await ui("$('#qaHover').matches(':hover') && getComputedStyle($('#qaHover').lastElementChild).opacity==='1'"))
   }
   await mouse(10,10);await wait(70)
   assert.equal((await readHover()).opacity,0)
   await ui("$('#qaHover').parentElement.querySelector(':scope > div > button').focus()")
   for(const type of ['rawKeyDown','keyUp'])await fire('Key',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9})
   await wait(70)
   const focused=await readHover()
   assert(focused.keyboard&&focused.opacity===1&&!focused.hover)
   await ui("$('#qaHover').blur()")
   await media('no-preference');await wait(220)
   const normal=await readHover()
   assert.equal(normal.duration,'0.15s')
   const moved=await settledHover(x+w-14,y+h/2,1)
   assert.equal(moved.opacity,1);assert.equal(normal.icon-moved.icon,42)
   assert.deepEqual(moved.layout,normal.layout)
   await settledHover(10,10,0)
   assert.equal((await readHover()).opacity,0)
   await media('reduce')
   await ui("$('#qaHover').removeAttribute('id')")
  }
  assert(await ui("!$('#editor').open && state.connection.pending===3 && state.tasks.find(t=>t.id==='dot/row-65').views.includes(3) && !state.tasks.find(t=>t.id==='dot/row-0').snooze"))
  console.log('PASS both hover labels, Tab, motion preferences, stable wrapped layout and pointer travel')
  await ui(`document.querySelector('#view0 article[data-id="dot/row-0"] div button').id='sourceTitle';$('#sourceTitle').scrollIntoView({block:'center'})`)
  await wait(120);await click('#sourceTitle',pause)
  assert(await ui("$('#editor').open&&$('#brief .resource').innerText.startsWith('Open source')&&state.connection.pending===3"))
  assert(await ui("$('#brief .resource').title==='https://example.org/resource'"))
  await click('#brief .resource') // external launch blocked in QA
  await ui("$('#editor').close();$('#dates').scrollTop=0")
  await wait(100)
  assert(await ui("[8,9,10].every(i=>getComputedStyle($('#view'+i)).overflowY==='visible')"))
  const plus='#dates h2 button'
  await ui("window.initialDates=$('#dates');$('#dates').focus()")
  await click(plus,pause)
  const probe=await ui("[initialDates===$('#dates'),$('#editor').open]")
  console.log('Stable date column, add click survived refresh',probe)
  assert.deepEqual(probe,[true,true])
  await click('#cancel')
  await ui("window.refreshes=0;window.storm=setInterval(()=>{render({...state,tasks:state.tasks.map(t=>t.id==='row-133'?{...t,note:String(refreshes)}:t),monitor:{...state.monitor,count:++refreshes}})},32)")
  await ui("desk.call('monitor',{action:'refresh'})")
  for(let i=0;i<6;i++)await scroll(95)
  await wait(160)
  assert(await ui("$('#dates').scrollTop>280 && initialDates===$('#dates')"),'wheel across updates')
  const offset=await ui("$('#dates').scrollTop")
  await pause()
  assert.equal(await ui("$('#dates').scrollTop"),offset)
  await click('#quick input')
  await input('Quick keyboard')
  assert(await ui("document.activeElement===$('#quick input') && $('#quick input').value.trim()==='Quick keyboard'"))
  await enter()
  assert(await ui("state.connection.pending===4 && state.tasks.filter(t=>t.title==='Quick keyboard').length===1 && !$('#quick input').value"))
  await click('#quick input');await input('Quick mouse');await click('#quick button',pause)
  assert(await ui("state.connection.pending===5 && state.tasks.filter(t=>t.title==='Quick mouse').length===1"))
  await scroll(-5000);await wait(200)
  await click(plus,pause)
  await input('Section new')
  await pause()
  assert(await ui("$('#edit').elements.title.value.trim()==='Section new' && document.activeElement===$('#edit').elements.title"))
  await click('#edit .primary')
  assert(await ui("state.connection.pending===6 && !$('#editor').open"))
  await ui("clearInterval(storm);window.newRow=[...document.querySelectorAll('#view0 article div button')].find(x=>x.textContent.trim()==='Section new');newRow.scrollIntoView({block:'center'});newRow.id='qaTarget'")
  await wait(100);await click('#qaTarget');await click('#change')
  await ui("$('#edit').elements.title.select()")
  await input('Section edited');await pause()
  await click('#edit .primary')
  await wait(150)
  assert(await ui("state.tasks.some(t=>t.title.trim()==='Section edited')&&refreshes>20"))
  assert.equal(io.read('outbox').operations.length,6)
  await ui("window.suggestion=state.tasks.find(t=>t.origin==='Messages'&&t.status==='open');brief(suggestion)")
  assert(await ui("$('#deleteTask').textContent.includes('Not a task')"))
  await ui("$('#deleteTask').click();$('#deleteNow').click()")
  await wait(180);await ui("desk.call('monitor',{action:'refresh'})")
  await wait(300)
  assert(await ui("!$('#editor').open && !state.tasks.some(t=>t.id===suggestion.id&&t.status==='open') && state.connection.pending===6"))
  // Rapid activations before a repaint, then another pointer click after refresh.
  await ui(`window.quickId=state.tasks.find(t=>t.title==='Quick keyboard').id
   window.snoozeButton=i=>[...document.querySelectorAll('#view'+i+' article')].find(r=>r.dataset.id===quickId)?.lastElementChild
   const button=snoozeButton(0)
   if(button.title!=='Snooze +1 day')throw Error('Missing snooze label')
   button.click();button.click();button.click()`)
  await wait(250);await pause()
  assert.equal(await ui("state.tasks.find(t=>t.id===quickId).snooze"),m.day(3))
  await ui("snoozeButton(2).scrollIntoView({block:'center'});snoozeButton(2).id='qaSnooze'")
  await wait(120);await click('#qaSnooze',async()=>{
   await ui("render({...state,tasks:state.tasks.map(t=>t.id===quickId?{...t,note:'Changed during press'}:t)})")
   assert(await ui("!!$('#qaSnooze')"))
  });await pause()
  assert.equal(await ui("state.tasks.find(t=>t.id===quickId).snooze"),m.day(4))
  assert(await ui("state.tasks.find(t=>t.id===quickId).date===state.today && snoozeButton(2).parentNode.innerText.includes('Snoozed to') && state.connection.pending===6"))
  const before=io.read('outbox')
  await ui(`window.findMove=title=>[...document.querySelectorAll('#view0 article')].find(r=>r.textContent.includes(title)).querySelector('.moveDone')
   window.localTime=state.tasks.find(t=>t.title==='Local assessment').completedAt
   findMove('Local assessment').focus()`)
  await enter()
  assert(await ui("state.tasks.find(t=>t.title==='Local assessment').views.join()==='7' && state.tasks.find(t=>t.title==='Local assessment').completedAt===localTime"))
  await ui("findMove('Synthetic item 65').id='qaMove';$('#qaMove').scrollIntoView({block:'center'})")
  await wait(100);await click('#qaMove',pause);await pause()
  assert(await ui("state.tasks.find(t=>t.id==='dot/row-65').views.join()==='7' && ![...document.querySelectorAll('#board article')].some(r=>/Local assessment|Synthetic item 65/.test(r.textContent))"))
  assert.deepEqual(io.read('outbox').operations,before.operations)
  // Recreate two old duplicate drafts behind real, immutable first sends.
  for(const index of [122,123]){
   const id='dot/row-'+index
   for(const days of [4,5,4])await ui("desk.call('edit',{...state.tasks.find(t=>t.id==='"+id+"'),snooze:'"+m.day(days)+"'})")
  }
  const extra=io.read('outbox').operations.filter(o=>['row-122','row-123'].includes(o.record.id))
  assert.equal(extra.length,2)
  const snapshot=io.read('snapshot')
  snapshot.sequence=3;snapshot.updated=new Date().toISOString()
  for(const op of extra){
   const index=snapshot.tasks.findIndex(t=>t.id===op.record.id)
   snapshot.tasks[index]={...op.record,rev:2,sourceRevision:(index===122?'a':'b').repeat(64)}
  }
  const ack={version:1,store,sequence:3,receipts:extra.map(op=>({operationId:op.operationId,status:'applied',rev:2}))}
  io.write('snapshot',snapshot);io.write('ack',ack)
  await pause()
  assert.equal(await ui("state.connection.pending"),6)
  assert.deepEqual(io.read('outbox').operations,before.operations)
  assert.deepEqual(io.read('ack'),ack)
  assert.deepEqual(io.read('snapshot'),snapshot)
  assert(!panel.isFocused())
 }finally{driver.detach()}
}
