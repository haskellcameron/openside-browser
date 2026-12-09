import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Store} from '../src/store.js';
import {webUrl,validateTool} from '../src/shared.js';
import {Approvals} from '../src/approvals.js';
import {Agent} from '../src/agent.js';
const temp=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'openside-test-'));t.after(()=>fs.rmSync(dir,{recursive:true}));return dir;};
const settle=async predicate=>{for(let i=0;i<100&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(predicate(),'Operation completed');};

test('URLs support search and local development without allowing privileged schemes',()=>{
  assert.equal(webUrl('example.com'),'https://example.com/');
  assert.equal(webUrl('localhost:3000'),'http://localhost:3000/');
  assert.match(webUrl('a useful question'),/duckduckgo.com/);
  for(const url of ['javascript:alert(1)','file:///etc/passwd','data:text/html,x','https://name:secret@example.com'])assert.throws(()=>webUrl(url));
});
test('Tool boundary rejects missing, unknown and non-finite arguments',()=>{
  assert.throws(()=>validateTool('browser_scroll',{tab_id:'x',delta:NaN}));
  assert.throws(()=>validateTool('browser_click',{tab_id:'x'}));
  assert.throws(()=>validateTool('browser_tabs',{extra:true}));
});
test('Memory persists through restart and remains searchable and editable',t=>{
  const directory=temp(t);const store=new Store(directory);
  const note=store.memorySave({title:'Research project',content:'Prefer source links and concise notes.'});
  const reopened=new Store(directory);assert.equal(reopened.memorySearch('research links')[0].id,note.id);
  reopened.memorySave({id:note.id,title:'Research project',content:'Updated preference'});
  assert.equal(new Store(directory).data.memory.length,1);
  if(process.platform!=='win32')assert.equal(fs.statSync(store.file).mode&0o777,0o600);
});
test('Interrupted tasks are marked recoverable after restart',t=>{
  const directory=temp(t);const store=new Store(directory);store.data.tasks.push({status:'running'});store.save();
  assert.equal(new Store(directory).data.tasks[0].status,'interrupted');
});
test('Actions wait for a specific human approval and cannot reuse it',async()=>{
  const approvals=new Approvals(()=>{});let performed=false;
  const action=approvals.request({actor:'test',operation:'click',details:{label:'Submit'}}).then(()=>performed=true);
  await Promise.resolve();assert.equal(performed,false);const id=approvals.list()[0].id;
  approvals.resolve(id,true);await action;assert.equal(performed,true);assert.throws(()=>approvals.resolve(id,true));
});
test('Stopping a task cancels pending approvals',async()=>{
  const approvals=new Approvals(()=>{});const controller=new AbortController();
  const action=approvals.request({actor:'test',operation:'fill',details:{},signal:controller.signal});
  controller.abort();await assert.rejects(action);assert.equal(approvals.list().length,0);
});
test('Expired approvals fail without performing the action',async()=>{
  const approvals=new Approvals(()=>{},5);
  await assert.rejects(approvals.request({actor:'test',operation:'click',details:{}}));assert.equal(approvals.list().length,0);
});
test('Agent completes model → tool → model flow and saves an inspectable task',async t=>{
  const store=new Store(temp(t));let calls=0;
  const fetcher=async(_url,options)=>{
    const body=JSON.parse(options.body);assert.equal(options.headers.Authorization,'Bearer test-key');
    if(calls++===0)return {ok:true,json:async()=>({choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'call-1',type:'function',function:{name:'browser_tabs',arguments:'{}'}}]}}]})};
    assert.equal(body.messages.at(-1).tool_call_id,'call-1');
    return {ok:true,json:async()=>({choices:[{message:{role:'assistant',content:'There is one open tab.'}}]})};
  };
  const agent=new Agent({store,fetcher,getKey:()=> 'test-key',changed:()=>{},callTool:async name=>{assert.equal(name,'browser_tabs');return [{id:'tab-1'}];}});
  const task=agent.start('How many tabs are open?');await settle(()=>!agent.running.has(task.id));
  assert.equal(task.status,'completed');assert.equal(task.answer,'There is one open tab.');
  assert.equal(task.events[0].status,'completed');assert.ok(!fs.readFileSync(store.file,'utf8').includes('test-key'));
});
test('Provider errors become visible failed tasks',async t=>{
  const agent=new Agent({store:new Store(temp(t)),fetcher:async()=>({ok:false,status:401}),getKey:()=>'',changed:()=>{},callTool:async()=>{}});
  const task=agent.start('A task');await settle(()=>!agent.running.has(task.id));assert.equal(task.status,'failed');assert.match(task.error,/401/);
});
test('Stopping a provider request leaves a stopped task',async t=>{
  const agent=new Agent({store:new Store(temp(t)),fetcher:async(_url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true})),getKey:()=>'',changed:()=>{},callTool:async()=>{}});
  const task=agent.start('A long task');agent.stop(task.id);await settle(()=>!agent.running.has(task.id));assert.equal(task.status,'stopped');
});
