import fs from 'node:fs'
for(const d of ['server','.openai'])fs.mkdirSync('dist/'+d,{recursive:true})
const config = '.openai/hosting.json'
fs.copyFileSync(fs.existsSync(config) ? config : '.openai/hosting.example.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js',fs.readFileSync('worker.mjs','utf8')+'\n'+fs.readFileSync('tasks.mjs','utf8')+'\n'+fs.readFileSync('drafts.mjs','utf8')+['html','js'].map(x=>'\nconst '+x+'='+JSON.stringify(fs.readFileSync('app.'+x,'utf8')+(x==='js'?'\n'+fs.readFileSync('tasks.js','utf8'):''))).join(''))

fs.appendFileSync('dist/server/index.js','\nconst studioHtml='+JSON.stringify(fs.readFileSync('studio.html','utf8'))+'\nconst studioJs='+JSON.stringify(fs.readFileSync('studio.js','utf8')))

fs.appendFileSync('dist/server/index.js','\nconst localAI='+JSON.stringify(fs.readFileSync('local-ai.js','utf8')))
