import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const elements=new Map()
function element(){
  return {value:'',children:[],selectedIndex:0,options:[{}],append(...items){this.children.push(...items)},
    setAttribute(key,v){this[key]=v},replaceChildren(){this.children=[]},select(){},focus(){}}
}
function get(id){
  if(!elements.has(id))elements.set(id,element())
  return elements.get(id)
}
const saved=[], prompts=[]
let offline=false
const context={
  document:{getElementById:get,createElement:element,body:{hasAttribute:()=>false}},
  location:{search:'?project=task-1'},URLSearchParams,Option:function(){},AbortController,crypto,
  fetch:async(url,params)=>{
    if(url==='/admin/briefs')return {ok:true,json:async()=>({tasks:[{key:'task-1',title:'Sample',info:'Scope',rev:4}]})}
    assert.equal(url,'/admin/drafts')
    if(params?.method==='POST'){
      if(offline)return {ok:false}
      saved.push({...JSON.parse(params.body),created:Date.now()})
    }
    return {ok:true,json:async()=>({drafts:saved})}
  },
  Worker:class {
    constructor(url){assert.equal(url,'/local-ai.js')}
    postMessage(data){prompts.push(data.prompt);this.onmessage({data:{answer:'Small draft'}})}
    terminate(){}
  },
  LanguageModel:{
    availability:async()=>'available',
    create:async()=>({prompt:async text=>{prompts.push(text);return 'Browser draft'},destroy(){}})
  },
  confirm:()=>true
}
vm.runInNewContext(fs.readFileSync('studio.js','utf8'),context)
await new Promise(resolve=>setImmediate(resolve))
assert.equal(get('brief').value,'Project: Sample\nScope: Scope')
assert.equal(get('engine').value,'browser')
await get('run').onclick()
assert.equal(saved.length,1)
assert.equal(saved[0].answer,'Browser draft')
assert.equal(saved[0].taskrev,4)
assert.equal(saved[0].project,'task-1')
assert.equal(get('history').children.length,1)
offline=true
get('engine').value='smol'
await get('run').onclick()
assert.equal(get('retry').hidden,false)
assert.equal(saved.length,1)
offline=false
await get('retry').onclick()
assert.equal(saved.length,2)
assert.equal(saved[1].answer,'Small draft')
assert.equal(prompts.length,2)
assert.equal(get('history').children.length,2)
console.log('Browser flow with simulated models, private save and retry passed')
