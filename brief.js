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
 const top=el('div',''),card=null,head=el('h2',t.title),change=el('button','Edit',()=>edit(t))
 top.className='briefTop';change.id='change';top.append(head,change)

 const dates=[card?.meta,t.origin==='Messages'?'Previously found · Messages':t.cloud?'Dot':'',t.status==='done'?'Completed'+(completionDay(t)?' '+shortDate(completionDay(t)):''):'',t.snooze?'Snoozed until '+shortDate(t.snooze):'',t.next?'Next action '+shortDate(t.next):'',t.date?'Due '+shortDate(t.date):''].filter(Boolean)
 const fallback=card?'':t.status==='done'?'This task is complete.':t.kind===5?'Check for a response before following up.':t.kind===4?'Check the conversation for a recent reply before responding.':t.kind===6?'Review eligibility and the deadline before deciding whether to pursue this.':t.kind===3?'Review the assignment or study materials and choose your next step.':''
 const note=(t.note||'').replace(/https:\/\/[^\s<>"']+/gi,'').trim()||fallback
 box.replaceChildren(top)
 if(dates.length)box.append(el('small',dates.join('  ·  ')))
 if(t.status==='done'){
  const details=el('details',''),label=el('label','Completion date'),date=el('input',''),error=el('p','')
  const summary=el('summary','Change completion date')
  date.type='date';date.max=state.today;date.value=completionDay(t);date.required=true
  label.append(date);error.setAttribute('role','alert')
  const apply=el('button','Save date',async()=>{
   if(!date.reportValidity())return
   apply.disabled=true
   try{await correctDay(t,date.value,store);if(current===t)editor.close()}
   catch{error.textContent='Date unchanged. Check for a Dot conflict or reopen the task.'}
   finally{apply.disabled=false}
  })
  apply.className='primary'
  details.id='completionEdit';details.append(summary,label,apply,error);box.append(details)
 }
 if(note)box.append(el('p',note))
 const links=sources(t)
 for(const [index,url] of links.entries()){
 const u=httpsLink(url);if(!u)continue
 const host=u.hostname
 const label=host==='mail.google.com'?'Gmail':host==='docs.google.com'?'Google Docs':host==='app.slack.com'?'Slack':host
 const b=el('button','Open source · '+(label+(links.length>1?' · '+(index+1):''))+' ↗',()=>call('url',u.href))
 b.className='resource';b.title=u.href;box.append(b)
 }

 const actions=el('div','')
 actions.className='taskActions'
 const done=el('button','Close',()=>editor.close())
 done.className='dismiss'
 const remove=el('button','Delete task',()=>{
  const confirm=$('#confirmDelete'),keep=$('#keepTask'),erase=$('#deleteNow')
  $('#deleteText').textContent=card?.title||t.title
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
