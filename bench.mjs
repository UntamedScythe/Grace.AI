import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
const results=[]
for(const model of ['qwen3:8b','qwen3:14b']){
 const before=Date.now()
 const response=await fetch('http://127.0.0.1:11434/api/chat',{method:'POST',signal:AbortSignal.timeout(240000),body:JSON.stringify({model,stream:false,think:false,keep_alive:0,options:{temperature:0,num_ctx:16384,num_predict:240},messages:[{role:'user',content:'Fictional issuer, USD millions: year one revenue 100, operating cash 24, capex 4. Year two revenue 120, operating cash 16, capex 4. Give revenue growth, both FCF margins, one risk, and whether you know the next EPS. Under 90 words.'}]})})
 const r=await response.json()
 if(!r.message)throw Error(r.error)
 results.push({model,seconds:(Date.now()-before)/1000,tps:Math.round(r.eval_count*1e9/r.eval_duration),answer:r.message.content})
 fs.writeFileSync(cacheDir+'bench.json',JSON.stringify(results))
 console.log(results.at(-1))
}
