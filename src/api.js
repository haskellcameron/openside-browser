import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { socketPath } from './shared.js';

export async function serveApi(directory,dispatch) {
  const socket=socketPath(directory); const token=randomBytes(32).toString('hex');
  // The caller must hold Electron's single-instance lock for this profile.
  if(process.platform!=='win32'&&fs.existsSync(socket))fs.unlinkSync(socket);
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.headers.authorization!==`Bearer ${token}`){res.writeHead(401);res.end(JSON.stringify({error:'Unauthorized'}));return;}
    if(req.method!=='POST'||req.url!=='/rpc'){res.writeHead(404);res.end('{}');return;}
    const controller=new AbortController();res.on('close',()=>controller.abort());
    try{
      let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>1_000_000)throw new Error('Request too large.');}
      const {method,args={}}=JSON.parse(body);
      if(typeof method!=='string'||!args||typeof args!=='object'||Array.isArray(args))throw new Error('Invalid command.');
      const result=await dispatch(method,args,{actor:'CLI / MCP',signal:controller.signal});
      res.end(JSON.stringify({result}));
    }catch(error){res.writeHead(400);res.end(JSON.stringify({error:error.message}));}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(socket,resolve);});
  if(process.platform!=='win32')fs.chmodSync(socket,0o600);
  const descriptor=path.join(directory,'connection.json');
  fs.writeFileSync(descriptor,JSON.stringify({socket,token}),{mode:0o600});
  return {server,close:async()=>{
    try{fs.unlinkSync(descriptor);}catch(error){if(error.code!=='ENOENT')throw error;}
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }};
}

export function connectApi(directory,method,args={},timeout=360000) {
  let connection;
  try{connection=JSON.parse(fs.readFileSync(path.join(directory,'connection.json'),'utf8'));}
  catch{throw new Error('OpenSide is not running for this profile. Start the desktop app first.');}
  return new Promise((resolve,reject)=>{
    const request=http.request({socketPath:connection.socket,path:'/rpc',method:'POST',headers:{Authorization:`Bearer ${connection.token}`,'Content-Type':'application/json'}},response=>{
      let body='';response.setEncoding('utf8');response.on('data',chunk=>body+=chunk);
      response.on('end',()=>{try{const result=JSON.parse(body);result.error?reject(new Error(result.error)):resolve(result.result);}catch(error){reject(error);}});
    });
    request.setTimeout(timeout,()=>request.destroy(new Error('Command timed out. Check the desktop app before retrying.')));
    request.on('error',reject);request.end(JSON.stringify({method,args}));
  });
}
