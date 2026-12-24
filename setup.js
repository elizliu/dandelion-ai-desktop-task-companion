function gate(){
 if(!state.started&&state.open&&!$('#dot').open&&!$('#welcome').open)$('#welcome').showModal()
}
function showSetup(s){
 const d=s.connection
 $('#alertStatus').textContent=s.alerts
 $('#connection').textContent=(d.connected?'Dot · '+d.status:s.started?'Disconnected · cached':'Pairing required')+(d.pending?' · '+d.pending+' pending':'')
 $('#setup').textContent=d.connected?'Dot settings':'Connect my Dot'
 const status=$('#dotStatus')
 status.hidden=!d.connected
 status.classList.toggle('problem',/offline|failed|unavailable|stale|conflict|could not/i.test(d.status))
 status.textContent=(d.bridge&&d.status==='Bridge · updated'?'Local bridge connected':d.status)+
  (d.last?(d.bridge?' · Files updated ':' · Last read ')+new Date(d.last).toLocaleString():'')+(d.pending?' · '+d.pending+' pending':'')
 $('#resumeHint').hidden=!s.started
 $('#localBridge').classList.toggle('resume',s.started)
 if(!$('#localBridge').classList.contains('matched'))$('#checkHeading').textContent=s.started?'Check the existing bridge':'Return to DandeLion'
 $('#restartGuide').textContent=s.started?'Back to reconnect':'Back to instructions'
 $('#localBridge').hidden=s.started&&!d.bridge
 $('#advanced').hidden=s.started&&d.bridge
 if(s.started&&!d.bridge&&!d.connected)$('#advanced').open=true
 $('#dotTitle').textContent=d.connected?'Dot connection':s.started?'Reconnect my Dot':'Connect my Dot'
 $('#syncHelp').textContent=d.conflicts.length?'Review the conflicting changes above before disconnecting.':
  d.status.includes('Could not pause')?'Stop the connector, then try disconnecting again.':
  d.bridge?(d.status.includes('offline')||d.status.includes('stale')?'Ask Dot to refresh the same bridge, then choose Sync now. Cached edits stay on this Mac.':
   d.pending?'Edits are waiting for your connector. Ask Dot to check write access and process the queue.':
   'This Mac read your local files. Only your connector can keep them current and deliver edits to Dot.'):
  d.status==='Synced'?'Your private store responded. Confirm with Dot that it uses this same store.':
  'Check your network and store access, then choose Sync now. To replace an expired token, reconnect to the same endpoint.'
 $('#configure').hidden=d.connected;$('#connected').hidden=!d.connected
 $('#conflicts').replaceChildren(...d.conflicts.map(t=>{
  const box=el('div','')
  box.append(el('p','Store version shown. Your pending edit — '+[t.title,t.date,t.note,t.status].filter(Boolean).join(' · ')),
    el('button','Discard this edit and use store',()=>call('remote',t.id)))
  return box
 }))
 $('#finish').textContent=d.connected?'View tasks':s.started?'Back to settings':'Back'
 if(s.started&&$('#welcome').open)$('#welcome').close()
 gate()
}
addEventListener('DOMContentLoaded',()=>{
 if(pet)return
 const dot=$('#dot')
 async function copy(bridge){
  const text=$(bridge?'#bridgePrompt':'#prompt')
  const hint=$(bridge?'#copyHint':'#copy')
  try{
   await navigator.clipboard.writeText(text.value)
   hint.textContent=bridge?'Copied · paste in Dot':'HTTPS prompt copied'
  }catch{
   text.closest('details').open=true
   text.focus();text.select()
   hint.textContent='Press ⌘C to copy'
  }
 }
 $('#copyBridge').onclick=()=>copy(true)
 let revision=0
 function clearResults(){
  revision++
  $('#checkHeading').textContent=state.started?'Check the existing bridge':'Return to DandeLion'
  $('#localBridge').classList.remove('matched')
  $('#bridgeResult').hidden=$('#httpsResult').hidden=true
  $('#connectBridge').disabled=$('#connect').disabled=true
 }
 async function check(bridge,confirm=false){
  clearResults()
  const version=revision
  const box=$(bridge?'#bridgeResult':'#httpsResult')
  const button=$(bridge?'#connectBridge':'#connect')
  const retry=$(bridge?'#testBridge':'#testDot')
  const message=box.querySelector('p')
  if(bridge){$('#advanced').open=false;$('#copyHint').textContent=''}
  box.hidden=false
  box.classList.remove('problem')
  message.textContent=confirm?'Connecting…':'Checking…'
  const action=confirm?(bridge?'connectBridge':'connect'):(bridge?'testBridge':'test')
  const ok=await call(action,bridge?undefined:credentials())
  const latest=await call('get')
  if(version!==revision||!dot.open)return
  const d=latest?.connection
  if(confirm&&d?.connected){
   $('#token').value=''
   clearResults()
   dot.scrollTop=0
   $('#dotTitle').focus()
   return
  }
  const passed=!!(ok&&!confirm&&d)
  box.classList.toggle('problem',!passed)
  message.textContent=passed?d.status+'\nConnect only if the ID and count match Dot’s reply.':
   bridge?(confirm?'Files changed or could not be saved. Test again before connecting.':
    'Bridge offline. Ask Dot to check both files, their permissions and the store ID in CONNECT.md. Then retry here.'):
   (d?.status||'Unavailable')+'. Check the private adapter URL, token and store ID, then retry.'
  if(bridge&&passed)$('#localBridge').classList.add('matched')
  retry.textContent=passed?(bridge?'Test local files':'Test connection'):'Try again'
  button.disabled=button.hidden=!passed
  if(bridge&&passed){$('#checkHeading').textContent='Check your store';dot.scrollTop=0;button.focus()}
  else box.scrollIntoView({block:'nearest'})
 }
 $('#restartGuide').onclick=()=>{clearResults();call('forgetTest');$(state.started?'#testBridge':'#copyBridge').focus()}
 $('#testBridge').onclick=()=>check(true)
 $('#connectBridge').onclick=()=>check(true,true)
 const credentials=()=>({endpoint:$('#endpoint').value.trim(),token:$('#token').value.trim()})
 $('#welcome').oncancel=e=>{e.preventDefault();call('toggle')}
 $('#welcome').onclose=gate
 $('#begin').onclick=()=>{$('#welcome').close();dot.showModal();dot.scrollTop=0}
 $('#setup').onclick=()=>{dot.showModal();dot.scrollTop=0}
 $('#finish').onclick=()=>{
  dot.close()
  if(state.connection.connected&&$('#prefs').open)$('#prefs').close()
 }
 dot.onclose=()=>{gate();clearResults();$('#copyHint').textContent='';$('#advanced').open=state.started&&!state.connection.bridge&&!state.connection.connected;$('#token').value='';call('forgetTest')}
 $('#copy').onclick=()=>copy(false)
 $('#endpoint').oninput=$('#token').oninput=clearResults
 $('#testDot').onclick=()=>check(false)
 $('#connect').onclick=()=>check(false,true)
 $('#disconnect').onclick=async()=>{
  clearResults();await call('disconnect');dot.scrollTop=0
 }
 $('#refresh').onclick=()=>call('refresh')
})
