const {ipcRenderer:i,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('desk',{call:(action,data)=>i.invoke('desk',action,data),onHealthPing:f=>i.on('panel-health-ping',(_,token)=>f(token)),healthPong:value=>i.send('panel-health-pong',value),onRestore:f=>i.on('restore-input',()=>f()),listen:f=>i.on('state',(_,s)=>f(s))})
