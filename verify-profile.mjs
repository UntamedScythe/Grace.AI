import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {appRoot,verifyDatabase,locations} from './profile.mjs'

const root=path.resolve(process.argv[2]||'')
if(!root.startsWith(path.join(appRoot,'cache','check-profile-'))||path.basename(root)!=='Stable')throw Error('Supply a disposable profile under cache/check-profile-*/Stable')
const paths=locations(root)
const marker=JSON.parse(fs.readFileSync(paths.marker))
assert(marker.database)
const origin='http://127.0.0.1:4794'
async function check(){
 const child=spawn(process.execPath,[path.join(appRoot,'server.mjs'),'serve','preview'],{windowsHide:true,cwd:root,env:{...process.env,GRACE_PROFILE_ROOT:root}})
 child.stderr.pipe(process.stderr)
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Preview server failed')})])
  async function api(body){
   const result=await (await fetch(origin,{method:'POST',headers:{origin},body:JSON.stringify(body)})).json()
   if(result.error)throw Error(result.error)
   return result
  }
  assert((await (await fetch(origin)).text()).includes('0.9.9.3'))
  assert((await (await fetch(origin+'/history.js')).text()).includes('profileLocations'))
  assert.equal((await api({kind:'profileLocations'})).data,paths.data)
  const boot=await api({kind:'storage',action:'boot'})
  const backup=await api({kind:'storage',action:'export',epoch:boot.epoch})
  assert.equal(backup.version,'0.9.9.3')
  assert.equal(backup.book.entries.length,boot.count)
  assert.equal(backup.chats.length,boot.threads.length)
  assert((await api({kind:'secContact'})).configured)
  assert((await api({kind:'history',ticker:'AAPL',online:false})).value.length>250)
  assert((await api({kind:'voice',action:'say',text:'Profile check.',sid:0,speed:1})).pcm)
  return {book:backup.book,paper:backup.paper,chats:backup.chats,settings:backup.settings}
 }finally{child.kill();if(child.exitCode===null&&child.signalCode===null)await once(child,'exit')}
}
const first=await check(),again=await check()
assert.deepEqual(again,first)
verifyDatabase(path.join(paths.data,'Grace.sqlite'))
console.log('Two isolated boots from a different working directory, identical exports, offline charts, SEC contact and voice passed')
