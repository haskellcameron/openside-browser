const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'openside-app-test-'));
process.env.OPENSIDE_DATA_DIR=directory;
let fixture;
async function until(read,predicate){for(let i=0;i<300;i++){const value=await read();if(predicate(value))return value;await new Promise(resolve=>setTimeout(resolve,20));}throw new Error('Expected app state was not reached.');}
(async()=>{
  const [{Store},{connectApi}]=await Promise.all([import('../src/store.js'),import('../src/api.js')]);
  fixture=http.createServer(async(req,res)=>{
    if(req.method==='POST'){
      let body='';for await(const chunk of req)body+=chunk;const request=JSON.parse(body);const last=request.messages.at(-1);
      const message=last.role==='tool'?{role:'assistant',content:'Verified local fixture: '+JSON.parse(last.content).text}
        :{role:'assistant',content:null,tool_calls:[{id:'snapshot-1',type:'function',function:{name:'browser_snapshot',arguments:JSON.stringify({tab_id:global.fixtureTab})}}]};
      res.setHeader('Content-Type','application/json');res.end(JSON.stringify({choices:[{message}]}));
    }else {res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Integration fixture</title><h1>Grounded page evidence</h1><p>Local browser to model integration.</p>');}
  });
  await new Promise(resolve=>fixture.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${fixture.address().port}`;
  const store=new Store(directory);store.data.settings.endpoint=base+'/v1';store.data.settings.model='fixture';store.save();
  await import('../src/main.js');
  await until(async()=>fs.existsSync(path.join(directory,'connection.json')),Boolean);
  const win=BrowserWindow.getAllWindows()[0];
  const text=await win.webContents.executeJavaScript('document.body.innerText');
  assert.match(text,/Make room for/);assert.ok(!text.includes('Interface preview'));
  assert.ok(text.includes(process.platform==='darwin'?'⌘ E':'Ctrl E'),'Shortcut hint matches the desktop platform');
  const invoke=(method,args)=>connectApi(directory,method,args);
  const tab=await invoke('tool',{name:'browser_open',arguments:{url:base}});global.fixtureTab=tab.id;
  await until(()=>invoke('state'),state=>state.tabs.some(t=>t.id===tab.id&&!t.loading));
  const started=await invoke('task.start',{prompt:'Read the fixture page and report its heading.',tab_id:tab.id});
  const task=await until(()=>invoke('task.inspect',{id:started.id}),task=>task.status!=='running');
  assert.equal(task.status,'completed');assert.match(task.answer,/Grounded page evidence/);
  assert.equal(new Store(directory).data.tasks[0].status,'completed');
  await assert.rejects(invoke('settings.save',{endpoint:'https://attacker.invalid'}),/Unknown automation/);
  console.log('App integration passed: native shell initial render → local API → actual page → model tool call → persisted task → renderer state; external UI commands denied. Provider was a deterministic local fixture, not a live LLM.');
  fixture.close();app.quit();
})().catch(error=>{console.error(error);fixture?.close();app.exit(1);});
app.on('will-quit',()=>{fs.rmSync(directory,{recursive:true,force:true});});
