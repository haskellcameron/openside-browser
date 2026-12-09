const icons={
  spark:'M12 3l2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1L12 3z',
  home:'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  layers:'M4 7l8-4 8 4-8 4-8-4zm0 5l8 4 8-4M4 17l8 4 8-4',
  memory:'M8 4a4 4 0 0 0-4 4v1a4 4 0 0 0 0 7 4 4 0 0 0 8 3V5a3 3 0 0 0-4-1zm8 0a4 4 0 0 1 4 4v1a4 4 0 0 1 0 7 4 4 0 0 1-8 3M8 9l4 3m-6 3h6m4-6l-4 3m6 3h-6',
  repeat:'M4 8h13l-3-3m3 3l-3 3M20 16H7l3 3m-3-3l3-3M3 12V9a1 1 0 0 1 1-1m17 4v3a1 1 0 0 1-1 1',
  plus:'M12 5v14M5 12h14',chevrons:'M9 6l3-3 3 3m-6 12l3 3 3-3',
  shield:'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3zm-4 9l3 3 5-6',
  settings:'M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1 1-3zm3 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  sidebar:'M4 4h16v16H4zM9 4v16',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18z',
  back:'M14 6l-6 6 6 6',forward:'M10 6l6 6-6 6',refresh:'M19 8a8 8 0 1 0 1 7M19 3v5h-5',
  bookmark:'M6 3h12v18l-6-4-6 4V3z',split:'M3 4h18v16H3zM12 4v16',
  send:'M6 8l6-5 6 5M12 3v17',compare:'M4 7h6v13H4zM14 4h6v16h-6z',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 7v5l3 2',
  lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3',code:'M8 6l-5 6 5 6m8-12l5 6-5 6m-3-15l-2 18',
  close:'M6 6l12 12M18 6L6 18',check:'M5 12l5 5L20 7',pause:'M8 5v14M16 5v14',sun:'M12 3v2m0 14v2M3 12h2m14 0h2M6 6l1 1m10 10l1 1M6 18l1-1M17 7l1-1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',search:'M15 15l6 6M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
};
const svg=name=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]||icons.globe}"/></svg>`;
const icon=name=>`<span data-icon="${name}">${svg(name)}</span>`;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=selector=>document.querySelector(selector);
function paintIcons(){document.querySelectorAll('[data-icon]:empty').forEach(el=>el.innerHTML=svg(el.dataset.icon));}
let state,page='home',panelOpen=false,selectedTask=null,split=false,editingMemory=null,newMemory=false,newRoutine=false;
let toastTimer;const drafts=new Map();
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,6000);}

// The web preview is deliberately separate from native browsing and agent execution.
function previewBridge(){
  const saved=JSON.parse(localStorage.getItem('openside-preview')||'null');
  const data=saved||{tabs:[{id:'home',title:'New tab',url:'openside:home'}],activeTab:'home',tasks:[],memory:[],routines:[],bookmarks:[],settings:{endpoint:'http://127.0.0.1:11434/v1',model:'llama3.2',theme:'light'}};
  let callback=()=>{};
  const send=()=>{localStorage.setItem('openside-preview',JSON.stringify(data));callback({...data,desktop:false,approvals:[],provider:{hasKey:false,keyStorage:'Desktop only'}});};
  return {onState:fn=>callback=fn,onShortcut:()=>{},command:async(method,args={})=>{
    if(method==='state')return {...data,desktop:false,approvals:[],provider:{hasKey:false,keyStorage:'Desktop only'}};
    if(method==='layout')return {};
    if(method==='tab.new'){const tab={id:crypto.randomUUID(),url:args.url||'openside:home',title:args.url?new URL(args.url).hostname:'New tab'};data.tabs.push(tab);data.activeTab=tab.id;send();return tab;}
    if(method==='tab.activate'){data.activeTab=args.id;send();return {};}
    if(method==='tab.close'){data.tabs=data.tabs.filter(t=>t.id!==args.id);data.activeTab=data.tabs[0]?.id;if(!data.activeTab){data.tabs=[{id:'home',title:'New tab',url:'openside:home'}];data.activeTab='home';}send();return {};}
    if(method==='memory.save'){const note={id:args.id||crypto.randomUUID(),title:args.title,content:args.content,updatedAt:new Date().toISOString()};data.memory=data.memory.filter(n=>n.id!==note.id);data.memory.unshift(note);send();return note;}
    if(method==='memory.delete'){data.memory=data.memory.filter(n=>n.id!==args.id);send();return {};}
    throw new Error('This is the interface preview. Run the desktop app for browser, model, and automation features.');
  }};
}
const bridge=window.openside||previewBridge();
async function command(method,args){try{return await bridge.command(method,args);}catch(error){toast(error.message.replace(/^Error invoking remote method '[^']+': Error: /,''));throw error;}}
const active=()=>state.tabs.find(t=>t.id===state.activeTab);
const relativeDate=iso=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso));
const statusBadge=status=>`<span class="status ${escape(status)}">${escape(status)}</span>`;
function taskRow(task){return `<button class="task-row" data-task="${escape(task.id)}">${icon('spark')}<span class="task-info"><strong>${escape(task.prompt)}</strong><small>${escape(task.project)} · ${escape(relativeDate(task.createdAt))}</small></span>${statusBadge(task.status)}</button>`;}
function render(reset=[]){
  document.querySelectorAll('input[id],textarea[id],select[id]').forEach(el=>{if(el.id!=='address'&&el.type!=='checkbox')drafts.set(el.id,el.value);});
  for(const key of reset)drafts.delete(key);
  const focused=document.activeElement?.id;const selection=document.activeElement?.selectionStart;
  document.body.classList.toggle('panel-open',panelOpen);
  const platform=state.platform||(navigator.platform.startsWith('Mac')?'darwin':'win32');
  document.querySelectorAll('[data-shortcut]').forEach(el=>el.textContent=`${platform==='darwin'?'⌘':'Ctrl'} ${el.dataset.shortcut}`);
  const theme=state.settings.theme;document.body.classList.toggle('dark',theme==='dark'||(theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches));
  $('#preview-badge').hidden=state.desktop;
  document.querySelectorAll('[data-page]').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
  $('#task-count').textContent=state.tasks.filter(t=>['running','waiting'].includes(t.status)).length||state.tasks.length;
  $('#tab-list').innerHTML=state.tabs.map(tab=>`<div class="tab-item ${tab.id===state.activeTab?'selected':''}"><button class="tab-main" role="tab" aria-selected="${tab.id===state.activeTab}" data-tab="${escape(tab.id)}"><span class="tab-symbol">${tab.url==='openside:home'?svg('spark'):escape((tab.title||'?')[0].toUpperCase())}</span><span>${escape(tab.title)}</span></button><button class="tab-close" aria-label="Close ${escape(tab.title)}" data-close-tab="${escape(tab.id)}">×</button></div>`).join('');
  $('#bookmarks').innerHTML=state.bookmarks.length?state.bookmarks.map(b=>`<button data-open-url="${escape(b.url)}">${icon('globe')}<span>${escape(b.title)}</span></button>`).join(''):'<p class="empty">Keep your favorite pages close.</p>';
  const tab=active();$('#page-title').textContent=page==='browser'?tab?.title||'Browser':({home:'New tab',tasks:'Tasks',memory:'Memory',routines:'Routines',settings:'Settings'}[page]);
  if(document.activeElement!==$('#address'))$('#address').value=tab?.url==='openside:home'?'':tab?.url||'';
  $('#back').disabled=!tab?.canGoBack;$('#forward').disabled=!tab?.canGoForward;$('#reload').disabled=!tab||tab.url==='openside:home';
  $('#bookmark').style.color=state.bookmarks.some(b=>b.url===tab?.url)?'var(--accent)':'';
  const content=$('#content');
  if(page==='home')content.innerHTML=homeView();
  else if(page==='tasks')content.innerHTML=tasksView();
  else if(page==='memory')content.innerHTML=memoryView();
  else if(page==='routines')content.innerHTML=routinesView();
  else if(page==='settings')content.innerHTML=settingsView();
  else content.innerHTML=state.desktop?`${tab?.loading?'<div class="loading-indicator"></div>':''}${tab?.error?`<div class="browser-placeholder">${icon('globe')}<h2>This page couldn’t load</h2><p>${escape(tab.error)}</p><button class="secondary-button" data-action="reload">Try again</button></div>`:''}`:`<div class="browser-placeholder">${icon('globe')}<h2>Real tabs live in the desktop app.</h2><p>The web preview shows the workspace interface. The desktop app uses isolated Chromium views to load websites and keep your signed-in sessions.</p><button class="primary-button" data-page="home">Back to workspace</button></div>`;
  renderPanel();paintIcons();
  document.querySelectorAll('input[id],textarea[id],select[id]').forEach(el=>{if(drafts.has(el.id)&&el.id!=='address')el.value=drafts.get(el.id);});
  if(focused&&document.getElementById(focused)){const el=document.getElementById(focused);el.focus();if(typeof selection==='number'&&el.setSelectionRange)try{el.setSelectionRange(selection,selection);}catch{}}
  layout();
}
function homeView(){
  return `<div class="home"><div class="eyebrow">${icon('sun')} A LITTLE SPACE TO THINK</div><h1>Make room for<br><em>what matters.</em></h1><p class="intro">A browser that helps you get things done.<br>Bring the intention. OpenSide handles the tabs.</p>
  <form class="task-composer" id="home-composer"><textarea id="home-prompt" aria-label="Task for OpenSide" placeholder="What would you like to take off your plate?" required></textarea><div class="composer-bottom"><span class="context-chip">${icon('globe')} Your open tabs</span><span class="guard-chip">${icon('shield')} Approval before actions</span><button class="send-button" type="submit" aria-label="Start task">${icon('send')}</button></div></form><div class="composer-hint">Your model. Your browser. A little more possibility.</div>
  <div class="section-heading"><h2>A place to start</h2><span>LESS FRICTION, MORE FLOW</span></div><div class="suggestions">
  <button class="suggestion" data-prompt="Read the pages in my open tabs, compare the key differences, and give me a concise table with source URLs."><span class="suggestion-icon">${svg('compare')}</span><div><strong>Connect the dots</strong><p>Compare the pages you have open.</p></div></button>
  <button class="suggestion" data-prompt="Read my active page and summarize its key points, important dates, and next steps. Include the source URL."><span class="suggestion-icon">${svg('file')}</span><div><strong>Find the useful bits</strong><p>Turn a long read into a clear summary.</p></div></button>
  <button class="suggestion" data-prompt="Search my saved memory for ongoing projects and help me choose the most useful next step."><span class="suggestion-icon">${svg('memory')}</span><div><strong>Pick up the thread</strong><p>Let your saved context do the work.</p></div></button></div>
  <div class="section-heading recent-header"><h2>Recent tasks</h2><button class="text-button" data-page="tasks">View all</button></div>${state.tasks.length?state.tasks.slice(0,2).map(taskRow).join(''):`<div class="recent-empty">${icon('clock')} A fresh start. Your tasks will find a home here.</div>`}
  <div class="home-footer"><span>${icon('lock')} Local by default</span><span>${icon('code')} MIT licensed</span><span>${icon('shield')} Always in your hands</span></div></div>`;
}
function tasksView(){return `<div class="page"><div class="page-heading"><div><h1>A little work, well handled.</h1><p class="subtitle">Your tasks, their progress, and the details along the way.</p></div><button class="primary-button" data-action="new-task">${icon('plus')} New task</button></div>${state.tasks.length?state.tasks.map(taskRow).join(''):`<div class="empty-state">${icon('layers')}<h2>Your next task starts here.</h2><p>Research a question, summarize a page, or work across your tabs. Every run stays in your workspace.</p><button class="primary-button" data-action="new-task">Start a task</button></div>`}</div>`;}
function memoryView(){
  const note=state.memory.find(n=>n.id===editingMemory);
  return `<div class="page"><div class="page-heading"><div><h1>A place for the context.</h1><p class="subtitle">Save the things you’d like your agent to remember.</p></div><button class="primary-button" data-action="new-memory">${icon('plus')} Add memory</button></div>
  ${newMemory||note?`<form class="form-card" id="memory-form"><h2>${note?'Edit memory':'A new memory'}</h2><label for="note-title">Title</label><input class="field" id="note-title" value="${escape(note?.title||'')}" required maxlength="200"><label for="note-content">What should OpenSide remember?</label><textarea class="field" id="note-content" required maxlength="50000" placeholder="A project brief, a preference, a useful detail…">${escape(note?.content||'')}</textarea><p class="form-help">Saved locally. Relevant notes may be sent to your chosen model during a task. Keep passwords and keys out of memory.</p><div class="form-actions"><button class="primary-button" type="submit">Save memory</button><button class="secondary-button" type="button" data-action="cancel-memory">Cancel</button></div></form>`:''}
  ${state.memory.length?`<input class="field search-field" id="memory-filter" aria-label="Search memories" placeholder="Search your memories…"><div id="memory-results">${state.memory.map(memoryCard).join('')}</div>`:!newMemory?`<div class="empty-state">${icon('memory')}<h2>Good context goes a long way.</h2><p>Add a project brief or a preference. Your agent can look it up when it’s useful. You decide what stays.</p><button class="primary-button" data-action="new-memory">Add your first memory</button></div>`:''}</div>`;
}
function memoryCard(note){return `<article class="note-card"><h2>${escape(note.title)}</h2><p>${escape(note.content)}</p><footer>${escape(relativeDate(note.updatedAt))}<button class="text-button" data-edit-memory="${escape(note.id)}">Edit</button><button class="text-button danger-text" data-delete-memory="${escape(note.id)}">Delete</button></footer></article>`;}
function routinesView(){return `<div class="page"><div class="page-heading"><div><h1>Make a little rhythm.</h1><p class="subtitle">Recurring tasks that run while OpenSide is open.</p></div><button class="primary-button" data-action="new-routine">${icon('plus')} Add routine</button></div>
  ${newRoutine?`<form class="form-card" id="routine-form"><h2>A new routine</h2><label for="routine-title">Name</label><input class="field" id="routine-title" required maxlength="200" placeholder="Weekly reading roundup"><label for="routine-prompt">Task</label><textarea class="field" id="routine-prompt" required placeholder="What should the agent do?"></textarea><label for="routine-minutes">Repeat every (minutes)</label><input class="field" id="routine-minutes" type="number" min="5" max="525600" value="1440" required><p class="form-help">Runs locally. Clicks and fills still need your approval. Missed runs resume once when the app reopens.</p><div class="form-actions"><button class="primary-button" type="submit">Create routine</button><button class="secondary-button" type="button" data-action="cancel-routine">Cancel</button></div></form>`:''}
  ${state.routines.length?state.routines.map(r=>`<article class="note-card"><div class="routine-title"><h2>${escape(r.title)}</h2>${statusBadge(r.enabled?'enabled':'paused')}</div><p>${escape(r.prompt)}</p><div class="routine-meta">Every ${escape(r.minutes)} minutes · ${r.enabled?'Next '+escape(relativeDate(r.nextRun)):'Paused'}</div><div class="routine-actions"><button class="secondary-button" data-run-routine="${r.id}">Run now</button><button class="secondary-button" data-toggle-routine="${r.id}">${r.enabled?'Pause':'Enable'}</button><button class="text-button danger-text" data-delete-routine="${r.id}">Delete</button></div></article>`).join(''):!newRoutine?`<div class="empty-state">${icon('repeat')}<h2>Let the small things repeat.</h2><p>Set up a daily briefing or a regular research check. Routines use your selected model and run on this device.</p><button class="primary-button" data-action="new-routine">Create a routine</button></div>`:''}</div>`;}
function settingsView(){return `<div class="page"><div class="page-heading"><div><h1>Make yourself at home.</h1><p class="subtitle">Choose a model and make the workspace yours.</p></div></div><form id="settings-form"><section class="form-card"><h2>Your model, your choice.</h2><p>Connect Ollama locally or any OpenAI-compatible Chat Completions provider that supports tool calling.</p><label for="model-endpoint">Provider base URL</label><input class="field" id="model-endpoint" type="url" required value="${escape(state.settings.endpoint)}"><p class="form-help">Ollama: http://127.0.0.1:11434/v1 · OpenAI: https://api.openai.com/v1</p><label for="model-name">Model name</label><input class="field" id="model-name" required value="${escape(state.settings.model)}"><label for="model-key">API key (optional for local models)</label><input class="field" id="model-key" type="password" autocomplete="off" placeholder="${state.provider.hasKey?'A key is configured. Leave blank to keep it.':'Enter a provider key'}"><p class="form-help">Key storage: ${escape(state.provider.keyStorage)}. Encrypted with the OS key store where available; otherwise kept for this session only.</p><label><input type="checkbox" id="clear-key"> Remove the saved API key</label><div class="notice">Page text, task instructions, and requested memory are sent to the provider you choose. Browsing data stays on this device unless a task sends it. No telemetry is included.</div></section><section class="form-card"><h2>A familiar feel.</h2><label for="theme">Theme</label><select class="field" id="theme"><option value="light" ${state.settings.theme==='light'?'selected':''}>Light</option><option value="dark" ${state.settings.theme==='dark'?'selected':''}>Dark</option><option value="system" ${state.settings.theme==='system'?'selected':''}>Follow system</option></select></section><div class="form-actions"><button class="primary-button" type="submit">Save settings</button><span class="storage-note">Changes apply to the next task.</span></div></form><section class="form-card"><h2>Made to be open.</h2><p>OpenSide 0.1.1 · MIT license<br>An independent implementation inspired by Aside’s public product documentation. Not affiliated with Aside Computer Inc.</p><p class="form-help">This first release includes native tabs, split view, local memory, model tools, local routines, and CLI/MCP. Cloud agents, credential autofill, extensions, file downloads, and desktop computer control are not implemented.</p></section></div>`;}
function renderPanel(){
  const panel=$('#agent-panel');panel.hidden=!panelOpen;if(!panelOpen)return;
  const task=state.tasks.find(t=>t.id===selectedTask);const tab=active();
  const approvalCards=state.approvals.map(a=>`<div class="approval-card"><h3>${icon('shield')} Your approval is needed</h3><p>${escape(a.operation==='browser_fill'?'Fill a field':'Click an element')} on <strong>${escape(a.details.tab)}</strong></p><pre>${escape(a.details.label)}\n${escape(a.details.url)}${a.details.text!==undefined?'\n\nText to enter:\n'+escape(a.details.text):''}</pre><div class="form-actions"><button class="primary-button" data-approve="${a.id}">Approve once</button><button class="secondary-button" data-decline="${a.id}">Decline</button></div></div>`).join('');
  panel.innerHTML=`<div class="agent-header">${icon('spark')}<strong>${task?'Task activity':'Ask OpenSide'}</strong><button class="icon-button" data-action="close-panel" aria-label="Close agent panel">${icon('close')}</button></div><div class="agent-content">${approvalCards}${task?`<div class="user-bubble">${escape(task.prompt)}</div><div class="activity-label">${icon('layers')} ACTIVITY ${statusBadge(task.status)}</div>${task.events.map(e=>`<div class="tool-event">${icon(e.status==='completed'?'check':e.status==='failed'?'close':'clock')}<span>${escape(e.tool.replaceAll('_',' '))}</span></div>`).join('')}${task.answer?`<div class="agent-answer">${linkedText(task.answer)}</div>`:''}${task.error?`<div class="error-message">${escape(task.error)}</div>`:''}<div class="task-controls">${['running','waiting'].includes(task.status)?`<button class="secondary-button" data-stop-task="${task.id}">${icon('pause')} Stop task</button>`:`<button class="secondary-button" data-resume-task="${task.id}">Resume task</button>`}<button class="text-button" data-action="clear-task">New task</button></div>`:`<div class="agent-intro"><div class="agent-orb">${svg('spark')}</div><h2>A second pair of hands.</h2><p>Ask a question about this page, gather context across tabs, or hand off a little busywork.</p><div class="agent-context">${icon('globe')}<span>${escape(tab?.url==='openside:home'?'Your open tabs':tab?.title||'Your open tabs')}</span></div><p>You’ll see every step here. Clicks and form fills wait for your approval.</p><button class="text-button" data-page="settings">Configure your model in Settings</button></div>`}</div><form class="task-composer agent-composer" id="panel-composer"><textarea id="panel-prompt" aria-label="Ask OpenSide" placeholder="${task?'Start another task…':'What can I help with?'}" required></textarea><div class="composer-bottom"><span class="guard-chip">${icon('shield')} Actions need approval</span><button class="send-button" type="submit" aria-label="Send task">${icon('send')}</button></div></form><div class="agent-disclaimer">${escape(state.settings.model)} · ${state.desktop?'Running on your device':'Desktop features require the app'}</div>`;
}
function linkedText(text){return text.split(/(https?:\/\/[^\s<>"']+)/g).map((part,index)=>index%2?`<a href="${escape(part)}" data-answer-url="${escape(part)}">${escape(part)}</a>`:escape(part)).join('');}
function layout(){
  const toolbar=$('.address-toolbar').getBoundingClientRect();
  bridge.command('layout',{left:Math.round($('.sidebar').getBoundingClientRect().width),top:Math.round(toolbar.bottom),right:panelOpen?Math.round($('#agent-panel').getBoundingClientRect().width):0,hidden:page!=='browser'||!!active()?.error,split}).catch(()=>{});
}
function switchPage(next){page=next;editingMemory=null;newMemory=false;newRoutine=false;render();}
async function newTab(){await command('tab.new',{});page='home';render();}
async function openUrl(url){
  if(!/^https?:/i.test(url))url=`https://${url}`;
  const tab=await command('tab.new',{url});page='browser';render();return tab;
}
async function startTask(prompt){
  const result=await command('task.start',{prompt,tab_id:active()?.url==='openside:home'?null:state.activeTab});
  selectedTask=result.id;panelOpen=true;drafts.delete('home-prompt');drafts.delete('panel-prompt');$('#home-prompt')&&($('#home-prompt').value='');$('#panel-prompt')&&($('#panel-prompt').value='');render();
}
document.addEventListener('click',async event=>{
  const el=event.target.closest('button,a');if(!el)return;
  try{
    if(el.id==='brand'){event.preventDefault();switchPage('home');return;}
    if(el.dataset.page){switchPage(el.dataset.page);return;}
    if(el.dataset.tab){await command('tab.activate',{id:el.dataset.tab});page=active()?.url==='openside:home'?'home':'browser';render();return;}
    if(el.dataset.closeTab){await command('tab.close',{id:el.dataset.closeTab});page=active()?.url==='openside:home'?'home':'browser';render();return;}
    if(el.dataset.openUrl){await openUrl(el.dataset.openUrl);return;}
    if(el.dataset.answerUrl){event.preventDefault();await openUrl(el.dataset.answerUrl);return;}
    if(el.dataset.prompt){drafts.set('home-prompt',el.dataset.prompt);render();$('#home-prompt').focus();return;}
    if(el.dataset.task){selectedTask=el.dataset.task;panelOpen=true;render();return;}
    if(el.dataset.approve||el.dataset.decline){await command('approval.resolve',{id:el.dataset.approve||el.dataset.decline,approved:!!el.dataset.approve});return;}
    if(el.dataset.stopTask){await command('task.stop',{id:el.dataset.stopTask});return;}
    if(el.dataset.resumeTask){await command('task.resume',{id:el.dataset.resumeTask});return;}
    if(el.dataset.editMemory){editingMemory=el.dataset.editMemory;newMemory=false;render(['note-title','note-content']);return;}
    if(el.dataset.deleteMemory){await command('memory.delete',{id:el.dataset.deleteMemory});return;}
    if(el.dataset.runRoutine){const result=await command('routine.run',{id:el.dataset.runRoutine});selectedTask=result.id;panelOpen=true;render();return;}
    if(el.dataset.toggleRoutine){await command('routine.toggle',{id:el.dataset.toggleRoutine});return;}
    if(el.dataset.deleteRoutine){await command('routine.delete',{id:el.dataset.deleteRoutine});return;}
    switch(el.dataset.action||el.id){
      case 'new-tab':await newTab();break;
      case 'new-task':selectedTask=null;panelOpen=true;render();$('#panel-prompt').focus();break;
      case 'close-panel':panelOpen=false;render();break;
      case 'clear-task':selectedTask=null;render();break;
      case 'new-memory':newMemory=true;editingMemory=null;render(['note-title','note-content']);break;
      case 'cancel-memory':newMemory=false;editingMemory=null;render();break;
      case 'new-routine':newRoutine=true;render();break;
      case 'cancel-routine':newRoutine=false;render();break;
      case 'back':await command('tab.back');break;
      case 'forward':await command('tab.forward');break;
      case 'reload':await command('tab.reload');break;
      case 'bookmark':await command('bookmark.toggle');break;
      case 'split':split=!split;layout();toast(split?'Split view enabled. Open two website tabs to compare.':'Split view closed.');break;
    }
  }catch{ /* Commands already display their actionable error. */ }
});
document.addEventListener('submit',async event=>{
  event.preventDefault();
  try{
    switch(event.target.id){
      case 'address-form':await command('tab.navigate',{url:$('#address').value,id:state.activeTab});page='browser';render();break;
      case 'home-composer':await startTask($('#home-prompt').value);break;
      case 'panel-composer':await startTask($('#panel-prompt').value);break;
      case 'memory-form':{
        const title=$('#note-title').value,content=$('#note-content').value;newMemory=false;
        await command('memory.save',{...(editingMemory?{id:editingMemory}:{}),title,content});editingMemory=null;drafts.delete('note-title');drafts.delete('note-content');render();toast('Memory saved on this device.');break;
      }
      case 'settings-form':{
        const args={endpoint:$('#model-endpoint').value,model:$('#model-name').value,apiKey:$('#model-key').value,clearKey:$('#clear-key').checked,theme:$('#theme').value};
        const result=await command('settings.save',args);$('#model-key').value='';drafts.delete('model-key');toast(`Settings saved. API key storage: ${result.keyStorage}.`);break;
      }
      case 'routine-form':{
        const args={title:$('#routine-title').value,prompt:$('#routine-prompt').value,minutes:Number($('#routine-minutes').value)};
        await command('routine.save',args);newRoutine=false;for(const key of ['routine-title','routine-prompt','routine-minutes'])drafts.delete(key);render();toast('Routine created.');break;
      }
    }
  }catch{}
});
document.addEventListener('input',event=>{
  if(event.target.id==='memory-filter'){
    const query=event.target.value.toLowerCase();$('#memory-results').innerHTML=state.memory.filter(n=>`${n.title} ${n.content}`.toLowerCase().includes(query)).map(memoryCard).join('')||'<p class="form-help">No memories match this search.</p>';
  }
});
document.addEventListener('keydown',event=>{
  if((event.metaKey||event.ctrlKey)&&event.key==='Enter'&&event.target.matches('textarea'))event.target.closest('form')?.requestSubmit();
  if(event.key==='Escape'&&panelOpen){panelOpen=false;render();}
});
bridge.onState(next=>{
  const changedTab=state&&state.activeTab!==next.activeTab;
  state=next;
  if(changedTab)page=active()?.url==='openside:home'?'home':'browser';
  if(state.approvals.length){panelOpen=true;const task=state.tasks.find(t=>t.id===state.approvals[0].actor);if(task)selectedTask=task.id;}
  render();
});
bridge.onShortcut(key=>{
  if(key==='address'){$('#address').focus();$('#address').select();}
  if(key==='ask'){panelOpen=!panelOpen;render();if(panelOpen)$('#panel-prompt').focus();}
  if(key==='split'){split=!split;layout();}
});
window.addEventListener('resize',layout);
state=await command('state');page=active()?.url==='openside:home'?'home':'browser';render();
