const {ipcRenderer:i,contextBridge}=require('electron')
contextBridge.exposeInMainWorld('desk',{call:(action,data)=>i.invoke('desk',action,data),listen:f=>i.on('state',(_,s)=>f(s))})
