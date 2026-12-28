import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import {spawn} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {appRoot,stableRoot} from './profile.mjs'
import {updater} from './updates.mjs'
import {desktopWindow} from './desktop.mjs'

const development=process.argv[2]==='development'
const port=process.env.GRACE_DESKTOP_TEST==='1'&&process.env.GRACE_PROFILE_ROOT?4797:development?4796:4791
if(development){
 if(!process.env.LOCALAPPDATA)throw Error('Windows Local AppData unavailable')
 process.env.GRACE_PROFILE_ROOT=path.join(process.env.LOCALAPPDATA,'Grace','Development')
 process.env.GRACE_DEVELOPMENT='1'
}else delete process.env.GRACE_DEVELOPMENT
const host='127.0.0.1'
const desktop=process.argv[2]==='desktop' ? desktopWindow('http://'+host+':'+port) : null
if(desktop)process.env.GRACE_NO_BROWSER='1'
const guard=net.createServer(s=>s.destroy())
try{
 await new Promise((ok,fail)=>guard.once('error',fail).listen(port,host,ok))
}catch(e){
 if(e.code!=='EADDRINUSE')throw e
 const url='http://'+host+':'+port
 const existing=await fetch(url,{signal:AbortSignal.timeout(2500)})
 if(!(await existing.text()).includes('<title>Grace · Research</title>'))throw Error('Port occupied by another application')
 if(desktop)desktop()
 else if(!process.env.GRACE_NO_BROWSER)spawn('cmd.exe',['/c','start','',url],{windowsHide:true,stdio:'ignore'}).unref()
 process.exit(0)
}
const version=fs.readFileSync(path.join(appRoot,'storage.mjs'),'utf8').match(/const version='([\d.]+)'/)[1]
const manager=updater(stableRoot(),appRoot,version)
let pending=false
try{
 let selection
 if(development)selection={folder:appRoot}
 else try{selection=manager.begin()}catch(e){
  if(!manager.status().pending)throw e
  manager.request('cancel')
  console.error('Cancelled unsafe or incompatible update:',e.message)
  selection=manager.begin()
 }
 pending=selection.changed
 const entry=path.join(selection.folder,'server.mjs')
 process.argv=[process.execPath,entry,'serve','open']
 // Hand off the exclusive local listener only after code and data are ready.
 process.env.GRACE_HANDOFF='1'
 const server=await import(pathToFileURL(entry).href)
 if(!server.dashboard)throw Error('Missing dashboard entry point')
 server.openStore()
 if(pending){manager.finish();pending=false}
 guard.close()
 if(desktop)server.dashboard.once('listening',desktop)
 server.startDashboard()
}catch(e){
 guard.close()
 if(pending){
  try{manager.recover('Update failed. Restored the previous application and database.')}
  catch{console.error('Recovery pending. Close Grace and launch again.')}
 }
 throw e
}
