let welcomed=false
function showSetup(s){
 const d=s.connection
 $('#alertStatus').textContent=s.alerts
 $('#connection').textContent=d.connected?'Dot · '+d.status+(d.pending?' · '+d.pending+' pending':''):'Local only'
 $('#setup').textContent=d.connected?'Dot settings':'Connect my Dot'
 $('#dotStatus').textContent=d.status+(d.last?(d.bridge?' · Last Dot sync ':' · Last read ')+new Date(d.last).toLocaleString():'')+(d.pending?' · '+d.pending+' pending':'')
 $('#configure').hidden=d.connected;$('#connected').hidden=!d.connected
 $('#conflicts').replaceChildren(...d.conflicts.map(t=>{
  const box=el('div','')
  box.append(el('p','Store version shown. Your pending edit — '+[t.title,t.date,t.note,t.status].filter(Boolean).join(' · ')),
    el('button','Discard this edit and use store',()=>call('remote',t.id)))
  return box
 }))
 if(!welcomed&&!s.started&&s.open){
  welcomed=true;$('#welcome').showModal()
 }
}
addEventListener('DOMContentLoaded',()=>{
 if(pet)return
 const dot=$('#dot')
 $('#copyBridge').onclick=async()=>{await navigator.clipboard.writeText($('#bridgePrompt').value);$('#copyBridge').textContent='Copied'}
 $('#testBridge').onclick=async()=>{
  $('#connectBridge').disabled=true;$('#connect').disabled=true
  if(await call('testBridge'))$('#connectBridge').disabled=false
 }
 $('#connectBridge').onclick=async()=>{await call('connectBridge');$('#connectBridge').disabled=true}
 const credentials=()=>({endpoint:$('#endpoint').value.trim(),token:$('#token').value.trim()})
 $('#welcome').onclose=()=>call('started')
 $('#local').onclick=()=>$('#welcome').close()
 $('#begin').onclick=()=>{$('#welcome').close();dot.showModal()}
 $('#setup').onclick=()=>dot.showModal()
 $('#finish').onclick=()=>dot.close()
 dot.onclose=()=>{$('#connectBridge').disabled=true;$('#token').value='';$('#connect').disabled=true;call('forgetTest')}
 $('#copy').onclick=async()=>{await navigator.clipboard.writeText($('#prompt').value);$('#copy').textContent='Copied'}
 $('#endpoint').oninput=$('#token').oninput=()=>$('#connect').disabled=true
 $('#testDot').onclick=async()=>{
  $('#connectBridge').disabled=true;$('#connect').disabled=true;$('#dotStatus').textContent='Checking…'
  if(await call('test',credentials()))$('#connect').disabled=false
 }
 $('#connect').onclick=async()=>{await call('connect',credentials());$('#token').value='';$('#connect').disabled=true}
 for(const id of ['disconnect','refresh'])$('#'+id).onclick=()=>call(id)
})
