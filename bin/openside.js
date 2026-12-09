#!/usr/bin/env node
import fs from 'node:fs/promises';
import { connectApi } from '../src/api.js';
import { dataDirectory,toolDefinitions } from '../src/shared.js';

const argv=process.argv.slice(2);
const directory=dataDirectory();
const rpc=(method,args)=>connectApi(directory,method,args);
const help=`OpenSide — your local browser, from the terminal

Start the desktop app first. Commands print JSON.

  openside status
  openside tabs
  openside open <url>
  openside snapshot <tab-id>
  openside screenshot <tab-id> <output.png>
  openside click <tab-id> <ref>        Requires approval in the app
  openside fill <tab-id> <ref> <text>  Requires approval in the app
  openside scroll <tab-id> <pixels>
  openside exec <prompt>              Starts a task; returns its id
  openside task list|inspect|stop|resume [id] [prompt]
  openside memory search [query]
  openside memory read <id>
  openside run <commands.json>        Sequential [{name, arguments}] tools
  openside mcp                       MCP server over stdio

OPENSIDE_DATA_DIR selects a separate profile. The app and CLI must agree.
`;

export async function startMcp(call=rpc) {
  const [{Server},{StdioServerTransport},{CallToolRequestSchema,ListToolsRequestSchema}]=await Promise.all([
    import('@modelcontextprotocol/sdk/server/index.js'),import('@modelcontextprotocol/sdk/server/stdio.js'),import('@modelcontextprotocol/sdk/types.js'),
  ]);
  const server=new Server({name:'openside',version:'0.1.0'},{capabilities:{tools:{}}});
  server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:toolDefinitions}));
  server.setRequestHandler(CallToolRequestSchema,async request=>{
    try{
      const result=await call('tool',{name:request.params.name,arguments:request.params.arguments||{}});
      if(request.params.name==='browser_screenshot')return {content:[{type:'image',data:result.data,mimeType:result.mimeType}]};
      return {content:[{type:'text',text:JSON.stringify(result)}]};
    }catch(error){return {isError:true,content:[{type:'text',text:error.message}]};}
  });
  await server.connect(new StdioServerTransport());return server;
}

async function main(){
  const [command,...rest]=argv;
  if(!command||['--help','-h','help'].includes(command)){console.log(help);return;}
  const requireArg=(index,name)=>{if(!rest[index])throw new Error(`Missing ${name}. Run openside --help.`);return rest[index];};
  const tool=(name,args)=>rpc('tool',{name,arguments:args});
  let result;
  switch(command){
    case 'mcp':await startMcp();return;
    case 'status':result=await rpc('state');break;
    case 'tabs':result=await tool('browser_tabs',{});break;
    case 'open':result=await tool('browser_open',{url:requireArg(0,'URL')});break;
    case 'snapshot':result=await tool('browser_snapshot',{tab_id:requireArg(0,'tab id')});break;
    case 'click':result=await tool('browser_click',{tab_id:requireArg(0,'tab id'),ref:requireArg(1,'ref')});break;
    case 'fill':result=await tool('browser_fill',{tab_id:requireArg(0,'tab id'),ref:requireArg(1,'ref'),text:requireArg(2,'text')});break;
    case 'scroll':result=await tool('browser_scroll',{tab_id:requireArg(0,'tab id'),delta:Number(requireArg(1,'pixel delta'))});break;
    case 'screenshot':{
      requireArg(1,'output path');const image=await tool('browser_screenshot',{tab_id:requireArg(0,'tab id')});
      await fs.writeFile(rest[1],Buffer.from(image.data,'base64'),{flag:'wx',mode:0o600});result={saved:rest[1]};break;
    }
    case 'exec':result=await rpc('task.start',{prompt:requireArg(0,'prompt')});break;
    case 'task':{
      const operation=requireArg(0,'operation');if(!['list','inspect','stop','resume'].includes(operation))throw new Error('Unknown task operation.');
      result=await rpc(`task.${operation}`,operation==='list'?{}:{id:requireArg(1,'task id'),...(rest[2]?{prompt:rest[2]}:{})});break;
    }
    case 'memory':{
      if(rest[0]==='search')result=await tool('memory_search',{query:rest[1]||''});
      else if(rest[0]==='read')result=await tool('memory_read',{id:requireArg(1,'memory id')});else throw new Error('Use memory search or memory read.');break;
    }
    case 'run':{
      const commands=JSON.parse(await fs.readFile(requireArg(0,'JSON file'),'utf8'));
      if(!Array.isArray(commands))throw new Error('Expected an array of tool commands.');
      result=[];for(const step of commands)result.push(await tool(step.name,step.arguments||{}));break;
    }
    default:throw new Error(`Unknown command: ${command}. Run openside --help.`);
  }
  console.log(JSON.stringify(result,null,2));
}
// Importing this module in tests does not start a CLI process.
if(process.argv[1]&&import.meta.url===(await import('node:url')).pathToFileURL(process.argv[1]).href)main().catch(error=>{console.error(error.message);process.exitCode=1;});
