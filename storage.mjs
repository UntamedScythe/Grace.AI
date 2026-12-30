import {profile,dataDir,cacheDir} from './locations.mjs'
import {markInitialized} from './profile.mjs'
import {validPrediction} from './forecast.mjs'
import {newPaper,validatePaper} from './paper.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {clean,calculate} from './portfolio.mjs'

export const version='1.1.2.5'
const iso=()=>new Date().toISOString()
const stamp=()=>iso().replaceAll(':','-')+'-'+randomUUID().slice(0,6)
const text=v=>typeof v==='string'
const object=v=>v&&typeof v==='object'&&!Array.isArray(v)
function check(ok,why='Invalid Grace data'){if(!ok)throw Error(why)}
const ticker=/^[A-Z0-9-]{0,16}$/
const keyPattern=/^(alerts|watchlists|tickers|active|limits|research|graceEngine|graceDepth|gracePanel|graceWidth|grace\.(?:optionBook|podFeeds|podAuto|videoAuto|videoFeed|videoNotes|patternPrefs|charts|voice|recent|profile|log|(?:note|marks|decisions|thesis|peers|dcf)\.[A-Z0-9-]{0,16}))$/
function validateKey(k,v){
 check(keyPattern.test(k)&&text(v),'Invalid setting '+k)
 if(k==='alerts'){
  const a=JSON.parse(v)
  check(object(a)&&object(a.settings)&&Array.isArray(a.items)&&Array.isArray(a.rules))
  check([5,15,30,60].includes(a.settings.interval)&&a.rules.length<=100&&a.items.length<=300)
  for(const key of ['morning','quietFrom','quietTo'])check(/^([01]\d|2[0-3]):[0-5]\d$/.test(a.settings[key]))
  for(const key of ['filings','desktop','volume','earnings','portfolio','moves','discover','deals','headlines'])check(typeof a.settings[key]==='boolean')
  for(const key of ['vol','lead','weight','loss','move'])check(Number.isFinite(a.settings[key]))
  if(a.last)check(Array.isArray(a.last.gaps)&&Array.isArray(a.last.errors))
  if(a.brief)check(Array.isArray(a.brief.focus))
  if(a.archive){
   check(Array.isArray(a.archive)&&a.archive.length<=1800&&a.archive.every(i=>object(i)&&ticker.test(i.t)&&text(i.date)&&text(i.title)&&text(i.source)&&(!i.url||text(i.url)&&i.url.startsWith('https://'))))
  }
  if(a.reviewBars)check(Array.isArray(a.reviewBars)&&a.reviewBars.every(r=>object(r)&&ticker.test(r.t)&&Array.isArray(r.bars)&&r.bars.length<=34&&r.bars.every(b=>text(b.date)&&Number.isFinite(b.c))))
  const report=a.brief?.report
  if(report){
   const symbol=r=>object(r)&&!!r.t&&ticker.test(r.t)
   check(Array.isArray(report.rows)&&Array.isArray(report.errors)&&Array.isArray(report.outside)&&report.outside.every(symbol))
   check(report.rows.every(r=>symbol(r)&&Array.isArray(r.stories)&&r.stories.every(n=>object(n)&&text(n.title)&&/^https:\/\//i.test(n.url))&&Array.isArray(r.technical)&&r.technical.every(e=>object(e)&&text(e.text))))
  }
  check(a.rules.every(r=>object(r)&&ticker.test(r.ticker)&&text(r.id)&&Number.isFinite(r.level)))
  check(a.items.every(i=>object(i)&&text(i.text)&&text(i.at)&&ticker.test(i.ticker)&&(!i.url||/^https:\/\//i.test(i.url))))
  if(a.brief)check(Array.isArray(a.brief.lines)&&a.brief.lines.every(l=>Array.isArray(l)&&l.every(text)))
 }
 if(k==='active')check(/^\d+$/.test(v))
 if(k==='graceWidth')check(Number.isFinite(+v))
 if(k==='gracePanel')check(['Chat','News','Research'].includes(v))
 if(k==='graceDepth')check(['quick','analyst','deep'].includes(v))
 if(k==='graceEngine')check(['1.7b','4b','8b','14b'].includes(v))
 if(k==='research')check(['yes','no'].includes(v))
 if(k==='tickers')check(/^[a-zA-Z0-9 ,\-]*$/.test(v))
 if(k==='watchlists'||k==='limits'||k.startsWith('grace.')){
  const data=JSON.parse(v)
  if(k==='watchlists')check(Array.isArray(data)&&data.length&&data.every(r=>Array.isArray(r)&&text(r[0])&&text(r[1])&&/^[A-Z0-9 ,\-]*$/i.test(r[1])))
  else if(k.startsWith('grace.thesis.'))check(object(data)&&typeof data.on==='boolean'&&[data.support,data.challenge].every(v=>text(v)&&v.length<=240))
  else if(k==='grace.podFeeds'){
   const https=v=>text(v)&&v.startsWith('https://')
   check(Array.isArray(data)&&data.length<=25&&data.every(r=>object(r)&&https(r.url)&&text(r.title)&&text(r.at)&&Array.isArray(r.items)&&r.items.length<=25&&r.items.every(i=>object(i)&&text(i.title)&&text(i.date)&&text(i.description)&&(!i.url||https(i.url))&&(!i.transcript||https(i.transcript)))))
  }
  else if(k==='grace.podAuto')check(typeof data==='boolean')
  else if(k==='grace.videoAuto')check(typeof data==='boolean')
  else if(k==='grace.videoFeed')check(Array.isArray(data)&&data.length<=100&&data.every(r=>object(r)&&ticker.test(r.ticker)&&text(r.at)&&text(r.query)&&Array.isArray(r.items)&&r.items.every(i=>object(i)&&text(i.title)&&text(i.date)&&text(i.url)&&i.url.startsWith('https://news.google.com/rss/articles/'))))
  else if(k==='grace.videoNotes')check(Array.isArray(data)&&data.length<=100&&data.every(r=>object(r)&&ticker.test(r.ticker)&&text(r.title)&&text(r.id)&&text(r.at)&&text(r.url)&&(!r.review||object(r.review)&&text(r.review.publisher)&&text(r.review.role)&&Array.isArray(r.review.flags)&&r.review.flags.every(text)&&Array.isArray(r.review.comparisons)&&r.review.comparisons.length<=8&&r.review.comparisons.every(c=>object(c)&&[c.claim,c.result,c.link].every(text)))&&Array.isArray(r.findings)&&r.findings.length<=60&&r.findings.every(f=>object(f)&&[f.claim,f.importance,f.check,f.excerpt].every(text))))
  else if(k==='grace.optionBook'){
   check(object(data)&&/^[A-Z]{1,6}$/.test(data.ticker)&&Number.isFinite(data.spot)&&data.spot>0&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.time))
   check(Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=500&&data.rows.every(r=>object(r)&&['Call','Put'].includes(r.type)&&/^\d{4}-\d{2}-\d{2}$/.test(r.expiration)&&[r.bid,r.ask,r.strike].every(Number.isFinite)&&r.bid>=0&&r.ask>0&&r.ask>=r.bid&&r.strike>0&&[r.iv,r.volume,r.oi].every(n=>n==null||Number.isFinite(n)&&n>=0)))
  }
  else if(k.startsWith('grace.dcf.')){
   const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
   check(object(data)&&Object.keys(data).length===7&&[5,10].includes(data.years)&&between(data.rate,1,50)&&between(data.terminal,-5,6)&&data.rate>data.terminal&&between(data.buffer,0,90)&&between(data.bear,-80,100)&&between(data.base,data.bear,100)&&between(data.bull,data.base,100))
  }
  else if(k.startsWith('grace.peers.'))check(Array.isArray(data)&&data.length<=6&&data.every(t=>text(t)&&ticker.test(t)))
  else if(k==='grace.patternPrefs')check(object(data)&&Object.entries(data).every(([key,v])=>{
   if(key==='days')return Number.isInteger(v)&&(v===0||v>=3&&v<=3650)
   if(key==='opacity')return Number.isInteger(v)&&v>=30&&v<=100
   if(key==='levelStyle')return object(v)&&Object.entries(v).every(([r,o])=>/^[0-9]+(?:\.[0-9]+)?$/.test(r)&&object(o)&&/^#[a-f0-9]{6}$/i.test(o.color)&&typeof o.show==='boolean'&&[1,1.5,2,2.5,3].includes(o.width))
   return typeof v==='boolean'
  }))
  else if(k==='grace.charts')check(object(data)&&(data.tools===undefined||object(data.tools))&&Array.isArray(data.layouts)&&data.layouts.every(l=>object(l)&&text(l.name)&&Array.isArray(l.keys)&&l.keys.every(text)&&['fourHour','day','week','month'].includes(l.frame)&&Number.isFinite(l.span)&&l.span>0&&Array.isArray(l.peers)&&[0,1,3].includes(l.peers.length)&&l.peers.every(t=>text(t)&&ticker.test(t))))
  else if(k==='grace.voice')check(object(data)&&(data.auto===undefined||typeof data.auto==='boolean')&&[0,1,2,5].includes(data.sid)&&[.9,1,1.1].includes(data.speed)&&['brief','full','silent'].includes(data.mode))
  else if(k==='limits')check(object(data)&&['growth','cagr','eps','margin','net','fcf'].every(name=>Number.isFinite(data[name])))
  else if(k==='grace.profile'||k.startsWith('grace.note.'))check(text(data))
  else{
   check(Array.isArray(data)&&data.every(object))
   if(k==='grace.recent')check(data.length<=40&&data.every(i=>text(i.ticker)&&ticker.test(i.ticker)&&text(i.time)))
   if(k==='grace.log')check(data.every(i=>ticker.test(i.ticker)&&text(i.text)&&text(i.date)))
   if(k.startsWith('grace.decisions.'))check(data.every(i=>validPrediction(i)&&text(i.date)&&Number.isFinite(i.price)&&text(i.note)&&(i.created===undefined||text(i.created))&&(i.due===undefined||text(i.due))&&(i.result===undefined||(object(i.result)&&text(i.result.date)&&Number.isFinite(i.result.change)&&Number.isFinite(i.result.price)&&text(i.result.verdict)))))
   if(k.startsWith('grace.marks.')){
    const point=p=>object(p)&&Number.isFinite(p.p)&&(p.date===undefined||text(p.date))
    check(data.every(d=>text(d.type)&&point(d.a)&&point(d.b)&&(!d.points||Array.isArray(d.points)&&d.points.every(point))&&(d.type!=='Freehand'||Array.isArray(d.points))))
   }
  }
 }
}
function validateBook(book){
 check(object(book)&&Number.isSafeInteger(book.revision)&&Array.isArray(book.entries))
 const ids=new Set()
 for(const e of book.entries){clean(e);check(text(e.id)&&!ids.has(e.id));ids.add(e.id)}
 calculate(book.entries,{})
}
function validate(snapshot){
 check(snapshot?.format==='grace-1'&&object(snapshot.settings)&&Array.isArray(snapshot.chats),'Unsupported Grace backup')
 for(const [key,v] of Object.entries(snapshot.settings))validateKey(key,v)
 validateBook(snapshot.book)
 if(snapshot.paper!==undefined)validatePaper(snapshot.paper)
 const ids=new Set()
 for(const c of snapshot.chats){
  check(text(c.id)&&!ids.has(c.id)&&text(c.title)&&text(c.updated)&&Array.isArray(c.messages))
  ids.add(c.id)
  for(const m of c.messages)check(['user','assistant'].includes(m.role)&&text(m.content)&&text(m.topic)&&ticker.test(m.topic)&&text(m.time))
 }
}
export function createStore(root){
 const dir=path.join(root,'backups')
 fs.mkdirSync(dir,{recursive:true})
 const file=path.join(root,'Grace.sqlite'),db=new DatabaseSync(file)
 const run=(q,...p)=>db.prepare(q).run(...p)
 const all=(q,...p)=>db.prepare(q).all(...p)
 const one=(q,...p)=>db.prepare(q).get(...p)
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 const exists=one("SELECT name FROM sqlite_master WHERE type='table' AND name='meta'")
 const get=k=>one('SELECT value FROM meta WHERE key=?',k)?.value
 const set=(k,v)=>run('INSERT OR REPLACE INTO meta VALUES(?,?)',k,v)
 if(exists&&get('version')!==version){
  check(get('version')?.localeCompare(version,'en',{numeric:true})<=0,'Database was created by a newer Grace release.')
  db.prepare('VACUUM INTO ?').run(path.join(dir,'before-update-'+stamp()+'.sqlite'))
 }
 db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY,title TEXT NOT NULL,updated TEXT NOT NULL,pinned INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS messages(seq INTEGER PRIMARY KEY,chat TEXT REFERENCES chats(id) ON DELETE CASCADE,role TEXT,topic TEXT,content TEXT,time TEXT);
 CREATE INDEX IF NOT EXISTS chat_order ON messages(chat,seq);`)
 const ledger=()=>JSON.parse(get('ledger'))
 const saveBook=book=>set('ledger',JSON.stringify(book))
 if(!get('ledger')){
  const original=path.join(root,'ledger.json')
  const book=fs.existsSync(original)?JSON.parse(fs.readFileSync(original,'utf8').replace(/^\uFEFF/,'')):{revision:0,entries:[]}
  validateBook(book);saveBook(book)
 }
 const paper=()=>JSON.parse(get('paper'))
 const savePaper=s=>set('paper',JSON.stringify(s))
 if(!get('paper'))savePaper(newPaper())
 set('version',version)
 if(!get('epoch'))set('epoch',randomUUID())
 const settings=()=>Object.fromEntries(all('SELECT * FROM preferences').map(r=>[r.key,r.value]))
 const list=(q='')=>all(`SELECT c.*,count(m.seq) AS size FROM chats c LEFT JOIN messages m ON m.chat=c.id
 GROUP BY c.id HAVING instr(lower(c.title),lower(?)) OR max(instr(lower(m.content||' '||m.topic),lower(?))) ORDER BY pinned DESC,updated DESC`,q,q)
 function open(id){
  const info=one('SELECT * FROM chats WHERE id=?',id)
  check(info,'Conversation unavailable. Refresh history.')
  return {...info,messages:all('SELECT role,topic,content,time FROM messages WHERE chat=? ORDER BY seq',id)}
 }
 function exportData(){return {format:'grace-1',version,created:iso(),settings:settings(),book:ledger(),paper:paper(),chats:list().map(c=>open(c.id))}}
 function backup(label){
  const name=label+'-'+stamp()+'.json',target=path.join(dir,name)
  const data=exportData()
  validate(data)
  fs.writeFileSync(target+'.tmp',JSON.stringify(data))
  fs.renameSync(target+'.tmp',target)
  return name
 }
 function periodic(){
  if(!get('initialized'))return
  const now=new Date(),day=now.toISOString().slice(0,10)
  if(get('daily')!==day){backup('daily');set('daily',day)}
  now.setUTCDate(now.getUTCDate()-((now.getUTCDay()+6)%7))
  const monday=now.toISOString().slice(0,10)
  if(get('weekly')!==monday){backup('weekly');set('weekly',monday)}
 }
 const backups=()=>fs.readdirSync(dir).filter(n=>/^[\w.-]+\.json$/.test(n)).map(name=>({name,modified:fs.statSync(path.join(dir,name)).mtimeMs})).sort((a,b)=>b.modified-a.modified)
 const write=(k,v)=>run('INSERT OR REPLACE INTO preferences VALUES(?,?)',k,v)
 const insert=c=>run('INSERT INTO chats VALUES(?,?,?,?)',c.id,c.title,c.updated,c.pinned?1:0)
 const msg=(id,m)=>run('INSERT INTO messages(chat,role,topic,content,time) VALUES(?,?,?,?,?)',id,m.role,m.topic,m.content,m.time)
 function restore(data){
  validate(data)
  backup('before-restore')
  const revision=ledger().revision+1
  transaction(()=>{
   db.exec('DELETE FROM preferences;DELETE FROM chats')
   for(const [k,v] of Object.entries(data.settings))write(k,v)
   saveBook({...data.book,revision})
   savePaper(data.paper||newPaper())
   for(const c of data.chats){insert(c);for(const m of c.messages)msg(c.id,m)}
   set('epoch',randomUUID());set('initialized','1')
  })
  return {ok:true}
 }
 function guard(epoch){check(epoch===get('epoch'),'Data was restored. Reload this tab before saving.')}
 function dispatch({action,epoch,legacy={},patch=[],id,query='',title,content,topic='',name,snapshot,pinned}){
  if(action==='boot'){
   if(!get('initialized')){
    transaction(()=>{
     for(const [k,v] of Object.entries(legacy)){validateKey(k,v);write(k,v)}
     set('initialized','1')
    })
    backup('migration')
   }
   periodic()
   return {epoch:get('epoch'),settings:settings(),topics:all("SELECT topic FROM messages WHERE topic != '' GROUP BY topic ORDER BY max(seq) DESC LIMIT 12").map(r=>r.topic),threads:list(),count:ledger().entries.length,backups:backups()}
  }
  guard(epoch);periodic()
  if(action==='visit'||action==='clearVisits')return transaction(()=>{
   const key='grace.recent'
   const recent=JSON.parse(one('SELECT value FROM preferences WHERE key=?',key)?.value||'[]')
   check(action==='clearVisits'||(text(topic)&&topic&&ticker.test(topic)))
   const next=action==='clearVisits'?[]:[{ticker:topic,time:iso()},...recent.filter(r=>r.ticker!==topic)].slice(0,40)
   write(key,JSON.stringify(next))
   return next
  })
  if(action==='alertState')return {value:one("SELECT value FROM preferences WHERE key='alerts'")?.value??null}
  if(action==='sync')return transaction(()=>{
   for(const {key,before,value} of patch){
    const current=one('SELECT value FROM preferences WHERE key=?',key)?.value??null
    if(value===current)continue
    check(before===current,'Another tab changed '+key+'. Reload before saving.')
    if(value===null){check(key==='limits'||/^grace\.dcf\.[A-Z][A-Z0-9-]{0,12}$/.test(key));run('DELETE FROM preferences WHERE key=?',key)}
    else {validateKey(key,value);write(key,value)}
   }
   return {ok:true}
  })
  if(action==='maintenance')return {backups:backups()}
  if(action==='list')return list(query)
  if(action==='open')return open(id)
  if(action==='rename'){check(text(title)&&title.trim());run('UPDATE chats SET title=? WHERE id=?',title.trim().slice(0,120),id);return open(id)}
  if(action==='pin'){run('UPDATE chats SET pinned=? WHERE id=?',pinned?1:0,id);return open(id)}
  if(action==='delete'){run('DELETE FROM chats WHERE id=?',id);return {ok:true}}
  if(action==='append'||action==='importChat'){
   check(text(content)&&content.trim()&&content.length<=200000&&text(topic)&&ticker.test(topic))
   const time=iso()
   if(id)check(one('SELECT id FROM chats WHERE id=?',id),'Conversation no longer exists.')
   const chat=id||randomUUID()
   transaction(()=>{
    if(!id)insert({id:chat,title:(title||((topic?topic+' · ':'')+content.trim())).replace(/\s+/g,' ').slice(0,80),updated:time})
    msg(chat,{time,content,topic,role:'user'})
    run('UPDATE chats SET updated=? WHERE id=?',time,chat)
   })
   return {id:chat,time}
  }
  if(action==='backup')return {name:backup('manual'),backups:backups()}
  if(action==='export')return exportData()
  if(action==='restore'){
   if(name){check(backups().some(b=>b.name===name));return restore(JSON.parse(fs.readFileSync(path.join(dir,name),'utf8')))}
   return restore(snapshot)
  }
  throw Error('Unknown storage operation')
 }
 function reply(epoch,chat,topic,answer){
  guard(epoch);check(text(answer)&&ticker.test(topic))
  transaction(()=>{const time=iso();msg(chat,{role:'assistant',topic,content:answer,time});run('UPDATE chats SET updated=? WHERE id=?',time,chat)})
 }
 periodic()
 return {dispatch,paper,savePaper,ledger,saveBook,guard,reply,periodic,close:()=>db.close()}
}
let active
export function storage(){
 const test=process.argv[3]==='test'||process.env.GRACE_LIFECYCLE_TEST==='1'
 if(!active){
  active=createStore(test?cacheDir+'store-test-'+process.pid:dataDir)
  if(profile)markInitialized(profile)
 }
 return active
}
