// User-selected files live only for the active session. Do not persist blob URLs.
let mediaFile=null,mediaURL='',mediaSlides=[],mediaToken=0
function releaseMedia(clear=false){
 const player=$('mediaPlayer')
 player.pause();player.removeAttribute('src');player.load()
 player.hidden=$('mediaButtons').hidden=true
 if(mediaURL)URL.revokeObjectURL(mediaURL)
 mediaFile=null;mediaURL='';mediaToken++
 $('mediaFile').value=''
 if(clear){
  mediaSlides=[];$('mediaSlides').replaceChildren()
  $('mediaPublisher').value='';$('mediaRole').selectedIndex=0
 }
}
function mediaBusy(busy){
 for(const id of ['mediaFile','mediaClose','mediaCapture','mediaHear','mediaSample','mediaPublisher','mediaRole','mediaCheck','mediaCount'])$(id).disabled=busy
 for(const control of $('mediaSlides').querySelectorAll('button,textarea'))control.disabled=busy
 $('mediaPlayer').controls=!busy
}
function mediaReady(player,event,move){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(fail,12000)
  function done(){clearTimeout(timer);player.removeEventListener(event,pass);player.removeEventListener('error',fail)}
  function fail(){done();reject(Error('Video cannot be decoded here. Try a local MP4, WebM or a slide image.'))}
  function pass(){done();resolve()}
  player.addEventListener(event,pass);player.addEventListener('error',fail)
  try{move()}catch{fail()}
 })
}
function mediaSeek(sec){
 const player=$('mediaPlayer')
 if(!mediaFile||!Number.isFinite(sec))return
 $('mediaStudio').open=true;player.pause();player.currentTime=sec;player.scrollIntoView({block:'nearest'})
}
function drawSlides(){
 const box=$('mediaSlides');box.replaceChildren()
 for(const slide of mediaSlides){
  const row=element('div'),head=element('div'),area=element('textarea')
  head.className='videoTools'
  head.append(element('b',slide.name))
  if(Number.isFinite(slide.sec)&&mediaFile&&slide.token===mediaToken)head.append(act(videoTime(slide.sec),()=>mediaSeek(slide.sec)))
  else if(Number.isFinite(slide.sec))head.append(element('small',videoTime(slide.sec)))
  head.append(act('Remove',()=>{mediaSlides=mediaSlides.filter(x=>x!==slide);drawSlides()}))
  area.rows=3;area.maxLength=4000;area.value=slide.text;area.setAttribute('aria-label','Correct slide text')
  area.oninput=()=>{slide.text=area.value}
  row.append(head,area);box.append(row)
 }
 mediaBusy(!!videoJob)
}
async function captureSlide(source,name,sec,job){
 if(mediaSlides.length>=12)throw Error('Twelve slides loaded. Remove a slide before adding more.')
 const w=source.videoWidth||source.width,h=source.videoHeight||source.height
 if(!w||!h)throw Error('Wait for the video to load.')
 const scale=Math.min(2,1920/Math.max(w,h))
 const canvas=element('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(source,0,0,canvas.width,canvas.height)
 const png=canvas.toDataURL('image/png').split(',')[1]
 canvas.width=canvas.height=1
 const result=await api({kind:'slideText',png})
 if(job.stop)return
 const text=result.text.trim().slice(0,4000)
 if(!text||mediaSlides.some(s=>s.text===text))return
 mediaSlides.push({sec,name:name.slice(0,120),text,token:mediaToken})
 drawSlides()
}
function mediaSections(){
 return mediaSlides.filter(s=>s.text.trim()).map(s=>[{text:'[Slide OCR · check figures] '+s.text.trim(),sec:s.sec,slide:s.name,token:s.token}])
}
function initMedia(){
 const player=$('mediaPlayer'),progress=$('videoProgress')
 async function run(fn){
  if(videoJob)return
  const job={};videoBusy(job)
  try{await fn(job);if(job.stop)progress.textContent='Stopped · review partial results.'}
  catch(e){progress.textContent=e.message}
  finally{videoBusy(null)}
 }
 $('mediaFile').onchange=async()=>{
  const file=$('mediaFile').files[0];$('mediaFile').value=''
  if(!file||videoJob)return
  if(!/\.(png|jpe?g|webp|mp4|webm|m4v)$/i.test(file.name)){progress.textContent='Use a video or slide image.';return}
  const image=/\.(png|jpe?g|webp)$/i.test(file.name)
  if(!image&&(mediaFile||mediaSlides.length||$('videoText').value||videoActive)&&!clearVideo())return
  if(!$('videoTitle').value)$('videoTitle').value=file.name.slice(0,240)
  podMedium='video'
  await run(async job=>{
   if(image){
    if(file.size>20000000)throw Error('Use an image smaller than 20 MB.')
    const bitmap=await createImageBitmap(file)
    progress.textContent='Reading slide on this PC…'
    try{await captureSlide(bitmap,file.name,null,job)}finally{bitmap.close()}
    progress.textContent=mediaSlides.length+' unique slides loaded. Correct the text before analyzing.'
   }else{
    releaseMedia();mediaFile=file;mediaURL=URL.createObjectURL(file)
    try{
     await mediaReady(player,'loadeddata',()=>{player.preload='auto';player.src=mediaURL})
     if(job.stop){releaseMedia();return}
     player.hidden=$('mediaButtons').hidden=false
     progress.textContent='Ready · '+videoTime(player.duration)+' · choose speech or slides.'
    }catch(e){releaseMedia();throw e}
   }
  })
 }
 $('mediaClose').onclick=()=>{releaseMedia();drawSlides();progress.textContent='Video released. Text retained until Clear source.'}
 $('mediaHear').onclick=()=>{
  if(!mediaFile||videoJob||$('videoText').value&&!confirm('Replace the working transcript with speech from this video?'))return
  run(async job=>{
   player.pause()
   if(mediaFile.size>75000000||player.duration>3600)throw Error('For longer videos import captions or a shorter audio clip.')
   const previous=$('videoText').value
   $('videoText').value='';progress.textContent='Decoding the local audio track…'
   try{await audioTranscript(mediaFile,job)}
   catch(e){if(!$('videoText').value)$('videoText').value=previous;throw Error(e.message+' Try a separate WAV or caption file.')}
   progress.textContent=$('videoText').value?'Review the speech transcript before analyzing.':'No speech detected.'
  })
 }
 async function sample(auto){
  if(!mediaFile)return
  player.pause()
  const original=player.currentTime,count=auto?+$('mediaCount').value:1
  await run(async job=>{
   const before=mediaSlides.length
   try{
    for(let i=0;i<count&&!job.stop;i++){
     const t=auto?player.duration*(i+.5)/count:original
     progress.textContent='Reading frame '+(i+1)+' of '+count+' · '+videoTime(t)
     if(Math.abs(t-player.currentTime)>.01)await mediaReady(player,'seeked',()=>{player.currentTime=t})
     if(!job.stop)await captureSlide(player,mediaFile.name,Math.floor(player.currentTime),job)
    }
    progress.textContent=(mediaSlides.length-before)+' new slides. Blank and duplicate text skipped. Check OCR before analysis.'
   }finally{if(auto&&mediaFile)player.currentTime=original}
  })
 }
 $('mediaCapture').onclick=()=>sample(false)
 $('mediaSample').onclick=()=>sample(true)
 $('mediaCheck').onclick=()=>studySource(true)
 window.addEventListener('pagehide',()=>releaseMedia())
}

function sourceReview(r,text,publisher,role){
 const flags=[]
 if(!publisher.trim())flags.push('Publisher or speaker unidentified.')
 if(!r.url)flags.push('No public source link supplied.')
 if(!r.date)flags.push('Publication date missing.')
 else if(Date.parse(r.date)>Date.now()+86400000)flags.push('Check the future publication date.')
 else if(Date.now()-Date.parse(r.date)>180*86400000)flags.push('Over six months old. Check for more recent disclosures.')
 if(role==='Company presentation')flags.push('Company perspective. Compare with filed risks and results.')
 if(role==='Sponsored content'||/\b(sponsor(ed|ship)?|paid promotion|affiliate|promo code)\b/i.test(text))flags.push('Possible financial incentive. Check sponsorship and ownership.')
 if(/\b(guaranteed?|risk.free|can.t lose|buy now|sure thing)\b/i.test(text))flags.push('Promotional wording. Check downside assumptions.')
 if(/\b(rumou?rs?|unconfirmed|reportedly|insider tip|anonymous)\b/i.test(text))flags.push('Possible hearsay. Look for independent confirmation.')
 if(/\b(projects?|projected|guidance|forecast\w*|estimat\w*|expects?)\b/i.test(text))flags.push('Forward-looking language. Separate projections from results.')
 return {publisher:publisher.trim(),role,flags,comparisons:[]}
}
function claimChecks(text,data){
 const out=[],keys={'revenue':'revenue','net income':'net','operating cash flow':'ocf','free cash flow':'fcf','operating income':'operating'}
 for(const line of text.split(/\n|(?<=[.!?])\s+/)){
  if(/\b(q[1-4]|quarter\w*|guidance|forecast\w*|project\w*|expect\w*|target\w*|estimat\w*|adjusted|non.gaap|segment\w*|could|will|may|would|pro forma)\b/i.test(line))continue
  for(const m of line.matchAll(/\b(?:FY|fiscal(?: year)?)\s*(20\d\d)\s+(revenue|net income|operating income|operating cash flow|free cash flow)\s*(?:was|of|:|=)?\s*\$([\d,]+(?:\.\d+)?)\s*(billion|million|thousand|trillion|[kmbt])\b/gi)){
   if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(m[3]))continue
   const scale=({k:1e3,m:1e6,b:1e9,t:1e12})[m[4][0].toLowerCase()]
   const value=Number(m[3].replaceAll(',',''))*scale
   if(!Number.isFinite(value))continue
   const rows=data?.annual?.filter(row=>row.end.startsWith(m[1]))||[]
   const row=rows.length===1?rows[0]:null,cell=row?.d[keys[m[2].toLowerCase()]]
   let result='No comparable saved annual figure. Check Financials.',link=''
   if(Number.isFinite(cell?.v)){
    const delta=.5*scale*10**-(m[3].split('.')[1]?.length||0)
    result=(Math.abs(cell.v-value)<=delta?'Within rounding':'Possible difference')+' · year ended '+row.end+' · $'+cell.v.toLocaleString('en-US')
    const a=data.refs?.[cell.ids?.[0]]?.accn
    if(a)link='https://www.sec.gov/Archives/edgar/data/'+data.cik+'/'+a.replaceAll('-','')+'/'+a+'-index.html'
   }
   out.push({claim:m[0],result,link})
   if(out.length>=8)return out
  }
 }
 return out
}
function sourceExcerpts(batch){
 const picks=batch.map((p,index)=>({index,claim:p.text.slice(0,180),importance:'Selected excerpt for manual review.',check:'Confirm the speaker, period and original evidence.'}))
 const leads=picks.filter(f=>/\d|sponsor|guarantee|rumor|guidance|forecast/i.test(batch[f.index].text))
 return (leads.length?leads:picks).slice(0,4)
}
function renderSourceReview(r,box){
 const v=r.review
 if(!v)return
 const panel=element('div');panel.className='sourceReview'
 panel.append(element('b',(v.publisher||'Unidentified')+' · '+v.role),element('small','Source details supplied by you. Wording checks cannot establish credibility.'))
 for(const flag of v.flags)panel.append(element('div','• '+flag))
 panel.append(element('b',r.ticker+' · saved SEC comparisons'),element('small','Check issuer and fiscal year. Uses year of period end. A numerical match does not verify the claim.'))
 if(!v.comparisons.length)panel.append(element('div','No supported annual statements found. Example format “FY 2025 revenue was $12 billion”.'))
 for(const c of v.comparisons){
  const line=element('div',(Number.isFinite(c.sec)?videoTime(c.sec)+' · ':'')+c.claim+' → '+c.result+' ')
  if(/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/[\d/-]+-index\.html$/.test(c.link))line.append(filingLink('Filing',c.link))
  panel.append(line)
 }
 box.append(panel)
}
