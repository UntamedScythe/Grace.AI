import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,createHash} from 'node:crypto'

export const appRoot=fileURLToPath(new URL('.',import.meta.url))
export function stableRoot(){
 const local=process.env.LOCALAPPDATA
 const home=process.env.GRACE_PROFILE_ROOT||(local&&path.join(local,'Grace','Stable'))
 if(!home||!path.isAbsolute(home))throw Error('Grace needs an absolute Windows profile directory.')
 return path.resolve(home)
}
export function locations(root){
 const finance=path.join(root,'Finance')
 return {root,data:path.join(finance,'Data'),cache:path.join(finance,'Cache'),voice:path.join(root,'Models','Voice'),marker:path.join(root,'profile.json')}
}
function hash(file){
 const digest=createHash('sha256'),buffer=Buffer.allocUnsafe(1024*1024),fd=fs.openSync(file,'r')
 try{
  let n
  while((n=fs.readSync(fd,buffer,0,buffer.length,null)))digest.update(buffer.subarray(0,n))
  return digest.digest('hex')
 }finally{fs.closeSync(fd)}
}
function checkedCopy(src,dst){
 const stat=fs.lstatSync(src)
 if(!stat.isFile())throw Error('Unexpected profile file type: '+path.basename(src))
 fs.copyFileSync(src,dst,fs.constants.COPYFILE_EXCL)
 if(hash(src)!==hash(dst))throw Error('Copy verification failed for '+path.basename(src))
 fs.utimesSync(dst,stat.atime,stat.mtime)
}
function copyTree(src,dst,include=()=>true,recursive=false){
 if(!fs.existsSync(src))return 0
 if(!fs.lstatSync(src).isDirectory())throw Error('Unexpected source directory: '+src)
 fs.mkdirSync(dst,{recursive:true})
 let count=0
 for(const entry of fs.readdirSync(src,{withFileTypes:true})){
  const from=path.join(src,entry.name),to=path.join(dst,entry.name)
  if(recursive&&entry.isDirectory())count+=copyTree(from,to,include,true)
  else if(entry.isFile()&&include(entry.name)){checkedCopy(from,to);count++}
  else if(recursive&&entry.isSymbolicLink())throw Error('Unexpected link in voice installation')
 }
 return count
}
export function verifyDatabase(file){
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get())throw Error('Database integrity check failed')
  const check=createHash('sha256')
  for(const table of ['meta','chats','messages','preferences']){
   for(const row of db.prepare('SELECT * FROM '+table+' ORDER BY rowid').iterate())check.update(JSON.stringify(row))
  }
  if(!db.prepare("SELECT value FROM meta WHERE key='version'").get())throw Error('Missing Grace schema version')
  return check.digest('hex')
 }finally{db.close()}
}
export function prepareProfile(source,target){
 const out=locations(target)
 if(fs.existsSync(target)){
  if(!fs.existsSync(out.marker))throw Error('Existing Grace directory has no profile marker. No files overwritten.')
  const info=JSON.parse(fs.readFileSync(out.marker,'utf8'))
  if(info.layout!==1)throw Error('Unsupported Grace profile layout.')
  if((info.database||info.initialized)&&!fs.existsSync(path.join(out.data,'Grace.sqlite')))throw Error('Grace.sqlite is missing. Restore the profile before starting.')
  if(info.database||info.initialized)verifyDatabase(path.join(out.data,'Grace.sqlite'))
  for(const folder of [out.cache,out.voice])fs.mkdirSync(folder,{recursive:true})
  return out
 }
 const staging=target+'.staging-'+randomUUID(),stage=locations(staging)
 const old=path.join(source,'private'),cache=path.join(source,'cache')
 const src=path.join(old,'Grace.sqlite'),dest=path.join(stage.data,'Grace.sqlite')
 const info={layout:1,created:new Date().toISOString(),database:fs.existsSync(src)}
 if(!info.database&&fs.existsSync(path.join(old,'backups'))&&fs.readdirSync(path.join(old,'backups')).length)throw Error('Legacy backups found without Grace.sqlite. Check the original profile first.')
 for(const dir of [stage.data,stage.cache,stage.voice])fs.mkdirSync(dir,{recursive:true})
 if(info.database){
  const before=verifyDatabase(src)
  const original=new DatabaseSync(src,{readOnly:true})
  try{original.prepare('VACUUM INTO ?').run(dest)}finally{original.close()}
  if(verifyDatabase(dest)!==before)throw Error('Database copy mismatch. The original profile is unchanged.')
 }else if(fs.existsSync(path.join(old,'ledger.json')))checkedCopy(path.join(old,'ledger.json'),path.join(stage.data,'ledger.json'))
 info.backups=copyTree(path.join(old,'backups'),path.join(stage.data,'backups'),n=>/\.(sqlite|json)$/i.test(n))
 info.cached=copyTree(cache,stage.cache,n=>/\.json$/i.test(n)&&!/^ledger-test-/i.test(n))
 const contact=path.join(cache,'sec-contact.txt')
 if(fs.existsSync(contact))checkedCopy(contact,path.join(stage.data,'sec-contact.txt'))
 info.voiceFiles=copyTree(path.join(cache,'voice'),stage.voice,()=>true,true)
 if(info.database&&verifyDatabase(src)!==verifyDatabase(dest))throw Error('Source changed during migration. Close the old dashboard and retry.')
 fs.writeFileSync(stage.marker,JSON.stringify(info,null,2),{flag:'wx'})
 fs.renameSync(staging,target)
 return out
}
export function markInitialized(p){
 const info=JSON.parse(fs.readFileSync(p.marker,'utf8'))
 if(info.initialized)return
 verifyDatabase(path.join(p.data,'Grace.sqlite'))
 fs.writeFileSync(p.marker+'.tmp',JSON.stringify({...info,initialized:true},null,2))
 fs.renameSync(p.marker+'.tmp',p.marker)
}
