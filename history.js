let vaultEpoch='',currentThread=null,chatBusy=false,searchVersion=0
let pendingWrite=null,writeTimer,writeFailed=false
const initialPrefs={},confirmed={}
const prefs=new Proxy(initialPrefs,{
 get(target,key){
  if(key==='getItem')return k=>target[k]??null
  if(key==='setItem')return (k,v)=>{prefs[k]=v}
  if(key==='removeItem')return k=>{delete target[k];queueWrite()}
  return target[key]
 },
 set(target,key,value){
  if(target[key]!==String(value)){target[key]=String(value);queueWrite()}
  return true
 }
})
const vault=(action,data={})=>api({kind:'storage',action,...data})
function pendingChanges(){
 return [...new Set([...Object.keys(confirmed),...Object.keys(initialPrefs)])].filter(k=>initialPrefs[k]!==confirmed[k]).map(key=>({key,value:initialPrefs[key]??null,before:confirmed[key]??null}))
}
function saveStatus(text,err=false){
 $('syncStatus').textContent=text
 $('syncStatus').style.color=err?'#ffad93':'#6de4ba'
 $('dbError').hidden=!err
 $('dbError').textContent=err?text:''
}
function queueWrite(){
 clearTimeout(writeTimer)
 saveStatus('Saving changes…')
 writeTimer=setTimeout(()=>flushPrefs().catch(()=>{}),100)
}
async function flushPrefs(){
 clearTimeout(writeTimer)
 if(pendingWrite){await pendingWrite;return flushPrefs()}
 const patch=pendingChanges()
 if(!patch.length)return
 pendingWrite=vault('sync',{patch}).then(()=>{
  for(const {key,value} of patch)if(value===null)delete confirmed[key];else confirmed[key]=value
  writeFailed=false
  saveStatus('SQLite · Saved on this PC')
 }).catch(e=>{writeFailed=true;saveStatus('Unsaved changes · '+e.message,true);throw e}).finally(()=>pendingWrite=null)
 await pendingWrite
 if(pendingChanges().length)return flushPrefs()
}
window.addEventListener('beforeunload',e=>{
 if(writeFailed||pendingChanges().length){flushPrefs().catch(()=>{});e.preventDefault();e.returnValue=true}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushPrefs().catch(()=>{})})
// The untickered note belongs to Memory. Keeping the existing note format
// preserves backup and rollback compatibility. No symbols or model context use it.
function readFlags(){
 try{
  const flags=JSON.parse(savedJSON('note.','[]'))
  return Array.isArray(flags)?flags.filter(r=>r&&[r.topic,r.at,r.excerpt,r.note].every(t=>typeof t==='string')).slice(0,40).map(readCorrection):[]
 }catch{return []}
}
function saveFlags(items,open){storeJSON('note.',JSON.stringify(items));showFlags(open)}
// `source` ties a flag to the question it answers and, for a saved filing, to its exact period.
function flagReply(node,topic,answer,source={}){
 const button=act('Flag for review',()=>{
  const flags=readFlags()
  if(flags.length>=40)return alert('Review saved flags in Memory first.')
  const note=prompt('What should be checked? Saves a local note and the first 400 characters of this reply in Memory.','')
  if(!note?.trim())return
  flags.unshift({topic:String(topic||'Chat'),at:new Date().toISOString(),note:note.trim().slice(0,500),excerpt:answer.slice(0,400),...(source.question&&{question:source.question.slice(0,500)}),...(source.financial&&{financial:source.financial})})
  saveFlags(flags);button.textContent='Flagged in Memory';button.disabled=true
 })
 button.className='flagReply';node.append(button)
}
function showFlags(open=-1){
 const items=readFlags(),root=$('reviewFlags')
 root.replaceChildren(element('summary','Flagged answers · '+items.length),element('p','Local notes for review. These excerpts remain here after chat deletion until you remove them. Grace does not learn from unverified corrections. An approved correction appears as your own note beside similar questions. It never changes Grace’s lessons, rules or model, and it stays on this PC.'))
 items.forEach((r,i)=>{
  const card=element('article')
  card.append(element('small',r.topic+' · '+r.at.slice(0,10)),element('p',r.excerpt),element('strong',r.note),act('Remove flag',()=>{items.splice(i,1);saveFlags(items)}),reviewForm(r,next=>{items[i]=next;saveFlags(items,i)},i===open))
  root.append(card)
 })
}
// Works one flag through its steps. Nothing is sent anywhere, and only a button press here approves it.
function reviewForm(c,save,open){
 const box=element('details'),fields={},say=element('p');say.setAttribute('role','status')
 const field=(key,label,control)=>{const l=element('label',label);l.append(control);fields[key]=control;return l}
 const choice=(options,value,none)=>{const s=element('select');for(const [k,t] of [['',none],...Object.entries(options)]){const o=element('option',t);o.value=k;s.append(o)}s.value=value;return s}
 const area=(value,max,hint)=>{const t=element('textarea');t.rows=2;t.maxLength=max;t.value=value;t.placeholder=hint;return t}
 const values=()=>({kind:fields.kind.value,proposal:fields.proposal.value,source:fields.source.value,evidence:fields.evidence.value,tests:Object.fromEntries(Object.keys(correctionTests).map(k=>[k,fields[k].value]))})
 const decide=decision=>act(decision==='approved'?'Approve':'Reject',()=>{try{save(decideCorrection(editCorrection(c,values()),decision))}catch(e){say.textContent=e.message}})
 box.append(element('summary','Review this correction · '+correctionStage(c)))
 if(c.question)box.append(element('p','Question: '+c.question))
 const period=correctionPeriod(c)
 box.append(element('p',period?'Shown only with replies about '+periodTitle(period)+'.':period===null?'The period of this note cannot be read, so it is not shown with replies. Flag the reply again from Financials.':'No period is saved with this note, so it can appear with any similar question about '+c.topic+'.'))
 box.append(field('kind','What went wrong',choice(correctionKinds,c.kind,'Choose…')),field('proposal','Proposed correction',area(c.proposal,correctionLimits.proposal,'What should the answer have said?')),field('source','Evidence comes from',choice(correctionSources,c.source,'Choose…')),field('evidence','Evidence',area(c.evidence,correctionLimits.evidence,'Name the document, date and figure.')))
 for(const [k,t] of Object.entries(correctionTests))box.append(field(k,t,area(c.tests[k],correctionLimits.test,'What did you try, and what happened?')))
 const row=element('div')
 row.append(act('Save progress',()=>save(editCorrection(c,values()))),decide('approved'),decide('rejected'))
 if(c.question)row.append(act('Draft the question again',()=>{
  if(c.financial&&typeof draftFinancial==='function')draftFinancial(c.financial,c.question.replace(periodTitle(c.financial)+': ',''))
  else{if($('q').value.trim())return say.textContent='Send or clear your draft first.';$('q').value=c.question;panel('Chat');$('q').focus()}
 }))
 if(c.state==='approved')row.append(act(c.enabled?'Turn off':'Turn on',()=>save({...c,enabled:!c.enabled})))
 box.append(row,say);box.open=!!open;return box
}
function displayThread(c){
 currentThread=c?.id||null;historyLog=c?.messages||[];generation++
 $('messages').replaceChildren()
 $('threadName').textContent=c?.title||'New conversation'
 $('chatState').textContent=!c?'':historyLog.some(m=>m.role==='assistant')?'Saved locally · Evidence lists last until a conversation is reopened. Ask again to use current data.':'Saved locally'
 let asked=''
 for(const m of historyLog){
  const item=element('article')
  const title=element('small',(m.role==='user'?'You':'Grace')+(m.topic?' · '+m.topic:'')+' · '+new Date(m.time).toLocaleString())
  const content=element('div')
  if(m.role==='user'){content.textContent=m.content;asked=m.content}
  else {markdown(content,m.content);flagReply(content,m.topic,m.content,{question:asked})}
  item.append(title,content);$('messages').append(item)
 }
 $('messages').scrollTop=$('messages').scrollHeight
 showAlignment()
}
function showError(id,e){$(id).textContent=e.message}
function guarded(id,fn){return async e=>{try{if(chatBusy)throw Error('Wait for the current reply before changing conversations or restoring.');$(id).textContent='';await fn(e)}catch(err){showError(id,err)}}}
function downloadJSON(name,data){
 const link=element('a')
 link.download=name;link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
async function resume(id){
 const c=await vault('open',{id})
 displayThread(c)
 $('historyModal').close()
 panel('Chat')
 const t=c.messages.at(-1)?.topic
 if(t&&t!==selected)choose(t)
}
async function findThreads(){
 const request=++searchVersion
 const threads=await vault('list',{query:$('queryThread').value.trim()})
 if(request!==searchVersion)return
 const box=$('threadList')
 box.replaceChildren()
 if(!threads.length)box.textContent='No conversations found.'
 for(const c of threads){
  const row=element('div'),id=c.id
  const button=(label,fn)=>act(label,guarded('libError',fn))
  const title=button((c.pinned?'★ ':'')+c.title,()=>resume(id))
  title.append(element('small',new Date(c.updated).toLocaleString()+' · '+c.size+(c.size===1?' message':' messages')))
  const tools=element('div')
  tools.append(button(c.pinned?'Unpin':'Pin',async()=>{await vault('pin',{id,pinned:!c.pinned});await findThreads()}),
   button('Rename',async()=>{const title=prompt('Conversation title',c.title)?.trim()
    if(!title)return
    const updated=await vault('rename',{id,title})
    if(id===currentThread)$('threadName').textContent=updated.title
    await findThreads()}),
   button('Export',async()=>downloadJSON('Grace-chat-'+id+'.json',await vault('open',{id}))),
   button('Delete',async()=>{
    if(!confirm('Delete “'+c.title+'” from active history? Existing backups may still contain it.'))return
    await vault('delete',{id});if(id===currentThread)displayThread();await findThreads()}))
  row.append(title,tools);box.append(row)
 }
}
function showBackups(items){
 $('copies').replaceChildren(...items.map(b=>new Option(new Date(b.modified).toLocaleString()+' · '+b.name.split(/-\d{4}-/)[0],b.name)))
 $('restoreCopy').disabled=!items.length
}
async function restore(data){
 if(!confirm('Replace the current conversations, memory, preferences, drawings, portfolio and simulated account with this backup? Older backups restart the simulation at $15,000. Grace will first save a safety copy. Other open tabs must be reloaded.'))return
 await flushPrefs()
 await vault('restore',data)
 location.reload()
}
function initHistory(data){
 initUpdates()
 const showContact=r=>{$('secConfigured').textContent=r.configured?'Configured':'Setup needed'}
 $('secSettings').ontoggle=async()=>{
  if(!$('secSettings').open)return
  try{showContact(await api({kind:'secContact'}))}catch(e){showError('secFeedback',e)}
 }
 $('secSetup').onsubmit=async e=>{
  e.preventDefault()
  try{
   showContact(await api({kind:'secContact',email:$('secEmail').value.trim()}))
   $('secEmail').value='';$('secFeedback').textContent='Saved locally. Future SEC requests will use this address.'
  }catch(err){showError('secFeedback',err)}
 }
 showBackups(data.backups)
 $('profileLocations').ontoggle=async()=>{
  if(!$('profileLocations').open)return
  const box=$('profilePaths')
  box.replaceChildren()
  try{
   const p=await api({kind:'profileLocations'})
   if(p.test){box.textContent='Isolated test session';return}
   for(const [label,dir] of [['Application',p.app],['Finance database, backups and SEC contact',p.data],['Market and research cache',p.cache],['Local speech models',p.voice]]){
    box.append(element('strong',label),element('code',dir))
   }
  }catch(e){box.textContent=e.message}
 }
 $('storageSummary').textContent='Grace.sqlite · Automatic daily and weekly copies while Grace is running. A safety copy is made before database upgrades.'
 $('library').onclick=()=>{$('historyModal').showModal();$('queryThread').value='';$('libError').textContent='';findThreads().catch(e=>showError('libError',e));$('queryThread').focus()}
 $('closeHistory').onclick=()=>$('historyModal').close()
 $('clear').onclick=()=>{if(!chatBusy){$('q').value='';displayThread();$('q').focus()}}
 $('findThread').onsubmit=e=>{e.preventDefault();findThreads().catch(e=>showError('libError',e))}
 $('queryThread').oninput=()=>findThreads().catch(e=>showError('libError',e))
 $('importThread').onclick=guarded('libError',async()=>{
  const content=$('oldText').value.trim()
  if(!content)throw Error('Paste the conversation text first.')
  const r=await vault('importChat',{content,title:'Imported · '+content.slice(0,62)})
  $('oldText').value='';await resume(r.id)
 })
 $('makeCopy').onclick=guarded('backupState',async()=>{
  await flushPrefs()
  const r=await vault('backup')
  showBackups(r.backups);$('backupState').textContent='Saved in the Finance data folder · backups/'+r.name
 })
 $('downloadCopy').onclick=guarded('backupState',async()=>{
  await flushPrefs()
  downloadJSON('Grace-'+new Date().toISOString().slice(0,10)+'.json',await vault('export'))
  $('backupState').textContent='Portable backup prepared. Store it somewhere private.'
 })
 $('restoreCopy').onclick=guarded('backupState',()=>restore({name:$('copies').value}))
 $('loadCopy').onclick=()=>$('importCopy').click()
 $('importCopy').onchange=guarded('backupState',async()=>{
  const file=$('importCopy').files[0];$('importCopy').value=''
  if(!file)return
  const snapshot=JSON.parse(await file.text())
  if(snapshot.format!=='grace-1')throw Error('Select a portable Grace backup.')
  await restore({snapshot})
 })
}
async function startGrace(){
 try{
  const legacy={}
  for(const k of Object.keys(localStorage)){
   if(/^(watchlists|tickers|active|limits|research|graceEngine|gracePanel|graceWidth|grace\.(profile|log|(decisions|marks|note)\.[A-Z0-9-]{0,16}))$/.test(k))legacy[k]=localStorage.getItem(k)
  }
  const data=await vault('boot',{legacy})
  vaultEpoch=data.epoch
  Object.assign(initialPrefs,data.settings);Object.assign(confirmed,data.settings);showFlags()
  lists.push(...(JSON.parse(prefs.watchlists||'null')||[['Starter',prefs.tickers||'AAPL MSFT NVDA GOOGL AMZN META COST AMD']]))
  Object.assign(limits,JSON.parse(prefs.limits||'{}'))
  logGrace=savedJSON('log',[])
  const fresh=!Object.keys(data.settings).length&&!data.count&&!data.threads.length
  if(fresh)prefs.research='no'
  $('online').checked=prefs.research!=='no'
  initCharts();initWorkspace(data);initHistory(data);initAlerts(data);initDisclosures();initWallet();initPaper();initPanel();initChatContext();initGrace();initVoice();initVideos();initPodcasts();initFinancials();initOptions()
  selectList(Math.min(lists.length-1,Number(prefs.active)||0));filters();statusAI()
  saveStatus('SQLite · Saved on this PC')
  initWelcome(fresh)
  await scan()
  const recent=[...data.threads].sort((a,b)=>b.updated.localeCompare(a.updated))[0]
  if(recent&&!chatBusy&&!currentThread){
   const c=await vault('open',{id:recent.id})
   if(!chatBusy&&!currentThread){
    displayThread(c)
    const ticker=c.messages.at(-1)?.topic
    if(ticker&&ticker!==selected&&symbols.includes(ticker))choose(ticker,false)
   }
  }
  $('messages').scrollTop=$('messages').scrollHeight
  setInterval(()=>vault('maintenance').then(r=>showBackups(r.backups)).catch(e=>saveStatus(e.message,true)),3600000)
 }catch(e){saveStatus('Grace could not load your data · '+e.message,true)}
}

function initUpdates(){
 const check=$('updateCheck'),install=$('updateInstall'),rollback=$('updateRollback'),cancel=$('updateCancel')
 const status=$('updateStatus'),notes=$('updateNotes')
 let current,working=false
 async function run(action,hash){
  if(working)return
  working=true
  const controls=[check,install,rollback,cancel]
  for(const b of controls)b.disabled=true
  status.textContent=action==='check'?'Checking GitHub tags and verifying any newer release…':'Checking local update state…'
  notes.textContent='';install.hidden=true
  try{
   if(action&&action!=='check')await flushPrefs()
   const r=await api({kind:'updates',action,hash})
   current=r
   $('updateBadge').textContent=' · '+r.version
   $('updateCurrent').textContent=(r.development?'Development profile':r.active?'Installed release':'Local source')+' · '+r.version
   check.hidden=r.disabled||!!r.pending
   rollback.hidden=!r.previous||!!r.pending
   rollback.textContent='Restore '+r.previous+' and its database'
   cancel.hidden=!r.pending
   if(r.disabled){status.textContent='Update controls are only available in the stable dashboard.';return}
   if(r.pending){status.textContent='Queued '+r.pending+'. Close all Grace tabs, wait five seconds, then open Start MyAgent.cmd.';return}
   if(r.offer){
    status.textContent='Available · '+r.offer.version+' · '+r.offer.commit.slice(0,12)
    notes.textContent=r.offer.notes
    install.hidden=false
   }else status.textContent=action==='check'?'No newer stable version tag found.':action==='cancel'?'Pending change cancelled.':r.message||'No installation queued.'
  }catch(e){status.textContent=e.message}
  finally{working=false;for(const b of controls)b.disabled=false}
 }
 $('updatesPanel').ontoggle=()=>{if($('updatesPanel').open)run()}
 check.onclick=()=>run('check')
 cancel.onclick=()=>run('cancel')
 install.onclick=()=>{if(current?.offer&&confirm('Install Grace '+current.offer.version+' from GitHub on next launch? This will run the reviewed release code on this PC.'))return run('install',current.offer.hash)}
 rollback.onclick=()=>{if(current?.previous&&confirm('Restore Grace '+current.previous+' AND its earlier database on next launch? Records since that snapshot will be replaced. Your current database will be backed up first.'))return run('rollback',current.previousHash)}
 if(location.port==='4796'){$('updateBadge').textContent=' · Development';document.querySelector('header b').prepend('DEV · ')}
}
