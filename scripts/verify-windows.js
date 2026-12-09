import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const builderRequire=createRequire(require.resolve('app-builder-lib'));
const {NtExecutable,NtExecutableResource,Resource}=builderRequire('resedit');
const asar=builderRequire('@electron/asar');
const {getPath7za}=require('app-builder-lib/out/toolsets/7zip.js');
const root=fileURLToPath(new URL('../',import.meta.url));
const version=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
const release=path.join(root,'release');
const sevenZip=await getPath7za();
function archiveCheck(file){
  const result=spawnSync(sevenZip,['t',file],{encoding:'utf8',maxBuffer:2_000_000});
  if(result.error)throw result.error;
  assert.equal(result.status,0,`${path.basename(file)}: ${result.stderr||result.stdout}`);
}
function inspectExecutable(file,machine){
  const executable=NtExecutable.from(fs.readFileSync(file));
  if(machine)assert.equal(executable.newHeader.fileHeader.machine,machine,'Expected native Windows architecture');
  const resource=NtExecutableResource.from(executable);
  const info=Resource.VersionInfo.fromEntries(resource.entries)[0];assert.ok(info,'Version resource present');
  const values=info.getStringValues(info.getAllLanguagesForStringValues()[0]);
  assert.equal(values.ProductName,'OpenSide');assert.ok([version,`${version}.0`].includes(values.ProductVersion),'Release version resource matches');
  assert.ok(Resource.IconGroupEntry.fromEntries(resource.entries).length,'Application icon present');
  return {machine:`0x${executable.newHeader.fileHeader.machine.toString(16)}`,product:values.ProductName,version:values.ProductVersion};
}
for(const [arch,directory,machine]of [['x64','win-unpacked',0x8664],['arm64','win-arm64-unpacked',0xaa64]]){
  const base=path.join(release,directory);
  const metadata=inspectExecutable(path.join(base,'OpenSide.exe'),machine);
  const bundle=path.join(base,'resources','app.asar');
  const packaged=JSON.parse(asar.extractFile(bundle,'package.json').toString());assert.equal(packaged.version,version);
  for(const file of ['src/main.js','src/preload.cjs','src/shared.js','ui/app.js','ui/index.html'])assert.ok(asar.extractFile(bundle,file).length,`${file} included`);
  archiveCheck(path.join(release,`OpenSide-${version}-windows-${arch}.zip`));
  console.log(`${arch}: executable metadata, native architecture, app bundle, and ZIP integrity passed.`,metadata);
}
const setup=path.join(release,`OpenSide-${version}-Windows-Setup.exe`);
inspectExecutable(setup);
const bytes=fs.readFileSync(setup);
assert.ok(bytes.includes(Buffer.from('NullsoftInst')),'NSIS installer header present');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'openside-installer-check-'));
let payloads=0;const architectures=new Set();
try{
  const magic=Buffer.from([0x37,0x7a,0xbc,0xaf,0x27,0x1c]);
  for(let offset=bytes.indexOf(magic);offset>=0;offset=bytes.indexOf(magic,offset+6)){
    if(offset+32>bytes.length)continue;
    const length=32+Number(bytes.readBigUInt64LE(offset+12))+Number(bytes.readBigUInt64LE(offset+20));
    if(!Number.isSafeInteger(length)||length<32||offset+length>bytes.length)continue;
    const file=path.join(temporary,`payload-${payloads}.7z`);
    fs.writeFileSync(file,bytes.subarray(offset,offset+length));archiveCheck(file);
    const unpack=spawnSync(sevenZip,['e','-y',`-o${temporary}`,file,'OpenSide.exe'],{encoding:'utf8',maxBuffer:2_000_000});
    if(unpack.error)throw unpack.error;
    assert.equal(unpack.status,0,unpack.stderr||unpack.stdout);
    const executable=path.join(temporary,'OpenSide.exe');architectures.add(inspectExecutable(executable).machine);
    fs.unlinkSync(executable);fs.unlinkSync(file);payloads++;
  }
  assert.equal(payloads,2,'Universal setup must contain both validated architecture payloads');
  assert.deepEqual([...architectures].sort(),['0x8664','0xaa64'],'Installer payloads contain the x64 and ARM64 executables');
}finally{fs.rmSync(temporary,{recursive:true,force:true});}
console.log('Universal Windows setup: metadata, NSIS header, and both embedded payload archives passed. This is packaging verification, not a native Windows runtime test.');
