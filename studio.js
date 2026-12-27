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
    if(projects.has(key)&&!edited){picker.value=key;fill()}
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
