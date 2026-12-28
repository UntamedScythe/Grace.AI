import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
import {sec,plain} from './evidence.mjs'

const valid=/^[A-Z][A-Z0-9-]{0,12}$/
const roles={
 Supplier:/\b(suppliers?|vendors?|supply chain|sourced? from|purchas(?:e|ed|es) from|foundries|foundry|contract manufacturers?|supplies us|supply agreement)\b/i,
 Customer:/\b(customers?|clients?|sales to|sell to|sold to|revenue from|distributors?)\b/i,
 Competitor:/\b(competes?|competing|competition|competitors?|rivals?|competitive pressure)\b/i,
 Partner:/\b(partners?|partnerships?|collaborat\w+|joint ventures?|strategic alliances?|collaborations?)\b/i
}
const brands={TSM:['TSMC','Taiwan Semiconductor'],AMD:['AMD'],AMZN:['Amazon','AWS'],GOOGL:['Google','Alphabet Inc'],MSFT:['Microsoft'],NVDA:['NVIDIA'],AAPL:['Apple Inc'],META:['Meta Platforms'],INTC:['Intel'],AVGO:['Broadcom'],QCOM:['Qualcomm'],MU:['Micron'],TSLA:['Tesla'],ASML:['ASML'],MP:['MP Materials'],GME:['GameStop']}
const words=s=>s.toLowerCase().match(/[a-z0-9]+/g)||[]
export function nameIndex(directory){
 const names=new Map()
 for(const firm of Object.values(directory)){
  if(!valid.test(firm.ticker))continue
  const full=words(firm.title.replace(/\/[A-Z]{2}\/?$/,'')).join(' ')
  const short=full.replace(/(?: (?:inc|ltd|corp|corporation|plc|limited|holdings|company|co|group|llc))+$/,'')
  for(const key of [full,...(short.length>=6&&short.includes(' ')?[short]:[]),...(brands[firm.ticker]||[])]){
   const name=key.toLowerCase()
   if(name.length<3||name.split(' ').length>8)continue
   const old=names.get(name)
   if(!names.has(name))names.set(name,firm)
   else if(old?.cik_str!==firm.cik_str)names.set(name,null)
  }
 }
 return names
}
function matches(line,names,issuer){
 const hits=new Map(),tokens=words(line)
 for(let i=0;i<tokens.length;i++){
  for(let n=Math.min(8,tokens.length-i);n;n--){
   const firm=names.get(tokens.slice(i,i+n).join(' '))
   if(!firm)continue
   if(firm.cik_str!==issuer.cik_str)hits.set(firm.ticker,firm.title)
   i+=n-1;break
  }
 }
 return [...hits].slice(0,8)
}
function classify(line){
 if(/our (?:current )?competitors include/i.test(line))return 'Competitor'
 if(/supply agreement with/i.test(line))return 'Agreement'
 if(/^…|products? to compete|[.]\s+•/i.test(line))return 'Unclear'
 const cues=Object.keys(roles).filter(k=>roles[k].test(line))
 return cues.length===1?cues[0]:'Unclear'
}
const clean=s=>s.replaceAll('&#8239;',' ').replaceAll('&#8226;','•').replaceAll('&#8220;','“').replaceAll('&#8221;','”').replaceAll('&#8217;',"'")
export function extract(text,names,issuer,filing=false){
 const found=[],seen=new Set()
 for(let line of clean(text).split(/(?<=[.!?])\s+(?=[A-Z0-9])|\n/)){
  line=clean(line.trim())
  if(line.length<12)continue
  const cues=Object.keys(roles).filter(k=>roles[k].test(line))
  if(filing&&!cues.length)continue
  const role=classify(line)
  const pos=line.search(roles[cues[0]]||/^/)
  const start=Math.max(0,pos-270)
  const excerpt=(start?'…':'')+line.slice(start,start+750)+(line.length>start+750?'…':'')
  const companies=matches(excerpt,names,issuer)
  if(!companies.length&&filing&&/\b(single|sole|limited number|concentration|significant|largest|major)\b|%/i.test(excerpt))companies.push(['','No matched company'])
  for(const [other,title] of companies){
   const key=role+other
   if(seen.has(key))continue
   seen.add(key)
   found.push({other,title,role,excerpt,caution:/\b(no|never|not|formerly|former|terminated|ended|may|potential|could|would|if|previously)\b/i.test(excerpt)})
  }
 }
 return found
}
let index,registry
async function annual(issuer,names){
 const cik=String(issuer.cik_str).padStart(10,'0')
 const recent=(await (await sec('https://data.sec.gov/submissions/CIK'+cik+'.json')).json()).filings.recent
 const i=recent.form.indexOf('10-K')
 if(i<0)throw Error('No recent 10-K available.')
 const acc=recent.accessionNumber[i],file=recent.primaryDocument[i]
 if(!/^\d{10}-\d{2}-\d{6}$/.test(acc)||!/^[-\w.]+\.html?$/i.test(file))throw Error('Unsupported filing format.')
 const url='https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+acc.replaceAll('-','')+'/'+file
 const html=await (await sec(url)).text()
 const text=plain(html.replace(/<ix:header\b[^>]*>[\s\S]*?<\/ix:header>/gi,' ').replace(/&#(?:160|xA0);/gi,' '))
 if(text.length<1000)throw Error('Filing text unavailable.')
 const leads=extract(text,names,issuer,true)
 return {ticker:issuer.ticker,date:recent.filingDate[i],url,leads:leads.slice(0,120)}
}
export async function relationships({ticker,online,refresh,notes=[]}){
 if(!valid.test(ticker)||!Array.isArray(notes))throw Error('Enter a US company ticker.')
 const directory=cacheDir+'tickers.json',live=online===true&&refresh===true
 if(!fs.existsSync(directory)&&live)fs.writeFileSync(directory,JSON.stringify(await (await sec('https://www.sec.gov/files/company_tickers.json')).json()))
 if(!fs.existsSync(directory))throw Error('Refresh SEC data first.')
 const stamp=fs.statSync(directory).mtimeMs
 if(registry?.stamp!==stamp){
  const data=JSON.parse(fs.readFileSync(directory))
  registry={stamp,companies:Object.values(data)}
  index=nameIndex(data)
 }
 const issuer=registry.companies.find(f=>f.ticker===ticker)
 if(!issuer)throw Error('Ticker missing from the saved SEC directory.')
 const path=cacheDir+'links-'+ticker+'.json'
 let issue=''
 if(live){
  try{
   const doc=await annual(issuer,index)
   fs.writeFileSync(path+'.tmp',JSON.stringify(doc))
   fs.renameSync(path+'.tmp',path)
  }catch(e){issue='Refresh failed. '+e.message}
 }
 const leads=[],docs=[]
 for(const file of fs.readdirSync(cacheDir).filter(f=>/^links-[A-Z][A-Z0-9-]{0,12}\.json$/.test(f))){
  const doc=JSON.parse(fs.readFileSync(cacheDir+file))
  for(const lead of doc.leads){
   lead.excerpt=clean(lead.excerpt)
   lead.role=classify(lead.excerpt)
  }
  docs.push(doc)
  if(doc.ticker===ticker)for(const lead of doc.leads)leads.push({...lead,date:doc.date,url:doc.url,source:ticker+' 10-K'})
 }
 const own=docs.find(d=>d.ticker===ticker)
 for(const doc of docs){
  if(doc.ticker===ticker)continue
  for(const lead of doc.leads.filter(l=>l.other===ticker)){
   const role=({Supplier:'Customer',Customer:'Supplier'})[lead.role]||lead.role
   leads.push({...lead,role,reverse:true,other:doc.ticker,title:registry.companies.find(f=>f.ticker===doc.ticker)?.title||doc.ticker,date:doc.date,url:doc.url,source:doc.ticker+' 10-K'})
  }
 }
 const indirect=[]
 for(const first of leads){
  if(first.caution||!first.other||first.role==='Unclear')continue
  for(const doc of docs){
   for(const next of doc.leads){
    if(next.caution||!next.other||next.role==='Unclear'||![doc.ticker,next.other].includes(first.other))continue
    const end=doc.ticker===first.other?next.other:doc.ticker
    if(end===ticker||leads.some(l=>l.other===end)||indirect.some(p=>p.end===end&&p.via===first.other))continue
    indirect.push({via:first.other,end,first,second:{...next,date:doc.date,url:doc.url,source:doc.ticker+' 10-K'}})
    if(indirect.length>=12)break
   }
   if(indirect.length>=12)break
  }
  if(indirect.length>=12)break
 }
 const newsPath=cacheDir+'news-'+ticker+'.json'
 const news=fs.existsSync(newsPath)?JSON.parse(fs.readFileSync(newsPath)).value:[]
 for(const n of news.slice(0,30)){
  if(!matches(n.title,index,{}).some(([t])=>t===ticker)&&!n.title.split(/[^A-Z0-9-]+/).includes(ticker))continue
  for(const l of extract(n.title,index,issuer))leads.push({...l,date:n.date,url:n.url,source:'Headline · '+n.publisher})
 }
 for(const n of notes.slice(0,40)){
  if(typeof n?.text!=='string')continue
  for(const l of extract(n.text.slice(0,1800),index,issuer))leads.push({...l,date:String(n.date||''),url:String(n.url||''),source:'Saved excerpt · '+String(n.title||'').slice(0,90)})
 }
 return {ticker,title:issuer.title,indirect,issue,filing:own?.date,url:own?.url,news:news.length,leads:leads.slice(0,200)}
}
