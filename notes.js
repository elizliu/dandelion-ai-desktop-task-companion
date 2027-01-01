addEventListener('DOMContentLoaded',()=>{
 if(pet)return
 const dialog=$('#notes'),browser=$('#noteBrowser'),form=$('#noteForm'),fields=form.elements
 const query=$('#noteQuery'),status=$('#noteStatus'),order=$('#noteOrder'),events=$('#events')
 const shared=$('#shared'),error=$('#noteError'),confirmed=$('#confirmed'),remove=$('#deleteNote')
 const input=$('#personEntry'),box=$('#peopleBox'),raw=$('#peopleRaw'),mode=$('#peopleMode')
 const menu=$('#personMenu'),choices=$('#recentPeople'),chips=$('#personChips')
 const label={pending:'Pending',skipped:'Skipped',completed:'Completed'}
 const searchable=['title','people','note','takeaways','commitments','uncertainty']
 const names=['title','date','status','note','takeaways','commitments','uncertainty']
 const folded=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
 const lines=s=>s.split(/\r\n|\n|\r/).filter(x=>x.trim())
 const recent=(a,b)=>b.date.localeCompare(a.date)||b.updated.localeCompare(a.updated)
 const ref=n=>(n.cloud?'dot/':'local/')+n.id
 const liveNotes=()=>state.notes.filter(n=>n.status!=='deleted'&&(!n.cloud||state.connection.connected))
 const make=(tag,cls,text)=>{const node=el(tag,text);node.className=cls;return node}
 let current,scope,busy=false,remember,people='',options=[],active=-1,editDot=false
 let drafts=new Map(),listKey=''
 function row(n,words){
  const button=make('button','eventRow',''),date=make('time','eventDate','')
  button.type='button';button.dataset.note=ref(n);date.dateTime=n.date
  const [year,,day]=n.date.split('-')
  const shortMonth=new Date(n.date+'T12:00:00').toLocaleDateString('en-US',{month:'short'})
  date.append(el('span',shortMonth),el('strong',String(+day)))
  if(year!==state.today.slice(0,4))date.append(el('small',year))
  date.setAttribute('aria-label',shortMonth+' '+day+', '+year)
  const copy=make('span','eventText',''),people=lines(n.people).join('  ·  ')
  copy.append(el('strong',n.title),make('span','eventNames',people||'No attendees listed'))
  // Show why a note matched without exposing its text in the unfiltered list.
  if(words.length){
    const visible=folded(n.title+' '+n.people)
    const term=words.find(w=>!visible.includes(w))
    if(term){
      const k=searchable.slice(2).find(k=>folded(n[k]).includes(term))
      if(k){
        const t=n[k].replace(/\s+/g,' '),hit=folded(t).indexOf(term)
        let at=hit>38?hit-20:0
        if(at){const space=t.lastIndexOf(' ',at);if(space>=at-12)at=space+1}
        const hint=make('span','eventMatch','')
        hint.append(el('span',({note:'Notes',takeaways:'Takeaways',commitments:'Commitments',uncertainty:'Uncertain details'})[k]+' · '),
          document.createTextNode((at?'…':'')+t.slice(at,at+120)))
        copy.append(hint)
      }
    }
  }
  const side=make('span','eventSide',''),chip=make('span','eventStatus',label[n.status])
  chip.dataset.status=n.status
  side.append(chip,el('small',(n.confirmed?'':'Unconfirmed · ')+(n.cloud?'Dot':'On Mac')))
  button.append(date,copy,side);button.title=n.title+(people?'\n'+people:'')
  button.onclick=()=>openNote(n)
  return button
 }
 function results(keep=false){
  const notes=liveNotes(),words=folded(query.value).trim().split(/\s+/).filter(Boolean)
  const rows=notes.filter(n=>{
   if(status.value&&status.value!==n.status)return false
   if(!words.length)return true
   const text=searchable.map(k=>folded(n[k])).join(' ')
   return words.every(q=>text.includes(q))
  }).sort(order.value==='oldest'?(a,b)=>recent(b,a):recent)
  const old=keep?events.scrollTop:0,focus=events.contains(document.activeElement)?document.activeElement.dataset.note:null
  events.replaceChildren(...rows.map(n=>row(n,words)));events.hidden=!rows.length
  $('#noteCount').textContent=rows.length===notes.length?String(rows.length):rows.length+' of '+notes.length
  const empty=$('#noteEmpty');empty.hidden=!!rows.length
  empty.querySelector('h3').textContent=notes.length?'No matching debriefs':'Your first debrief'
  empty.querySelector('p').textContent=notes.length?'Try another name or change the status filter.':'Save who was there, what you learned and what you promised.'
  $('#resetNotes').hidden=!notes.length
  events.scrollTop=old
  if(focus)([...events.children].find(x=>x.dataset.note===focus)||query).focus({preventScroll:true})
  listKey=JSON.stringify(state.notes)
 }
 function browse(focus=true){
  closeSuggestions();current=null;drafts.clear();people='';form.reset();form.hidden=true;browser.hidden=false
  dialog.setAttribute('aria-labelledby','notesTitle');chips.replaceChildren();fields.taskIds.replaceChildren()
  results(true)
  if(focus){
   const prior=[...events.children].find(b=>b.dataset.note===remember)
   ;(prior||(!remember?$('#newNote'):query)).focus()
  }
 }
 function reset(){
  query.value='';status.value='';results();query.focus()
 }
 query.oninput=()=>results()
 for(const select of [order,status])select.onchange=()=>results()
 $('#resetNotes').onclick=reset
 $('#debriefs').onclick=()=>{
   query.value='';status.value='';order.value='newest';remember=null;scope=state.visibilityStore
   browse(false);events.scrollTop=0;dialog.showModal()
   ;(events.children.length?query:$('#newNote')).focus()
 }
 $('#closeNotes').onclick=()=>dialog.close()
 $('#newNote').onclick=()=>openNote({date:state.today,status:'pending'})
 $('#cancelNote').onclick=()=>{if(!busy)browse()}
 dialog.onclose=()=>{
   closeSuggestions();current=null;drafts.clear();people='';form.reset()
   chips.replaceChildren();fields.taskIds.replaceChildren();events.replaceChildren()
   query.value='';listKey='';error.textContent='';$('#debriefs').focus({preventScroll:true})
 }
 dialog.oncancel=e=>{
   if(busy){e.preventDefault();return}
   if(current){e.preventDefault();if(!menu.hidden)closeSuggestions();else browse()}
 }
 function closeSuggestions(){
  active=-1;options=[];menu.hidden=true;choices.replaceChildren()
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')
 }
 function validStore(){return !editDot||(state.connection.connected&&state.visibilityStore===scope)}
 function suggest(){
  closeSuggestions()
  if(!current||!validStore()||!raw.hidden||document.activeElement!==input)return
  const taken=new Set(lines(people)),q=folded(input.value.trim()),seen=new Set()
  // Exact display strings only. Commas, accents and case never identify or merge people.
  for(const n of liveNotes().filter(n=>!!n.cloud===editDot).sort(recent)){
    for(const name of lines(n.people)){
      if(taken.has(name)||seen.has(name)||!folded(name).includes(q))continue
      seen.add(name);if(seen.size===8)break
    }
    if(seen.size===8)break
  }
  options=[...seen]
  if(!options.length)return
  $('#historyLabel').textContent=editDot?'Recent people from Dot':'Recent people on this Mac'
  choices.replaceChildren(...options.map((name,i)=>{
    const item=el('div',name);item.id='personOption'+i;item.setAttribute('role','option')
    item.setAttribute('aria-selected','false')
    item.onmousedown=e=>e.preventDefault()
    item.onclick=()=>add(name)
    return item
  }))
  menu.hidden=false;input.setAttribute('aria-expanded','true');choices.scrollTop=0
  // Reveal suggestions on short panels without moving the fixed Save controls.
  const view=$('#noteFields'),bottom=view.getBoundingClientRect().bottom
  const delta=menu.getBoundingClientRect().bottom-bottom+6
  if(delta>0)view.scrollTop+=Math.min(delta,Math.max(0,box.getBoundingClientRect().bottom-view.getBoundingClientRect().top-38))
 }
 function arrow(step){
  if(menu.hidden)suggest()
  if(!options.length)return
  active=active===-1?(step>0?0:options.length-1):(active+step+options.length)%options.length
  Array.from(choices.children).forEach((n,i)=>n.setAttribute('aria-selected',String(i===active)))
  const item=choices.children[active];input.setAttribute('aria-activedescendant',item.id)
  item.scrollIntoView({block:'nearest'})
 }
 function showChips(){
  const parts=people.split(/(\r\n|\r|\n)/),tags=[]
  for(let j=0;j<parts.length;j+=2){
    const name=parts[j];if(!name.trim())continue
    const tag=make('button','personChip','');tag.type='button'
    tag.setAttribute('aria-label','Remove '+name);tag.title='Remove '+name
    const x=el('span','×');x.setAttribute('aria-hidden','true')
    tag.append(el('span',name),x)
    tag.onclick=()=>{
      parts.splice(j===parts.length-1?Math.max(0,j-1):j,2)
      people=parts.join('');confirmed.checked=false;resetDelete();showChips();$('#peopleLive').textContent='Removed '+name;input.focus();suggest()
    }
    tags.push(tag)
  }
  chips.replaceChildren(...tags)
  input.placeholder=tags.length?'Add a name':'Type a name, then press Return'
  raw.value=people
  $('#addPerson').disabled=!input.value.trim()
 }
 const appended=name=>people+(people&&!/[\r\n]$/.test(people)?'\n':'')+name
 function add(name,focus=true){
   if(!name.trim())return true
   const value=appended(name)
   if(value.length>5000){error.textContent='People can contain up to 5,000 characters.';return false}
   people=value;confirmed.checked=false;resetDelete();input.value='';showChips();closeSuggestions();error.textContent=''
   $('#peopleLive').textContent='Added '+name
   if(focus){input.focus();suggest()}
   return true
 }
 function layoutPeople(text){
  closeSuggestions();box.hidden=text;raw.hidden=!text;mode.textContent=text?'Use tags':'Edit as text'
  $('#peopleLabel').htmlFor=text?'peopleRaw':'personEntry'
  $('#peopleHint').textContent=text?'One entry per line. Commas stay inside a name.':'Return adds a name. Use ↑ and ↓ to choose from history.'
  if(text)raw.value=people
  else showChips()
 }
 mode.onclick=()=>{
  if(raw.hidden){if(!add(input.value,false))return;layoutPeople(true);raw.focus()}
  else{layoutPeople(false);input.focus()}
 }
 raw.oninput=()=>{people=raw.value}
 input.onfocus=suggest
 input.onclick=()=>{if(menu.hidden)suggest()}
 input.oninput=()=>{$('#addPerson').disabled=!input.value.trim();suggest()}
 input.onblur=()=>closeSuggestions()
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();arrow(e.key==='ArrowDown'?1:-1)}
  else if(e.key==='Enter'){e.preventDefault();add(active>=0?options[active]:input.value)}
  else if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();closeSuggestions()}
  else if(e.key==='Backspace'&&!input.value&&chips.lastChild){e.preventDefault();chips.lastChild.focus()}
 }
 input.onpaste=e=>{
  const text=e.clipboardData.getData('text/plain')
  if(!/[\r\n]/.test(text))return
  e.preventDefault()
  const value=input.value.slice(0,input.selectionStart)+text+input.value.slice(input.selectionEnd)
  if(!add(value)){layoutPeople(true);people=appended(value);raw.value=people;input.value='';raw.focus()}
 }
 $('#addPerson').onclick=()=>add(input.value)
 box.onclick=e=>{if(e.target===box)input.focus()}
 function taskSelection(){
  return Array.from(fields.taskIds.selectedOptions,x=>x.value)
 }
 function links(ids){
  const tasks=state.tasks.filter(t=>!!t.cloud===editDot&&t.kind!==6),available=new Set()
  const items=tasks.map(t=>{
    const id=t.cloud?t.id.slice(4):t.id
    available.add(id);return new Option(t.title,id,false,ids.includes(id))
  })
  for(const id of ids)if(!available.has(id))items.push(new Option('Unavailable task',id,false,true))
  fields.taskIds.replaceChildren(...items)
 }
 function resetDelete(){remove.textContent='Delete';remove.dataset.armed='false'}
 function populate(n){
  for(const k of names)fields[k].value=n[k]||''
  people=n.people||'';input.value=n.pendingName||''
  layoutPeople(!!n.asText)
  confirmed.checked=false;error.textContent='';$('#peopleLive').textContent=''
  links(n.taskIds||[]);resetDelete()
  $('#noteFields').scrollTop=0
 }
 function openNote(n){
  scope=state.visibilityStore;current=n;remember=n.id?ref(n):null;editDot=!!n.cloud
  browser.hidden=true;form.hidden=false;form.reset();drafts.clear()
  dialog.setAttribute('aria-labelledby','editNoteTitle')
  $('#editNoteTitle').textContent=n.id?'Edit debrief':'New debrief'
  shared.checked=editDot;shared.disabled=!!n.id||!state.connection.connected
  $('#noteTarget').hidden=shared.disabled
  $('#noteStore').hidden=!shared.disabled;$('#noteStore').textContent=n.cloud?'Dot store':'On this Mac'
  remove.hidden=!n.id;$('#storeHint').hidden=true;populate(n)
  fields.title.focus({preventScroll:true})
 }
 shared.onchange=()=>{
  if(current.id||!state.connection.connected||scope!==state.visibilityStore){shared.checked=editDot;return}
  // Changing stores does not move a draft, even if the two stores use the same IDs.
  const values=Object.fromEntries(names.map(k=>[k,fields[k].value]))
  drafts.set(editDot,{...values,taskIds:taskSelection(),people,pendingName:input.value,asText:!raw.hidden})
  shared.focus();editDot=shared.checked;populate(drafts.get(editDot)||{date:state.today,status:'pending'})
  const info=$('#storeHint')
  info.hidden=false
  info.textContent=editDot?'This draft is for Dot. Uncheck Sync to return to the Mac draft.':'This draft stays on this Mac. Check Sync to return to the Dot draft.'
 }
 form.oninput=e=>{
  resetDelete()
  if(e.target!==confirmed)confirmed.checked=false
 }
 async function submit(deleting){
  if(busy||!current)return
  if(!validStore()){error.textContent='The connected store changed. Reopen Debriefs before saving.';return}
  if(!deleting){
    if(!fields.title.value.trim()){fields.title.focus();error.textContent='Add an event title.';return}
    if(raw.hidden&&input.value.trim()){
      const next=appended(input.value)
      if(next.length>5000){error.textContent='People can contain up to 5,000 characters.';return}
      people=next;input.value='';showChips()
    }
    if(people.length>5000){error.textContent='People can contain up to 5,000 characters.';return}
  }
  const data=new FormData(form)
  const record={...Object.fromEntries(data),people,id:current.id,updated:current.updated,rev:current.rev,
    taskIds:data.getAll('taskIds'),confirmed:confirmed.checked}
  if(deleting)record.status='deleted'
  busy=true;form.inert=true;closeSuggestions()
  try{
    const response=await desk.call('note',{record,cloud:editDot,store:editDot?scope:undefined})
    state=response
    form.inert=false
    if(dialog.open)browse()
  }catch{
    resetDelete();error.textContent='Could not save. Check the connection or reopen the latest debrief. Your draft is still here.'
  }finally{busy=false;form.inert=false}
 }
 form.onsubmit=e=>{e.preventDefault();submit(false)}
 remove.onclick=()=>{
   if(remove.dataset.armed==='true')submit(true)
   else{remove.textContent='Confirm deletion';remove.dataset.armed='true'}
 }
 // Keep the visible list fresh without ever reloading an open form over the user's draft.
 desk.listen(s=>{
   if(!dialog.open||busy)return
   if(s.visibilityStore!==scope||!s.connection.connected&&editDot){
     closeSuggestions();drafts.clear()
     if(current){
       shared.disabled=true
       if(editDot)error.textContent='The connected store changed. Reopen Debriefs before saving.'
     }else scope=s.visibilityStore
   }
   const key=JSON.stringify(s.notes)
   if(key===listKey)return
   if(!current)results(true)
   else{listKey=key;if(!menu.hidden)suggest()}
 })
})
