let podMedium='',podCitation='',podView=null,podSeq=0
const podFeeds=()=>savedJSON('podFeeds',[])
function publicSource(s,base){
 if(!s||typeof s!=='string')return ''
 try{
  const u=new URL(s,base)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&u.href.length<2048?u.href:''
 }catch{return ''}
}
function podXML(text,url,origin=url,target=''){
 if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('Unsupported XML declarations.')
 const xml=new DOMParser().parseFromString(text,'application/xml')
 const channel=xml.querySelector('rss > channel')
 if(!channel||xml.querySelector('parsererror'))throw Error('Could not read this RSS feed.')
 const field=(el,name)=>[...el.children].find(n=>n.nodeName===name)?.textContent?.trim()||''
 const title=field(channel,'title').slice(0,170)||new URL(url).hostname
 const items=[]
 const same=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'')
 let match
 for(const el of channel.querySelectorAll(':scope > item')){
  const name=field(el,'title').slice(0,240)
  if(!name)continue
  const wanted=target&&same(target)&&same(name)===same(target)
  if(items.length>=25&&!wanted)continue
  const date=Date.parse(field(el,'pubDate'))
  const links=[...el.children].filter(n=>n.localName==='transcript'&&publicSource(n.getAttribute('url'),url))
  const score=n=>(/^en/i.test(n.getAttribute('language')||'')?10:0)+(/vtt|srt|plain|json/i.test(n.getAttribute('type')||'')?2:0)
  const tr=links.sort((a,b)=>score(b)-score(a))[0]
  const transcript=publicSource(tr?.getAttribute('url'),url)
  items.push({title:name,show:title,date:Number.isFinite(date)?new Date(date).toISOString().slice(0,10):'',url:publicSource(field(el,'link'),url)||publicSource(field(el,'guid'))||transcript,description:field(el,'description').slice(0,1800).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,250),transcript})
  if(wanted)match=items.at(-1)
  if(items.length>=25&&(!target||match))break
 }
 if(!items.length)throw Error('No episodes in this feed.')
 return {url:origin,title,items:items.slice(0,25),match,target,at:new Date().toISOString()}
}
function publishedText(raw){
 const s=raw.trim()
 let text=s
 if(/^[\[{]/.test(s)&&!s.match(/^\[\d+:/)){
  const data=JSON.parse(s),parts=Array.isArray(data)?data:data.segments
  if(!Array.isArray(parts))throw Error('Unknown transcript JSON format.')
  text=parts.filter(p=>typeof (p.body||p.text)==='string').map(p=>{
   const time=p.startTime??p.start
   return (Number.isFinite(time)?videoTime(time)+' ':'')+(p.speaker?p.speaker+': ':'')+(p.body||p.text)
  }).join('\n')
 }else if(/<(?:!doctype|html|body|article|p[\s>]|div[\s>])/i.test(s)){
  const template=document.createElement('template');template.innerHTML=s
  const root=template.content
  root.querySelectorAll('script,style,header,footer,nav,iframe,form,noscript,svg').forEach(n=>n.remove())
  const main=root.querySelector('[itemprop="transcript"],#transcript,.transcript,article,main')||root
  main.querySelectorAll('br,p,li,h2,h3,div').forEach(n=>n.after('\n'))
  text=main.textContent.replace(/[ \t]+/g,' ').replace(/\n\s*\n/g,'\n').trim()
 }
 if(text.length<15||text.length>120000||text.includes('\0'))throw Error('Transcript unavailable or too long. Paste a permitted excerpt instead.')
 return text
}
async function podRequest(kind,body){
 if(!$('online').checked)throw Error('Resume Auto research to load public sources. Saved listings and local imports still work.')
 const r=await api({kind,online:true,...body})
 if(!$('online').checked)throw Error('Online research paused.')
 return r
}
async function readPod(url,target){
 const result=await podRequest('podFeed',{url})
 return podXML(result.text,result.url,url,target)
}
function podOptions(value=$('podList').value){
 const sel=$('podList')
 sel.replaceChildren(new Option('Followed shows · '+podFeeds().length,''))
 for(const r of podFeeds())sel.add(new Option((r.unread?'New · ':'')+r.title,r.url))
 sel.value=value;sel.selectedIndex=Math.max(0,sel.selectedIndex)
 $('podRefresh').disabled=$('podDrop').disabled=!sel.value
}
function savePod(r,background=false){
 const list=podFeeds(),old=list.find(x=>x.url===r.url)
 if(!old&&list.length>=25)throw Error('Unfollow a show before adding another. Limit 25.')
 r.unread=!!(background&&(old?.unread||old&&r.items[0].title!==old.items[0]?.title))
 const {match,target,...saved}=r
 storeJSON('podFeeds',[saved,...list.filter(x=>x.url!==r.url)])
 podOptions(background?$('podList').value:r.url)
}
const podAttempts=new Map()
async function scanPods(valid){
 if(!valid()||!savedJSON('podAuto',false))return
 const age=r=>Date.now()-Math.max(Date.parse(r.at),podAttempts.get(r.url)||0)
 const due=podFeeds().filter(r=>age(r)>=21600000).sort((a,b)=>age(b)-age(a))[0]
 if(!due)return
 podAttempts.set(due.url,Date.now())
 try{
  const r=await readPod(due.url)
  if(valid()&&savedJSON('podAuto',false)&&podFeeds().some(x=>x.url===r.url&&x.at===due.at)){
   savePod(r,true)
   if(podView?.url===r.url){podView=r;renderPods()}
  }
 }catch(e){if(valid())$('podStatus').textContent=due.title+' · '+e.message}
}
async function loadPod(url,term=''){
 const token=++podSeq
 $('podStatus').textContent='Checking public listings…'
 try{
  const r=url?await readPod(url,term):await podRequest('podSearch',{terms:term,ticker:videoTicker(),mode:$('podKind').value})
  if(token!==podSeq)return
  podView=r
  const match=url&&podFeeds().find(x=>x.url===url)
  if(match)savePod(r)
  podOptions(match?url:'')
  $('podFilter').value='';$('podOnly').checked=false;renderPods()
 }catch(e){if(token===podSeq)$('podStatus').textContent=e.message+' Previous listings retained.'}
}
async function studyEpisode(item,fetchText){
 if(videoJob)return
 const job={}
 let text=''
 if(fetchText){
  videoBusy(job)
  $('videoProgress').textContent='Loading the publisher’s linked transcript…'
  try{
   const result=await podRequest('podTranscript',{url:item.transcript})
   if(job.stop){$('videoProgress').textContent='Stopped.';return}
   text=publishedText(result.text)
  }catch(e){$('videoProgress').textContent=e.message+' Open the publisher link or paste permitted text.';return}
  finally{videoBusy(null)}
 }
 if(!clearVideo()){$('videoProgress').textContent='Kept your working source.';return}
 podMedium='podcast';podCitation=fetchText?item.transcript:''
 $('videoTitle').value=[item.show,item.title].filter(Boolean).join(' · ').slice(0,240)
 $('videoURL').value=item.url||item.transcript||''
 $('videoDate').value=item.date||''
 $('videoText').value=text
 $('videoProgress').textContent=text?'Check the transcript, ticker and speaker names before analyzing.':'Paste the published transcript or import a permitted file.'
 $('videoText').focus()
}
function renderPods(){
 const box=$('podResults'),view=podView
 box.replaceChildren()
 if(!view)return
 const q=$('podFilter').value.trim().toLowerCase()
 const pool=view.match?[view.match,...view.items.filter(x=>x!==view.match)]:view.items
 const items=pool.filter(i=>(!$('podOnly').checked||i.transcript)&&[i.show,i.title,i.description].join(' ').toLowerCase().includes(q))
 $('podStatus').textContent=(view.title||view.query)+' · '+items.length+(items.length===1?' result':' results')+(view.target?(view.match?' - selected episode first':' - episode not found, showing recent listings'):'')+(view.at?' · checked '+timeLabel(view.at):'')
 if(view.url&&!podFeeds().some(x=>x.url===view.url))box.append(act('Follow this show',()=>{try{savePod(view);renderPods()}catch(e){$('podStatus').textContent=e.message}}))
 if(!items.length)box.append(element('small','No matching listings. Open a show feed to look for linked transcripts.'))
 for(const i of items){
  const row=element('div');row.className='videoRow'
  row.append(publicSource(i.url)?filingLink(i.title,i.url):element('strong',i.title),element('small',[i.show,i.date].filter(Boolean).join(' · ')))
  if(i.description)row.append(element('p',i.description))
  const tools=element('div');tools.className='videoTools'
  if(i.feed)tools.append(act('Check RSS',()=>loadPod(i.feed,i.show!==i.title?i.title:'')))
  if(i.transcript)tools.append(act('Load transcript',()=>studyEpisode(i,true)),filingLink('Transcript',i.transcript))
  tools.append(act('Use details',()=>studyEpisode(i,false)))
  row.append(tools);box.append(row)
 }
}
function initPodcasts(){
 function mode(pod){
  $('podPane').hidden=$('podKind').hidden=!pod
  $('ytPane').hidden=$('videoAngle').hidden=pod
  $('podMode').setAttribute('aria-pressed',pod);$('ytMode').setAttribute('aria-pressed',!pod)
 }
 $('podMode').onclick=()=>mode(true);$('ytMode').onclick=()=>mode(false)
 $('podAuto').checked=savedJSON('podAuto',false)
 $('podAuto').onchange=()=>storeJSON('podAuto',$('podAuto').checked)
 $('podFind').onclick=()=>loadPod('', $('podTerms').value)
 $('podLoad').onclick=()=>{
  const url=publicSource($('podURL').value)
  if(!url){$('podStatus').textContent='Enter a public HTTPS RSS address.';return}
  loadPod(url)
 }
 for(const [field,button] of [['podTerms','podFind'],['podURL','podLoad']])$(field).onkeydown=e=>{if(e.key==='Enter')$(button).click()}
 $('podFilter').oninput=$('podOnly').onchange=renderPods
 $('podList').onchange=()=>{
  podSeq++
  const r=podFeeds().find(x=>x.url===$('podList').value)
  if(r?.unread)savePod(r)
  podView=r;podOptions();$('podFilter').value='';$('podOnly').checked=false;$('podStatus').textContent='';renderPods()
 }
 $('podRefresh').onclick=()=>loadPod($('podList').value)
 $('podDrop').onclick=()=>{
  const url=$('podList').value
  if(url&&confirm('Unfollow this show and remove its listings? Saved research stays in your library.')){
   storeJSON('podFeeds',podFeeds().filter(x=>x.url!==url));podOptions('');$('podList').onchange()
  }
 }
 podOptions();mode(true)
}
