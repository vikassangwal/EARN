import {DatabaseSync} from 'node:sqlite'
import worker from './dist/server/index.js'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
function prepare(s,...args){let stmt={run:(...x)=>db.prepare(s).run(...x),all:(...x)=>db.prepare(s).all(...x)};return {bind:(...p)=>prepare(s,...p),run:()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all(...args)})}}
async function call(email,data,bucket){
let body=JSON.stringify(data),headers={Origin:'https://a.test','Content-Type':'application/json','X-Kaam':'1','Content-Length':String(body?.length||0)}
if(email)Object.assign(headers,{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email})
return worker.fetch(new Request('https://a.test/api',{headers,body,method:data?'POST':'GET'}),{BUCKET:bucket,OWNER_EMAIL:'a',DB:{prepare,batch:arr=>arr.map(a=>a.run())}})}
let job={action:'add',title:'T',info:'I',pay:'P',cat:'C'},msg={action:'request',subject:'S',email:'a@b.co',name:'N',msg:'M'}
assert.equal((await call('',msg)).status,403)
assert.equal((await call('b',job)).status,403)
assert.equal((await call('a',job)).status,200)
for(let i=0;i<6;i++)assert.equal((await call('b',msg)).status,i<5?200:429)
assert.equal((await (await call('b')).json()).inbox.length,0)
assert.equal((await (await call('a')).json()).inbox.length,5)
console.log('OK')

for(let action of ['edit','remove','clear'])assert.equal((await call('b',{...job,id:1,action})).status,403)
await call('a',{...job,id:1,action:'edit',title:'Updated'})
assert.equal((await (await call('a')).json()).jobs[0].title,'Updated')
await call('a',{id:1,action:'remove'})
await call('a',{id:1,action:'clear'})
let final=await (await call('a')).json()
assert.equal(final.jobs.length,0)
assert.equal(final.inbox.length,4)
console.log('Edit and delete OK')
const brief={...msg,subject:'Project for review',deliverable:'Build a shop',cat:'Development',amount:'700',period:'fixed',currency:'EUR'}
assert.equal((await call('client',brief)).status,200)
const id=(await (await call('a')).json()).inbox[0].id
const approve={...job,action:'approve',id}
assert.equal((await call('client',approve)).status,403)
assert.equal((await call('a',approve)).status,200)
assert.equal((await call('a',approve)).status,409)
const guest=await (await call('')).json()
assert.equal(guest.jobs.length,1)
assert.equal(guest.admin,false)
assert.equal(guest.inbox.length,0)
assert(!JSON.stringify(guest).includes(brief.email))
assert.equal((await call('client',{...brief,email:'invalid'})).status,400)
console.log('Moderation, privacy and duplicate check OK')
const follow={action:'reply',id,msg:'A private note'}
assert.equal((await call('client',follow)).status,200)
assert.equal((await call('other',follow)).status,404)
assert.equal((await call('a',follow)).status,200)
assert.equal((await call('client',{...brief,website:'spam'})).status,400)
assert.equal((await call('client',{...brief,resource:'http://example.org'})).status,400)
async function thread(email){
return worker.fetch(new Request('https://a.test/api?thread='+id,{headers:{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email}}),{OWNER_EMAIL:'a',DB:{prepare,batch:arr=>arr.map(a=>a.run())}})
}
assert.equal((await thread('other')).status,404)
assert.equal((await (await thread('client')).json()).replies.length,2)
assert.equal((await (await thread('a')).json()).replies[1].staff,1)
assert.equal((await call('a',{action:'clear',id})).status,200)
assert.equal((await thread('client')).status,404)
console.log('Reply privacy, spam, and deletion passed')
let files=new Map()
const env={OWNER_EMAIL:'a',DB:{prepare,batch:arr=>arr.map(a=>a.run())},BUCKET:{put:(key,data)=>files.set(key,data),get:key=>({body:files.get(key)}),delete:key=>files.delete(key)}}
function access(path,email,body,key){
const headers={'X-Kaam':'1',Origin:'https://a.test'}
if(email)Object.assign(headers,{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email})
if(body)headers['Content-Length']=String(body.length)
if(key)headers['X-BriefHarbor-Key']=key
return worker.fetch(new Request('https://a.test/'+path,{headers,method:body?'POST':'GET',body}),env)
}
await access('')
const owner=await (await call('a')).json()
assert.equal(owner.metrics.days[0].views,1)
assert.equal((await (await call('client')).json()).metrics,undefined)
const requestId=owner.inbox.at(-1).id
const path='api?file='+requestId
assert.equal((await access(path,'other','%PDF-1.7')).status,404)
assert.equal((await access(path,'a','plain')).status,415)
assert.equal((await access(path,'a','%PDF-1.7')).status,200)
assert.equal((await access(path,'a','%PDF-1.7')).status,409)
assert.equal((await access(path,'other')).status,404)
assert.equal(await (await access(path,'b')).text(),'%PDF-1.7')
await call('a',{action:'clear',id:requestId},env.BUCKET)
assert.equal(files.size,0)
assert.equal((await call('b',{action:'alerts'})).status,403)
const token=(await (await call('a',{action:'alerts'})).json()).token
const digest='api?digest=1&since=1'
assert.equal((await access(digest)).status,403)
const report=await (await access(digest,null,null,token)).json()
assert(report.requests>0)
assert.deepEqual(Object.keys(report),['requests','replies','now'])
await call('a',{action:'alerts',disable:true})
assert.equal((await access(digest,null,null,token)).status,403)
console.log('Upload, access, deletion, analytics, digest, revocation OK')


assert.equal((await access('admin/ai')).status,302)
assert.equal((await access('admin/ai','client')).status,403)
assert.equal((await access('admin/briefs','client')).status,403)
assert.equal((await access('admin/ai','a')).status,200)
await call('client',{...brief,resource:'https://example.org/private'})
const workspace=await (await access('admin/briefs','a')).json()
assert(workspace.pending.some(x=>x.title===brief.deliverable))
assert(!JSON.stringify(workspace).includes('example.org/private'))
assert(!JSON.stringify(workspace).includes(brief.email))
console.log('Workspace permissions OK')
async function board(email,id=0,data,part){
const headers={'oai-authenticated-user-id':email,'oai-authenticated-user-email':email,Origin:'https://a.test','X-Kaam':'1'}
let body
if(data){body=new FormData()
for(let [name,v] of Object.entries(data))body.append(name,name==='attachment'?new Blob([v]):String(v))
headers['Content-Length']='2000'}
return worker.fetch(new Request('https://a.test/api?work='+id+(part?'&part='+part:''),{headers,body,method:data?'POST':'GET'}),env)
}
const workerAccount='worker@example.org',clientAccount='client@example.org'
const assignment={action:'assign',title:'Demo',worker:workerAccount,client:clientAccount,brief:'Private notes',attachment:'%PDF-source'}
assert.equal((await board(workerAccount,0,assignment)).status,403)
assert.equal((await board('a',0,assignment)).status,200)
const boardBriefs=await (await access('admin/briefs','a')).json()
assert.deepEqual(boardBriefs.tasks,[{key:'task-1',title:'Demo',info:'Private notes',rev:1}])
assert.equal((await access('admin/briefs',workerAccount)).status,403)
assert.equal((await access('admin/ai',clientAccount)).status,403)
assert.equal((await access('studio.js',workerAccount)).status,403)
const aiScript=await (await access('studio.js','a')).text()
for(const url of ['https://chatgpt.com/', 'https://gemini.google.com/app', 'https://antigravity.google.com/', 'https://claude.ai/new'])assert(aiScript.includes(url))
console.log('All four AI tool links and assignment brief permissions passed')
const getBoard=async email=>(await board(email)).json()
assert.deepEqual(await getBoard(clientAccount),[])
assert.equal((await getBoard(workerAccount))[0].client,undefined)
assert.equal(await (await board(workerAccount,1,null,'source')).text(),'%PDF-source')
assert.equal((await board(clientAccount,1,null,'source')).status,404)
assert.equal((await board(workerAccount,1,{action:'submit',rev:1,result:'Draft',attachment:'%PDF-draft'})).status,200)
assert.equal((await board(clientAccount,1,null,'result')).status,404)
assert.equal((await board(workerAccount,1,{action:'deliver',checked:'yes',rev:2})).status,403)
assert.equal((await board('a',1,{action:'correct',rev:2,note:'Fix typo'})).status,200)
assert.equal((await getBoard(workerAccount))[0].note,'Fix typo')
assert.equal((await board(workerAccount,1,{action:'submit',rev:3,result:'Final',attachment:'%PDF-final'})).status,200)
assert.equal((await board('a',1,{action:'deliver',checked:'yes',rev:2})).status,409)
assert.equal((await board('a',1,{action:'deliver',checked:'yes',rev:4})).status,200)
const delivery=(await getBoard(clientAccount))[0]
assert.equal(delivery.result,'Final')
assert.equal(delivery.note,undefined)
assert.equal(delivery.brief,undefined)
assert.equal(await (await board(clientAccount,1,null,'result')).text(),'%PDF-final')
assert.equal((await board(clientAccount,1,null,'source')).status,404)
assert.equal((await board('other',1,null,'result')).status,404)
assert.equal((await board('a',1,{action:'delete',rev:5})).status,200)
assert.equal(files.size,0)
console.log('Assignment, files, revisions, permissions, delivery & cleanup passed')


async function aiCall(email,body,origin='https://a.test'){
  const headers={'X-BriefHarbor':'draft','Content-Type':'application/json',Origin:origin}
  if(email)Object.assign(headers,{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email})
  const data=body&&JSON.stringify(body)
  if(data)headers['Content-Length']=String(Buffer.byteLength(data))
  return worker.fetch(new Request('https://a.test/admin/drafts',{headers,method:data?'POST':'GET',body:data}),env)
}
const sample={id:crypto.randomUUID(),project:'task-2',engine:'smol',answer:'A private draft',title:'Demo',taskrev:1}
assert.equal((await board('a',0,assignment)).status,200)
assert.equal((await aiCall('')).status,403)
assert.equal((await aiCall(workerAccount,sample)).status,403)
assert.equal((await aiCall('a',sample,'https://another.test')).status,403)
assert.equal((await aiCall('a',{...sample,engine:'unsupported'})).status,400)
assert.equal((await aiCall('a',sample)).status,200)
assert.equal((await aiCall('a',sample)).status,200)
const drafts=(await (await aiCall('a')).json()).drafts
assert.equal(drafts.length,1)
assert.equal(drafts[0].answer,sample.answer)
assert.equal((await aiCall(clientAccount)).status,403)
assert.equal((await getBoard(workerAccount))[0].result,'')
assert.deepEqual(await getBoard(clientAccount),[])
const promote={action:'draft',draft:sample.id,rev:1}
assert.equal((await board(workerAccount,2,promote)).status,403)
assert.equal((await board('a',2,promote)).status,200)
assert.equal((await board('a',2,promote)).status,409)
assert.equal((await getBoard('a'))[0].stage,'In review')
assert.equal((await getBoard('a'))[0].result,sample.answer)
assert.deepEqual(await getBoard(clientAccount),[])
assert.equal((await aiCall('a',{id:sample.id,delete:true})).status,200)
assert.deepEqual((await (await aiCall('a')).json()).drafts,[])
console.log('Private AI drafts, retry, revision checks and approval boundary passed')
