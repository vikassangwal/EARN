const $=x=>document.querySelector(x),d=$('dialog'),body=$('#body')
const cats=['Design','Development','Writing','Data','Marketing','Video','Other']
const samples=[
['Brand identity for a coffee shop','Create a logo design, color palette and packaging mockups for a new café.','$650','Design'],
['WordPress landing page','Build a responsive product page with a contact form and newsletter signup.','$850','Development'],
['Travel blog writer','Write destination guides for independent travelers, including local tips and itineraries.','$120 / article','Writing'],
['Excel sales dashboard','Clean up sales records and build an interactive monthly report in Excel.','$320','Data'],
['Social media campaign','Plan four weeks of Instagram content for a sustainable clothing brand.','$500','Marketing'],
['Short-form video editor','Turn podcast interviews into captioned vertical clips for social media.','$45 / clip','Video'],
['Mobile app UI design','Design a booking flow and reusable components in Figma.','$900','Design'],
['React front-end developer','Implement a responsive dashboard from existing design files.','$35 / hour','Development'],
['Product descriptions','Write concise product listings for an online homeware store.','$240','Writing']
].map(([title,info,pay,cat],i)=>({title,info,pay:'US'+pay,cat,key:'demo'+i}))
let state,cat='All',busy=false,savedOnly=false
let saved=new Set()
try{saved=new Set(JSON.parse(localStorage.getItem('saved')||'[]'))}catch{}
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function button(el,label,fn,style=''){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;b.className=style;el.append(b);return b}
function show(t,h){$('#title').textContent=t;body.innerHTML=h;$('#error').textContent='';d.showModal();d.scrollTop=0}
$('#close').onclick=()=>d.close()
async function load(){
let r=await fetch('/api');if(!r.ok)throw Error()
state=await r.json();$('#workBoard').hidden=!state.login;badges();$('#admin').hidden=!state.admin;$('#account').textContent=state.login?'Sign out':'Sign in';$('#account').href=(state.login?'/signout-with-chatgpt':'/signin-with-chatgpt')+'?return_to=%2F';render()
}
function browse(only=false,q=''){savedOnly=only;$('#terms').selectedIndex=0;cat='All';$('#query').value=q;if(state)render();$('.bar').scrollIntoView({block:'start'})}
$('#browse').onclick=()=>browse()
$('#saved').onclick=()=>browse(true)
document.querySelectorAll('.topics button').forEach(b=>b.onclick=()=>browse(false,b.textContent))
function render(){
let nav=$('nav'),grid=$('#grid');nav.replaceChildren();grid.replaceChildren()
let all=state.jobs.length?state.jobs:samples
let list=all.filter(j=>!savedOnly||saved.has(j.id||j.key))
$('#heading').textContent=savedOnly?'Saved projects':'Explore projects'
$('#saved').classList.toggle('active',savedOnly);$('#browse').classList.toggle('active',!savedOnly)
let categories=['All',...new Set(list.map(j=>j.cat))]
if(!categories.includes(cat))cat='All'
for(let c of categories)button(nav,c,()=>{cat=c;render()},cat===c?'dark':'').setAttribute('aria-pressed',cat===c)
let q=$('#query').value.trim().toLowerCase()
list=list.filter(j=>(cat==='All'||cat===j.cat)&&[j.title,j.info,j.cat].join(' ').toLowerCase().includes(q))
let filter=$('#terms').selectedIndex
if(filter)list=list.filter(j=>filter===(/hour/i.test(j.pay)?2:/[/]|per |monthly|daily/i.test(j.pay)?3:1))
if($('#sort').selectedIndex)list.sort((a,b)=>a.title.localeCompare(b.title,'en'))
$('#note').textContent=list.length+' result'+(list.length===1?'':'s')+(state.jobs.length?'':' · Sample projects only. These are not open positions.')+(savedOnly?' · Saved on this device.':'')
if(!list.length){grid.innerHTML='<div class="empty"><p>'+(savedOnly&&!q?'Bookmark a project to see it here.':'No matches. Try a different skill or tell us what you’re looking for.')+'</p></div>';button($('.empty'),'Explore all projects',()=>browse(),'dark');button($('.empty'),'Request freelance work',()=>request('Looking for freelance work'))}
for(let j of list){
let i=cats.indexOf(j.cat),a=document.createElement('article'),key=j.id||j.key,on=saved.has(key)
let path=['M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4','M7 6l-6 6 6 6M17 6l6 6-6 6M14 3L10 21','M4 3h16v18H4z M8 8h8M8 12h8M8 16h5','M3 4h18v16H3z M3 9h18M3 14h18M9 9v11','M3 8h5l12-5v16L8 14H3zM6 14l2 7h4l-2-6','M2 5h14v14H2zM16 10l6-4v12l-6-4'][i]||'M3 7h18v13H3zM8 7V4h8v3'
a.innerHTML='<div class="row"><div class="line"><i style="background:'+(['#eee6ff','#d7f5ed','#ffebd4','#deebff','#fff1bc','#ffdfdc'][i]||'#eee')+'"><svg width="25" viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none" d="'+path+'"/></svg></i><small>'+esc(j.cat)+'</small></div></div><h3>'+esc(j.title)+'</h3><p>'+esc(j.info.slice(0,110))+(j.info.length>110?'…':'')+'</p><div class="row"><b>'+esc(j.pay)+'</b></div>'
let save=button(a.firstChild,'',()=>{on?saved.delete(key):saved.add(key);render();try{localStorage.setItem('saved',JSON.stringify([...saved]))}catch{$('#note').textContent='Bookmarks will last for this session only.'}},'save'+(on?' active':''))
save.setAttribute('aria-label',(on?'Unsave ':'Save ')+j.title);save.setAttribute('aria-pressed',on)
save.innerHTML='<svg width="20" height="22" viewBox="0 0 24 24"><path d="M5 3h14v18l-7-5-7 5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="'+(on?'currentColor':'none')+'"/></svg>'
button(a.lastChild,'View details',()=>{show(j.title,'<b>'+esc(j.pay)+'</b> · '+esc(j.cat)+'<p>'+esc(j.info)+'</p>');if(!j.id)body.insertAdjacentHTML('beforeend','<p>Example only. You can request similar work.</p>');button(body,j.id?'Apply now':'Request similar work',()=>request((j.id?'Application #'+j.id+' · ':'Looking for · ')+j.title),'dark')})
grid.append(a)
}}
async function post(data,done){
if(busy)return;busy=true
const file=data.attachment;delete data.attachment
try{if(file?.size>3145728){$('#error').textContent='Choose a file up to 3 MB.';return}
let r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Kaam':'1'},body:JSON.stringify(data)})
if(!r.ok){$('#error').textContent=r.status===429?'Sending limit reached. Please try again later.':r.status===403?'Please sign in again.':'Check your entries and try again.';return}
if(!['request','reply'].includes(data.action)){cat='All';savedOnly=false;document.querySelector('#terms').selectedIndex=0;document.querySelector('#query').value='';await load()}
const ok=!file?.size||await upload((await r.json()).id,file)
done()
if(!ok)$('#error').textContent='Your request was received but the file was not saved. Retry from Messages or share a link.'
else if(file?.size)body.append('Private attachment saved.')
}catch{$('#error').textContent='Connection interrupted. Refresh before retrying.'}finally{busy=false}}
function form(action,fields,done,extra={}){
let f=document.createElement('form');f.innerHTML=fields+'<input hidden name="website" tabindex="-1" autocomplete="off">'+'<button class="dark">'+(action==='reply'?'Send message':action==='approve'?'Approve and publish':action==='add'?'Publish project':action==='edit'?'Save changes':'Send request')+'</button>';body.append(f)
f.onsubmit=e=>{e.preventDefault();let data={action,...Object.fromEntries(new FormData(f)),...extra}
if(data.subject!=='Project for review'&&data.deliverable)data.msg='Deliverable: '+data.deliverable+'\nSkills: '+(data.skills||'Flexible')+'\nDeadline: '+(data.deadline||'Flexible')+'\n'+data.msg
if(data.subject!=='Project for review'&&data.amount)data.msg='Budget: '+data.currency+' '+data.amount+'\n'+data.msg
if(data.rate)data.pay=data.currency+' '+data.rate+' '+data.period
post(data,done)}
return f
}
const currency='<label>Currency<select name="currency">'+['USD','EUR','GBP','INR','CAD','AUD','AED','SGD','JPY','NZD','CHF','ZAR'].map(x=>'<option>'+x+'</option>').join('')+'</select></label>'
function request(subject,contact=false){
const back='/?intent='+encodeURIComponent(subject||'post')

if(!state?.login){show('Sign in to continue','<p>Sign in with ChatGPT to send a request or application.</p><a target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent(back)+'">Sign in with ChatGPT</a>');return}
show(subject||'Post a project','<p>Your name and email stay in the owner’s inbox. Keep contact details and sensitive information out of the project description.</p>')
form('request',(subject?'':'<input type="hidden" name="subject" value="Project for review"><p>After review, the project details below may be published on this board.</p><label>Category<select name="cat">'+cats.map(c=>'<option>'+c+'</option>').join('')+'</select></label>')+'<label>Name<input name="name" maxlength="70" autocomplete="name" required></label><label>Email<input name="email" type="email" autocomplete="email" maxlength="180" required></label>'+(subject?'':'<label>What should be delivered?<input name="deliverable" maxlength="80" required placeholder="Example: A five-page website"></label><label>Skills<input name="skills" maxlength="90" placeholder="WordPress, SEO"></label><label>Target date (optional)<input type="date" name="deadline" min="'+new Date().toISOString().slice(0,10)+'"></label><div class="line">'+currency+'<label>Budget (optional)<input type="number" min="1" max="999999999" step="0.01" name="amount"></label></div><label>Rate type<select name="period"><option>fixed</option><option>/ hour</option><option>/ day</option><option>/ month</option></select></label>')+'<label>'+(contact?'Message':subject?'Experience, availability and portfolio':'Project details or skills, timeline and time zone')+'<textarea rows="4" name="msg" maxlength="850" required></textarea></label><label>Private attachment (optional) · PDF, PNG or JPG up to 3 MB<input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png"></label><label>Private portfolio or file link (optional)<input type="url" pattern="https://.+" maxlength="400" name="resource" placeholder="https://…"></label>',()=>show('Request received',subject?'<p>Your message is in the owner’s inbox. Open Messages to follow up.</p>':'<p>Your project is awaiting review. Track it in Messages.</p>'),subject?{subject}:{})
}
function editor(j,review=false){
show(review?'Review project':j?'Edit project':'New project',review?'<p>Check the details and remove any personal information before publishing.</p>':'')
let f=form(review?'approve':j?'edit':'add','<label>Project title<input required name="title" maxlength="80"></label><label>Category<select name="cat">'+cats.map(c=>'<option>'+c+'</option>').join('')+'</select></label>'+(j?'<label>Payment including currency<input required name="pay" maxlength="50"></label>':'<div class="line">'+currency+'<label>Amount<input type="number" name="rate" min="1" max="999999999" step="0.01" required></label></div><label>Payment type<select name="period"><option>fixed</option><option>/ hour</option><option>/ month</option><option>/ day</option></select></label>')+'<label>Description<textarea name="info" required maxlength="1000" rows="5"></textarea></label>',panel,j?{id:j.id}:{})
if(j)for(let k of ['title','cat','info','pay'])f.elements[k].value=j[k]
}
function panel(){
show('Admin dashboard','')
let recent=state.inbox.filter(x=>x.created>Date.now()-604800000)
body.insertAdjacentHTML('beforeend','<div class="counts">'+state.jobs.length+' live · '+state.inbox.filter(x=>x.subject==='Project for review').length+' waiting for review · '+recent.length+' submissions in 7 days · '+recent.filter(x=>x.subject.startsWith('Application #')).length+' applications in 7 days<br>Based on the latest 200 retained submissions.</div>')
button(body,'＋ New project',()=>editor(),'dark');button(body,'AI workspace',()=>location.assign('/admin/ai'),'thread-ai');button(body,'AI drafts',()=>location.assign('/admin/ai#drafts'),'thread-ai');button(body,'Work board',()=>workBoard());metrics()
for(let [name,rows,action] of [['Inbox',state.inbox,'clear'],['Published projects',state.jobs,'remove']]){
body.insertAdjacentHTML('beforeend','<h3>'+name+' ('+rows.length+')</h3>')
for(let j of rows){let item=document.createElement('div'),p=document.createElement('p');p.textContent=j.title?'#'+j.id+' · '+j.title:[j.subject,new Date(j.created).toLocaleString('en-GB'),j.name,j.email,j.msg].join('\n');let draft
if(j.subject==='Project for review'||/^(Published|Closed) project #/.test(j.subject)){
try{draft=JSON.parse(j.msg);p.textContent=[j.subject,j.name,j.email,draft.title,draft.cat,draft.pay,draft.info,draft.link||''].join('\n')}catch{}
}
item.append(p);body.append(item)
if(j.subject==='Project for review'&&draft)button(item,'Review & publish',()=>editor({...draft,id:j.id},true),'dark')
if(!j.title)button(item,'Messages'+indicator(j),()=>conversation(j.id,true),'thread');if(j.title||j.subject==='Project for review')button(item,'Prepare AI brief',()=>location.assign('/admin/ai?project='+(j.title?'job-':'brief-')+j.id),'thread-ai')
if(j.title||draft?.title)button(item,'Assign work',()=>assignWork(j.title?j:draft));if(j.title)button(item,'Edit',()=>editor(j));button(item,'Delete',()=>{show('Delete permanently?','<p>'+esc(j.title||j.subject)+'</p>');button(body,'Confirm deletion',()=>post({action,id:j.id},panel),'dark');button(body,'Cancel',panel)})}}}
$('#need').onclick=()=>request()
$('#help').onclick=()=>{show('How it works','<h3>Find work</h3><p>Search by skill, save projects on this device and apply to published listings. Examples accept interest only.</p><h3>Hire a freelancer</h3><p>Submit your brief and budget for private review. The owner decides which projects to publish and can contact you by email. Sign in with ChatGPT to submit.</p><p>Payments and contracts are arranged separately.</p>');button(body,'Post a project',()=>request(),'dark')}
$('#admin').onclick=async()=>{try{await load();panel()}catch{show('Inbox unavailable','Refresh and try again.')}}
$('#terms').onchange=$('#query').oninput=$('#sort').onchange=()=>state&&render()
$('.search').onsubmit=e=>{e.preventDefault();$('.bar').scrollIntoView()}
load().then(()=>{
const intent=new URLSearchParams(location.search).get('intent')
if(intent==='work'&&!state.login){show('Work board','<a target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fintent%3Dwork">Sign in to view your work</a>')}
if(state.login&&intent){history.replaceState({},'', '/');if(intent==='work')workBoard();else if(intent==='admin'&&state.admin)panel();else if(intent==='post')request();else if(intent==='messages')myMessages();else if(intent==='General inquiry')request(intent,true);else if(intent==='Looking for freelance work')request(intent);else if([...state.jobs,...samples].some(x=>intent===(x.id?'Application #'+x.id+' · ':'Looking for · ')+x.title))request(intent)}
}).catch(()=>$('#note').textContent='Could not load projects. Refresh to retry.')

$('#about').onclick=()=>$('#story').scrollIntoView()
$('#start').onclick=()=>request()
$('#contact').onclick=()=>request('General inquiry',true)
$('#privacy').onclick=()=>show('Privacy','<p>Bookmarks and searches stay in this browser. When you send a form, the site stores your account ID, contact details, message and submission time. The owner uses them to review requests, limit spam and reply by email.</p><p>We count daily page views without recording visitor identities in analytics. Work board instructions and source files are shared with the assigned worker. Only approved results are released to the designated client. Private inbox attachments, links and replies are visible to the sender and site owner until the owner deletes the conversation. The browser stores read markers. Only share links you have permission to share. Use Contact to request correction or removal. Clear site data to remove local preferences.</p>')
$('#termsInfo').onclick=()=>show('Terms of use','<p>Submit accurate project information and only share materials you have permission to use. Do not post scams, spam or sensitive personal information.</p><p>Submitting a brief does not guarantee publication or a hire. Check the other party’s identity and agree on scope, payment and ownership before beginning work. BriefHarbor does not process payments or settle disputes.</p>')
let searches=[]
try{searches=JSON.parse(localStorage.getItem('briefSearch')||'[]')}catch{}
function persist(){try{localStorage.setItem('briefSearch',JSON.stringify(searches));return true}catch{return false}}
$('#remember').onclick=()=>{
let s={q:$('#query').value.trim().slice(0,90),cat,rate:$('#terms').selectedIndex,sort:$('#sort').selectedIndex}
searches=[s,...searches.filter(x=>JSON.stringify(x)!==JSON.stringify(s))].slice(0,20)
$('#note').textContent=persist()?'Search saved on this device. Open My searches to run it again.':'Search saved for this session only.'
}
$('#recall').onclick=()=>{
show('My searches',searches.length?'<p>Up to 20 searches are saved in this browser.</p>':'<p>Choose a category or enter a skill, then select Save search.</p>')
for(let s of searches){
let el=document.createElement('div');body.append(el)
button(el,[s.q,s.cat,$('#terms').options[s.rate].text].filter(Boolean).join(' · '),()=>{d.close();browse(false,s.q);cat=s.cat;$('#terms').selectedIndex=s.rate;$('#sort').selectedIndex=s.sort;render()})
button(el,'Remove',()=>{searches=searches.filter(x=>x!==s);persist();$('#recall').click()})
}}

function indicator(row){
try{return localStorage.getItem('seen-'+row.id)===row.subject+'|'+(row.latest||0)?'':' • New'}catch{return ''}
}
function badges(){
$('#messages').hidden=!state.login
for(const [selector,rows,label] of [['#messages',state.mine,'Messages'],['#admin',state.inbox,'Admin']]){
const total=rows.filter(indicator).length
$(selector).textContent=label+(total?' ('+total+')':'')
}}
async function myMessages(){
try{await load()}catch{show('Unavailable','Please try again.');return}
show('My messages','<p>Private conversations with the site owner. Showing your latest 100 requests.</p>')
if(!state.mine.length)body.append('No messages yet. Post a project or apply to start a conversation.')
for(const row of state.mine){
let item=document.createElement('div')
item.append(new Date(row.created).toLocaleString('en-GB'))
button(item,row.subject+indicator(row),()=>conversation(row.id,false),'thread')
body.append(item)
}
button(body,'Contact the owner',()=>request('General inquiry',true))
}
$('#messages').onclick=myMessages
let poll
d.addEventListener('close',()=>clearInterval(poll))
async function conversation(id,staff){
clearInterval(poll)
show('Conversation','<p>Loading…</p>')
const marker=body.firstChild
async function fetchThread(){
const res=await fetch('/api?thread='+id)
if(!res.ok)throw Error()
return res.json()
}
let row
try{row=await fetchThread()}catch{if(body.contains(marker))body.textContent='Conversation unavailable.';return}
if(!d.open||!body.contains(marker))return
body.innerHTML='<details><summary>Original request</summary><p class="ref"></p></details><div class="log" role="log"></div><small id="sync">Updates every 15 seconds while open · Latest 100 replies</small>'
let original=row.msg
try{let data=JSON.parse(original);if(data.title&&data.info)original=[data.title,data.cat,data.pay,data.info,data.link].filter(Boolean).join('\n')}catch{}
$('.ref').textContent=original
const files=document.createElement('div')
$('.log').before(files)
if(row.file){
const a=document.createElement('a');a.href='/api?file='+id;a.download='';a.textContent='Download '+row.file.ext.toUpperCase()+' · '+Math.ceil(row.file.bytes/1024)+' KB';files.append(a,'Unscanned file. Only open attachments you trust.')
}else if(!staff){
const input=document.createElement('input');input.type='file';input.accept='.pdf,.jpg,.jpeg,.png';input.setAttribute('aria-label','Private file')
files.append('Private attachment · PDF, PNG or JPG up to 3 MB',input)
button(files,'Upload file',async()=>{if(await upload(id,input.files[0])){const draft=body.querySelector('textarea')?.value;await conversation(id,staff);if(draft&&body.querySelector('textarea'))body.querySelector('textarea').value=draft}else $('#error').textContent='Check file size and format or share a link instead.'},'thread')
}
let log=$('.log'),last=-1
function paint(data){
if(!body.contains(log))return
$('#title').textContent=data.subject
let latest=data.replies.at(-1)?.id||0
try{localStorage.setItem('seen-'+id,data.subject+'|'+latest)}catch{}
for(const set of [state.mine,state.inbox]){let item=set.find(x=>x.id===id);if(item){item.latest=latest;item.subject=data.subject}}
badges()
if(latest===last)return
last=latest
log.replaceChildren()
if(!latest)log.append('No replies yet.')
for(let r of data.replies){
let p=document.createElement('p'),label=document.createElement('small')
label.textContent=(r.staff?'Site owner':'Sender')+' · '+new Date(r.created).toLocaleString('en-GB')
if(r.staff)p.className='staff'
p.append(label,r.msg);log.append(p)}
log.scrollTop=log.scrollHeight
}
paint(row)
form('reply','<label>Reply<textarea name="msg" rows="2" maxlength="900" required></textarea></label>',()=>conversation(id,staff),{id})
button(body,staff?'Back to admin':'Back to messages',()=>staff?$('#admin').click():myMessages())
poll=setInterval(async()=>{
if(!d.open||!body.contains(log)){clearInterval(poll);return}
if(document.hidden)return
try{paint(await fetchThread())}catch{if(body.contains(log))$('#sync').textContent='Unable to refresh. Reopen this conversation.'}
},15000)
}


async function upload(id,file){
if(!file?.size||file.size>3145728)return false
try{return (await fetch('/api?file='+id,{method:'POST',headers:{'X-Kaam':'1'},body:file})).ok}catch{return false}
}
function metrics(){
const {days,files,alerts}=state.metrics
const day=i=>new Date(Date.now()-i*86400000).toISOString().slice(0,10)
const views=Array.from({length:30},(_,i)=>days.find(x=>x.day===day(i))?.views||0)
const total=n=>views.slice(0,n).reduce((a,b)=>a+b,0)
const box=document.createElement('div')
box.innerHTML='<b>Page views · UTC</b><p>Today '+views[0]+' · 7 days '+total(7)+' · 30 days '+total(30)+'</p><div style="display:flex;gap:5px;align-items:end;height:90px">'+views.slice(0,7).reverse().map((n,i)=>'<div style="flex:1;text-align:center;font-size:12px">'+n+'<div style="height:'+(2+48*n/Math.max(1,...views.slice(0,7)))+'px;background:#6744df;border-radius:4px"></div>'+day(6-i).slice(5)+'</div>').join('')+'</div><small>Includes repeat visits and bots. Excludes signed-in admin visits.</small><p>Private files '+files+' / 300</p><b>Owner email alerts</b><p>'+(alerts?.synced?'Last check '+new Date(alerts.synced).toLocaleString():alerts?'Waiting for Google authorization':'Not connected')+'</p>'
body.append(box)
button(box,'Set up email alerts',()=>setup(false),'alerts')
if(alerts)button(box,'Disconnect alerts',()=>setup(true))
}
async function setup(disable){
if(state.metrics.alerts&&!confirm('Disconnect the current email script?'))return
try{
const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Kaam':'1'},body:JSON.stringify({action:'alerts',disable})})
if(!r.ok)throw Error()
if(disable){await load();panel();return}
const {token}=await r.json()
const code=`function install(){
 const p=PropertiesService.getScriptProperties()
 p.setProperty("since",String(Date.now()))
 checkBriefHarbor()
 ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="checkBriefHarbor").forEach(t=>ScriptApp.deleteTrigger(t))
 ScriptApp.newTrigger("checkBriefHarbor").timeBased().everyMinutes(15).create()
}
function checkBriefHarbor(){
 const p=PropertiesService.getScriptProperties(), since=p.getProperty("since")
 const r=UrlFetchApp.fetch("${location.origin}/api?digest=1&since="+since,{headers:{"X-BriefHarbor-Key":"${token}"},muteHttpExceptions:true})
 if(r.getResponseCode()===403){ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==="checkBriefHarbor").forEach(t=>ScriptApp.deleteTrigger(t));throw Error("Reconnect BriefHarbor")}
 const data=JSON.parse(r.getContentText())
 if(!data.now)throw Error("No data")
 if(data.requests+data.replies>0){
 if(MailApp.getRemainingDailyQuota()<1)return
 MailApp.sendEmail(Session.getEffectiveUser().getEmail(),"BriefHarbor activity",data.requests+" new submissions and "+data.replies+" replies. Open ${location.origin}/ to review.")
 }
 p.setProperty("since",String(data.now))
}`
show('Connect Gmail','<p>Open <a target="_blank" rel="noopener" href="https://script.google.com/home/projects/create">Google Apps Script</a> with your own account. Replace the editor contents with the private script below. Save, run install once and approve the Google permissions. Do not share this script.</p><textarea readonly rows="7" aria-label="Private setup script"></textarea><p>Every 15 minutes, new activity counts are emailed to your Google account. No client content is shared. Reopen Admin to check the last connection.</p>')
$('#body textarea').value=code
button(body,'Copy private script',async()=>{try{await navigator.clipboard.writeText(code);$('#error').textContent='Copied.'}catch{$('#body textarea').select();$('#error').textContent='Press Ctrl+C to copy.'}})
}catch{$('#error').textContent='Could not update email settings.'}
}

