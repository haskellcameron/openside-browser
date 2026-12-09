import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../ui/',import.meta.url));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=http.createServer(async(req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  if(!['/','/index.html','/app.js','/style.css','/type.css','/logo.svg'].includes(name)){res.writeHead(404);res.end();return;}
  const target=path.join(root,name==='/'?'index.html':name);
  try{res.setHeader('Content-Type',types[path.extname(target)]);res.setHeader('Cache-Control','no-store');res.end(await fs.readFile(target));}
  catch{res.writeHead(404);res.end();}
});
server.listen(Number(process.env.PORT||4317),'127.0.0.1',()=>console.log(`OpenSide interface preview: http://127.0.0.1:${server.address().port}`));
