import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
let count=0;
for(const directory of ['src','ui','bin','scripts'])for(const file of readdirSync(new URL(`../${directory}/`,import.meta.url))){
  if(!/\.(js|cjs)$/.test(file))continue;
  const result=spawnSync(process.execPath,['--check',fileURLToPath(new URL(`../${directory}/${file}`,import.meta.url))],{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);count++;
}
console.log(`Syntax checked ${count} source files.`);
