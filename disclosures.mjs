import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
import {sec} from './evidence.mjs'
const blocks=(s,k)=>Array.from(s.matchAll(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','gi')),m=>m[1])
const field=(s,k)=>(blocks(s,k)[0]||'').replace(/<[^>]*>/g,'').trim().replaceAll('&amp;','&').replaceAll('&#39;',"'")
const number=s=>s!==null&&s!==''&&Number.isFinite(+s)?+s:null
const xml=s=>s.replace(/<(\/?)[\w-]+:/g,'<$1')
const managers={berkshire:['Berkshire Hathaway',1067983],pershing:['Pershing Square Capital Management',1336528]}
export function congress(data){
 const rows=[]
 for(const d of data){
  if(!['house','senate'].includes(d.chamber)||!/^https:\/\/(disclosures-clerk\.house|efdsearch\.senate)\.gov\//i.test(d.doc_url)||!d.filing_date)continue
  const type=d.transaction_type||'Unknown',code=(d.owner||'').trim().toUpperCase()
  rows.push({person:d.filer_name,role:d.chamber+' · '+(d.state||''),owner:({SP:'Spouse',JT:'Joint',DC:'Dependent',SELF:'Self',SPOUSE:'Spouse',JOINT:'Joint',CHILD:'Child'})[code]||code||'Owner unknown',ticker:d.ticker||'',asset:d.asset_name,detail:d.asset_type||'',side:/^purchase/i.test(type)?'Buy':/^sale/i.test(type)?'Sell':'Other',type,low:number(d.amount_range_low),high:number(d.amount_range_high),amount:d.amount_range_label||'Unknown',date:d.transaction_date,filed:d.filing_date,url:d.doc_url,form:d.filing_type||'PTR'})
 }
 return summarizeCongress(rows,data.length)
}
function summarizeCongress(rows,total){
 for(const r of rows){
  if(r.side==='Other'&&r.type!=='Exchange')r.type='Direction unknown'
  r.owner=({SPOUSE:'Spouse',JOINT:'Joint',CHILD:'Child'})[r.owner]||r.owner
 }
 const counts=['house','senate'].map(c=>{const matches=rows.filter(r=>r.role.startsWith(c));return (c==='house'?'House':'Senate')+' '+matches.length+' through '+(matches.map(r=>r.filed).sort().at(-1)||'unknown')})
 return {rows,note:counts.join(' · ')+' · '+rows.filter(r=>r.type==='Direction unknown').length+' with unclear direction · '+(total-rows.length)+' omitted. Verify originals for amendments.'}
}
export function holdings(s){
 const map=new Map()
 for(const b of blocks(xml(s),'infoTable')){
  const get=k=>field(b,k),asset=get('nameOfIssuer'),unit=get('sshPrnamtType'),detail=[get('cusip'),get('titleOfClass'),get('putCall'),unit].filter(Boolean).join(' · ')
  const shares=number(get('sshPrnamt')),value=number(get('value'))
  if(!get('cusip')||shares===null||value===null)throw Error('Incomplete 13F table')
  const r=map.get(detail)||{asset,detail,shares:0,low:0,unit}
  r.shares+=shares;r.low+=value;map.set(detail,r)
 }
 if(!map.size)throw Error('No 13F holdings found')
 return map
}
async function fund(key){
 const [person,cik]=managers[key]
 const a=(await (await sec('https://data.sec.gov/submissions/CIK'+String(cik).padStart(10,'0')+'.json')).json()).filings.recent
 const filings=a.form.flatMap((form,i)=>{
  if(!/^13F-HR(\/A)?$/.test(form))return []
  const id=a.accessionNumber[i],root='https://www.sec.gov/Archives/edgar/data/'+cik+'/'+id.replaceAll('-','')+'/'
  return [{root,form,period:a.reportDate[i],filed:a.filingDate[i],url:root+id+'-index.html'}]
 })
 const periods=[...new Set(filings.filter(f=>f.form==='13F-HR').map(f=>f.period))].sort().reverse().slice(0,2)
 const reports=filings.filter(f=>periods.includes(f.period))
 async function read(period){
  const f=reports.find(r=>r.period===period&&r.form==='13F-HR')
  const files=(await (await sec(f.root+'index.json')).json()).directory.item.filter(x=>/\.xml$/i.test(x.name)&&!/^primary_doc/i.test(x.name))
  if(files.length!==1)throw Error('Unexpected SEC information table')
  return holdings(await (await sec(f.root+files[0].name)).text())
 }
 const current=await read(periods[0]),f=reports.find(r=>r.period===periods[0]&&r.form==='13F-HR')
 const compare=periods.length===2&&reports.length===2&&Date.parse(periods[0])-Date.parse(periods[1])<100*86400000
 const prior=compare?await read(periods[1]):null
 const rows=Array.from(current,([key,r])=>{
  const old=prior?.get(key)
  return {...r,...f,person,role:'Manager',owner:'Managed holdings',side:'Holding',type:'Holding',delta:old?r.shares-old.shares:null}
 })
 return {rows,reports,note:'Original 13F reports · quarter-end values in USD. '+(compare?'Inferred unit changes for matching positions only. Splits can affect changes. Exited positions omitted.':'Comparison withheld due to amendment or missing quarter. See linked filings.')}
}
export function transactions(s,meta){
 const get=k=>field(s,k)
 const person=blocks(s,'reportingOwner').map(b=>field(b,'rptOwnerName')).join(', ')
 return blocks(s,'nonDerivativeTransaction').flatMap(b=>{
  const v=k=>field(b,k),code=v('transactionCode')
  if(!['P','S'].includes(code)||!person)return []
  const shares=number(v('transactionShares')),price=number(v('transactionPricePerShare'))
  const side=code==='P'?'Buy':'Sell'
  return [{...meta,person,role:'Reporting owner',owner:({D:'Direct',I:'Indirect'})[v('directOrIndirectOwnership')]||'Unknown',ticker:get('issuerTradingSymbol'),asset:get('issuerName'),detail:v('securityTitle'),date:v('transactionDate'),shares,price,low:price!==null&&shares!==null?price*shares:null,side,type:side}]
 })
}
async function insiders(){
 const atom=await (await sec('https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=4&owner=only&count=40&output=atom')).text()
 const ids=new Map(),rows=[],reports=[]
 for(const b of blocks(atom,'entry')){
  const url=b.match(/href="(https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d+\/([\d-]+)-index\.html?)"/)
  if(!url||!/^4(\/A)? - /.test(field(b,'title')))continue
  const id=url[2]
  if(!ids.has(id)||field(b,'title').includes('(Issuer)'))ids.set(id,{url:url[1],filed:b.match(/Filed:.*?(\d{4}-\d\d-\d\d)/)?.[1]||field(b,'updated').slice(0,10),form:field(b,'title').split(' ')[0]})
 }
 let failed=0
 for(const meta of ids.values()){
  try{
   const s=await (await sec(meta.url.replace(/-index\.html?$/,'.txt'))).text()
   if(!s.includes('<ownershipDocument>'))throw Error()
   rows.push(...transactions(s,meta));reports.push(meta)
  }catch{failed++}
 }
 if(!reports.length)throw Error('No Form 4 reports available')
 return {rows,reports,note:reports.length+' recent Form 4 filings sampled · '+failed+' unavailable. Only non-derivative P/S trades. Values estimated from shares × reported price. Amendments can repeat trades.'}
}
async function download(key){
 if(key==='insiders')return insiders()
 if(key!=='congress')return fund(key)
 const r=await fetch('https://www.capitolstockwatch.com/data/trades.json',{signal:AbortSignal.timeout(30000),redirect:'error'})
 if(!r.ok)throw Error('Congress feed returned '+r.status)
 return congress(await r.json())
}
const pending=new Map()
export async function disclosures(key,refresh){
 if(!['congress','insiders',...Object.keys(managers)].includes(key))throw Error('Unknown source')
 const file=cacheDir+'disclosures-'+key+'.json'
 const cached=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
 if(key==='congress'&&cached&&!cached.note.includes('through'))Object.assign(cached,summarizeCongress(cached.rows,cached.rows.length))
 if(!refresh||Date.now()-Date.parse(cached?.updated)<60000)return cached||{rows:[],note:'No saved data. Refresh to download public records.'}
 if(!pending.has(key))pending.set(key,download(key).then(data=>{
  if(!data.rows.length&&!data.reports?.length)throw Error('No supported records')
  data.updated=new Date().toISOString()
  fs.mkdirSync(cacheDir,{recursive:true})
  fs.writeFileSync(file+'.tmp',JSON.stringify(data));fs.renameSync(file+'.tmp',file)
  return data
 }).catch(e=>{if(!cached)throw e;return {...cached,warning:'Refresh failed · '+e.message+' · showing saved data'}}).finally(()=>pending.delete(key)))
 return pending.get(key)
}

// 13F identifiers distinguish voting classes even when issuer names are identical.
const securitySymbols=new Map(Object.entries({
 '02005N100':'ALLY','02079K107':'GOOG','02079K305':'GOOGL','025816109':'AXP','037833100':'AAPL','060505104':'BAC',
 '14040H105':'COF','166764100':'CVX','191216100':'KO','23331A109':'DHI','23918K108':'DVA','247361702':'DAL',
 '47233W109':'JEF','500754106':'KHC','501044101':'KR','526057104':'LEN','526057302':'LEN-B','530909100':'LLYVA',
 '530909308':'LLYVK','546347105':'LPX','55616P104':'M','615369105':'MCO','62944T105':'NVR','650111107':'NYT',
 '670346105':'NUE','674599105':'OXY','829933100':'SIRI','92343E102':'VRSN','H1467J104':'CB','T19377109':'BSP',
 '023135106':'AMZN','11271J107':'BN','42806J700':'HTZ','44267T102':'HHH','30303M102':'META','594918104':'MSFT',
 '76131D103':'QSR','812215200':'SEG','90353T100':'UBER'
}))
function issuerKey(s){
 return String(s||'').toUpperCase().replace(/\/[A-Z]+\/?$/,'').replace(/COMMON STOCK\s*$/,'').replace(/[.'’]/g,'').replace(/[^A-Z0-9]+/g,' ').trim().replace(/ INCORPORATED$/,' INC').replace(/ CORPORATION$/,' CORP')
}
export function disclosureSymbols(data,directory){
 if(!directory){
  try{directory=JSON.parse(fs.readFileSync(cacheDir+'tickers.json','utf8'))}catch{directory={}}
 }
 const names=new Map(),valid=new Set()
 for(const {title,ticker} of Object.values(directory)){
  valid.add(ticker)
  const name=issuerKey(title)
  names.set(name,names.has(name)?null:ticker)
 }
 return {...data,rows:data.rows.map(r=>{
  const reported=String(r.ticker||'').trim().toUpperCase().replace(/^([A-Z]+)\.([AB])$/,'$1-$2')
  if(reported&&!['N/A','NONE','NA','UNKNOWN','--','N/A.'].includes(reported))return {...r,ticker:reported}
  const id=r.detail?.split(' ')[0],mapped=securitySymbols.get(id)
  if(mapped&&(!valid.size||valid.has(mapped)))return {...r,ticker:mapped,symbolSource:'CUSIP match'}
  const key=issuerKey(r.asset),ticker=names.get(key)
  if(ticker&&key.length>=4&&/^(ST|Stock|CS)$/i.test(r.detail))return {...r,ticker,symbolSource:'SEC name match'}
  return {...r,ticker:''}
 })}
}
