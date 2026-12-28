function initWelcome(fresh){
 $('setupVersion').textContent=document.querySelector('header small').textContent
 const modal=$('welcomeBox'),models=$('setupModel'),online=$('setupOnline')
 let snapshot,request=0
 function report(){
  return {version:document.querySelector('header small').textContent,area:$('setupArea').value,
   platform:snapshot.platform,arch:snapshot.arch,node:snapshot.node,ramGiB:snapshot.ram,
   gpuMemoryMiB:snapshot.vram,ollamaOnline:snapshot.ollama,voiceReady:snapshot.voice,
   model:models.value,modelInstalled:snapshot.installed.includes(models.value)}
 }
 function preview(){
  $('setupPreview').textContent=snapshot?JSON.stringify(report(),null,2):'Waiting for device check'
  $('setupExport').disabled=!snapshot
 }
 async function open(first){
  const id=++request
  snapshot=null
  $('welcomeTitle').textContent=first?'Make Grace yours':'About Grace'
  $('setupHardware').textContent='Checking this PC…'
  $('setupReady').textContent=$('setupResult').textContent=$('setupFocus').value=''
  $('setupHorizon').value=''
  online.checked=$('online').checked
  models.replaceChildren(...Array.from($('engine').options,o=>new Option(o.textContent,o.value)))
  models.value=prefs.graceEngine||'8b'
  models.disabled=$('setupSave').disabled=true
  preview()
  modal.showModal()
  try{
   const data=await api({kind:'setupStatus'})
   if(id!==request||!modal.open)return
   snapshot=data
   const {ram,vram,installed}=data
   const size=ram>=24&&vram>=15000?'14b':ram>=16&&vram>=11000?'8b':ram>=12&&vram>=5700?'4b':'1.7b'
   if(first)models.value=installed.includes(size)?size:installed[0]||size
   $('setupHardware').textContent=ram+' GiB RAM · '+(vram?Math.round(vram/1024)+' GiB NVIDIA VRAM':'VRAM unknown')+' · Suggested '+size.toUpperCase()
   $('setupReady').textContent=(data.ollama?'Ollama online':'Ollama offline')+' · Voice '+(data.voice?'ready':'optional')+' · '+(installed.length?'Installed '+installed.join(', '):'Run Configure Grace.cmd for AI')
   preview()
  }catch{$('setupHardware').textContent='Device check unavailable. Reopen to retry.'}
  finally{if(id===request)models.disabled=$('setupSave').disabled=false}
 }
 $('setupArea').onchange=models.onchange=preview
 $('setupExport').onclick=()=>downloadJSON('Grace-diagnostics.json',report())
 $('setupUpdates').onclick=()=>{modal.close();location.hash='memory';$('updatesPanel').open=true;setTimeout(()=>$('updatesPanel').scrollIntoView(),100)}
 $('setupForm').onsubmit=async e=>{
  e.preventDefault()
  if(models.disabled)return
  const horizon=$('setupHorizon').value,focus=$('setupFocus').value.trim()
  const note=[$('profile').value,horizon&&'My preferred horizon is '+horizon+'.',focus&&'Research focus: '+focus].filter(Boolean).join('\n')
  if(note.length>2400){$('setupResult').textContent='Shorten your preferences in Memory first.';return}
  $('setupSave').disabled=true
  try{
   if(horizon||focus){$('profile').value=note;storeJSON('profile',note)}
   prefs.graceEngine=models.value
   prefs.research=online.checked?'yes':'no'
   await flushPrefs()
   $('engine').value=models.value;statusAI()
   if($('online').checked!==online.checked){$('online').checked=online.checked;$('online').dispatchEvent(new Event('change'))}
   modal.close()
  }catch{$('setupResult').textContent='Save failed. Check the local server.'}
  finally{$('setupSave').disabled=false}
 }
 $('welcomeClose').onclick=()=>modal.close()
 $('aboutGrace').onclick=()=>open(false)
 if(fresh)open(true)
}
