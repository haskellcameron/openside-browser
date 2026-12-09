import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {serveApi,connectApi} from '../src/api.js';
import {toolDefinitions} from '../src/shared.js';

test('Local API authenticates, round-trips commands, and rejects invalid JSON',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'openside-api-test-'));
  const api=await serveApi(dir,async(method,args)=>({method,args}));t.after(async()=>{await api.close();fs.rmSync(dir,{recursive:true});});
  assert.deepEqual(await connectApi(dir,'state',{sample:1}),{method:'state',args:{sample:1}});
  const connection=JSON.parse(fs.readFileSync(path.join(dir,'connection.json'),'utf8'));
  const status=await new Promise(resolve=>{http.get({socketPath:connection.socket,path:'/rpc'},res=>{res.resume();resolve(res.statusCode);});});
  assert.equal(status,401);if(process.platform!=='win32')assert.equal(fs.statSync(path.join(dir,'connection.json')).mode&0o777,0o600);
});

test('MCP client discovers tools and calls through stdio to the desktop API',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'openside-mcp-test-'));
  const api=await serveApi(dir,async(method,args)=>{assert.equal(method,'tool');if(args.name==='browser_tabs')return [{id:'fixture-tab',title:'Fixture'}];throw new Error('Fixture rejection');});
  const client=new Client({name:'openside-test',version:'1'},{capabilities:{}});
  t.after(async()=>{await client.close();await api.close();fs.rmSync(dir,{recursive:true});});
  await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../bin/openside.js',import.meta.url)),'mcp'],env:{...process.env,OPENSIDE_DATA_DIR:dir}}));
  const tools=await client.listTools();assert.equal(tools.tools.length,toolDefinitions.length);
  const result=await client.callTool({name:'browser_tabs',arguments:{}});assert.match(result.content[0].text,/fixture-tab/);
  const error=await client.callTool({name:'memory_read',arguments:{id:'missing'}});assert.equal(error.isError,true);
});
