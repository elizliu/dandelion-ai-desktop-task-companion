addEventListener('DOMContentLoaded',()=>{
 if(pet)return
 const form=$('#noteForm'),dialog=$('#notes'),shared=$('#shared')
 let current
 function list(){
  form.hidden=true
  $('#events').replaceChildren(...state.notes.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(n=>
   el('button',n.date+' · '+n.title+' · '+n.status+(n.confirmed?'':' · unconfirmed')+(n.cloud?' · Dot':' · Mac'),()=>openNote(n))))
 }
 function links(){
  const select=form.elements.taskIds
  const options=state.tasks.filter(t=>!!t.cloud===shared.checked&&t.kind!==6).map(t=>{
   const id=t.cloud?t.id.slice(4):t.id
   return new Option(t.title,id,false,current.taskIds?.includes(id))
  })
  for(const id of current.taskIds||[])if(!options.some(o=>o.value===id))options.push(new Option('Unavailable task',id,false,true))
  select.replaceChildren(...options)
 }
 function openNote(n){
  current=n;form.reset();form.hidden=false
  for(const k of ['date','title','people','note','takeaways','commitments','uncertainty','status'])form.elements[k].value=n[k]||''
  shared.checked=!!n.cloud;shared.disabled=!!n.id||!state.connection.connected
  $('#deleteNote').hidden=!n.id;$('#deleteNote').textContent='Delete';$('#noteError').textContent=''
  links();form.elements.title.focus()
 }
 async function submit(remove){
  const data=new FormData(form)
  const record={...Object.fromEntries(data),id:current.id,updated:current.updated,rev:current.rev,taskIds:data.getAll('taskIds'),confirmed:$('#confirmed').checked}
  if(remove)record.status='deleted'
  try{state=await desk.call('note',{record,cloud:shared.checked});list()}
  catch{$('#noteError').textContent='Save failed. Check the connection or reopen the latest note.'}
 }
 $('#debriefs').onclick=()=>{list();dialog.showModal()}
 $('#closeNotes').onclick=()=>dialog.close()
 $('#newNote').onclick=()=>openNote({date:state.today,status:'pending'})
 $('#cancelNote').onclick=list
 shared.onchange=links
 form.onsubmit=e=>{e.preventDefault();submit(false)}
 $('#deleteNote').onclick=e=>{
  if(e.target.textContent==='Confirm deletion')submit(true)
  else e.target.textContent='Confirm deletion'
 }
})
