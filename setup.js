let welcomed=false,finishingSetup=false,reviewKey='',decision
function describeConnection(d){
 const problem={
  'Authentication failed':'Sign in again with a valid store token.',
  'Keychain unavailable':'Unlock your Mac’s keychain and try again.',
  'Invalid connection':'Check your HTTPS address and token.',
  'Store changed':'Reconnect to the original store.',
  'Invalid store':'Check the format of the task store.',
  'Revision changed':'The store changed. Review the latest version.',
  'Offline or unavailable':'The store is unreachable. Check your connection.',
  'Debriefs unsupported':'This store doesn’t support meeting notes.',
  'Bridge · stale':'No recent update from Dot. Check your Mac connector.'
 }[d.status]||(/^Bridge offline/.test(d.status)?'Can’t read the bridge. Check the connector and file access.':
  /^Could not pause/.test(d.status)?'Disconnect failed. Stop the connector before trying again.':'')
 const count=d.conflicts.length
 const waiting=Math.max(0,d.pending-count)
 const summary=problem?'Check connection':count?count+' conflict'+(count===1?'':'s'):!d.connected?d.last?'Disconnected':'Not connected':waiting?waiting+' pending':'Connected'
 const detail=(d.connected?(d.bridge?'Connected · Local bridge':'Connected · Private HTTPS store'):d.status==='Local only'||!d.status?'Not connected':d.status)
 return {problem,summary,detail,waiting}
}
function showConflicts(d){
 const items=d.conflicts
 const key=JSON.stringify(items.map(i=>i.token))
 if(key===reviewKey)return
 reviewKey=key
 const review=$('#review')
 if($('#discard').open){$('#discard').close();decision=null}
 review.hidden=!items.length
 if(review.hidden)review.open=false
 const noun=items.some(i=>i.type==='debrief')?'':'task '
 $('#reviewLabel').textContent='Review '+items.length+' '+noun+'conflict'+(items.length===1?'':'s')
 $('#conflicts').replaceChildren(...items.map(item=>{
  const card=el('details',''),head=el('summary',item.local.title||item.store?.title||'Removed record')
  head.append(el('small','Dot · '+(item.store?.status||'unavailable')+'   /   Yours · '+item.local.status))
  card.append(head)
  for(const [name,t] of [['Dot’s version',item.store],['Your pending edit',item.local]]){
   card.append(el('strong',name),el('p',t?[t.title,t.status,t.date&&'Due '+t.date,t.next&&'Next '+t.next,t.snooze&&'Snoozed to '+t.snooze,t.completedDay&&'Completed '+t.completedDay,t.note].filter(Boolean).join('\n'):'No current record'))
  }
  card.append(el('button','Keep pending',()=>{card.open=false;head.focus()}),
   el('button','Discard my edit…',()=>{
    decision={id:item.id,token:item.token}
    $('#discardText').textContent=item.local.title||'This record'
    $('#discard').showModal()
   }))
  return card
 }))
}
function showSetup(s){
 $('#importsPage').hidden=!s.importAvailable
 const d=s.connection,{problem,summary,detail,waiting}=describeConnection(d)
 function row(id,value,issue=false){
  $('#'+id+'State').textContent=value
  $('#'+id+' .issue').hidden=!issue
 }
 row('setup',summary,!!problem||d.conflicts.length>0)
 const failed=/failed|unavailable/i.test(s.discoveryAlerts||'')||!!s.hours&&/failed|unavailable/i.test(s.alerts)
 row('alertsPage',failed?'Check delivery':s.quiet?'Paused':!s.hours?'New discoveries on':s.hours===24?'Daily':'Every '+s.hours+' hours',failed)
 row('lookPage',s.quiet?'Quiet mode':s.bow?'Blue bow':'Scarf')
 $('#alertStatus').textContent=[s.discoveryAlerts,s.hours?s.alerts:'Scheduled reminders off'].filter(Boolean).join(' · ')
 $('#connection').textContent=(d.connected?'Dot · '+d.status:s.started?'Disconnected · cached':'Pairing required')+(d.pending?' · '+d.pending+' pending':'')
 $('#dotSummary').classList.toggle('issue',!!problem)
 $('#dotStatus').textContent=problem?(d.connected?'Check connection':'Connection failed'):detail
 $('#syncTime').textContent=d.last?(d.bridge?'Last Dot sync · ':'Last read · ')+new Date(d.last).toLocaleString():''
 $('#syncHelp').textContent=[problem,waiting?waiting+' pending. '+(d.connected?'Waiting for confirmation.':'Reconnect to the same store.'):''].filter(Boolean).join(' ')
 for(const id of ['syncTime','syncHelp'])$('#'+id).hidden=!$('#'+id).textContent
 $('#configure').hidden=d.connected;$('#connected').hidden=!d.connected
 $('#finish').textContent=d.connected?'View tasks':s.started?'Back to settings':'Back'
 showConflicts(d)
 if(!s.started&&d.connected&&d.last&&!finishingSetup){
  finishingSetup=true;call('started').finally(()=>finishingSetup=false)
 }
 if(!welcomed&&!s.started&&!d.connected&&s.open&&!$('dialog[open]')){
  welcomed=true;$('#welcome').showModal()
 }
}
addEventListener('DOMContentLoaded',()=>{
 if(pet)return
 const dot=$('#dot'),prefs=$('#prefs')
 let importPlan
 $('#reviewImport').onclick=async()=>{
  importPlan=await call('importReview')
  $('#importMessage').textContent=''
  if(!importPlan){$('#importMessage').textContent='No unchanged batch could be verified. Nothing changed.';return}
  const {restore,count}=importPlan
  $('#undoHeading').textContent=(restore?'Restore ':'Remove ')+count+' local '+(count===1?'copy':'copies')+'?'
  $('#undoInfo').textContent=restore?'Return the archived copies to this Mac. Dot stays unchanged.':'Only exact matches in the original import order will move to a recoverable archive on this Mac. The original list and Dot stay unchanged.'
  $('#confirmImport').textContent=restore?'Restore copies':'Undo imported tasks'
  $('#undoImport').showModal()
 }
 $('#cancelImport').onclick=()=>$('#undoImport').close()
 $('#confirmImport').onclick=async()=>{
  $('#confirmImport').disabled=true
  const ok=await call('importUndo',importPlan)
  $('#importMessage').textContent=ok?(importPlan.restore?'Copies restored.':'Copies archived. Review again to restore.'):'Nothing changed. Review the import again.'
  $('#confirmImport').disabled=false;$('#undoImport').close()
 }
 const pages={importsPage:'importsPane',alertsPage:'alertsPane',lookPage:'lookPane'}
 let section
 function page(id){
  const old=section
  section=id
  for(const [key,pane] of Object.entries(pages))$('#'+pane).hidden=key!==id
  $('#settingsList').hidden=!!id
  $('#prefsTitle').textContent=id?$('#'+id+' span').textContent:'Settings'
  prefs.scrollTop=0
  if(prefs.open)(id?$('#prefsTitle'):$('#'+old))?.focus()
 }
 for(const key in pages)$('#'+key).onclick=()=>page(key)
 $('#settings').onclick=()=>{page();prefs.showModal()}
 $('#back').onclick=()=>section?page():prefs.close()
 prefs.oncancel=e=>{if(section){e.preventDefault();page()}}
 $('#keepEdit').onclick=()=>$('#discard').close()
 $('#discardEdit').onclick=async()=>{
  const token=decision
  $('#discardEdit').disabled=true
  const ok=await call('remote',token)
  $('#discardEdit').disabled=false
  $('#discard').close()
  if(!ok)$('#dotStatus').textContent='Edit kept. Check the latest versions and try again.'
 }
 $('#discard').onclose=()=>{decision=null}
 function openDot(){dot.showModal();dot.scrollTop=0}
 $('#copyBridge').onclick=async()=>{try{await navigator.clipboard.writeText($('#bridgePrompt').value);$('#copyBridge').textContent='Copied'}catch{$('#bridgePrompt').focus();$('#bridgePrompt').select()}}
 $('#testBridge').onclick=async()=>{
  $('#connectBridge').disabled=true;$('#connect').disabled=true
  if(await call('testBridge'))$('#connectBridge').disabled=false
  dot.scrollTop=0
 }
 $('#connectBridge').onclick=async()=>{await call('connectBridge');$('#connectBridge').disabled=true}
 const credentials=()=>({endpoint:$('#endpoint').value.trim(),token:$('#token').value.trim()})
 $('#welcome').oncancel=e=>e.preventDefault()
 $('#begin').onclick=()=>{$('#welcome').close();openDot()}
 $('#setup').onclick=()=>openDot()
 $('#finish').onclick=()=>dot.close()
 dot.onclose=()=>{for(const box of dot.querySelectorAll('details'))box.open=false;$('#connectBridge').disabled=true;$('#token').value='';$('#connect').disabled=true;call('forgetTest');if(!state.started&&!state.connection.connected&&state.open){welcomed=false;showSetup(state)}}
 $('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#prompt').value);$('#copy').textContent='Copied'}catch{$('#prompt').focus();$('#prompt').select()}}
 $('#endpoint').oninput=$('#token').oninput=()=>$('#connect').disabled=true
 $('#testDot').onclick=async()=>{
  $('#connectBridge').disabled=true;$('#connect').disabled=true;$('#dotStatus').textContent='Checking…'
  if(await call('test',credentials()))$('#connect').disabled=false
  dot.scrollTop=0
 }
 $('#connect').onclick=async()=>{await call('connect',credentials());$('#token').value='';$('#connect').disabled=true}
 for(const id of ['disconnect','refresh'])$('#'+id).onclick=()=>call(id)
})
