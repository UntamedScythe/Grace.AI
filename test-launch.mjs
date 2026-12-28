import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
fs.mkdirSync('cache',{recursive:true})
const temp=fs.mkdtempSync(path.resolve('cache','check-launch-'))
const child=spawn(process.execPath,['launch.mjs','development'],{windowsHide:true,env:{...process.env,LOCALAPPDATA:temp,GRACE_NO_BROWSER:'1'}})
child.stderr.pipe(process.stderr)
try{
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Development port unavailable')})])
 const origin='http://127.0.0.1:4796'
 const api=async body=>(await fetch(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)})).json()
 const location=await api({kind:'profileLocations'})
 assert.equal(location.data,path.join(temp,'Grace','Development','Finance','Data'))
 assert.equal((await api({kind:'updates'})).disabled,true)
 assert.equal((await api({kind:'storage',action:'boot'})).count,0)
 assert.equal((await api({kind:'secContact'})).configured,false)
 assert(!fs.existsSync(path.join(temp,'Grace','Stable')))
 console.log('Isolated development launcher, empty portfolio and disabled release activation passed')
}finally{child.kill()}
