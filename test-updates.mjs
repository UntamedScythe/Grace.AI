import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {createStore,version} from './storage.mjs'
import {updater,latestTag,compare} from './updates.mjs'
import {locations,verifyDatabase} from './profile.mjs'

const tmp=fs.mkdtempSync(path.resolve('cache','check-updates-'))
const origin=path.join(tmp,'origin'),root=path.join(tmp,'User data'),app=path.resolve('.')
fs.mkdirSync(origin)
const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false','-c','user.name=Grace test','-c','user.email=test@example.invalid','-c','commit.gpgSign=false',...args],{cwd:origin,windowsHide:true,stdio:'pipe'}).toString().trim()
git('init','-q')
const next='1.2.3'
for(const f of fs.readdirSync(app).filter(x=>/\.(js|css|mjs|html|md|cmd|ps1)$/.test(x))){
 let text=fs.readFileSync(f,'utf8')
 if(f==='index.html'||f==='storage.mjs')text=text.replace(version,next)
 if(f==='CHANGELOG.md')text='## '+next+'\n\nTest changes\n\n'+text
 fs.writeFileSync(path.join(origin,f),text)
}
git('add','.')
git('commit','-qm','Simulated release')
git('tag','-a','v'+next,'-m','test release')
const dir=locations(root).data
const db=createStore(dir)
db.dispatch({action:'boot',legacy:{'grace.profile':'"Example preferences"'}})
db.close()
const file=path.join(dir,'Grace.sqlite'),before=verifyDatabase(file)
const m=updater(root,app,version,origin)
assert(compare('1.1.3','1.1.2.7')>0&&compare('1.1.4','1.1.3')>0)
assert(compare('1.1.2.7','1.1.2.6')>0&&compare('1.1.3','1.1.2.7')>0)
assert(compare('1.1.2.6','1.1.2.5')>0&&compare('1.1.3','1.1.2.6')>0)
assert(compare('0.10.0','0.9.9.2')>0);assert(compare('1.1.2.5','1.1.2')>0&&compare('1.1.3','1.1.2.5')>0&&compare('1.1.2','1.1.2.5')<0&&compare('1.1.2.5','1.1.2.5')===0)
assert(!latestTag('f'.repeat(40)+'\trefs/tags/v9.0.0-beta',version))
const preview=await m.check()
assert.equal(preview.commit,git('rev-parse','HEAD'))
assert(preview.notes.includes('Test changes'))
assert.throws(()=>m.request('install','wrong'))
m.request('install',preview.hash)
m.request('cancel')
assert.equal(m.begin().changed,false)
m.request('install',preview.hash)
const code=path.join(root,'Updates',preview.hash,'server.mjs')
const good=fs.readFileSync(code)
fs.appendFileSync(code,'corrupt')
assert.throws(()=>m.begin(),/changed/)
assert.equal(verifyDatabase(file),before)
fs.writeFileSync(code,good)
assert(m.begin().changed)
assert.throws(()=>m.finish(),/did not finish/)
m.recover('Failed migration')
assert.equal(verifyDatabase(file),before)
m.request('install',preview.hash)
assert(m.begin().changed)
const raw=new DatabaseSync(file)
raw.prepare("UPDATE meta SET value=? WHERE key='version'").run(next)
raw.prepare("UPDATE preferences SET value=? WHERE key='grace.profile'").run('"Example change"')
raw.close()
const after=verifyDatabase(file)
m.finish()
assert.equal(m.status().active,next)
assert.equal(m.status().previous,version)
m.request('rollback',m.status().previousHash)
assert(m.begin().changed)
assert.equal(verifyDatabase(file),before)
m.finish()
assert.equal(m.status().active,version)
m.request('rollback',m.status().previousHash)
assert(m.begin().changed)
assert.equal(verifyDatabase(file),after)
assert.equal(m.begin().changed,false)
assert.equal(verifyDatabase(file),before)
console.log('Local Git simulation, annotated tag, preview, approval, cancellation, tamper rejection, failed migration, rollback and interrupted restart passed')
