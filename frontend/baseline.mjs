import fs from 'node:fs'
import assert from 'node:assert/strict'
const src=fs.readFileSync('src/App.jsx','utf8')
const {questions,certificateSuggestions,resources,getResource,score}=Function(src.slice(src.indexOf('const questions'),src.indexOf('function App('))+';return {questions,certificateSuggestions,resources,getResource,score(answers){'+src.slice(src.indexOf('const scores ='),src.indexOf('};',src.indexOf('const data ='))+2)+';return data}}')()
const snapshot=JSON.stringify({questions,certificateSuggestions:certificateSuggestions.slice(0,5),resources:resources.slice(0,9)},null,2)
if(process.argv.includes('--record'))fs.writeFileSync('../documentation/inventory.json',snapshot)
assert.equal(snapshot,fs.readFileSync('../documentation/inventory.json','utf8'))
for(let n=0;n<1024;n++){
 const counts=[0,0,0,0]
 const result=score(questions.map((q,i)=>{const k=n>>2*i&3;counts[k]++;return q.options[k][0]}))
 assert.deepEqual(Object.values(result.scores),counts)
 assert.equal(result.career,['Software Developer / AI Developer','Data Scientist / Data Analyst','UI/UX Designer','Business / Project Management'][counts.indexOf(Math.max(...counts))])
}
for(const r of resources)assert.equal(getResource(r.keys[0]).url,r.url)
console.log('Inventory and 1024 results passed')