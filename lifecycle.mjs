import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
const child=spawn(process.execPath,['server.mjs','serve','open'],{env:{...process.env,GRACE_NO_BROWSER:'1',GRACE_LIFECYCLE_TEST:'1'}})
try{
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('exit',()=>reject(Error('Test server failed')))})
 const origin='http://127.0.0.1:4793'
 const session=()=>fetch(origin+'/session',{headers:{origin}})
 const a=await session(),b=await session()
 const streams=[a,b].map(r=>r.body.getReader())
 async function gaming(paused){
  const res=await fetch(origin,{method:'POST',headers:{origin},body:JSON.stringify({kind:'gaming',paused})})
  if((await res.json()).paused!==paused)throw Error('Gaming switch failed')
  for(const reader of streams){
   let text=''
   while(!text.includes('event: gaming\ndata: '+paused)){
    const chunk=await reader.read()
    if(chunk.done)throw Error('Lost dashboard connection')
    text+=new TextDecoder().decode(chunk.value)
   }
  }
 }
 await gaming(true);await gaming(false)
 console.log('Both dashboards received pause and resume')
 await streams[0].cancel();await delay(5100)
 if(child.exitCode!==null)throw Error('Stopped too early')
 await streams[1].cancel();await delay(5400)
 if(child.exitCode!==0)throw Error('Shutdown failed')
 console.log('Last-tab shutdown passed')
}finally{child.kill()}
