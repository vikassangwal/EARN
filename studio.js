const get=id=>document.getElementById(id)
const picker=get('project'),task=get('task'),brief=get('brief'),statusBox=get('status'),manual=get('manual')
const tools=[
  ['ChatGPT','https://chatgpt.com/','<rect x="1" y="1" width="34" height="34" rx="11" fill="#107b65"/><path d="M11 10h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 4v-4a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3ZM13 15h10M13 19h6" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'],
  ['Gemini','https://gemini.google.com/app','<defs><linearGradient id="spark" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#267eef"/><stop offset=".55" stop-color="#7556e7"/><stop offset="1" stop-color="#ec6c9b"/></linearGradient></defs><path d="M18 0Q20 16 36 18Q20 20 18 36Q16 20 0 18Q16 16 18 0" fill="url(#spark)"/>'],
  ['Google Antigravity','https://antigravity.google.com/','<path d="M3 30C12 29 10 6 18 6s6 23 15 24" stroke-width="5" stroke-linecap="round" stroke="#3877ec" fill="none"/><circle cx="18" cy="24" r="4" fill="#e95645"/>'],
  ['Claude','https://claude.ai/new','<path d="M18 3v30M3 18h30M5 10l26 16M10 5l16 26M5 26l26-16M10 31 26 5" stroke="#c65931" stroke-width="3.6" stroke-linecap="round"/>']
]
const instructions=['','Prepare a practical project plan with milestones, dependencies, risks and acceptance criteria.','Draft a concise client proposal with scope, deliverables, assumptions and next steps. Do not invent prices or credentials.','List the most important questions to ask the client before estimating this work.','Propose an implementation plan with components, security considerations and tests. Ask before making changes.','Create a pre-delivery checklist for this brief. Flag missing information and do not claim that you inspected files you cannot see.']
const projects=new Map()
let selected=0,previous='',edited=false,prefix=''
function selectTool(index){
  selected=index
  Array.from(get('tools').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  const [name,url]=tools[index]
  manual.href=url
  manual.textContent='Open '+name
  manual.hidden=true
  get('open').textContent='Copy & open '+name
  statusBox.textContent='Paste in '+name+' with Ctrl+V or Cmd+V.'
}
tools.forEach(([name,url,icon],index)=>{
  const btn=document.createElement('button')
  btn.innerHTML='<svg viewBox="0 0 36 36" aria-hidden="true">'+icon+'</svg>'
  btn.append(name)
  btn.onclick=()=>selectTool(index)
  get('tools').append(btn)
})
selectTool(0)
function update(){
  get('count').textContent=brief.value.length+' characters'
  get('copy').disabled=get('open').disabled=!brief.value.trim()
  manual.hidden=true
}
brief.oninput=()=>{edited=true;update()}
function withTask(text){
  const instruction=instructions[task.selectedIndex]
  prefix=instruction?instruction+'\n\n':''
  brief.value=prefix+text
  update()
}
task.onchange=()=>{
  const text=brief.value.startsWith(prefix)?brief.value.slice(prefix.length):brief.value
  withTask(text)
}
function fill(){
  if(edited&&brief.value.trim()&&!confirm('Replace your edited brief?')){picker.value=previous;return}
  const p=projects.get(picker.value)
  previous=picker.value
  edited=false
  withTask(p?['Project: '+p.title,p.cat&&'Category: '+p.cat,p.pay&&'Budget: '+p.pay,'Scope: '+p.info].filter(Boolean).join('\n'):'')
  statusBox.textContent='Edits here do not change the original project.'
}
picker.onchange=fill
function addGroup(label,rows){
  if(!rows?.length)return
  const group=document.createElement('optgroup')
  group.label=label
  for(const p of rows){
    projects.set(p.key,p)
    group.append(new Option(p.title,p.key))
  }
  picker.append(group)
}
async function init(){
  update()
  if(document.body.hasAttribute('data-standalone')){
    get('projectField').hidden=true
    get('intro').textContent='Paste a brief from your work board. This local copy does not connect to the project database.'
    return
  }
  try{
    const res=await fetch('/admin/briefs')
    if(!res.ok)throw Error()
    const data=await res.json()
    addGroup('Work board',data.tasks)
    addGroup('Awaiting review',data.pending)
    addGroup('Published',data.jobs)
    const key=new URLSearchParams(location.search).get('project')
    if(projects.has(key)&&!edited&&!active){picker.value=key;fill()}
    else if(key&&!projects.has(key))statusBox.textContent='This project is unavailable. Choose another or paste a brief.'
    else if(!projects.size)statusBox.textContent='No projects yet. Write a custom brief or add a project in Admin.'
  }catch{statusBox.textContent='Could not load projects. Sign in as the owner and refresh.'}
}
async function copy(open){
  const [name,url]=tools[selected]
  let tab
  try{
    const copying=navigator.clipboard.writeText(brief.value)
    if(open){tab=window.open('about:blank','_blank');if(tab)tab.opener=null}
    await copying
    if(tab&&!tab.closed)tab.location.replace(url)
    manual.hidden=!open||!!(tab&&!tab.closed)
    statusBox.textContent=!open?'Brief copied.':manual.hidden?'Copied. Paste in '+name+' and review before sending.':'Copied. Use the link below to open '+name+'.'
  }catch{
    if(tab)tab.close()
    brief.focus()
    brief.select()
    manual.hidden=!open
    statusBox.textContent='Copy the selected text manually with Ctrl+C or Cmd+C.'
  }
}
get('copy').onclick=()=>copy(false)
get('open').onclick=()=>copy(true)
init()

// One-click, on-device drafts with a private owner inbox.
const engine=get('engine'), runButton=get('run'), stopButton=get('stop'), progress=get('progress')
let active=null, unsaved=null, runtime=null
function setMode(auto){
  get('automation').hidden=!auto
  get('external').hidden=auto
  get('externalActions').hidden=auto
  get('autoTab').setAttribute('aria-pressed',String(auto))
  get('externalTab').setAttribute('aria-pressed',String(!auto))
  get('status').hidden=auto
  manual.hidden=true
  get('intro').textContent=auto?'Choose a brief and generate a private text draft for review.':'These external tools require manual handoff. No paid API is connected.'
  get('autoActions').hidden=!auto
}
get('autoTab').onclick=()=>setMode(true)
get('externalTab').onclick=()=>setMode(false)
setMode(true)
function engineInfo(){
  get('modelNote').textContent=engine.value==='smol'
    ?'Small English model for short drafts. First use downloads about 145 MB from Hugging Face and jsDelivr. Use unmetered Wi-Fi. Results can contain mistakes.'
    :'Uses your browser’s installed text model, such as Gemini Nano in supported Chrome versions. Your browser may need a large initial download.'
}
engine.onchange=engineInfo
engineInfo()
async function detect(){
  try {
    const availability=await globalThis.LanguageModel?.availability()
    if(['available','downloadable','downloading'].includes(availability)){
      engine.options[0].disabled=false
      engine.options[0].textContent=availability==='available'?'Built-in browser AI':'Built-in browser AI · download required'
      if(availability==='available'&&!active&&document.activeElement!==engine)engine.value='browser'
      engineInfo()
    }
  }catch{}
}
function stop(){
  if(!active)return
  active.abort()
  runtime?.terminate()
  runtime=null
}
stopButton.onclick=stop
function generateSmall(prompt,signal){
  return new Promise((resolve,reject)=>{
    runtime??=new Worker('/local-ai.js',{type:'module',credentials:'omit'})
    const fail=message=>{runtime?.terminate();runtime=null;reject(Error(message))}
    signal.addEventListener('abort',()=>fail('Generation stopped.'),{once:true})
    runtime.onerror=()=>fail('The local AI worker could not start. Try a current desktop browser.')
    runtime.onmessage=({data})=>{
      if(data.error)fail(data.error)
      else if(data.status)progress.textContent=data.status
      else resolve(data.answer)
    }
    runtime.postMessage({prompt})
  })
}
async function generateBrowser(prompt,signal){
  const session=await LanguageModel.create({signal,monitor(m){
    m.addEventListener('downloadprogress',e=>progress.textContent='Downloading browser model · '+Math.round(100*e.loaded)+'%')
  }})
  try{
    progress.textContent='Writing with your browser’s local model…'
    return await session.prompt(prompt,{signal})
  }finally{session.destroy()}
}
async function drafts(data){
  const r=await fetch('/admin/drafts',data?{method:'POST',headers:{'X-BriefHarbor':'draft','Content-Type':'application/json'},body:JSON.stringify(data)}:{})
  if(!r.ok)throw Error('Could not access saved drafts. Check your admin session.')
  return r.json()
}
async function saveResult(){
  if(!unsaved)return
  get('retry').disabled=true
  try{
    await drafts(unsaved)
    unsaved=null
    get('retry').hidden=true
    progress.textContent='Saved to Admin · AI drafts. Review before using.'
    await refreshDrafts()
  }catch{
    progress.textContent='Draft ready but not saved. Keep this tab open and retry.'
    get('retry').hidden=false
  }finally{get('retry').disabled=false}
}
get('retry').onclick=async()=>{await saveResult();runButton.disabled=!!unsaved}
runButton.onclick=async()=>{
  if(active||unsaved)return
  const text=brief.value.trim()
  if(!text||text===prefix.trim()){progress.textContent='Enter a task or choose a project first.';brief.focus();return}
  if(engine.value==='browser' && engine.options[0].textContent.includes('download') && !confirm('Your browser may download several GB. Continue only on an unmetered connection with enough free storage.'))return
  if(engine.value==='smol'&&!runtime&&!confirm('Load SmolLM2 on this device? The first download uses about 145 MB. Continue only on an unmetered connection.'))return
  if(text.length>(engine.value==='smol'?2600:6000)){progress.textContent='Shorten this brief for the selected model.';return}
  const project=projects.get(picker.value)
  const record={id:crypto.randomUUID(),project:project?.key||'custom',title:project?.title||'Custom draft',taskrev:project?.rev||0,engine:engine.value}
  active=new AbortController()
  const {signal}=active
  const inputs=[picker,task,brief,engine,runButton,get('externalTab')]
  inputs.forEach(el=>el.disabled=true)
  stopButton.hidden=false
  get('current').hidden=true
  progress.textContent='Preparing on-device AI. Keep this tab open…'
  try{
    const response=await (record.engine==='smol'?generateSmall:generateBrowser)(text,signal)
    if(signal.aborted)return
    if(!response?.trim())throw Error('No text returned. Try a shorter request.')
    stopButton.hidden=true
    get('current').hidden=false
    get('current').textContent=response
    if(response.length>15000){progress.textContent='This draft is too long to save. Download it before leaving.';return}
    unsaved={...record,answer:response}
    progress.textContent='Saving to your private admin inbox…'
    await saveResult()
  }catch(e){
    progress.textContent=signal.aborted?'Generation stopped.':(record.engine==='smol'?e.message:'Browser AI is unavailable. Try the small English model.')
  }finally{
    active=null
    inputs.forEach(el=>el.disabled=false)
    stopButton.hidden=true
    runButton.disabled=!!unsaved
  }
}
function downloadText(value){
  const url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url;a.download='BriefHarbor-draft.txt';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function control(el,label,onclick){
  const b=document.createElement('button');b.textContent=label;b.onclick=onclick;el.append(b);return b
}
async function refreshDrafts(){
  const box=get('history')
  try{
    const data=await drafts()
    box.replaceChildren()
    if(!data.drafts.length)box.textContent='Your first saved result will appear here.'
    for(const draft of data.drafts){
      const item=document.createElement('details'),title=document.createElement('summary'),content=document.createElement('pre')
      title.textContent=draft.title+' · '+(draft.engine==='smol'?'SmolLM2':'Browser AI')+' · '+new Date(draft.created).toLocaleString()
      content.textContent=draft.answer
      item.append(title,content)
      control(item,'Download',()=>downloadText(draft.answer))
      if(draft.project.startsWith('task-')&&draft.taskrev){
        const send=control(item,'Send to work board for review',async()=>{
          send.disabled=true
          const note=document.createElement('p');item.append(note)
          try{
            const payload=new FormData()
            payload.set('action','draft');payload.set('draft',draft.id);payload.set('rev',draft.taskrev)
            const result=await fetch('/api?work='+draft.project.slice(5),{method:'POST',headers:{'X-Kaam':'1'},body:payload})
            note.textContent=result.ok?'Added for review. The client cannot see this draft.':'The task changed, has an attachment or is no longer open for drafts.'
          }catch{send.disabled=false;note.textContent='Check the work board before retrying.'}
        })
      }
      control(item,'Delete',async()=>{
        if(!confirm('Delete this saved AI draft?'))return
        try{await drafts({id:draft.id,delete:true});await refreshDrafts()}catch(e){progress.textContent=e.message}
      })
      box.append(item)
    }
  }catch(e){box.textContent=e.message}
}
get('refresh').onclick=refreshDrafts
get('saveFile').onclick=()=>downloadText(get('current').textContent)
detect()
refreshDrafts()
