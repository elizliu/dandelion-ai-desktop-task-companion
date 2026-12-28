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
  await ui("desk.call('disconnect')");await wait(150)
  assert(await ui("state.started&&!state.connection.connected&&state.tasks.length===2"))
  console.log('PASS isolated source-beta first launch, mandatory Dot pairing, quiet baseline, clock-skew discovery popup, dismiss/reopen and disconnected cache')
  app.exit(0)
 }catch(e){console.error(e);app.exit(1)}
}
