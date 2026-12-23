const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('kino',{call:(...args)=>ipcRenderer.invoke('kino',...args),progress:fn=>ipcRenderer.on("progress",(_,n)=>fn(n)),listen:fn=>ipcRenderer.on('agent',(_,data)=>fn(data))})
