const assignmentFile='<label>Attachment · PDF, JPG or PNG up to 3 MB<input type="file" name="attachment" accept=".png,.jpg,.jpeg,.pdf"></label>'
function workForm(action,t,fields,label){
const form=document.createElement('form')
form.innerHTML=fields+'<button class="dark">'+label+'</button>'
body.append(form)
form.onsubmit=async event=>{
event.preventDefault()
const data=new FormData(form)
if(data.get('attachment')?.size>3145728){$('#error').textContent='Maximum file size is 3 MB.';return}
data.set('action',action);data.set('rev',t?.rev||0)
const submit=form.querySelector('button')
submit.disabled=true
try{
let res=await fetch('/api?work='+(t?.id||0),{method:'POST',headers:{'X-Kaam':'1'},body:data})
if(!res.ok){$('#error').textContent=res.status===409?'Refresh the board. This task changed or the board is full.':res.status===403?'This action is unavailable. Refresh and check your account.':'Check the details, account emails and file format. Include text or a file for submission.';return}
await workBoard({assign:'Assigned. Share the board link with the worker.',submit:'Submitted for owner review.',correct:'Changes requested.',deliver:'Approved. The client can now access the delivery.',delete:'Task removed.'}[action])
}catch{$('#error').textContent='Connection interrupted. Refresh to check the current status.'}finally{submit.disabled=false}
}
return form
}
function assignWork(project){
show('Assign work','<p>Enter the exact emails used to sign in to BriefHarbor. Only the worker sees the instructions and source file. Confirm the client address before delivery.</p>')
const f=workForm('assign',null,'<label>Project title<input name="title" required maxlength="100"></label><label>Worker sign-in email<input name="worker" type="email" required maxlength="180"></label><label>Client sign-in email<input name="client" type="email" required maxlength="180"></label><label>Instructions for the worker<textarea name="brief" rows="5" required maxlength="3000"></textarea></label>'+assignmentFile,'Assign work')
if(project){f.elements.title.value=project.title;f.elements.brief.value=project.info}
button(body,'Back to work board',()=>workBoard())
}
async function workBoard(message=''){
show('Work board','<p>Loading…</p>')
const marker=body.firstChild
try{
const response=await fetch('/api?work=0')
if(!response.ok)throw Error()
let tasks=await response.json()
if(!body.contains(marker)||!d.open)return
body.innerHTML='<p>'+esc(message||'Assigned · In review · Changes requested · Delivered')+'</p>'
if(state.admin){
  button(body,'＋ Assign work',()=>assignWork(),'dark')
  button(body,'AI workspace',()=>location.assign('/admin/ai'),'thread-ai')
}
button(body,'Refresh',()=>workBoard())
button(body,'Copy board link',async()=>{const link=location.origin+'/?intent=work';try{await navigator.clipboard.writeText(link);body.firstChild.textContent='Board link copied. Access depends on the signed-in account.'}catch{body.firstChild.textContent=link}})
if(!tasks.length)body.insertAdjacentHTML('beforeend','<p>No work or deliveries for this account yet.</p>')
for(const t of tasks){
const box=document.createElement('div')
box.innerHTML='<small>#'+t.id+' · '+esc(t.stage)+'</small><h3>'+esc(t.title)+'</h3>'
if(t.worker)box.insertAdjacentHTML('beforeend','<small>Worker · '+esc(t.worker)+'<br>Client · '+esc(t.client)+'</small>')
button(box,t.role==='client'?'View delivery':t.stage==='In review'&&state.admin?'Review work':'Open task',()=>workDetail(t),'thread')
body.append(box)
}
}catch{show('Work board unavailable','Please refresh or sign in with the account used for this assignment.')}
}
function workDetail(t){
show(t.title,'<small>#'+t.id+' · '+esc(t.stage)+'</small>')
function detail(label,text){if(text)body.insertAdjacentHTML('beforeend','<h3>'+label+'</h3><p>'+esc(text)+'</p>')}
function file(part,label){body.insertAdjacentHTML('beforeend','<a download href="/api?work='+t.id+'&amp;part='+part+'">'+label+'</a><small>Unscanned file. Open only if trusted.</small>')}
detail('Instructions',t.brief)
if(t.role==='admin'){
  const ai=document.createElement('a')
  ai.href='/admin/ai?project=task-'+t.id
  ai.target='_blank'
  ai.rel='noopener noreferrer'
  ai.textContent='Prepare AI brief'
  body.append(ai)
}
if(t.source)file('source','Download source file')
detail('Revision notes',t.note)
detail(t.stage==='Delivered'?'Final work':'Submitted work',t.result)
if(t.asset)file('result','Download work')
if(t.result)button(body,'Copy result',async()=>{try{await navigator.clipboard.writeText(t.result);body.firstChild.textContent='Result copied.'}catch{$('#error').textContent='Select the result text to copy it manually.'}})
if(['Assigned','Changes requested'].includes(t.stage)){
body.insertAdjacentHTML('beforeend','<p>Send text, a file, or both. Resubmitting replaces your previous work.</p>')
workForm('submit',t,'<label>Result<textarea name="result" maxlength="4000" rows="5"></textarea></label>'+assignmentFile,'Submit for review')
}
if(t.role==='admin'&&t.stage==='In review'){
workForm('correct',t,'<hr><label>What needs to change?<textarea name="note" maxlength="1200" rows="3" required></textarea></label>','Request changes')
workForm('deliver',t,'<hr><label><input style="width:auto" type="checkbox" name="checked" value="yes" required> I reviewed the result and verified delivery to '+esc(t.client)+'</label>','Approve & deliver')
}
button(body,'Back to work board',()=>workBoard())
if(t.role==='admin')button(body,'Remove task',()=>{show('Remove task?','<p>This deletes the task and its files for everyone, including delivered work.</p>');workForm('delete',t,'','Delete permanently');button(body,'Cancel',()=>workDetail(t))})
}
$('#workBoard').onclick=()=>workBoard()
