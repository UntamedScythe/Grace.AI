let gamingPaused=false,resourceScan=false,resourceLast=null,resourceSkipped=0
const drawTimes=[]
function measureChart(start){
 drawTimes.push(performance.now()-start)
 if(drawTimes.length>120)drawTimes.shift()
}
function applyGaming(value){
 if(value===gamingPaused)return
 gamingPaused=value
 if(value){
  runId++;batch++;clearTimeout(alertTimer)
  if(pending){epoch++;pending=false;$('prices').disabled=false}
  voiceOff();vPanel(false)
  if(videoJob)$('videoCancel').click()
  $('mediaPlayer').pause()
  $('lastRun').textContent='Gaming pause · automatic scans suspended'
 }else{
  $('lastRun').textContent='Resumed · waiting for the next scheduled scan'
  scheduleAlerts()
 }
 for(const id of ['online','reload','toggleResearch','vOpen','prices','auto'])$(id).disabled=value
 $('resourceButton').textContent=value?'Resume Grace…':'Performance'
 $('gamingBanner').hidden=!value
 monitorStatus();renderPaper();gamingLabel()
}
function gamingLabel(){
 $('gamingToggle').textContent=gamingPaused?'Resume Grace':'Pause for gaming'
 $('resourceMode').textContent=gamingPaused?'Gaming pause · all Grace tabs':'Normal operation'
}
async function refreshResources(){
 const box=$('resourceMetrics'),label=$('resourceTime')
 $('resourceRefresh').disabled=true
 label.textContent='Reading local counters…'
 try{
  const info=await api({kind:'resources'})
  box.replaceChildren()
  const mem=n=>Number.isFinite(n)?(n/1048576).toLocaleString('en-US',{maximumFractionDigits:0})+' MiB':'Unavailable'
  function metric(name,value,note){
   const row=element('div')
   row.append(element('small',name),element('strong',value),element('small',note))
   box.append(row)
  }
  const percent=value=>Number.isFinite(value)?value+'%':'Unavailable'
  if(info.cpu)metric('CPU · '+info.cpu.ms+' ms sample',percent(info.cpu.server)+' Grace server',percent(info.cpu.system)+' whole PC · share of total capacity')
  metric('Grace server RAM',mem(info.rss),info.tabs+' windows or tabs · excludes browser, Ollama and voice')
  metric('PC memory',mem(info.free)+' free',mem(info.total)+' total RAM')
  if(!info.cards.length)metric('GPU','Unavailable','NVIDIA counters unavailable')
  for(const card of info.cards)metric(card.name,card.load==null?'Load unavailable':card.load+'% GPU · whole PC',card.used==null||card.total==null?'VRAM unavailable':card.used+' / '+card.total+' MiB VRAM · all apps')
  metric('Ollama · all apps',info.models==null?'Offline':info.models.length+' resident models',info.models?.map(m=>m.name+' · '+mem(m.vram)+' VRAM').join(' / ')||'No model memory reported')
  const ai=info.last
  metric('Last completed local request',ai?ai.model+' · '+(ai.ms/1000).toFixed(1)+' s':'No requests yet',(info.busy?'Running now · ':'')+(ai?[ai.rate!=null?ai.rate+' tokens/s':'',ai.loadMs!=null?'Load '+ai.loadMs+' ms':'',timeLabel(ai.at)].filter(Boolean).join(' · '):'This server session'))
  const a=[...drawTimes].sort((x,y)=>x-y)
  metric('Main chart · this tab',a.length?(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1)+' ms average':'No draws yet',a.length?'95th percentile '+a[Math.ceil(a.length*.95)-1].toFixed(1)+' ms · last '+a.length+' draws':'Open a chart to measure')
  const scan=resourceLast
  metric('Research · this tab',resourceScan?'Scanning…':scan?scan.seconds+' s · '+scan.state:'No scans yet',(scan?scan.fresh+' fresh / '+scan.total+' checked · ':'')+resourceSkipped+' overlapping scans skipped')
  label.textContent='Snapshot · '+timeLabel(info.at)+' · refresh on demand'
 }catch(e){label.textContent=e.message}
 finally{$('resourceRefresh').disabled=false}
}
function initResources(session){
 session?.addEventListener('gaming',e=>applyGaming(JSON.parse(e.data)))
 const modal=$('resourceDialog')
 $('ai').onclick=$('resourceButton').onclick=$('gamingResume').onclick=()=>{
  gamingLabel();modal.showModal();refreshResources()
 }
 $('resourceClose').onclick=()=>modal.close()
 $('resourceRefresh').onclick=refreshResources
 $('gamingToggle').onclick=async()=>{
  $('gamingToggle').disabled=true
  try{
   const r=await api({kind:'gaming',paused:!gamingPaused})
   applyGaming(r.paused);await refreshResources()
  }catch(e){$('resourceTime').textContent=e.message}
  finally{$('gamingToggle').disabled=false}
 }
}
