// Runs only with --smoke in a newly created temporary profile. No remote calls.
module.exports=async(pet,panel,app)=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
 const ui=code=>panel.webContents.executeJavaScript(code)
 const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const capture=async(window,name)=>{
  if(process.argv.includes('--screens')){
   const image=await window.webContents.capturePage()
   assert(!image.isEmpty())
   fs.writeFileSync(path.join(app.getPath('userData'),name+'.png'),image.toPNG(),{mode:0o600,flag:'wx'})
  }
 }
 try{
  await wait(950)
  for(const w of [pet,panel])assert(!w.isFocused()&&!w.isFocusable()&&w.getOpacity()===0)
  assert(await ui("$('#welcome').open&&!state.tasks.length&&!state.notes.length&&!state.hours&&!state.connection.connected&&state.monitor.mode==='off'"))
  await capture(panel,'welcome')
  await ui("$('#local').click()")
  await wait(250)
  if(process.argv.includes('--screens'))await wait(3600)
  await capture(pet,'lion')
  const m=require('./model')
  async function add(title,kind,days,more={}){
   const task={title,kind,date:days==null?'':m.day(days),status:'open',...more}
   await ui("desk.call('edit',"+JSON.stringify(task)+")")
  }
  await add('Plan the next exhibition',0,420)
  await add('Submit the conference abstract',0,72)
  await add('Summer fieldwork grant',6,15,{note:'Open to student teams'})
  await add('Museum design fellowship',6,20)
  await add('History essay',3,12,{next:m.day(3)})
  await add('Ecology quiz',3,5)
  await add('Reserve the rehearsal room',0,1)
  await add('Return library books',0,0)
  await ui("desk.call('edit',{...state.tasks[0],status:'done'})")
  await add('Check in about the poster proof',5,null,{next:m.day()})
  await ui("$('#quick input').value='Send slides to the design team';$('#quick').requestSubmit()")
  await wait(650)
  assert(await ui("state.tasks.length===10&&state.started&&!state.connection.connected&&!$('#welcome').open"))
  assert(await ui("[8,9,10].every(i=>document.querySelector('#view'+i+' article'))"))
  await capture(panel,'overview')
  await ui("$('#dates').scrollTop=$('#dates').scrollHeight")
  await wait(200)
  await capture(panel,'planning')
  await ui("document.querySelector('nav button:last-child').click()")
  await wait(150)
  assert(await ui("$('#view7 h3').dataset.day===state.today&&$('#view7').innerText.includes('Return library books')"))
  const saved=JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'tasks.json'),'utf8'))
  assert(saved.tasks.length===10&&!saved.dot&&!saved.allMessages)
  console.log('PASS empty first launch, local add, completion, Done and persistence')
  if(process.argv.includes('--screens'))console.log('FIXTURES '+app.getPath('userData'))
  app.exit(0)
 }catch(error){console.error(error);app.exit(1)}
}
