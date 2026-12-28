import fs from 'node:fs'
import path from 'node:path'
import {execFile,execFileSync} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash,randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {locations,verifyDatabase} from './profile.mjs'

const remote='https://github.com/UntamedScythe/Grace.AI.git'
const invoke=promisify(execFile)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const versionPattern=/^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2,3}$/
const allowed=/^(?:[a-zA-Z0-9][a-zA-Z0-9 ._-]*\.(?:js|mjs|css|html|ps1|cmd|md)|\.gitignore|\.gitattributes)$/
function requireOK(ok,message){if(!ok)throw Error(message)}
export function compare(a,b){
 requireOK(versionPattern.test(a)&&versionPattern.test(b),'Invalid release version')
 const x=a.split('.'),y=b.split('.')
 for(let i=0;i<4;i++){
  const diff=Number(x[i]||0)-Number(y[i]||0)
  if(diff)return diff
 }
 return 0
}
export function latestTag(list,version){
 const tags=new Map()
 for(const line of list.split(/\r?\n/)){
  const m=line.match(/^([a-f0-9]{40})\s+refs\/tags\/v([0-9.]+)(\^\{\})?$/)
  if(!m||!versionPattern.test(m[2])||compare(m[2],version)<=0)continue
  if(!tags.has(m[2])||m[3])tags.set(m[2],m[1])
 }
 const next=[...tags.keys()].sort(compare).at(-1)
 return next?{version:next,commit:tags.get(next)}:null
}
async function git(args,cwd){
 try{
  return (await invoke('git',args,{cwd,windowsHide:true,timeout:45000,maxBuffer:2e6,
   env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never'}})).stdout
 }catch{throw Error('GitHub check failed. Check Git, your GitHub sign-in and repository access.')}
}
function digest(files,version){
 for(const name of ['server.mjs','storage.mjs','index.html','desk.css','profile.mjs','updates.mjs','history.js','CHANGELOG.md']){
  requireOK(files.has(name),'Incomplete package · '+name)
 }
 const html=files.get('index.html').toString()
 requireOK(html.includes('<small>'+version+'</small>')&&files.get('storage.mjs').toString().includes("const version='"+version+"'"),'Release and database versions disagree.')
 for(const [,name] of html.matchAll(/<script src="\/([^"]+)"/g))requireOK(files.has(name),'Missing script '+name)
 const hash=createHash('sha256')
 for(const name of [...files.keys()].sort())hash.update(name+'\0'+sha(files.get(name))+'\n')
 return hash.digest('hex')
}
function readPackage(folder,version){
 const files=new Map()
 for(const f of fs.readdirSync(folder,{withFileTypes:true})){
  if(!allowed.test(f.name))continue
  requireOK(f.isFile(),'Unexpected link in application directory')
  files.set(f.name,fs.readFileSync(path.join(folder,f.name)))
 }
 return {files,hash:digest(files,version)}
}
function fromGit(dir,candidate){
 const run=(args,input)=>execFileSync('git',args,{cwd:dir,windowsHide:true,timeout:15000,input,maxBuffer:24*1024*1024})
 const commit=run(['rev-parse','FETCH_HEAD^{commit}']).toString().trim()
 requireOK(commit===candidate.commit,'Tag changed. Check again.')
 const rows=run(['ls-tree','-z',commit]).toString().split('\0').filter(Boolean)
 requireOK(rows.length>0&&rows.length<=512,'Unexpected package size')
 const names=new Set()
 const entries=rows.map(row=>{
  const m=row.match(/^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/)
  requireOK(m&&allowed.test(m[2])&&!names.has(m[2].toLowerCase()),'Unexpected package entry')
  names.add(m[2].toLowerCase())
  return {id:m[1],name:m[2]}
 })
 const result=run(['cat-file','--batch'],entries.map(x=>x.id+'\n').join(''))
 const files=new Map()
 let offset=0
 for(const {id,name} of entries){
  const end=result.indexOf(10,offset)
  const [oid,type,size]=result.subarray(offset,end).toString().split(' ')
  requireOK(end>=offset&&oid===id&&type==='blob'&&Number.isSafeInteger(+size)&&+size>=0,'Invalid Git object')
  const data=result.subarray(end+1,end+1+Number(size))
  requireOK(data.length===+size&&createHash('sha1').update('blob '+size+'\0').update(data).digest('hex')===id,'Git object mismatch')
  files.set(name,data);offset=end+2+Number(size)
 }
 return {files,hash:digest(files,candidate.version)}
}
function atomic(file,data){
 const tmp=file+'.'+randomUUID()+'.tmp'
 fs.writeFileSync(tmp,data,{flag:'wx'})
 fs.renameSync(tmp,file)
}
function snapshot(src,dst){
 const previous=verifyDatabase(src)
 const db=new DatabaseSync(src,{readOnly:true})
 try{db.prepare('VACUUM INTO ?').run(dst)}finally{db.close()}
 requireOK(verifyDatabase(dst)===previous,'Database snapshot mismatch')
 return previous
}
function dbVersion(file){
 const db=new DatabaseSync(file,{readOnly:true})
 try{return db.prepare("SELECT value FROM meta WHERE key='version'").get().value}finally{db.close()}
}
export function updater(root,app,version,repository=remote){
 const dir=path.join(root,'Updates'),file=path.join(dir,'state.json'),database=path.join(locations(root).data,'Grace.sqlite')
 const load=()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{}
 function save(state){
  fs.mkdirSync(dir,{recursive:true})
  atomic(file,JSON.stringify(state,null,2))
 }
 function codePath(item){
  requireOK(/^[a-f0-9]{64}$/.test(item.hash),'Invalid package identifier')
  const folder=path.join(dir,item.hash)
  requireOK(readPackage(folder,item.version).hash===item.hash,'The saved application has changed. Activation stopped.')
  return folder
 }
 function store(pkg,v){
  const item={version:v,hash:pkg.hash},folder=path.join(dir,pkg.hash)
  if(!fs.existsSync(folder)){
   const stage=path.join(dir,'stage-'+randomUUID())
   fs.mkdirSync(stage,{recursive:true})
   for(const [name,data] of pkg.files)fs.writeFileSync(path.join(stage,name),data,{flag:'wx'})
   fs.renameSync(stage,folder)
  }
  codePath(item)
  return item
 }
 let offer=null,checking=false
 async function check(){
  requireOK(!checking,'Already checking GitHub.')
  checking=true;offer=null
  try{
   const candidate=latestTag(await git(['ls-remote','--tags',repository,'refs/tags/v*'],app),version)
   if(!candidate)return null
   const repo=path.join(dir,'objects.git')
   fs.mkdirSync(repo,{recursive:true})
   if(!fs.existsSync(path.join(repo,'HEAD')))await git(['init','--bare'],repo)
   await git(['-c','fetch.fsckObjects=true','fetch','--depth=1','--no-tags',repository,'refs/tags/v'+candidate.version],repo)
   const pkg=fromGit(repo,candidate)
   const notes=pkg.files.get('CHANGELOG.md').toString().split(/^## /m).find(x=>x.split(/\r?\n/)[0].trim()===candidate.version)
   requireOK(notes,'Release notes missing for this tag.')
   offer={...candidate,hash:pkg.hash,notes:notes.slice(0,5000)}
   return offer
  }finally{checking=false}
 }
 function request(action,hash){
  const s=load()
  requireOK(!s.transition,'Startup in progress')
  if(action==='cancel'){delete s.pending;s.message='Pending change cancelled. Check GitHub again before reinstalling.';save(s);return}
  requireOK(!s.pending,'Cancel the existing request first.')
  if(action==='install'){
   requireOK(offer&&hash===offer.hash,'Check for updates again.')
   const pkg=fromGit(path.join(dir,'objects.git'),offer)
   requireOK(pkg.hash===offer.hash,'Package changed after preview.')
   s.pending={...store(pkg,offer.version),commit:offer.commit}
  }else if(action==='rollback'){
   requireOK(s.previous&&s.previous.hash===hash,'No matching rollback available.')
   s.pending={...s.previous,restore:true}
  }else throw Error('Invalid update action')
  save(s)
 }
 function restore(item){
  requireOK(/^[a-f0-9-]{36}\.sqlite$/.test(item.backup),'Invalid snapshot reference')
  const backup=path.join(dir,item.backup)
  requireOK(verifyDatabase(backup)===item.databaseHash&&dbVersion(backup)===item.version,'Rollback database mismatch')
  requireOK(!['-wal','-journal','-shm'].some(x=>fs.existsSync(database+x)),'Database still in use. Close Grace and retry.')
  atomic(database,fs.readFileSync(backup))
 }
 function recover(reason){
  const s=load()
  if(!s.transition)return
  const previous=s.transition.previous
  codePath(previous)
  restore(previous)
  s.active=previous;delete s.transition;delete s.pending
  s.message=reason
  save(s)
 }
 function begin(){
  let s=load()
  if(s.transition){recover('Recovered the previous version after an interrupted update.');s=load()}
  if(!s.pending)return {folder:s.active?codePath(s.active):app,changed:false}
  const next=s.pending,folder=codePath(next),v=s.active?.version||version
  requireOK(dbVersion(database)===v,'Running code and data versions do not match. Start the matching version first.')
  const previous=s.active||store(readPackage(app,v),v)
  requireOK(s.pending.restore||compare(next.version,v)>0,'Queued version is no longer newer. Cancel it before retrying.')
  codePath(previous)
  const backup=randomUUID()+'.sqlite'
  const databaseHash=snapshot(database,path.join(dir,backup))
  s.transition={previous:{...previous,backup,databaseHash},next}
  save(s)
  try{if(next.restore)restore(next)}catch(e){recover('Rollback failed. Original data restored.');throw e}
  return {folder,changed:true}
 }
 function finish(){
  const s=load()
  if(!s.transition)return
  const {previous,next}=s.transition
  verifyDatabase(database)
  requireOK(dbVersion(database)===next.version,'Database upgrade did not finish.')
  s.active={version:next.version,hash:next.hash}
  s.previous=previous
  s.message='Activated '+next.version+'. Previous version and database saved.'
  delete s.transition;delete s.pending
  save(s)
 }
 function status(){
  const s=load()
  return {version,active:s.active?.version,previous:s.previous?.version,previousHash:s.previous?.hash,pending:s.pending?.version,message:s.message}
 }
 return {check,request,begin,finish,recover,status}
}
