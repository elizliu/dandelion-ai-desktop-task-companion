// Public source-beta self-test. Runs only with --smoke in an owner-only
// temporary profile; no actual account, messages, clipboard or native alerts.
module.exports=async(pet,panel,app)=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),m=require('./model')
 const ui=code=>panel.webContents.executeJavaScript(code),wait=ms=>new Promise(r=>setTimeout(r,ms))
 try{
  await wait(800)
  assert(!panel.isFocusable()&&panel.getOpacity()===0)
  assert(await ui("$('#welcome').open&&!state.started&&!state.tasks.length&&!state.connection.connected&&!$('#local')&&!$('#messagesPage')"))
  await assert.rejects(ui("desk.call('edit',{title:'Blocked',kind:0,status:'open'})"))
  await ui("$('#begin').click();$('#localBridge').open=true")
  const dir=path.join(app.getPath('userData'),'bridge');fs.mkdirSync(dir,{mode:0o700})
  const io=require('./bridge').files(dir),store=crypto.randomUUID(),record=(id,title,rev=1)=>({id,title,kind:0,date:m.day(),status:'open',manual:true,rev,sourceRevision:crypto.createHash('sha256').update(id+rev).digest('hex'),updated:new Date(Date.now()-9000000).toISOString()})
  const base=[record('baseline','Fictional existing task')]
  function publish(sequence,tasks){io.write('snapshot',{version:1,store,sequence,updated:new Date().toISOString(),tasks,debriefs:[]});io.write('ack',{version:1,store,sequence,receipts:[]})}
  publish(1,base)
  await ui("$('#testBridge').click()");await wait(220)
  assert(await ui("!$('#connectBridge').disabled&&!state.started"))
  await ui("$('#connectBridge').click()");await wait(240)
  assert(await ui("state.connection.connected&&state.started&&state.tasks.length===1&&!state.newCount"))
  await ui("$('#finish').click()");await wait(100)
  const incoming=record('new','Fictional newly discovered task',2)
  publish(2,[...base,incoming]);await ui("desk.call('refresh')");await wait(220)
  assert(await ui("state.newCount===1&&!$('#newToast').hidden&&!$('#discoveries').open"))
  await ui("$('#dismissNewToast').click();desk.call('refresh')");await wait(150)
  assert(await ui("state.newCount===1&&$('#newToast').hidden"))
  await ui("desk.call('toggle')");await wait(100);await ui("desk.call('toggle')");await wait(150)
  assert(await ui("$('#discoveries').open&&$('#newList').textContent.includes('Fictional newly discovered task')"))
  await ui("$('#seenNew').click()");await wait(150)
  assert(await ui("!state.newCount&&!$('#discoveries').open"))
  // Debriefs use the temporary profile and fictional bridge created above.
  const setNote=(selector,value)=>ui(`(()=>{
    const field=$( ${JSON.stringify(selector)} )
    field.value=${JSON.stringify(value)}
    field.dispatchEvent(new Event(field.tagName==='SELECT'?'change':'input',{bubbles:true}))
  })()`)
  const until=async predicate=>{
    for(let n=0;n<75;n++){if(await ui(predicate))return;await wait(40)}
    throw Error('Debrief state did not settle: '+predicate)
  }
  const saveNote=async()=>{
    await ui("$('#confirmed').click();$('#saveNote').click()")
    await until("!$('#noteBrowser').hidden")
  }
  await ui("$('#debriefs').click()")
  assert(await ui("$('#notes').open&&!$('#noteEmpty').hidden"))
  for(const [title,date,name] of [['Test Alpha','2025-07-02','Test Attendee, A'],['Test Beta','2025-07-04','Tést B']]){
    await ui("$('#newNote').click()")
    await setNote('#noteForm [name=title]',title)
    await setNote('#noteForm [name=date]',date)
    await setNote('#personEntry',name)
    await ui("$('#addPerson').click()")
    if(title==='Test Alpha'){
      await setNote('#noteForm [name=commitments]','Review sample plan')
      await setNote('#noteForm [name=status]','completed')
    }
    await saveNote()
  }
  assert(await ui("$('.eventText strong').textContent==='Test Beta'"))
  await setNote('#noteOrder','oldest')
  assert(await ui("$('.eventText strong').textContent==='Test Alpha'"))
  await setNote('#noteQuery','Attendee PLAN')
  assert(await ui("$('#events').childElementCount===1&&$('.eventMatch').textContent.includes('sample plan')"))
  await setNote('#noteStatus','pending')
  assert(await ui("!$('#noteEmpty').hidden"))
  await ui("$('#resetNotes').click();$('#newNote').click();$('#personEntry').focus()")
  await setNote('#personEntry','test b')
  assert(await ui("$('#recentPeople').textContent==='Tést B'"))
  await ui("for(const key of ['ArrowDown','Enter'])$('#personEntry').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))")
  assert(await ui("$('.personChip span').textContent==='Tést B'"))
  await ui("$('#shared').click();$('#personEntry').focus()")
  assert(await ui("!$('#personChips').childElementCount&&!$('#recentPeople').childElementCount"))
  await ui("$('#shared').click()")
  assert(await ui("$('.personChip span').textContent==='Tést B'"))
  await ui("$('#cancelNote').click();$('#closeNotes').click()")
  const saved=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'tasks.json'),'utf8'))
  assert.deepEqual(saved.notes.map(n=>n.people).sort(),['Test Attendee, A','Tést B'])
  await assert.rejects(ui("desk.call('note',{cloud:true,store:'unrelated',record:{}})"),/Reopen the current store/)
  console.log('PASS Debriefs search, date order, status, keyboard tags, store isolation and local persistence')
  await ui("desk.call('disconnect')");await wait(150)
  assert(await ui("state.started&&!state.connection.connected&&state.tasks.length===2"))
  console.log('PASS isolated source-beta first launch, mandatory Dot pairing, quiet baseline, clock-skew discovery popup, dismiss/reopen and disconnected cache')
  app.exit(0)
 }catch(e){console.error(e);app.exit(1)}
}
