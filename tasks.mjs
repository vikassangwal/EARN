async function workApi(r,env,u,uid,admin,headers,send,q,one){
const h=r.headers,me=h.get('oai-authenticated-user-email')?.trim().toLowerCase()
if(!uid||!me)return send({},403)
await ensureTasks(env)
const id=Number(u.searchParams.get('work'))
if(!Number.isSafeInteger(id)||id<0)return send({},400)
const task=id?await one("SELECT * FROM tasks WHERE id=?",id):null
const staff=task?.worker===me
const recipient=task?.client===me&&task.stage==='Delivered'
if(id&&(!task||(!admin&&!staff&&!recipient)))return send({},404)
if(r.method==='GET'){
if(id){
const key=u.searchParams.get('part')==='source'?(admin||staff?task.source:null):task.asset
if(!key)return send({},404)
const obj=await env.BUCKET.get(key)
if(!obj)return send({},404)
return new Response(obj.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="work-'+id+'.'+key.split('.').pop()+'"','Content-Security-Policy':"sandbox; default-src 'none'"}})
}
let rows=(await q("SELECT * FROM tasks WHERE ?=1 OR worker=? OR (client=? AND stage='Delivered') ORDER BY id DESC",+admin,me,me).all()).results
return send(rows.map(t=>{
const common={id:t.id,title:t.title,stage:t.stage,rev:t.rev,result:t.result,asset:!!t.asset}
if(!admin&&t.worker!==me)return {...common,role:'client'}
return {...common,role:admin?'admin':'worker',brief:t.brief,note:t.note,source:!!t.source,...(admin?{worker:t.worker,client:t.client}:{})}
}))
}
if(r.method!=='POST'||h.get('Origin')!==u.origin||h.get('X-Kaam')!=='1'||!h.get('content-type')?.startsWith('multipart/form-data'))return send({},403)
if(!h.get('content-length')||Number(h.get('content-length'))>3170000)return send({},413)
const form=await r.formData()
const value=(key,n,optional=false)=>{const s=String(form.get(key)||'').trim();if((!s&&!optional)||s.length>n)throw RangeError();return s}
const action=value('action',20),rev=Number(form.get('rev'))
if(id&&rev!==task.rev)return send({},409)
async function save(){
const file=form.get('attachment')
if(!file?.size)return ''
if(file.size>3145728||typeof file.arrayBuffer!=='function')throw RangeError()
const bytes=new Uint8Array(await file.arrayBuffer()),sig=bytes.slice(0,8).join(',')
const ext=sig.startsWith('37,80,68,70,45,')?'pdf':sig.startsWith('255,216,255,')?'jpg':sig==='137,80,78,71,13,10,26,10'?'png':null
if(!ext)throw RangeError()
const key='tasks/'+crypto.randomUUID()+'.'+ext
await env.BUCKET.put(key,bytes);return key
}
let key='',remove=[],query
if(admin&&!id&&action==='assign'){
let worker=value('worker',180).toLowerCase(),client=value('client',180).toLowerCase()
if(worker===client||![worker,client].every(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)))return send({},400)
const title=value('title',100),brief=value('brief',3000)
key=await save()
query=q('INSERT INTO tasks(worker,client,title,brief,source) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM tasks)<200',worker,client,title,brief,key)
}else if(admin&&task&&action==='draft'){
if(!['Assigned','Changes requested'].includes(task.stage)||task.asset)return send({},409)
const draft=await one('SELECT answer FROM ai_drafts WHERE id=? AND project=? AND taskrev=?',value('draft',36),'task-'+id,rev)
if(!draft)return send({},404)
query=q("UPDATE tasks SET result=?,stage='In review',rev=rev+1 WHERE id=? AND rev=?",draft.answer,id,rev)
}else if(task&&(staff||admin)&&action==='submit'&&['Assigned','Changes requested'].includes(task.stage)){
const result=value('result',4000,true)
key=await save()
if(!key&&!result)return send({},400)
if(task.asset)remove.push(task.asset)
query=q("UPDATE tasks SET asset=?,result=?,stage='In review',rev=rev+1 WHERE id=? AND rev=?",key,result,id,rev)
}else if(admin&&task&&task.stage==='In review'&&action==='correct'){
query=q("UPDATE tasks SET note=?,stage='Changes requested',rev=rev+1 WHERE id=? AND rev=?",value('note',1200),id,rev)
}else if(admin&&task&&task.stage==='In review'&&action==='deliver'&&form.get('checked')==='yes'){
query=q("UPDATE tasks SET stage='Delivered',rev=rev+1 WHERE id=? AND rev=?",id,rev)
}else if(admin&&task&&action==='delete'){
remove=[task.asset,task.source].filter(Boolean)
query=q('DELETE FROM tasks WHERE id=? AND rev=?',id,rev)
}else return send({},403)
let response
try{response=await query.run()}catch(e){if(key)await env.BUCKET.delete(key);throw e}
if(!response.meta.changes){if(key)await env.BUCKET.delete(key);return send({},409)}
for(const old of remove)await env.BUCKET.delete(old)
return send({ok:true})
}

async function ensureTasks(env){
await env.DB.prepare("CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,worker TEXT,client TEXT,title TEXT,brief TEXT,source TEXT,result TEXT DEFAULT '',asset TEXT DEFAULT '',note TEXT DEFAULT '',stage TEXT DEFAULT 'Assigned',rev INTEGER DEFAULT 1)").run()
}
