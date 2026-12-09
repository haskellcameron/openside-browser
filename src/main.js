import { app, BrowserWindow, ipcMain, session, safeStorage, Menu, dialog } from 'electron';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Store } from './store.js';
import { Browser } from './browser.js';
import { Agent } from './agent.js';
import { Approvals } from './approvals.js';
import { serveApi } from './api.js';
import { dataDirectory, textField, validateTool } from './shared.js';

const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const directory=dataDirectory();
app.setName('OpenSide'); app.setPath('userData',directory);
if(!app.requestSingleInstanceLock()){app.quit();}
else {
let window,store,browser,agent,approvals,api,timer,sessionKey='';
const shellUrl=pathToFileURL(path.join(root,'ui/index.html')).href;
const publicState=()=>({
  tabs:store.data.tabs,activeTab:store.data.activeTab,bookmarks:store.data.bookmarks,
  tasks:store.data.tasks.map(({messages,...task})=>task),memory:store.data.memory,routines:store.data.routines,
  settings:store.data.settings,approvals:approvals.list(),desktop:true,platform:process.platform,
  provider:{hasKey:!!getKey(),keyStorage:store.data.encryptedKey?'OS encrypted':sessionKey?'This session only':process.env.OPENSIDE_API_KEY?'Environment':'None'},
});
const changed=()=>{if(window&&!window.isDestroyed()&&store&&approvals)window.webContents.send('openside:state',publicState());};
function getKey(){
  if(process.env.OPENSIDE_API_KEY)return process.env.OPENSIDE_API_KEY;
  if(sessionKey)return sessionKey;
  if(store?.data.encryptedKey){try{return safeStorage.decryptString(Buffer.from(store.data.encryptedKey,'base64'));}catch{return '';}}
  return '';
}
async function callTool(name,args,context={}){
  validateTool(name,args);
  if(name==='memory_search')return store.memorySearch(args.query);
  if(name==='memory_read'){const note=store.data.memory.find(n=>n.id===args.id);if(!note)throw new Error('Memory note not found.');return note;}
  return browser.tool(name,args,context);
}
// UI commands are never exposed over the external automation channel.
async function external(method,args,context){
  if(method==='state')return {tabs:store.data.tabs,tasks:store.data.tasks.map(({messages,...t})=>t),approvals:approvals.list().map(({id,operation})=>({id,operation}))};
  if(method==='tool')return callTool(args.name,args.arguments,context);
  if(method==='task.start')return {id:agent.start(args.prompt,args.tab_id,args.project||'Personal').id};
  if(method==='task.inspect')return agent.find(args.id);
  if(method==='task.stop')return {id:agent.stop(args.id).id,status:'stopped'};
  if(method==='task.resume')return {id:agent.resume(args.id,args.prompt).id};
  if(method==='task.list')return store.data.tasks.map(({messages,...t})=>t);
  throw new Error('Unknown automation command.');
}
async function uiCommand(method,args={}){
  switch(method){
    case 'state':return publicState();
    case 'tab.new':return args.url?browser.open(args.url):browser.home();
    case 'tab.navigate':return browser.navigate(args.url,args.id);
    case 'tab.activate':return browser.activate(args.id);
    case 'tab.close':return browser.close(args.id);
    case 'tab.back':{const {wc}=browser.get();if(wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();return {};}
    case 'tab.forward':{const {wc}=browser.get();if(wc.navigationHistory.canGoForward())wc.navigationHistory.goForward();return {};}
    case 'tab.reload':browser.get().wc.reload();return {};
    case 'layout':browser.setLayout(args);return {};
    case 'task.start':return {id:agent.start(args.prompt,args.tab_id,args.project||'Personal').id};
    case 'task.resume':return {id:agent.resume(args.id,args.prompt).id};
    case 'task.stop':return {id:agent.stop(args.id).id};
    case 'approval.resolve':return approvals.resolve(args.id,args.approved);
    case 'memory.save':{const note=store.memorySave(args);changed();return note;}
    case 'memory.delete':store.data.memory=store.data.memory.filter(n=>n.id!==args.id);store.save();changed();return {};
    case 'bookmark.toggle':{
      const tab=store.data.tabs.find(t=>t.id===store.data.activeTab);if(!tab||tab.url==='openside:home')throw new Error('Open a page to bookmark it.');
      const existing=store.data.bookmarks.find(b=>b.url===tab.url);
      store.data.bookmarks=existing?store.data.bookmarks.filter(b=>b.url!==tab.url):[...store.data.bookmarks,{title:tab.title,url:tab.url}];store.save();changed();return {};
    }
    case 'settings.save':{
      const endpoint=textField(args.endpoint,'Endpoint',2000);const parsed=new URL(endpoint);
      if(parsed.username||parsed.password||parsed.search||parsed.hash)throw new Error('Use a model base URL without credentials, query, or fragment.');
      if(parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(parsed.hostname)))throw new Error('Remote model endpoints require HTTPS.');
      const model=textField(args.model,'Model',200);
      // A saved key belongs to one endpoint; never forward it to a new provider.
      if(endpoint!==store.data.settings.endpoint){delete store.data.encryptedKey;sessionKey='';}
      Object.assign(store.data.settings,{endpoint,model,theme:['light','dark','system'].includes(args.theme)?args.theme:'light'});
      if(args.clearKey){sessionKey='';delete store.data.encryptedKey;}
      else if(typeof args.apiKey==='string'&&args.apiKey){
        sessionKey=args.apiKey;
        if(safeStorage.isEncryptionAvailable()&&(process.platform!=='linux'||safeStorage.getSelectedStorageBackend()!=='basic_text')){
          store.data.encryptedKey=safeStorage.encryptString(args.apiKey).toString('base64');sessionKey='';
        }else delete store.data.encryptedKey;
      }
      store.save();changed();return {saved:true,keyStorage:publicState().provider.keyStorage};
    }
    case 'routine.save':{
      const minutes=Number(args.minutes);if(!Number.isFinite(minutes)||minutes<5||minutes>525600)throw new Error('Choose an interval between 5 minutes and one year.');
      const routine={id:randomUUID(),title:textField(args.title,'Name',200),prompt:textField(args.prompt,'Task'),minutes,enabled:true,nextRun:Date.now()+minutes*60000};
      store.data.routines.push(routine);store.save();changed();return routine;
    }
    case 'routine.toggle':{const routine=store.data.routines.find(r=>r.id===args.id);if(!routine)throw new Error('Routine not found.');routine.enabled=!routine.enabled;routine.nextRun=Date.now()+routine.minutes*60000;store.save();changed();return {};}
    case 'routine.run':{const routine=store.data.routines.find(r=>r.id===args.id);if(!routine)throw new Error('Routine not found.');const task=agent.start(routine.prompt,null,'Routines');routine.taskId=task.id;store.save();return {id:task.id};}
    case 'routine.delete':store.data.routines=store.data.routines.filter(r=>r.id!==args.id);store.save();changed();return {};
    default:throw new Error('Unknown UI command.');
  }
}

app.on('second-instance',()=>{if(window){window.show();window.focus();}});
app.whenReady().then(async()=>{
  store=new Store(directory);approvals=new Approvals(changed);
  window=new BrowserWindow({width:1440,height:940,minWidth:960,minHeight:680,backgroundColor:'#f8f9fc',title:'OpenSide',icon:path.join(root,'ui/icon.png'),autoHideMenuBar:true,
    webPreferences:{preload:path.join(root,'src/preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true}});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',(event,url)=>{if(url!==shellUrl)event.preventDefault();});
  const browsingSession=session.fromPartition('persist:openside');
  browsingSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  browsingSession.setPermissionCheckHandler(()=>false);
  browsingSession.on('will-download',async(event,item)=>{
    event.preventDefault();
    // Downloads stay manual: prevent web content from silently writing files.
    if(!window.isDestroyed())dialog.showMessageBox(window,{type:'info',title:'Download blocked',message:`OpenSide 0.1 does not yet support downloads.`,detail:item.getFilename()});
  });
  browser=new Browser({window,store,approvals,changed});
  agent=new Agent({store,callTool,changed,getKey});
  ipcMain.handle('openside:command',async(event,method,args)=>{
    if(event.sender!==window.webContents||event.senderFrame!==window.webContents.mainFrame||event.senderFrame.url!==shellUrl)throw new Error('Untrusted command origin.');
    return uiCommand(method,args);
  });
  window.on('resize',()=>browser.arrange());
  window.on('close',()=>{agent.close();approvals.close();browser.dispose();});
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform==='darwin'?[{role:'appMenu'}]:[]),
    {label:'File',submenu:[{label:'New Tab',accelerator:'CmdOrCtrl+T',click:()=>browser.home()},{label:'Close Tab',accelerator:'CmdOrCtrl+W',click:()=>browser.close(store.data.activeTab)},{type:'separator'},{role:'quit'}]},
    {role:'editMenu'},
    {label:'View',submenu:[{label:'Address bar',accelerator:'CmdOrCtrl+L',click:()=>window.webContents.send('openside:shortcut','address')},{label:'Ask OpenSide',accelerator:'CmdOrCtrl+E',click:()=>window.webContents.send('openside:shortcut','ask')},{label:'Split view',accelerator:'CmdOrCtrl+Shift+\\',click:()=>window.webContents.send('openside:shortcut','split')},{role:'toggleDevTools'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},
  ]));
  browser.restore();await window.loadFile(path.join(root,'ui/index.html'));changed();
  api=await serveApi(directory,external);
  timer=setInterval(()=>{
    for(const routine of store.data.routines){
      if(!routine.enabled||routine.nextRun>Date.now()||agent.running.has(routine.taskId))continue;
      routine.nextRun=Date.now()+routine.minutes*60000;routine.taskId=agent.start(routine.prompt,null,'Routines').id;store.save();
    }
  },15000);
}).catch(error=>{console.error(error);dialog.showErrorBox('OpenSide could not start',error.message);app.quit();});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>{clearInterval(timer);agent?.close();approvals?.close();api?.close().catch(()=>{});});
}
