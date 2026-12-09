import { WebContentsView } from 'electron';
import { randomUUID } from 'node:crypto';
import { webUrl, validateTool } from './shared.js';

const WORLD = 1004;
const snapshotScript = `(() => {
  const visible = el => { const r=el.getBoundingClientRect(); const s=getComputedStyle(el); return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none'; };
  const editable = 'input,textarea,[contenteditable]';
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const text=[];
  while(walker.nextNode()){const node=walker.currentNode;const el=node.parentElement;if(el&&!el.closest('script,style,noscript,input,textarea,[contenteditable],[hidden],[aria-hidden="true"]')&&visible(el))text.push(node.textContent);if(text.join(' ').length>18000)break;}
  const elements = [...document.querySelectorAll('a[href],button,input,textarea,select,[role="button"],[role="link"],[contenteditable="true"]')].filter(visible).slice(0,180);
  const generation = crypto.randomUUID();
  globalThis.__openside = {generation,refs:new Map(elements.map((el,i)=>[generation+':'+i,el]))};
  return {title:document.title,url:location.href,text:text.join(' ').replace(/\\s+/g,' ').slice(0,18000),elements:elements.map((el,i)=>({ref:generation+':'+i,tag:el.tagName.toLowerCase(),role:el.getAttribute('role'),type:el.getAttribute('type'),label:(el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.getAttribute('placeholder') || (!el.matches(editable)&&el.innerText) || el.getAttribute('title') || '').trim().slice(0,180),...(el.tagName==='A' ? {href:el.href} : {})}))};
})()`;

export class Browser {
  constructor({window,store,approvals,changed}) {
    Object.assign(this,{window,store,approvals,changed}); this.views=new Map(); this.layout={left:244,top:108,right:0,hidden:false,split:false};
  }
  restore() {
    const tabs = [...this.store.data.tabs]; this.store.data.tabs=[];
    for (const tab of tabs) {
      try { this.open(tab.url,{id:tab.id,activate:false}); } catch { /* Invalid saved URLs do not gain a privileged renderer. */ }
    }
    if (!this.store.data.tabs.length) this.home();
    if (!this.store.data.tabs.some(t=>t.id===this.store.data.activeTab)) this.store.data.activeTab=this.store.data.tabs[0].id;
    this.arrange();
  }
  home() {
    const tab={id:randomUUID(),title:'New tab',url:'openside:home',loading:false};
    this.store.data.tabs.push(tab); this.store.data.activeTab=tab.id; this.arrange(); this.update(); return tab;
  }
  open(input,{id=randomUUID(),activate=true}={}) {
    if(input==='openside:home') return this.home();
    const url=webUrl(input); const tab={id,title:new URL(url).hostname,url,loading:true};
    const view=new WebContentsView({webPreferences:{partition:'persist:openside',sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true,allowRunningInsecureContent:false}});
    this.views.set(id,view); this.window.contentView.addChildView(view); view.setVisible(false);
    const wc=view.webContents;
    const sync=()=>{
      if(wc.isDestroyed()) return;
      Object.assign(tab,{title:wc.getTitle()||new URL(tab.url).hostname,url:wc.getURL()||url,loading:wc.isLoading(),canGoBack:wc.navigationHistory.canGoBack(),canGoForward:wc.navigationHistory.canGoForward()}); this.update();
    };
    wc.on('page-title-updated',sync); wc.on('did-start-loading',()=>{tab.error=null;sync();}); wc.on('did-stop-loading',sync);
    wc.on('did-navigate',sync); wc.on('did-navigate-in-page',sync);
    wc.on('did-fail-load',(_e,code,description,_url,isMainFrame)=>{ if(isMainFrame && code!==-3){tab.error=description;tab.loading=false;this.update();} });
    wc.on('will-navigate',(event,destination)=>{try{webUrl(destination);}catch{event.preventDefault();}});
    wc.on('will-redirect',(event,destination)=>{try{webUrl(destination);}catch{event.preventDefault();}});
    wc.setWindowOpenHandler(({url})=>{try{this.open(url);}catch{} return {action:'deny'};});
    this.store.data.tabs.push(tab); if(activate)this.store.data.activeTab=id;
    wc.loadURL(url).catch(error=>{tab.error=error.message;tab.loading=false;this.update();}); this.arrange(); this.update(); return tab;
  }
  get(id=this.store.data.activeTab) {
    const tab=this.store.data.tabs.find(t=>t.id===id); if(!tab)throw new Error('Tab not found.');
    const view=this.views.get(id); if(!view)throw new Error('Open a website before using browser tools.'); return {tab,view,wc:view.webContents};
  }
  navigate(input,id=this.store.data.activeTab) {
    const url=webUrl(input); const view=this.views.get(id);
    if(!view){this.close(id,false);return this.open(url);}
    view.webContents.loadURL(url).catch(error=>{this.get(id).tab.error=error.message;this.update();}); return {id,url};
  }
  activate(id) {
    if(!this.store.data.tabs.some(t=>t.id===id))throw new Error('Tab not found.');
    this.store.data.activeTab=id; this.arrange(); this.update(); return {id};
  }
  close(id,ensureHome=true) {
    const view=this.views.get(id);
    if(view){this.window.contentView.removeChildView(view);view.webContents.close();this.views.delete(id);}
    const index=this.store.data.tabs.findIndex(t=>t.id===id); if(index<0)throw new Error('Tab not found.');
    this.store.data.tabs.splice(index,1);
    if(this.store.data.activeTab===id)this.store.data.activeTab=this.store.data.tabs[Math.max(0,index-1)]?.id;
    if(ensureHome&&!this.store.data.tabs.length)this.home();
    this.arrange();this.update();return {closed:id};
  }
  setLayout(layout) {
    for(const key of ['left','top','right'])if(typeof layout[key]==='number')this.layout[key]=Math.max(0,Math.min(1000,layout[key]));
    for(const key of ['hidden','split'])if(typeof layout[key]==='boolean')this.layout[key]=layout[key]; this.arrange();
  }
  arrange() {
    const {width,height}=this.window.getContentBounds(); const {left,top,right,hidden,split}=this.layout;
    const active=this.store.data.activeTab; const second=split ? this.store.data.tabs.find(t=>t.id!==active&&this.views.has(t.id))?.id : null;
    const ids=this.views.has(active) ? [active,...(second?[second]:[])] : [];
    const area=Math.max(1,width-left-right);
    for(const [id,view]of this.views){
      const index=ids.indexOf(id); view.setVisible(!hidden&&index>=0);
      const count=Math.max(1,ids.length);
      view.setBounds({x:Math.round(left+Math.max(0,index)*area/count),y:Math.round(top),width:Math.max(1,Math.floor(area/count)),height:Math.max(1,height-top)});
    }
  }
  update(){this.store.save();this.changed();}
  async isolated(wc,code) {
    const result=await wc.executeJavaScriptInIsolatedWorld(WORLD,[{code:`(async()=>{try{return {ok:true,value:await (${code})};}catch(error){return {ok:false,error:String(error.message)};}})()`}]);
    if(!result.ok)throw new Error(result.error);return result.value;
  }
  async tool(name,args,context={}) {
    validateTool(name,args);
    if(name==='browser_tabs')return this.store.data.tabs;
    if(name==='browser_open')return this.open(args.url);
    const {tab,wc}=this.get(args.tab_id);
    if(name==='browser_snapshot')return this.isolated(wc,snapshotScript);
    if(name==='browser_screenshot')return {mimeType:'image/png',data:(await wc.capturePage()).toPNG().toString('base64')};
    if(name==='browser_scroll')return this.isolated(wc,`(() => {window.scrollBy(0,${Math.max(-4000,Math.min(4000,args.delta))});return {scrolled:true};})()`);
    if(['browser_click','browser_fill'].includes(name)) {
      const info=await this.isolated(wc,`(() => {const el=globalThis.__openside?.refs.get(${JSON.stringify(args.ref)}); if(!el?.isConnected)throw new Error('Ref expired. Take a fresh snapshot.'); return {label:(el.getAttribute('aria-label')||el.innerText||el.getAttribute('placeholder')||el.tagName).slice(0,160),password:el.matches('input[type=password]'),url:location.href};})()`);
      if(info.password)throw new Error('Password fields require the user to take over.');
      const url=wc.getURL();
      await this.approvals.request({actor:context.actor||'External agent',operation:name,details:{tab:tab.title,url,...info,...(name==='browser_fill'?{text:args.text}:{})},signal:context.signal});
      if(wc.isDestroyed()||wc.getURL()!==url)throw new Error('The page changed while waiting for approval. Take a fresh snapshot.');
      const action=name==='browser_click' ? `el.click();` : `
        if(el.matches('input[type=password]'))throw new Error('Password fields require manual entry.');
        const value=${JSON.stringify(args.text)};
        if(el.matches('input,textarea')) {const prototype=el.tagName==='INPUT'?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(el,value);}
        else if(el.isContentEditable)el.textContent=value;else throw new Error('This element is not editable.');
        el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));`;
      return this.isolated(wc,`(() => {const el=globalThis.__openside?.refs.get(${JSON.stringify(args.ref)});if(!el?.isConnected)throw new Error('Ref expired. Take a fresh snapshot.');${action}return {performed:true,url:location.href};})()`);
    }
    throw new Error('Unsupported browser tool.');
  }
  dispose(){for(const view of this.views.values())if(!view.webContents.isDestroyed())view.webContents.close();this.views.clear();}
}
