function httpsLink(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u:null}catch{return null}
}
function sources(t){
 return [...new Set([t.url,...(t.links||[]),...(t.note||'').match(/https:\/\/[^\s<>"']+/gi)?.map(s=>s.replace(/[.,;!?]+$/,''))||[]].filter(Boolean))]
}
function moveDoneButton(t,store,editor){
 const b=el('button','Move to Done',async()=>{
  const {id,cloud,rev,updated,status,completedDay,completedAt,completedOnAssessmentDate,date}=t
  try{
   await desk.call('moveDone',{id,cloud,store,rev,updated,status,completedDay,completedAt,completedOnAssessmentDate,date})
   if(editor&&current===t)editor.close()
  }catch{
   const msg=el('p','Couldn’t move this task. Check its latest version and try again.')
   msg.setAttribute('role','alert')
   b.replaceWith(msg)
  }
 })
 b.className='moveDone'
 b.title='Hide from Overview on this Mac and keep the original completion date in Done'
 b.setAttribute('aria-label','Move to Done '+t.title)
 return b
}
function brief(t,store=state.visibilityStore){
 current=t
 const box=$('#brief'),editor=$('#editor')
 $('#edit').hidden=true;box.hidden=false
 const top=el('div',''),head=el('h2',t.title),change=el('button','Edit',()=>edit(t))
 top.className='briefTop';change.id='change';top.append(head,change)

 const dates=[t.origin==='Messages'?'Messages · on this Mac':t.cloud?'Dot':'',t.status==='done'?'Completed':'',t.snooze?'Snoozed until '+shortDate(t.snooze):'',t.next?'Next action '+shortDate(t.next):'',t.date?'Due '+shortDate(t.date):''].filter(Boolean)
 const fallback=t.status==='done'?'This task is complete.':t.kind===5?'Check for a response before following up.':t.kind===4?'Check the conversation for a recent reply before responding.':t.kind===6?'Review eligibility and the deadline before deciding whether to pursue this.':t.kind===3?'Review the assignment or study materials and choose your next step.':''
 const note=(t.note||'').replace(/https:\/\/[^\s<>"']+/gi,'').trim()||fallback
 box.replaceChildren(top)
 if(dates.length)box.append(el('small',dates.join('  ·  ')))
 if(note)box.append(el('p',note))
 const links=sources(t)
 for(const [index,url] of links.entries()){
 const u=httpsLink(url);if(!u)continue
 const host=u.hostname
 const label=host==='mail.google.com'?'Gmail':host==='docs.google.com'?'Google Docs':host==='app.slack.com'?'Slack':host
 const b=el('button','Open source · '+(label+(links.length>1?' · '+(index+1):''))+' ↗',()=>call('url',u.href))
 b.className='resource';b.title=u.href;box.append(b)
 }

 if(t.origin==='Messages'&&t.summary&&!t.reviewSource&&!t.manual&&!t.snooze&&t.status==='open'){
  const preview=el('p','Move only “'+t.summary+'” as an undated open task. The shared task replaces this local suggestion. Future replies won’t close it. No alias, contact, message or link will be sent.')
  const move=el('button',state.connection.connected?'Move suggestion to Dot':'Connect Dot in Settings to move this suggestion')
  move.disabled=!state.connection.connected
  move.onclick=()=>{
   move.textContent='Confirm move to my private store'
   move.onclick=async()=>{
    move.disabled=true
    try{await desk.call('shareSummary',{id:t.id,rev:t.rev});editor.close()}
    catch{preview.textContent='Unable to move. Check sync status and reopen the task.'}
   }
  }
  box.append(preview,move)
 }
 if(t.chatKey&&t.origin==='Messages'){
  if(t.reviewSource)box.append(el('p','The source is unavailable or unreadable. Check Messages before acting.'))
  box.append(el('p','Suggested from a recent '+(t.group?'group':'direct')+' conversation. The label identifies the chat on this Mac. The time is when the text arrived. Check Messages before acting.'))
  if(state.monitor.mode!=='off'&&!state.monitor.excluded.includes(t.chatKey)){
   box.append(el('button','Exclude this chat from future checks',async()=>{
    if(await call('monitor',{action:'exclude',value:t.chatKey}))editor.close()
   }))
  }
 }
 const actions=el('div','')
 actions.className='taskActions'
 const done=el('button','Close',()=>editor.close())
 done.className='dismiss'
 const remove=el('button','Delete task',()=>{
  const confirm=$('#confirmDelete'),keep=$('#keepTask'),erase=$('#deleteNow')
  $('#deleteText').textContent=t.title
  $('#deleteScope').textContent=t.cloud?
   'This removes it from all lists and queues deletion in your shared store. You can’t undo this here.':
   t.origin==='Messages'?'Dismiss this suggestion on this Mac. The conversation in Messages stays unchanged.':
   'This removes it from all lists on this Mac. You can’t undo this here.'
  $('#deleteError').textContent=''
  keep.disabled=erase.disabled=false
  keep.onclick=()=>confirm.close()
  confirm.oncancel=e=>{if(keep.disabled)e.preventDefault()}
  erase.onclick=async()=>{
   keep.disabled=erase.disabled=true
   try{
    await desk.call('edit',{...t,status:'dismissed'})
    confirm.close();editor.close()
   }catch{
    keep.disabled=false
    $('#deleteError').textContent='Couldn’t delete this task. Reopen its latest version and check sync status.'
    keep.focus()
   }
  }
  confirm.showModal();keep.focus()
 })
 if(!t.cloud&&t.origin==='Messages')remove.textContent='Not a task · Dismiss'
 remove.id='deleteTask'
 actions.append(remove)
 if(t.status==='done'&&t.views?.some(i=>i!==7))actions.append(moveDoneButton(t,store,editor))
 actions.append(done);box.append(actions)
 if(!editor.open)editor.showModal()
 done.focus({preventScroll:true});editor.scrollTop=0
}
