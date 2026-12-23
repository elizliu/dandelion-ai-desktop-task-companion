const $=s=>document.querySelector(s),pet=location.hash==='#pet',lion=$('#lion')
let state,tab=-1,current,timeout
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
 state=s;document.body.classList.toggle('quiet',s.quiet)
 const active=s.tasks.filter(t=>t.status==='open'&&t.kind!==6)
 const urgent=active.filter(t=>['Today','Overdue','Check in','Reply needed','Urgent'].includes(t.hint)).length
 if(pet){
 lion.classList.toggle("face-left",s.faceLeft)
 motion(s);lion.hidden=false;lion.classList.toggle('awake',s.open);lion.classList.toggle('bow',s.bow)
 $('b').textContent=urgent||''
 if(s.open)$('#fresh').hidden=true
 if(s.effect==='new'&&!s.open)$('#fresh').hidden=false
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
  group.append(head,list)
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
 const old=t.id&&prior.get(t.id),stamp=JSON.stringify([s.today,s.visibilityStore,t])
 if(i!==7&&old&&old._stamp===stamp){nodes.push(old);continue}
 const row=el('article',''),info=el('div','')
 row.dataset.id=t.id;row._stamp=stamp
 const button=(title,patch,help)=>{const b=el('button',title,()=>call('edit',{...t,...patch}));b.title=help||title;b.setAttribute('aria-label',b.title+' '+t.title);return b}
 const finished=t.status==='done'
 if(finished)row.className='finished'
 if(i!==6||finished)row.append(button(finished?'✓':'○',{status:finished?'open':'done'},finished?'Reopen':'Complete'))
 const meta=el('small',[t.reviewSource?'Check source':'',finished&&i===3?'Completed'+(completionDay(t)?' '+shortDate(completionDay(t)):''):'',t.snooze?'Snoozed to '+shortDate(t.snooze):'',t.next?'Next '+shortDate(t.next):'',t.date?(!finished&&t.date<s.today?'Overdue · ':'Due ')+shortDate(t.date):'',i===6?t.note:''].filter(Boolean).join(' · '))
 if(i===7){
 const date=completionDay(t)
 if(date!==lastDay){
  const heading=el('h3',date?new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Completion date unknown')
  heading.dataset.day=date;nodes.push(heading);lastDay=date
 }
 meta.textContent=''
 }else if(t.hint==='Overdue')meta.className='hot'
 info.append(el('button',t.title,()=>brief(t,s.visibilityStore)),meta);row.append(info)
 if(i===6&&!finished)row.append(button('Pursue',{kind:0,next:s.today}),button('Pass',{status:'dismissed'}))
 else if(i!==7){
  const action=finished?moveDoneButton(t,s.visibilityStore):el('button','',()=>call('snooze',{id:t.id,cloud:!!t.cloud}))
  action.replaceChildren(el('span','↗︎'),el('span',finished?'Dismiss':'Snooze'))
  action.classList.add('rowAction')
  action.title=finished?'Dismiss from Overview · Keep in Done':'Snooze +1 day'
  action.setAttribute('aria-label',action.title+' '+t.title)
  row.append(action)
 }
 nodes.push(row)
 }
 if(!nodes.length)nodes.push(el('p','Nothing here for now.'))
 const keep=new Set(nodes)
 for(const child of [...list.children])if(!keep.has(child))child.remove()
 nodes.forEach((node,j)=>{if(list.children[j]!==node)list.insertBefore(node,list.children[j]||null)})
 }
 for(const i of sections)part(i)
 boardKey=key
 }
 for(const k of ['quiet','bow','login'])$('#'+k).checked=s[k]
 for(const k of ['start','end','hours'])$('#'+k).value=s[k]
 const monitor=s.monitor,on=monitor.mode==='on',off=monitor.mode==='off'
 $('#targeted').hidden=!off
 $('#watchOff').hidden=$('#watchPause').hidden=off
 $('#watchScan').hidden=!on
 $('#watchPause').textContent=on?'Pause':'Resume'
 $('#watchOn').textContent=off?'Monitor all chats':'Save names and resume'
 $('#watchOn').hidden=!off&&!$('#myNames').dataset.dirty
 if(!off&&document.activeElement!==$('#myNames')&&!$('#myNames').dataset.dirty)$('#myNames').value=monitor.names
 const checked=monitor.last?' · Last checked '+new Date(monitor.last).toLocaleString():''
 $('#watchStatus').textContent=off?'All chats off':
  (on?(monitor.failed?'Unavailable · check Mac access or database compatibility. Will retry':monitor.running?'Checking all chats…':'All chats on'):'Paused')+checked+
  ' · '+monitor.count+' checked · '+monitor.unreadable+' unreadable or skipped'+(monitor.gap?' · Gap over 48 hours. Older texts skipped.':'')
 $('#excluded').replaceChildren(...monitor.excluded.map(id=>el('button','Include chat '+id.slice(0,5).toUpperCase()+' again',()=>call('monitor',{action:'include',value:id}))))
 $('#last').textContent=s.chats.length?s.chats.length+' selected · clears on quit':'Off · no chats selected'
 $('#chats').replaceChildren(...s.chats.map(c=>{
  const row=el('div','')
  row.append(el('p',c.alias+' · '+c.status))
  if(c.paused)row.append(el('button','Retry',()=>call('resumeChat',c.id)))
  row.append(el('button','Stop',()=>call('stopChat',c.id)))
  return row
 }))
 showSetup(s)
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
if(pet){
 let p
 lion.onpointerdown=e=>{if(e.button!==0)return;lion.setPointerCapture(e.pointerId);p=[e.clientX,e.clientY,false];call('start',{x:e.clientX,y:e.clientY})}
 lion.onpointermove=e=>{if(p&&(p[2]||Math.hypot(p[0]-e.clientX,p[1]-e.clientY)>4)){p[2]=true;call('move',{x:e.clientX,y:e.clientY})}}
 lion.onpointerup=e=>{if(p){if(!p[2])lion.onpointermove(e);call('stop');if(!p[2])call('toggle');p=null}}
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
 $('#settings').onclick=()=>$('#prefs').showModal()
 $('#back').onclick=()=>$('#prefs').close()
 $('#close').onclick=()=>call('toggle')
 $('#hide').onclick=()=>{$('#prefs').close();call('hide')}
 $('#myNames').oninput=()=>{$('#myNames').dataset.dirty='yes';$('#watchOn').hidden=false}
 $('#watchOn').onclick=()=>{
  delete $('#myNames').dataset.dirty;$('#contact').value='';$('#alias').value=''
  call('monitor',{action:'enable',value:$('#myNames').value})
 }
 $('#watchPause').onclick=()=>call('monitor',{action:state.monitor.mode==='on'?'pause':'resume'})
 $('#watchScan').onclick=()=>call('monitor',{action:'refresh'})
 $('#watchOff').onclick=()=>{delete $('#myNames').dataset.dirty;$('#myNames').value='';call('monitor',{action:'off'})}
 $('#check').onclick=async()=>{
  const person=$('#contact').value.trim(),alias=$('#alias').value
  if(!person)return
  try{await desk.call('check',{person,alias});$('#contact').value='';$('#alias').value=''}
  catch{$('#last').textContent='Check the exact phone or email, duplicate entries and eight-chat limit.'}
 }
 $('#off').onclick=()=>{$('#contact').value='';$('#alias').value='';call('stopAll')}
 $('#login').onchange=e=>call('login',e.target.checked)
 for(const k of ['quiet','bow'])$('#'+k).onchange=e=>call('prefs',{[k]:e.target.checked})
 for(const k of ['hours','start','end'])$('#'+k).onchange=e=>{
 if(e.target.checkValidity()&&+$('#start').value<+$('#end').value)call('prefs',{[k]:+e.target.value})
 else render(state)
 }
 document.onkeydown=e=>{if(e.key==='Escape'&&!$('dialog[open]'))call('toggle')}
}
desk.listen(render);call('get').then(render)
