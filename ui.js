const $=s=>document.querySelector(s),pet=location.hash==='#pet',lion=$('#lion')
let state,tab=-1,current,timeout,lastOpen=false,newKey="",knownUnread=new Set(),toastItems=new Set()
const call=(a,v)=>desk.call(a,v).catch(e=>{
 $('output').hidden=false;$('output').textContent=e.message;setTimeout(()=>$('output').hidden=true,4000)
})
function el(tag,text,fn){
 const e=document.createElement(tag);e.textContent=text
 if(fn)e.onclick=fn
 return e
}
function shortDate(d){
 const year=d.slice(0,4)!==state.today.slice(0,4)?'numeric':undefined
 return new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year})
}
function completionDay(t){
 if(t.completedDay)return t.completedDay
 if(!t.completedAt&&t.kind===3&&t.completedOnAssessmentDate===true)return t.date||''
 const d=new Date(t.completedAt||NaN)
 if(!Number.isFinite(+d))return ''
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function newestDone(a,b){
 return completionDay(b).localeCompare(completionDay(a))||
 (Date.parse(b.completedAt)||0)-(Date.parse(a.completedAt)||0)
}
function todayOrder(a,b){
 const due=t=>t.snooze||[t.date,t.next].filter(Boolean).sort()[0]||'9999-12-31'
 return Number(a.status==='done')-Number(b.status==='done')||
  Number(!!b.urgent)-Number(!!a.urgent)||due(a).localeCompare(due(b))
}
function correctDay(t,day,store){
 const {id,rev,updated,cloud}=t
 return desk.call('completionDay',{id,rev,updated,cloud,previous:completionDay(t),day,store})
}
let dragged
function dropDay(node,day){
 if(!day||day>state.today)return
 node.ondragover=e=>{
  if(!dragged||completionDay(dragged.task)===day)return
  e.preventDefault();e.dataTransfer.dropEffect='move';node.classList.add('dropDay')
 }
 node.ondragleave=()=>node.classList.remove('dropDay')
 node.ondrop=async e=>{
  e.preventDefault();node.classList.remove('dropDay')
  const item=dragged;dragged=null
  if(!item||day===completionDay(item.task))return
  try{await correctDay(item.task,day,item.store)}
  catch{
   $('output').hidden=false;$('output').textContent='Date unchanged. Review the latest task and Dot conflicts.'
   setTimeout(()=>$('output').hidden=true,4000)
  }
 }
}
let renderedTab, boardKey, pressing=false, deferred=false
if(!pet){
 // Keep the pressed target in place through click dispatch, even if its record updates.
 $('#board').addEventListener('pointerdown',e=>{if(e.button===0)pressing=true})
 function release(){
  if(!pressing)return
  pressing=false
  if(deferred){
   deferred=false
   setTimeout(()=>render({...state,effect:undefined}),0)
  }
 }
 for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,release)
 window.addEventListener('pointermove',e=>{if(!e.buttons)release()})
}
function render(s){
 const newlyOpened=s.open&&!lastOpen;lastOpen=!!s.open
 state=s;document.body.classList.toggle('quiet',s.quiet)
 const active=s.tasks.filter(t=>t.status==='open'&&t.kind!==6)
 const urgent=active.filter(t=>['Today','Overdue','Check in','Reply needed','Urgent'].includes(t.hint)).length
 if(pet){
 lion.classList.toggle("face-left",s.faceLeft)
 motion(s);lion.hidden=false;lion.classList.toggle('awake',s.open);lion.classList.toggle('bow',s.bow)
 $('b').textContent=urgent||''
 $('#fresh').hidden=!(s.newCount&&!s.open)
 if(s.effect){
 clearTimeout(timeout);lion.classList.remove('wake','bounce','new','sleep')
 if(!s.quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 lion.classList.add(s.effect);timeout=setTimeout(()=>lion.classList.remove(s.effect),s.effect==="wake"?(s.bow?4200:2050):s.effect==="sleep"?(s.bow?1350:1100):740)
 }}
 return
 }
 $('main').hidden=false;
 const quickDate=$('#quickDate')
 if(!quickDate.dataset.edited&&document.activeElement!==quickDate)quickDate.value=s.today
 if(s.effect==='wake'&&!s.quiet&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('main').animate([{opacity:.65,transform:'scale(.97)'},{opacity:1,transform:'scale(1)'}],{duration:190});

 $('#count').textContent=urgent+' urgent   ·   '+active.length+' outstanding'
 // Keep the wheel target and pointer-down controls alive across background updates.
 const key=JSON.stringify([tab,s.today,s.visibilityStore,s.tasks])
 if(pressing&&key!==boardKey)deferred=true
 else if(key!==boardKey){
 const board=$('#board')
 const ranges=horizon(s.today),sections=tab===-1?[...ranges.ids,3,6]:[tab]
 const names=[...s.names,'Next 30 Days','Next Year','Later']
 if(renderedTab!==tab){
 $('nav').replaceChildren(...[-1,7].map(i=>{
 const b=el('button',i<0?'Overview':s.names[i],()=>{tab=i;render(state)});if(i===tab)b.className='selected';return b
 }))
 const left=el('div',''),right=el('div','')
 board.replaceChildren(left);board.classList.toggle('single',tab!==-1)
 if(tab===-1){
  left.id='dates';left.tabIndex=0
  left.setAttribute('role','region');left.setAttribute('aria-label','Tasks by date')
  board.append(right)
 }
 for(const i of sections){
  const group=el('div',''),head=el('h2',names[i]),list=el('section','')
  list.id='view'+i
  if(i!==7){
   const add=el('button','+',()=>edit({title:'',kind:[3,6].includes(i)?i:0,date:i===6?'':horizon(state.today).start[i]||state.today,status:'open'}))
   add.setAttribute('aria-label','Add task to '+names[i]);head.append(add)
  }
  if(i===3||i===6){
   // Keep the title and gutter in the same native scroll container as the rows.
   group.className='sidePane';list.tabIndex=0
   list.setAttribute('aria-label',names[i])
   list.append(head);group.append(list)
  }else group.append(head,list)
  ;(i===3||i===6?right:left).append(group)
 }
 renderedTab=tab
 }
 function part(i){
 const list=$('#view'+i),nodes=[]
 const prior=new Map([...list.querySelectorAll('article')].map(row=>[row.dataset.id,row]))
 let lastDay=null
 const orderDate=t=>i>=8?ranges.inGroup(t,i):t.snooze||t.next||t.date||''
 const chronological=(a,b)=>Number(a.status==='done')-Number(b.status==='done')||orderDate(a).localeCompare(orderDate(b))||
   (i>=8?String(a.id||'').localeCompare(String(b.id||'')):0)
 for(const t of s.tasks.filter(t=>t.views.includes(i)).sort(i===7?newestDone:i===0?todayOrder:chronological)){
 const card=null,title=t.title
 const old=t.id&&prior.get(t.id),stamp=JSON.stringify([s.today,s.visibilityStore,t,card])
 if(i!==7&&old&&old._stamp===stamp){nodes.push(old);continue}
 const row=el('article',''),info=el('div','')
 row.dataset.id=t.id;row._stamp=stamp
 const button=(title,patch,help)=>{const b=el('button',title,()=>call('edit',{...t,...patch}));b.title=help||title;b.setAttribute('aria-label',b.title+' '+title);return b}
 const finished=t.status==='done'
 if(finished)row.className='finished'
 if(i!==6||finished)row.append(button(finished?'✓':'○',{status:finished?'open':'done'},finished?'Reopen':'Complete'))
 const meta=el('small',[card?.meta,t.reviewSource?'Check source':'',finished&&i===3?'Completed'+(completionDay(t)?' '+shortDate(completionDay(t)):''):'',t.snooze?'Snoozed to '+shortDate(t.snooze):'',t.next?'Next '+shortDate(t.next):'',t.date?(!finished&&t.date<s.today?'Overdue · ':'Due ')+shortDate(t.date):'',i===6?t.note:''].filter(Boolean).join(' · '))
 if(i===7){
 const date=completionDay(t)
 if(date!==lastDay){
  const heading=el('h3',date?new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Completion date unknown')
  heading.dataset.day=date;dropDay(heading,date);nodes.push(heading);lastDay=date
 }
 row.draggable=true
 row.title='Drag to another completion date or open for a date picker'
 row.ondragstart=e=>{
  dragged={task:t,store:s.visibilityStore}
  e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-dandelion-day','move')
 }
 row.ondragend=()=>{dragged=null;document.querySelectorAll('.dropDay').forEach(n=>n.classList.remove('dropDay'))}
 dropDay(row,date)
 meta.textContent=''
 }else if(t.hint==='Overdue')meta.className='hot'
 info.append(el('button',title,()=>brief(t,s.visibilityStore)),meta);row.append(info)
 if(i===6&&!finished)row.append(button('Pursue',{kind:0,next:s.today}),button('Pass',{status:'dismissed'}))
 else if(i!==7){
  const action=finished?moveDoneButton(t,s.visibilityStore):el('button','',()=>call('snooze',{id:t.id,cloud:!!t.cloud}))
  action.replaceChildren(el('span','↗︎'),el('span',finished?'Dismiss':'Snooze'))
  action.classList.add('rowAction')
  action.title=finished?'Dismiss from Overview · Keep in Done':'Snooze +1 day'
  action.setAttribute('aria-label',action.title+' '+title)
  row.append(action)
 }
 nodes.push(row)
 }
 if(!nodes.length)nodes.push(el('p','Nothing here for now.'))
 if(i===3||i===6)nodes.unshift(list.querySelector(':scope > h2'))
 const keep=new Set(nodes)
 for(const child of [...list.children])if(!keep.has(child))child.remove()
 nodes.forEach((node,j)=>{if(list.children[j]!==node)list.insertBefore(node,list.children[j]||null)})
 }
 for(const i of sections)part(i)
 boardKey=key
 }
 for(const k of ['quiet','bow','login'])$('#'+k).checked=s[k]
 for(const k of ['start','end','hours'])$('#'+k).value=s[k]
 showSetup(s)
 renderDiscoveries(s,newlyOpened)
}
function renderDiscoveries(s,newlyOpened){
 const items=s.newItems||[],dialog=$('#discoveries'),button=$('#newDiscoveries')
 button.hidden=!items.length;button.textContent='New · '+items.length
 if(!s.open&&dialog.open)dialog.close()
 const keys=new Set(items.map(x=>x.key))
 if(!s.open||newlyOpened)toastItems.clear()
 else for(const item of items)if(!knownUnread.has(item.key))toastItems.add(item.key)
 knownUnread=keys
 for(const key of toastItems)if(!keys.has(key))toastItems.delete(key)
 const key=JSON.stringify(items)
 if(key!==newKey){
  newKey=key
  $('#newSummary').textContent=items.length===1?'Dot found one new item.':items.length+' new items since your last review.'
  $('#newList').replaceChildren(...items.map(item=>{
   const row=el('article',''),body=el('div',''),heading=el('strong',item.title)
   const meta=el('small',[item.category,item.date?'Due '+shortDate(item.date):'No date',item.source,item.foundAt?'Found '+new Date(item.foundAt).toLocaleDateString('en-US',{month:'short',day:'numeric'}):'',item.status==='done'?'Completed':''].filter(Boolean).join(' · '))
   body.append(heading,meta)
   row.append(body)
   const view=el('button',item.available?'View task':'Reconnect to view',()=>{
    const task=state.tasks.find(t=>t.cloud&&t.id==='dot/'+item.id&&state.visibilityStore===item.store)
    if(task){dialog.close();brief(task,state.visibilityStore)}
   })
   view.disabled=!item.available;row.append(view);return row
  }))
 }
 if(!items.length&&dialog.open)dialog.close()
 if(s.open&&newlyOpened&&items.length&&!$('dialog[open]')){toastItems.clear();dialog.showModal()}
 if(dialog.open)toastItems.clear()
 renderToast(items,s.open)
}
function renderToast(items,open){
 const rows=items.filter(x=>toastItems.has(x.key)),opps=rows.filter(x=>x.kind===6).length,tasks=rows.length-opps
 const label=[tasks&&tasks+' new '+(tasks===1?'task':'tasks'),opps&&opps+' new '+(opps===1?'opportunity':'opportunities')].filter(Boolean).join(' and ')
 const toast=$('#newToast')
 toast.hidden=!open||!rows.length||!!state.quiet
 $('#newToastMessage').textContent=label

}

function edit(t){
 $('#editError').hidden=true;$('#brief').hidden=true;$('#edit').hidden=false
 $('#edit h2').textContent=t.id?'Edit task':'Add task'
 current=t;const f=$('#edit').elements
 f.kind.replaceChildren(...[0,3,4,5,6].map(i=>new Option(state.names[i]&&i?state.names[i]:'General',i)))
 for(const k of ['title','kind','date','next','snooze','note'])f[k].value=t[k]??''
 $('#urgentLocal').hidden=!(state.connection.bridge&&state.connection.connected&&(!t.id||t.cloud));$('#urgent').checked=!!t.urgent;f.links.value=[t.url,...(t.links||[])].filter(Boolean).join('\n')
 f.links.setCustomValidity('');f.links.oninput=()=>f.links.setCustomValidity('')
 if(!$('#editor').open)$('#editor').showModal()
 f.title.focus()
}
let cancelDrag
if(pet){
 let p
 cancelDrag=()=>{
  if(!p)return
  const id=p.id
  p=null
  if(lion.hasPointerCapture(id))lion.releasePointerCapture(id)
  call('stop')
 }
 lion.onpointerdown=e=>{
  if(e.button!==0||p)return
  lion.setPointerCapture(e.pointerId)
  p={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
  call('start',{x:p.x,y:p.y})
 }
 function track(e){
  if(p.moved||Math.hypot(p.x-e.clientX,p.y-e.clientY)>4){
   p.moved=true
   call('move',{x:e.clientX,y:e.clientY})
  }
 }
 lion.onpointermove=e=>{
  if(!p||e.pointerId!==p.id)return
  if(!(e.buttons&1))return cancelDrag()
  track(e)
 }
 lion.onpointerup=e=>{
  if(!p||e.pointerId!==p.id||e.button!==0)return
  if(!p.moved)track(e)
  const click=!p.moved
  cancelDrag()
  if(click)call('toggle')
 }
 lion.onpointercancel=lion.onlostpointercapture=e=>{if(p?.id===e.pointerId)cancelDrag()}
 window.addEventListener('blur',cancelDrag)
 lion.onclick=e=>{if(!e.detail)call('toggle')}
}else{
 $('#quickDate').oninput=e=>{e.target.dataset.edited='true'}
 $('#quick').onsubmit=async e=>{
 e.preventDefault()
 const input=$('#quick input'),submit=$('#quick button'),draft=input.value,title=draft.trim()
 if(!title||submit.disabled)return
 const ids=new Set(state.tasks.map(t=>t.id))
 submit.disabled=true
 try{
  const field=$('#quickDate'),date=field.value||state.today
  const result=await call('edit',{title,status:'open',kind:0,date})
  if(!result)return
  if(input.value===draft){
   input.value=''
   if(field.value===date){delete field.dataset.edited;field.value=state.today}
  }
  if(tab===7){tab=-1;render(state)}
  const added=result.tasks.find(t=>!ids.has(t.id)&&t.title===title)
  if(added)[...document.querySelectorAll('#dates article')].find(row=>row.dataset.id===added.id)?.scrollIntoView({block:'nearest'})
 }finally{submit.disabled=false}
 }
 $('#edit').onsubmit=async e=>{
 e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.title=data.title.trim();data.kind=+data.kind;data.urgent=$('#urgent').checked
 const links=[...new Set(data.links.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]
 if(state.connection.bridge&&state.connection.connected&&(!current.id||current.cloud)&&links.length>11){
  const input=e.target.elements.links;input.setCustomValidity('Use one main link and up to ten additional links.');input.reportValidity();return
 }
 if(links.some(x=>!httpsLink(x))){const input=e.target.elements.links;input.setCustomValidity('Use one https:// link per line.');input.reportValidity();return}
 data.url=links.shift()||'';data.links=links
 try{await desk.call('edit',{...current,...data});$('#editor').close()}catch(err){$('#editError').textContent=err.message;$('#editError').hidden=false}
 }
 $('#cancel').onclick=()=>current?.id?brief(current):$('#editor').close()
 $('#editor').oncancel=e=>{if(current?.id&&!$('#edit').hidden){e.preventDefault();brief(current)}}
 $('#close').onclick=()=>call('toggle')
 $('#hide').onclick=()=>{$('#prefs').close();call('hide')}
 $('#newDiscoveries').onclick=()=>{if(state.newItems?.length&&!$('dialog[open]')){toastItems.clear();renderToast(state.newItems,state.open);$('#discoveries').showModal()}}
 $('#viewNewToast').onclick=()=>$('#newDiscoveries').click()
 $('#dismissNewToast').onclick=()=>{toastItems.clear();renderToast(state.newItems,state.open)}
 $('#laterNew').onclick=$('#laterNewFooter').onclick=()=>$('#discoveries').close()
 $('#seenNew').onclick=async()=>{
  const keys=(state.newItems||[]).map(x=>x.key)
  $('#seenNew').disabled=true
  try{const result=await call('seenNew',keys);if(result)$('#discoveries').close()}
  finally{$('#seenNew').disabled=false}
 }
 $('#login').onchange=e=>call('login',e.target.checked)
 for(const k of ['quiet','bow'])$('#'+k).onchange=e=>call('prefs',{[k]:e.target.checked})
 for(const k of ['hours','start','end'])$('#'+k).onchange=e=>{
 if(e.target.checkValidity()&&+$('#start').value<+$('#end').value)call('prefs',{[k]:+e.target.value})
 else render(state)
 }
 document.onkeydown=e=>{if(e.key==='Escape'&&!$('dialog[open]'))call('toggle')}
}
if(!pet){
 const healthCounts={wheel:0,pointer:0,click:0}
 for(const [event,key] of [['wheel','wheel'],['pointerdown','pointer'],['click','click']])
  window.addEventListener(event,()=>{healthCounts[key]=Math.min(100000,healthCounts[key]+1)},{capture:true,passive:true})
 desk.onHealthPing(token=>{
  if(!Number.isSafeInteger(token))return
  desk.healthPong({token,mainVisible:!$('main').hidden,dialogOpen:!!$('dialog[open]'),pressing,deferred,dragging:!!dragged,rendererVisible:document.visibilityState==='visible',
   rows:document.querySelectorAll('#board article').length,nav:document.querySelectorAll('nav button').length,...healthCounts})
  for(const k in healthCounts)healthCounts[k]=0
 })
}
desk.onRestore(()=>{
 if(pet){cancelDrag();return}
 pressing=false;dragged=null
 document.querySelectorAll('.dropDay').forEach(n=>n.classList.remove('dropDay'))
 if(deferred&&state){deferred=false;render({...state,effect:undefined})}
 // Never displace a form, open dialog or text selection.
 if(!$('dialog[open]')&&document.activeElement===document.body)
  ($('#dates')||$('nav .selected'))?.focus({preventScroll:true})
})
desk.listen(({resetPosition,...view})=>{
 // Only the explicit tray command resets scroll. Never replay on refresh,
 // display changes, opening a task or a normal hide/show.
 if(resetPosition&&pet)cancelDrag()
 render(view)
 if(resetPosition&&!pet&&tab===-1){
  for(const list of document.querySelectorAll('#dates,#view3,#view6'))list.scrollTop=0
 }
})
call('get').then(render)
