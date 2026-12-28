import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {appRoot,locations,stableRoot,verifyDatabase} from './profile.mjs'

// Only this pair has been verified to have the same schema and a model preference conversion.
const old='0.9.9.4',current='1.0.0'
const previous=path.resolve(process.argv[2])
const test=process.argv[3]==='--test'
if(test)assert(process.env.GRACE_PROFILE_ROOT&&process.env.GRACE_DESKTOP_TEST==='1')
else assert(!process.env.GRACE_PROFILE_ROOT,'Use the standard Grace profile for desktop rollback.')
const read=dir=>fs.readFileSync(path.join(dir,'storage.mjs'),'utf8').replaceAll('\r\n','\n')
assert(path.basename(previous)===old&&read(previous).includes("const version='"+old+"'"))
assert(read(previous).replace("const version='"+old+"'","const version='"+current+"'")===read(appRoot).replace("['1.7b','4b','8b','14b']","['8b','14b']"),'Storage formats differ. Rollback blocked.')
const root=stableRoot(),file=path.join(locations(root).data,'Grace.sqlite')
const state=path.join(root,'Updates','state.json')
const guard=net.createServer(socket=>socket.destroy())
await new Promise((resolve,reject)=>guard.once('error',()=>reject(Error('Close all Grace windows and wait five seconds before rollback.'))).listen(test?4797:4791,'127.0.0.1',resolve))
try{
 if(fs.existsSync(state)){
  const s=JSON.parse(fs.readFileSync(state))
  assert(!s.active&&!s.pending&&!s.transition,'Use Memory > Updates for managed releases.')
 }
 if(fs.existsSync(file)){
  const before=verifyDatabase(file)
  const db=new DatabaseSync(file)
  try{
   const version=db.prepare("SELECT value FROM meta WHERE key='version'").get().value
   assert([old,current].includes(version),'Unexpected database version.')
   if(version===current){
    const backup=path.join(path.dirname(file),'before-desktop-rollback-'+randomUUID()+'.sqlite')
    db.prepare('VACUUM INTO ?').run(backup)
    assert.equal(verifyDatabase(backup),before)
    db.exec('BEGIN IMMEDIATE')
    assert.equal(verifyDatabase(file),before)
    assert.equal(db.prepare("UPDATE meta SET value=? WHERE key='version' AND value=?").run(old,current).changes,1)
    // The preview can only select 8B or 14B. Keep the original choice in the safety copy.
    db.exec("UPDATE preferences SET value='8b' WHERE key='graceEngine' AND value IN ('1.7b','4b')")
    db.exec('COMMIT')
    console.log('Verified backup saved at',backup)
   }
  }finally{db.close()}
 }
}finally{guard.close()}
