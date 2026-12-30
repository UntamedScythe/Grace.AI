import {cacheDir,contactFile} from './locations.mjs'
import fs from 'node:fs'
import {setTimeout as pause} from 'node:timers/promises'
const contactPath=contactFile
export function secContact(value,path=contactPath){
 const valid=v=>typeof v==='string'&&v.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(v)
 if(value!==undefined){
  if(!valid(value))throw Error('Enter a valid contact email.')
  fs.writeFileSync(path+'.tmp',value,{mode:0o600})
  fs.renameSync(path+'.tmp',path)
 }
 return {configured:fs.existsSync(path)&&valid(fs.readFileSync(path,'utf8').trim())}
}
export function contact(){
 if(!secContact().configured)throw Error('Set your SEC contact under Memory → Local data & backups.')
 return fs.readFileSync(contactPath,'utf8').trim()
}
let next=0
export async function sec(url){
 if(!['www.sec.gov','data.sec.gov'].includes(new URL(url).hostname))throw Error('Invalid SEC host')
 const start=Math.max(Date.now(),next);next=start+400
 await pause(start-Date.now())
 const r=await fetch(url,{headers:{'User-Agent':'Grace personal research '+contact()},redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error('SEC returned '+r.status)
 return r
}
export function plain(html){
 return html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&(nbsp|amp|lt|gt|quot|apos|#39|#x27);/gi,(_,s)=>({amp:'&',lt:'<',gt:'>',quot:'"',nbsp:' '})[s]||"'").replace(/\s+/g,' ').trim()
}
export function readable(html){
 const section=html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]||''
 const text=[...section.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m=>plain(m[1])).filter(s=>s.length>40).join('\n')
 return text.length>=350?text:''
}
export async function article(n){
 const url=new URL(n.url)
 if(url.origin!=='https://finance.yahoo.com'||url.username||url.password||!url.pathname.includes('.html'))throw Error('Open publisher link for this article. Automatic reading supports public Yahoo Finance articles.')
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(14000)})
 if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('Publisher text unavailable')
 const text=readable(await r.text())
 if(!text)throw Error('Insufficient public text. Use the publisher link.')
 return {title:n.title,date:n.date,url:n.url,text:text.slice(0,19000),truncated:text.length>19000}
}
export function passages(text,re,limit=4){
 const out=[]
 for(const m of text.matchAll(re)){
  if(out.length>=limit)break
  if(out.at(-1)?.includes(text.slice(m.index,m.index+50)))continue
  out.push(text.slice(Math.max(0,m.index-160),m.index+405))
 }
 return out
}
export async function filings(cik){
 const recent=(await (await sec('https://data.sec.gov/submissions/CIK'+cik+'.json')).json()).filings.recent
 const docs=recent.form.map((form,i)=>{
  const acc=recent.accessionNumber[i],root='https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+acc.replaceAll('-','')+'/'
  return {form,items:recent.items[i]||'',date:recent.filingDate[i],root,url:root+recent.primaryDocument[i],index:root+acc+'-index.html'}
 })
 const report=docs.find(r=>['10-Q','10-K'].includes(r.form))
 const earnings=docs.filter(r=>r.form==='8-K'&&r.items.includes('2.02')).slice(0,2)
 const deals=docs.filter(r=>['S-4','DEFM14A','SC TO-T'].includes(r.form)||(r.form==='8-K'&&/2\.01|1\.01/.test(r.items))).slice(0,3)
 const evidence=[]
 for(const r of [report,...earnings,...deals].filter(Boolean)){
  let url=r.url
  try{
   if(earnings.includes(r)){
    const index=await (await sec(r.index)).text()
    const row=index.match(/<tr\b[^>]*>[^]*?<\/tr>/gi)?.find(s=>/EX-99(?:\.1)?\b/i.test(s))
    const name=row?.match(/href="[^"]*\/([^/"?]+\.html?)"/i)?.[1]
    if(name&&/^[a-zA-Z0-9._-]+$/.test(name))url=r.root+name
   }
   const text=plain(await (await sec(url)).text())
   const parts=passages(text,deals.includes(r)?/\b(merger|acquisition|closing conditions|termination fee|tender offer|definitive agreement)\b/gi:earnings.includes(r)?/\b(outlook|guidance|we expect|we anticipate|forecast|projected)\b/gi:/\b(liquidity and capital resources|material weakness|going concern|impairment|customer concentration|cash used in|material adverse)\b/gi,3)
   // Exposure to policy, trade rules and large customers, for questions about bills and contracts.
   if(r===report)parts.push(...passages(text,/\b(?:export (?:controls?|licen[cs]es?|restrictions?)|tariffs?|sanctions|proposed legislation|sales (?:in|to) China|customers in China|government contracts?)\b/gi,2).filter(p=>!parts.includes(p)))
   evidence.push({date:r.date,form:r.form,url,items:r.items,parts})
  }catch{evidence.push({date:r.date,form:r.form,url:r.index,parts:[]})}
 }
 fs.writeFileSync(cacheDir+'evidence-'+cik+'.json',JSON.stringify(evidence))
 return evidence
}
