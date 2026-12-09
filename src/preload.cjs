const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('openside',{
  command:(method,args)=>ipcRenderer.invoke('openside:command',method,args),
  onState:callback=>{const handler=(_event,state)=>callback(state);ipcRenderer.on('openside:state',handler);return()=>ipcRenderer.removeListener('openside:state',handler);},
  onShortcut:callback=>{const handler=(_event,key)=>callback(key);ipcRenderer.on('openside:shortcut',handler);return()=>ipcRenderer.removeListener('openside:shortcut',handler);},
});
