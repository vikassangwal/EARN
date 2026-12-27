export default {async fetch(r,env){
const u=new URL(r.url),h=r.headers,uid=h.get('oai-authenticated-user-id'),admin=!!(uid&&env.OWNER_EMAIL&&h.get('oai-authenticated-user-email')?.toLowerCase()===env.OWNER_EMAIL.toLowerCase())
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}
const send=(v,status=200)=>Response.json(v,{status,headers})
if(u.pathname==='/local-ai.js'&&r.method==='GET'){
  // Isolate model downloads from the rest of the dashboard.
  const cdn='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'
  return new Response(localAI,{headers:{...headers,'Content-Type':'text/javascript; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'wasm-unsafe-eval' "+cdn+" blob:; connect-src "+cdn+" https://huggingface.co https://*.hf.co https://*.huggingface.co; worker-src 'none'; base-uri 'none'"}})
}
if(u.pathname==='/admin/drafts')return admin?draftsApi(r,env.DB,u,send):send({},403)
if(['/admin/ai','/admin/briefs','/studio.js'].includes(u.pathname)){
if(!uid&&u.pathname==='/admin/ai')return Response.redirect(u.origin+'/signin-with-chatgpt?return_to=%2Fadmin%2Fai',302)
if(!admin||r.method!=='GET')return send({},403)
if(u.pathname==='/admin/briefs'){
try{
const jobs=(await env.DB.prepare("SELECT 'job-' || id AS key,title,cat,pay,info FROM jobs ORDER BY id DESC").all()).results
const pending=[]
for(const row of (await env.DB.prepare("SELECT id,msg FROM inbox WHERE subject='Project for review' ORDER BY id DESC LIMIT 200").all()).results){
try{let {title,cat,pay,info}=JSON.parse(row.msg);if(title&&info)pending.push({key:'brief-'+row.id,title,cat,pay,info})}catch{}
}
await ensureTasks(env)
const tasks=(await env.DB.prepare("SELECT 'task-' || id AS key,title,brief AS info,rev FROM tasks ORDER BY id DESC LIMIT 200").all()).results
return send({jobs,pending,tasks})
}catch{return send({},503)}
}
const page=u.pathname==='/admin/ai'
return new Response(page?studioHtml:studioJs,{headers:{...headers,'X-Robots-Tag':'noindex, nofollow','Content-Type':(page?'text/html':'text/javascript')+'; charset=utf-8'}})
}
if(u.pathname==='/'&&r.method==='GET'&&!admin){
try{await env.DB.prepare('CREATE TABLE IF NOT EXISTS traffic(day TEXT PRIMARY KEY,views INTEGER)').run()
await env.DB.prepare("INSERT INTO traffic(day,views) VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET views=views+1").run()}catch{}
}
if(u.pathname==='/'||u.pathname==='/app.js')return new Response(u.pathname==='/'?html:js,{headers:{...headers,'Content-Type':(u.pathname==='/'?'text/html':'text/javascript')+'; charset=utf-8'}})
if(u.pathname!='/api')return send({},404)
const db=env.DB,q=(sql,...p)=>db.prepare(sql).bind(...p)
try{
await db.batch(['CREATE TABLE IF NOT EXISTS traffic(day TEXT PRIMARY KEY,views INTEGER)','CREATE TABLE IF NOT EXISTS alerts(id INTEGER PRIMARY KEY,token TEXT,synced INTEGER)','CREATE TABLE IF NOT EXISTS uploads(thread INTEGER PRIMARY KEY,key TEXT UNIQUE,ext TEXT,bytes INTEGER)','CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY AUTOINCREMENT,thread INTEGER,staff INTEGER,msg TEXT,created INTEGER,author TEXT)','CREATE INDEX IF NOT EXISTS replies_thread ON replies(thread,id)','CREATE INDEX IF NOT EXISTS replies_sender ON replies(author,created)','CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT,cat TEXT,pay TEXT,info TEXT)','CREATE TABLE IF NOT EXISTS inbox(id INTEGER PRIMARY KEY AUTOINCREMENT,subject TEXT,name TEXT,email TEXT,msg TEXT,created INTEGER,author TEXT)','CREATE INDEX IF NOT EXISTS limits_idx ON inbox(author,created)'].map(x=>db.prepare(x)))
const one=async(sql,...args)=>(await q(sql,...args).all()).results[0]
if(u.searchParams.has('work'))return await workApi(r,env,u,uid,admin,headers,send,q,one)
if(u.searchParams.has('digest')){
const key=h.get('X-BriefHarbor-Key')
if(!key||!(await one('SELECT id FROM alerts WHERE id=1 AND token=?',key)))return send({},403)
const since=Number(u.searchParams.get('since')),now=Date.now()
if(!Number.isSafeInteger(since)||since<1)return send({},400)
const stats=await one('SELECT (SELECT COUNT(*) FROM inbox WHERE created>? AND created<=?) AS requests,(SELECT COUNT(*) FROM replies WHERE staff=0 AND created>? AND created<=?) AS replies',since,now,since,now)
await q('UPDATE alerts SET synced=? WHERE id=1 AND token=?',now,key).run()
return send({...stats,now})
}
if(u.searchParams.has('file')){
const id=Number(u.searchParams.get('file'))
if(!uid||!Number.isSafeInteger(id))return send({},403)
const row=await one('SELECT id FROM inbox WHERE id=? AND (author=? OR ?=1)',id,uid,+admin)
if(!row)return send({},404)
const file=await one('SELECT * FROM uploads WHERE thread=?',id)
if(r.method==='GET'){
if(!file)return send({},404)
const obj=await env.BUCKET.get(file.key)
if(!obj)return send({},404)
return new Response(obj.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="BriefHarbor-'+id+'.'+file.ext+'"','Content-Security-Policy':"sandbox; default-src 'none'"}})
}
if(r.method!=='POST'||h.get('Origin')!==u.origin||h.get('X-Kaam')!=='1')return send({},403)
if(file)return send({},409)
const size=Number(h.get('Content-Length'))
if(!size||size>3145728||!r.body)return send({},413)
let buf=new Uint8Array(size),offset=0
for await(const chunk of r.body){if(offset+chunk.length>size)return send({},413);buf.set(chunk,offset);offset+=chunk.length}
if(offset!==size)return send({},400)
const sig=Array.from(buf.slice(0,8)).join(',')
const ext=sig.startsWith('37,80,68,70,45,')?'pdf':sig.startsWith('255,216,255,')?'jpg':sig==='137,80,78,71,13,10,26,10'?'png':null
if(!ext)return send({},415)
const key=crypto.randomUUID()
const added=await q('INSERT OR IGNORE INTO uploads(thread,key,ext,bytes) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM uploads)<300 AND EXISTS(SELECT 1 FROM inbox WHERE id=?)',id,key,ext,size,id).run()
if(!added.meta.changes)return send({},409)
try{await env.BUCKET.put(key,buf)
if(!await one('SELECT thread FROM uploads WHERE key=?',key))await env.BUCKET.delete(key)
}catch{await q('DELETE FROM uploads WHERE key=?',key).run();return send({},503)}
return send({ok:true})
}

if(r.method==='GET'&&u.searchParams.has('thread')){
const id=Number(u.searchParams.get('thread'))
if(!uid||!Number.isSafeInteger(id))return send({},403)
const rows=(await q('SELECT subject,msg FROM inbox WHERE id=? AND (author=? OR ?=1)',id,uid,+admin).all()).results
if(!rows.length)return send({},404)
return send({...rows[0],file:await one('SELECT ext,bytes FROM uploads WHERE thread=?',id),replies:(await q('SELECT id,staff,msg,created FROM replies WHERE thread=? ORDER BY id DESC LIMIT 100',id).all()).results.reverse()})
}
if(r.method==='GET')return send({metrics:admin?{days:(await db.prepare("SELECT day,views FROM traffic WHERE day>=date('now','-29 days') ORDER BY day DESC").all()).results,files:(await one('SELECT COUNT(*) AS n FROM uploads')).n,alerts:await one('SELECT synced FROM alerts WHERE id=1')}:undefined,mine:uid?(await q('SELECT id,subject,created,(SELECT MAX(id) FROM replies WHERE thread=inbox.id) AS latest FROM inbox WHERE author=? ORDER BY id DESC LIMIT 100',uid).all()).results:[],admin,login:!!uid,jobs:(await db.prepare('SELECT * FROM jobs ORDER BY id DESC').all()).results,inbox:admin?(await db.prepare('SELECT id,subject,name,email,msg,created,(SELECT MAX(id) FROM replies WHERE thread=inbox.id) AS latest FROM inbox ORDER BY id DESC LIMIT 200').all()).results:[]})
if(!uid||r.method!=='POST'||h.get('Origin')!==u.origin||h.get('Content-Type')!=='application/json'||h.get('X-Kaam')!=='1')return send({},403)
if(Number(h.get('Content-Length'))>12000)return send({},413)
const reader=r.body?.getReader();if(!reader)return send({},400);let n=0,txt='',decoder=new TextDecoder();while(true){const {value,done}=await reader.read();if(done)break;n+=value.length;if(n>12000)return send({},413);txt+=decoder.decode(value,{stream:true})}let b;try{b=JSON.parse(txt+decoder.decode())}catch{return send({},400)}
if(!b)return send({},400)
function field(k,n){let s=b[k];if(typeof s!=='string'||!s.trim()||s.length>n)throw RangeError();return s.trim()}
if(b.website)return send({},400)
if(b.action==='reply'&&Number.isSafeInteger(b.id)){
let stamp=Date.now(),content=field('msg',900)
if(!(await q('SELECT id FROM inbox WHERE id=? AND (author=? OR ?=1)',b.id,uid,+admin).all()).results.length)return send({},404)
let added=await q('INSERT INTO replies(thread,staff,msg,created,author) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM replies WHERE author=? AND created>?)<20',b.id,+admin,content,stamp,uid,uid,stamp-60000).run()
return added.meta.changes?send({ok:true}):send({},429)
}
if(b.action==='request'){
let email=field('email',180),time=Date.now()
if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return send({},400)
let subject=field('subject',120),message=field('msg',1200)
if(subject.startsWith('Published project #'))return send({},400)
let link=''
if(b.resource){
link=field('resource',400)
let url
try{url=new URL(link)}catch{return send({},400)}
if(url.protocol!=='https:'||url.username||url.password)return send({},400)
}
if(subject==='Project for review'){
const draft={title:field('deliverable',80),cat:field('cat',32),pay:'Negotiable',info:field('msg',850)}
if(b.amount){if(!/^([0-9]{1,9})([.][0-9]{1,2})?$/.test(b.amount)||Number(b.amount)<1||!/^([A-Z]{3})$/.test(b.currency))return send({},400);draft.pay=field('currency',3)+' '+field('amount',12)+' '+field('period',10)}
if(b.skills)draft.info+='\nSkills: '+field('skills',90)
if(b.deadline)draft.info+='\nTarget date: '+field('deadline',10)
message=JSON.stringify({...draft,link})
}
else if(link)message+='\nPrivate link: '+link
const result=await q('INSERT INTO inbox(subject,name,email,msg,created,author) SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM inbox WHERE author=? AND created>?)<5',subject,field('name',70),email,message,time,uid,uid,time-3600000).run()
if(!result.meta.changes)return send({},429);return send({ok:true,id:result.meta.last_row_id})
}else if(!admin)return send({},403)
else if(b.action==='alerts'){
if(b.disable){await db.prepare('DELETE FROM alerts').run();return send({ok:true})}
const token=crypto.randomUUID()+crypto.randomUUID()
await q('INSERT OR REPLACE INTO alerts(id,token,synced) VALUES(1,?,0)',token).run()
return send({token})
}
else if(b.action==='approve'&&Number.isSafeInteger(b.id)){
const [added]=await db.batch([
q("INSERT INTO jobs(title,cat,pay,info) SELECT ?,?,?,? FROM inbox WHERE id=? AND subject='Project for review'",field('title',80),field('cat',32),field('pay',50),field('info',1000),b.id),
q("UPDATE inbox SET subject='Published project #' || (SELECT MAX(id) FROM jobs) WHERE id=? AND subject='Project for review'",b.id)])
if(!added.meta.changes)return send({},409)
}
else if(b.action==='edit'&&Number.isSafeInteger(b.id))await q('UPDATE jobs SET title=?,cat=?,pay=?,info=? WHERE id=?',field('title',80),field('cat',32),field('pay',50),field('info',1000),b.id).run()
else if(b.action==='add')await q('INSERT INTO jobs(title,cat,pay,info) VALUES(?,?,?,?)',field('title',80),field('cat',32),field('pay',50),field('info',1000)).run()
else if(b.action==='clear'&&Number.isSafeInteger(b.id)){
const file=await one('SELECT key FROM uploads WHERE thread=?',b.id)
if(file)await env.BUCKET.delete(file.key)
await db.batch([q('DELETE FROM uploads WHERE thread=?',b.id),q('DELETE FROM replies WHERE thread=?',b.id),q('DELETE FROM inbox WHERE id=?',b.id)])}
else if(b.action==='remove'&&Number.isSafeInteger(b.id))await db.batch([q("UPDATE inbox SET subject='Closed project #' || ? WHERE subject='Published project #' || ?",b.id,b.id),q('DELETE FROM jobs WHERE id=?',b.id)])
else return send({},400)
return send({ok:true})
}catch(e){return send({},e instanceof RangeError?400:500)}
}}



