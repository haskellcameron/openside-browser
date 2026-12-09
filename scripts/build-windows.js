import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const {build,Platform,Arch}=require('electron-builder');
const {WinPackager}=require('app-builder-lib/out/winPackager.js');
const {NsisTarget}=require('app-builder-lib/out/targets/nsis/NsisTarget.js');
const {AppPackageHelper,CopyElevateHelper,UninstallerReader,nsisTemplatesDir}=require('app-builder-lib/out/targets/nsis/nsisUtil.js');

// electron-builder 26.18.0 already ships a parser for its generated NSIS
// uninstaller, but selects it only on some macOS hosts. Use that same parser
// for this pinned cross-build instead of executing an intermediate EXE in Wine.
class CrossBuildNsisTarget extends NsisTarget {
  async computeScriptAndSignUninstaller(defines,commands,installerPath,sharedHeader,archs){
    if(this.options.script)throw new Error('The cross-build adapter supports the standard NSIS template only.');
    const script=await fs.readFile(path.join(nsisTemplatesDir,'installer.nsi'),'utf8');
    const uninstaller=path.join(this.outDir,`${path.basename(installerPath,'exe')}__uninstaller.exe`);
    defines.BUILD_UNINSTALLER=null;
    defines.UNINSTALLER_OUT_FILE=path.win32.join('Z:',uninstaller);
    await this.executeMakensis(defines,commands,sharedHeader+await this.computeFinalScript(script,false,archs));
    await UninstallerReader.exec(installerPath,uninstaller);
    await this.packager.signIf(uninstaller);
    delete defines.BUILD_UNINSTALLER;
    defines.UNINSTALLER_OUT_FILE=uninstaller;
    console.log('Generated NSIS uninstaller using electron-builder’s parser; no Windows executable was run.');
    return {script,isCustomScript:false};
  }
}
class CrossBuildWinPackager extends WinPackager {
  createTargets(targets,mapper){
    if(targets.includes('nsis')){
      const helper=new AppPackageHelper(new CopyElevateHelper());
      mapper('nsis',outDir=>new CrossBuildNsisTarget(this,outDir,'nsis',helper));
    }
    super.createTargets(targets.filter(name=>name!=='nsis'),mapper);
  }
}
const options={projectDir:fileURLToPath(new URL('../',import.meta.url)),targets:Platform.WINDOWS.createTarget(['nsis','zip'],Arch.x64,Arch.arm64),publish:'never'};
if(process.platform!=='win32'){
  const version=require('app-builder-lib/package.json').version;
  if(version!=='26.18.0')throw new Error('Revalidate the NSIS cross-build adapter before changing electron-builder versions.');
  options.platformPackagerFactory=(info,platform)=>{
    if(platform!==Platform.WINDOWS)throw new Error('This command builds Windows only.');
    return new CrossBuildWinPackager(info);
  };
}
await build(options);
