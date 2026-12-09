const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const http=require('node:http');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'openside-desktop-test-'));
app.setPath('userData',directory);
const until=async predicate=>{for(let i=0;i<200&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,20));assert.ok(predicate(),'Expected state reached');};

app.whenReady().then(async()=>{
  let window,browser,approvals,server,exitCode=0;
  try{
    const [{Browser},{Store},{Approvals}]=await Promise.all([import('../src/browser.js'),import('../src/store.js'),import('../src/approvals.js')]);
    server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<!doctype html><title>OpenSide fixture</title><h1>Browser fixture</h1><p>Visible page context</p><p style="display:none">hidden-private-text</p><label>Display name <input id="name" value="private-input-value"></label><label>Password <input type="password" value="never-export-this"></label><button onclick="document.getElementById('result').textContent='Saved '+document.getElementById('name').value">Save</button><p id="result">Not saved</p>`);});
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const store=new Store(directory);approvals=new Approvals(()=>{});
    window=new BrowserWindow({show:true,width:1440,height:940,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
    browser=new Browser({window,store,approvals,changed:()=>{}});
    const url=`http://127.0.0.1:${server.address().port}/`;
    const tab=browser.open(url);await until(()=>!tab.loading);
    assert.equal(tab.title,'OpenSide fixture');
    const wc=browser.get(tab.id).wc;const preferences=wc.getLastWebPreferences();
    assert.equal(preferences.nodeIntegration,false);assert.equal(preferences.contextIsolation,true);assert.equal(preferences.sandbox,true);
    const snapshot=await browser.tool('browser_snapshot',{tab_id:tab.id});
    assert.match(snapshot.text,/Visible page context/);
    for(const secret of ['private-input-value','never-export-this','hidden-private-text'])assert.ok(!JSON.stringify(snapshot).includes(secret),`${secret} excluded`);
    const input=snapshot.elements.find(e=>e.label==='Display name');const password=snapshot.elements.find(e=>e.type==='password');const button=snapshot.elements.find(e=>e.label==='Save');
    await assert.rejects(browser.tool('browser_fill',{tab_id:tab.id,ref:password.ref,text:'x'}),/take over/);
    let finished=false;const fill=browser.tool('browser_fill',{tab_id:tab.id,ref:input.ref,text:'OpenSide tester'}).then(()=>finished=true);
    await until(()=>approvals.list().length===1);assert.equal(finished,false);approvals.resolve(approvals.list()[0].id,true);await fill;
    const click=browser.tool('browser_click',{tab_id:tab.id,ref:button.ref});await until(()=>approvals.list().length===1);approvals.resolve(approvals.list()[0].id,true);await click;
    const next=await browser.tool('browser_snapshot',{tab_id:tab.id});assert.match(next.text,/Saved OpenSide tester/);
    await assert.rejects(browser.tool('browser_click',{tab_id:tab.id,ref:button.ref}),/expired/);
    const image=await browser.tool('browser_screenshot',{tab_id:tab.id});assert.ok(Buffer.from(image.data,'base64').length>1000);
    const second=browser.open(url);await until(()=>!second.loading);browser.setLayout({split:true});
    assert.equal(browser.get(tab.id).view.getVisible(),true);assert.equal(browser.get(second.id).view.getVisible(),true);
    assert.equal(browser.get(tab.id).view.getBounds().width,browser.get(second.id).view.getBounds().width);
    browser.close(second.id);assert.equal(store.data.tabs.length,1);
    browser.dispose();assert.equal(browser.views.size,0);
    console.log('Desktop integration passed: real Chromium tabs, isolation, snapshots, secret exclusions, guarded fill/click, stale refs, screenshots, split view, cleanup.');
  }catch(error){console.error(error);exitCode=1;}
  finally{approvals?.close();browser?.dispose();window?.destroy();server?.close();fs.rmSync(directory,{recursive:true,force:true});}
  app.exit(exitCode);
});
