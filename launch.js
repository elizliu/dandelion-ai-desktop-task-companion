// Only invoked for a synthetic smoke profile. No production credentials or messages.
module.exports=async(pet,panel,app)=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
 const dir=app.getPath('userData')
 const ui=js=>panel.webContents.executeJavaScript(js)
 const wait=n=>new Promise(resolve=>setTimeout(resolve,n))
 async function settled(){
  for(let i=0;i<100;i++){
   if(await ui("state.monitor.mode==='on'&&!state.monitor.running&&!!state.monitor.last&&!state.monitor.failed"))return
   await wait(100)
  }
  throw Error('All-chat check did not finish')
 }
 const restart=process.argv.includes('--again')
 const report=result=>fs.writeFileSync(path.join(dir,restart?'second.txt':'first.txt'),result)
 try{
  await wait(900)
  assert(await pet.webContents.executeJavaScript("matchMedia('(prefers-reduced-motion: reduce)').matches"))
  assert(await pet.webContents.executeJavaScript("$('#cub').dataset.playing==='false'"))
  if(process.argv.includes('--stress')){
   await require('./stress')(panel,ui,wait,dir,restart)
   report('PASS busy profile '+(restart?'restart':'interaction'))
   app.exit(0);return
  }
  if(restart){
   await settled()
   assert(await ui("state.monitor.mode==='on'&&state.tasks.filter(t=>t.chatKey).length===4"))
   await ui("$('#watchOff').click()")
   await wait(180)
   assert(await ui("state.monitor.mode==='off'"))
   assert(await ui("state.started && state.tasks.length===9 && state.tasks.some(t=>t.status==='dismissed') && !state.chats.length && state.tasks.some(t=>t.title==='Local restart test')"))
   assert(!panel.isVisible())
   await ui("desk.call('toggle')")
   await wait(300)
   assert(await ui("!$('#welcome').open && $('#view0').textContent.includes('Local restart test')"))
   require('electron').powerMonitor.emit('resume')
   await wait(200)
   assert(await ui("state.tasks.length===9 && !state.connection.connected"))
  }else{
   assert(panel.isVisible())
   assert(await ui("$('#welcome').open && !state.tasks.length && !state.hours && !state.connection.connected"))
   fs.writeFileSync(path.join(dir,'welcome.png'),(await panel.webContents.capturePage()).toPNG())
   await ui("$('#begin').click()")
   await wait(300)
   assert(await ui("$('#dot').open && $('#connect').disabled && $('#prompt').value.includes('DandeLion')"))
   await ui("$('#testBridge').click()")
   await wait(180)
   assert(await ui("$('#bridgeResult').innerText.includes('Bridge offline') && $('#connectBridge').disabled"))
   await ui("$('#advanced').open=true;$('#endpoint').value='http://fixture.invalid';$('#testDot').click()")
   await wait(200)
   assert(await ui("$('#httpsResult').innerText.includes('Invalid connection') && $('#connect').disabled"))
   const dirBridge=path.join(dir,'bridge')
   fs.mkdirSync(dirBridge,{mode:0o700})
   const setup=require('./bridge').files(dirBridge)
   const pair={version:1,store:require('node:crypto').randomUUID(),sequence:1}
   setup.write('snapshot',{...pair,updated:new Date().toISOString(),tasks:[],debriefs:[]})
   setup.write('ack',{...pair,receipts:[]})
   await ui("desk.call('testBridge')");await ui("desk.call('connectBridge')")
   await ui("desk.call('disconnect')");await ui("$('#finish').click()")
   await wait(400)
   assert(await ui("state.started && state.tasks.length===2"))
   await ui("$('#debriefs').click();$('#newNote').click();$('#noteForm').elements.title.value='Workshop';$('#confirmed').click();$('#noteForm').elements.taskIds.selectedIndex=0;$('#noteForm').requestSubmit()")
   await wait(250)
   assert(await ui("state.notes.length===1 && state.notes[0].taskIds[0]===state.tasks[0].id && state.tasks.length===2"))
   await ui("$('#events button').click();$('#deleteNote').click();$('#deleteNote').click()")
   await wait(250)
   assert(await ui("!state.notes.length && state.tasks.length===2"))
   await ui("$('#closeNotes').click();$('#settings').click();$('#contact').value=['first','example.invalid'].join('@');$('#alias').value='Sample';$('#check').click()")
   await wait(180)
   await ui("$('#contact').value=['second','example.invalid'].join('@');$('#check').click()")
   await wait(180)
   assert(await ui("state.chats.length===2 && state.tasks.length===4 && !$('#contact').value"))
   await ui("$('#chats button').click()")
   await wait(180)
   assert(await ui("state.chats.length===1"))
   await ui("$('#off').click();$('#back').click()")
   await wait(180)
   assert(await ui("!state.chats.length && state.tasks.length===4"))
   assert(await ui("brief(state.tasks.find(t=>t.origin==='Messages'));$('#brief').innerText.includes('No alias') && !!$('#brief button:disabled')"))
  }
  if(!restart){
   await require('./layout-smoke')(panel,ui,wait)
   const bridgeDir=path.join(dir,'bridge')
   const io=require('./bridge').files(bridgeDir)
   const store=io.read('snapshot').store
   const note={type:'debrief',id:'event-session',title:'Practice',note:'Separate note',date:'2026-01-10',confirmed:false,status:'pending',taskIds:['task-1'],people:'',takeaways:'Takeaway',commitments:'',uncertainty:'Unverified',rev:1,updated:new Date().toISOString(),sourceRevision:'e'.repeat(64)}
   const publish=(sequence,tasks,receipts)=>{
    io.write('snapshot',{version:1,store,updated:new Date().toISOString(),sequence:sequence+1,tasks,debriefs:[note]})
    io.write('ack',{version:1,store,sequence:sequence+1,receipts})
   }
   const example={id:'task-1',title:'Staging only',kind:0,status:'open',rev:1,updated:new Date().toISOString(),sourceRevision:'a'.repeat(64)}
   publish(1,[example],[])
   await ui("$('#editor').close();$('#settings').click();$('#setup').click();$('#testBridge').click()")
   await wait(250)
   assert(await ui("!$('#connectBridge').disabled && $('#bridgeResult').innerText.includes('"+store+"')"))
   await ui("$('#connectBridge').click()")
   await wait(200)
   assert(await ui("state.connection.bridge && state.connection.connected && $('#dotStatus').innerText.includes('Files updated')"))
   await ui("$('#finish').click();brief(state.tasks.find(t=>t.origin==='Messages'));$('#brief > button:first-of-type').click()")
   await wait(100)
   assert(await ui("$('#brief').innerText.includes('Confirm move')"))
   await ui("$('#brief > button:first-of-type').click()")
   await wait(200)
   const out=io.read('outbox')
   assert.equal(out.operations.length,1)
   assert(!/example.invalid|Sample|messageKey|synthetic-/.test(JSON.stringify(out)))
   const op=out.operations[0]
   assert.equal(op.record.title,'Reply in Messages')
   assert(await ui("state.connection.pending===1"))
   publish(2,[example,{...op.record,rev:1,sourceRevision:'b'.repeat(64)}],[{operationId:op.operationId,status:'applied',rev:1}])
   await ui("desk.call('refresh')")
   await wait(200)
   assert(await ui("state.connection.pending===0 && state.tasks.filter(t=>t.cloud).length===2"))
   assert(!io.read('outbox').operations.length)
   await ui("brief(state.tasks.find(x=>x.id==='dot/task-1'));$('#deleteTask').click();$('#deleteNow').click()")
   await wait(150)
   const change=io.read('outbox').operations[0]
   assert.equal(change.base.sourceRevision,example.sourceRevision)
   assert.equal(change.record.status,'dismissed')
   assert(await ui("state.connection.pending===1 && state.tasks.find(x=>x.id==='dot/task-1').views.length===0"))
   const removed={...change.record,rev:2,sourceRevision:'c'.repeat(64)}
   publish(3,[removed,{...op.record,rev:1,sourceRevision:'b'.repeat(64)}],[{operationId:change.operationId,status:'applied',rev:2}])
   await ui("desk.call('refresh')")
   assert(await ui("!state.connection.pending && state.tasks.find(x=>x.id==='dot/task-1').views.length===0"))
   assert.equal(io.read('outbox').operations.length,0)
   assert(await ui("$('#debriefs').click();$('#events button').innerText.includes('unconfirmed')"))
   assert(await ui("$('#events button').click();$('#noteForm').elements.note.value==='Separate note' && $('#noteForm').elements.takeaways.value==='Takeaway' && !$('#confirmed').checked"))
   await ui("$('#confirmed').click();$('#noteForm').elements.people.value='Example';$('#noteForm').requestSubmit()")
   await wait(250)
   const noteChange=io.read('outbox').operations.find(x=>x.record.type==='debrief')
   assert.equal(noteChange.base.sourceRevision,note.sourceRevision)
   assert.equal(noteChange.base.confirmed,false)
   assert.equal(noteChange.record.confirmed,true)
   assert.equal(noteChange.record.note,note.note)
   assert.equal(noteChange.record.people,'Example')
   await ui("desk.call('disconnect')")
   assert(!io.read('outbox').active)
   require('./watch-fixture').populate(path.join(dir,'synthetic.db'))
   assert(await ui("state.monitor.mode==='off'"))
   await ui("$('#closeNotes').click();$('#settings').click();$('#myNames').value='Example';$('#watchOn').click()")
   await wait(220);await settled()
   assert(await ui("state.tasks.filter(t=>t.chatKey).length===4 && state.monitor.count>128 && state.monitor.unreadable===1 && $('#watchStatus').innerText.includes('Last checked')"))
   assert(await ui("state.tasks.filter(t=>t.chatKey).every(t=>!t.date&&!t.cloud)"))
   await ui("$('#watchPause').click()")
   await wait(200);assert(await ui("state.monitor.mode==='paused'"))
   await ui("$('#watchPause').click()")
   await wait(180);await settled()
   assert(await ui("state.tasks.filter(t=>t.chatKey).length===4"))
   const saved=fs.readFileSync(path.join(dir,'tasks.json'),'utf8')
   assert(!/mock-guid|synthetic workbook|synthetic schedule|Everyday conversation/.test(saved))
   assert.deepEqual(io.read('outbox').operations,[])
  }
  report('PASS '+(restart?'restart and simulated resume':'onboarding, reduced motion, selected chats, local bridge, safe summary, receipt, v4 debrief, continuous scroll, keyboard deletion shared tombstone and all-chat SQLite scan')+' · notification API supported '+require('electron').Notification.isSupported())
  app.exit(0)
 }catch(e){report(String(e.stack));app.exit(1)}
}

// QA-only upgrade fixture. An old local welcome flag must never unlock the board.
module.exports.legacy=s=>{
 const m=require('./model')
 s.started=true
 for(const title of process.argv.includes('--stress')?['Local assessment']:['Local restart test','Local delete test']){
  s.tasks=m.apply(s.tasks,{title,kind:title==='Local assessment'?3:0,date:m.day(),status:'open'})
 }
}
