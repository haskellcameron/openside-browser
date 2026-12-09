import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
let count=0;
for(const directory of ['src','ui','bin','scripts'])for(const file of readdirSync(new URL(`../${directory}/`,import.meta.url))){
  if(!/\.(js|cjs)$/.test(file))continue;
  const result=spawnSync(process.execPath,['--check',new URL(`../${directory}/${file}`,import.meta.url).pathname],{stdio:'inherit'});
  if(result.status)process.exit(result.status);count++;
}
console.log(`Syntax checked ${count} source files.`);
