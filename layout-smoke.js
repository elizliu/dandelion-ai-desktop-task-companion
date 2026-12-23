const assert=require('node:assert/strict')
module.exports=async(panel,ui,wait)=>{
 assert(!panel.isFocusable()&&!panel.isFocused()&&panel.getOpacity()===0)
 const driver=panel.webContents.debugger
 driver.attach('1.3')
 const key=async(key,code)=>{
  for(const type of ['rawKeyDown',...(key==='Enter'?['char']:[]),'keyUp'])await driver.sendCommand('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code,...(type==='char'?{text:'\r'}:{})})
  await wait(120)
 }
 try{
  await driver.sendCommand('Emulation.setFocusEmulationEnabled',{enabled:true})
  await ui(`$('#editor').close();window.originalBoard=state
   window.rowFixture=(title,patch={})=>({title,kind:0,status:'open',views:[0],...patch})
   window.testRows=[...Array.from({length:80},(_,i)=>rowFixture('Undated '+i)),
    rowFixture('Deadline',{date:state.today,next:state.tomorrow}),
    rowFixture('Waiting',{kind:5,next:state.today}),
    rowFixture('Reply',{kind:4,next:'2000-01-01'}),
    rowFixture('Urgent',{urgent:true}),rowFixture('Completed',{status:'done',date:'1999-01-01'}),
    rowFixture('Tomorrow item',{views:[1]}),rowFixture('Last item',{views:[2]}),
    ...Array.from({length:30},(_,i)=>rowFixture('Quiz '+i,{views:[3],kind:3}))]
   render({...state,tasks:testRows})
   $('#view3').scrollTop=65;$('#dates').focus()`)
  assert.deepEqual(await ui("[...document.querySelectorAll('#view0 article div button')].slice(0,5).map(b=>b.textContent)"),['Urgent','Reply','Deadline','Waiting','Undated 0'])
  assert(await ui("$('#view0 article:last-child').classList.contains('finished') && $('#dates').scrollHeight>$('#dates').clientHeight*3 && [0,1,2].every(i=>getComputedStyle($('#view'+i)).overflowY==='visible')"))
  const geometry=()=>ui("['footer','#quick','#view3'].map(s=>$(s).getBoundingClientRect().top).concat($('#view3').scrollTop)")
  const before=await geometry()
  await key('PageDown',34);await wait(300)
  assert(await ui("$('#dates').scrollTop>0 && $('#view0').scrollTop===0"),'keyboard scrolls the date column')
  assert(await ui("const ySaved=$('#dates').scrollTop;render(state);$('#dates').scrollTop===ySaved"))
  await ui("$('#dates').scrollTop=$('#dates').scrollHeight")
  assert(await ui("$('#view2').getBoundingClientRect().bottom<=$('#dates').getBoundingClientRect().bottom && $('#view0').getBoundingClientRect().bottom<$('#view1').getBoundingClientRect().top"))
  assert.deepEqual(await geometry(),before)
  assert(await ui("render({...state,tasks:[]});$('#dates').scrollHeight===$('#dates').clientHeight && $('#view0').offsetHeight<40 && $('#view2').getBoundingClientRect().bottom<$('#dates').getBoundingClientRect().bottom"))
  await ui("render(originalBoard);desk.call('edit',{title:'Local delete test',kind:0,status:'open'})")
  await ui("[...document.querySelectorAll('#view0 article div button')].find(b=>b.textContent==='Local delete test').click();$('#deleteTask').focus()")
  await key('Enter',13)
  assert.deepEqual(await ui("[$('#confirmDelete').open,document.activeElement.id]"),[true,'keepTask'],'safe default')
  await key('Escape',27)
  assert(await ui("!$('#confirmDelete').open && $('#editor').open && state.tasks.some(t=>t.title==='Local delete test'&&t.status==='open')"))
  await ui("$('#deleteTask').focus()")
  await key('Enter',13);await key('Tab',9)
  assert(await ui("document.activeElement===$('#deleteNow')"),'tab to confirm')
  await key('Enter',13)
  assert(await ui("!$('#editor').open && !$('#board').textContent.includes('Local delete test') && state.tasks.some(t=>t.title==='Local delete test' && t.status==='dismissed' && !t.views.length)"))
  await ui("brief(state.tasks.find(t=>t.origin==='Messages'))")
 }finally{driver.detach()}
}
