import {cacheDir} from './locations.mjs'
import fs from 'node:fs'
import {sec} from './evidence.mjs'
function attr(s,k){return s.match(new RegExp('\\b'+k+'\\s*=\\s*["\\x27]([^"\\x27]+)["\\x27]','i'))?.[1]}
export function readSegments(html,annual){
 const contexts=new Map(),dates=new Map(annual.map(r=>[r.start+'|'+r.end,r]))
 const groups=new Map(),units=new Set()
 for(const m of html.matchAll(/<xbrli:unit\b([^>]*)>([\s\S]*?)<\/xbrli:unit>/gi))if(/<xbrli:measure>\s*iso4217:USD\s*<\/xbrli:measure>/i.test(m[2])&&!/divide/i.test(m[2]))units.add(attr(m[1],'id'))
 for(const m of html.matchAll(/<xbrli:context\b([^>]*)>([\s\S]*?)<\/xbrli:context>/gi)){
  const body=m[2],members=[...body.matchAll(/<xbrldi:explicitMember\b([^>]*)>\s*([^<\s]+)\s*</gi)]
  const external=members.some(m=>/:ExternalCustomers?Member$/i.test(m[2]))
  const dims=members.filter(m=>!/:OperatingSegmentsMember$|:ExternalCustomers?Member$/i.test(m[2]))
  if(dims.length!==1||/typedMember/i.test(body))continue
  const axis=attr(dims[0][1],'dimension'),member=dims[0][2]
  const kind=/Geograph|Region|Country|Countries/i.test(axis)?'Geography':/ProductOrService|ProductLine/i.test(axis)?'Product or service':/BusinessSegment|OperatingSegment|ReportableSegment/i.test(axis)?'Business segment':''
  const start=body.match(/<xbrli:startDate>([^<]+)/i)?.[1],end=body.match(/<xbrli:endDate>([^<]+)/i)?.[1]
  if(!kind||!dates.has(start+'|'+end))continue
  contexts.set(attr(m[1],'id'),{external,axis,member,kind,end,total:dates.get(start+'|'+end).d.revenue.v})
 }
 for(const m of html.matchAll(/<ix:nonFraction\b([^>]*)>([\s\S]*?)<\/ix:nonFraction>/gi)){
  const a=m[1],tag=attr(a,'name'),ctx=contexts.get(attr(a,'contextRef'))
  if(!ctx||!units.has(attr(a,'unitRef'))||!/^us-gaap:(RevenueFromContractWithCustomer(?:Excluding|Including)AssessedTax|Revenues|SalesRevenueNet)$/.test(tag))continue
  const raw=m[2].replace(/&#8212;|&mdash;/g,'-').replace(/<[^>]+>|[,\s]|&nbsp;/g,'')
  const v=(/^(?:-|–|—)$/.test(raw)?0:Number(raw))*10**Number(attr(a,'scale')||0)*(attr(a,'sign')==='-'?-1:1)
  if(!Number.isFinite(v)||!raw)continue
  const {axis,member,kind,end,total}=ctx,key=axis+'|'+tag+'|'+end+'|'+ctx.external
  if(!groups.has(key))groups.set(key,{external:ctx.external,kind,axis,tag,end,total,parts:new Map()})
  const g=groups.get(key)
  if(g.parts.has(member)&&g.parts.get(member)!==v)g.conflict=true
  g.parts.set(member,v)
 }
 const out=[]
 for(const g of [...groups.values()].sort((a,b)=>Number(b.external)-Number(a.external))){
  const {axis,kind,tag,end,total,parts}=g
  if(parts.size>2&&parts.has('us-gaap:ProductMember')&&parts.has('us-gaap:ServiceMember')){
   const details=[...parts].filter(([m])=>!['us-gaap:ProductMember','us-gaap:ServiceMember'].includes(m))
   if(Math.abs(details.reduce((n,[,v])=>n+v,0)-parts.get('us-gaap:ProductMember'))<total*.002)parts.delete('us-gaap:ProductMember')
  }
  const sum=[...parts.values()].reduce((a,b)=>a+b,0)
  if(g.conflict||parts.size<2||!(total>0)||Math.abs(sum-total)>total*.002||out.some(x=>x.axis===axis&&x.end===end))continue
  out.push({external:g.external,axis,kind,tag,end,total,parts:[...parts].map(([member,v])=>({member,v}))})
 }
 return out.sort((a,b)=>b.end.localeCompare(a.end))
}
export async function segmentReport(cik,annual,refresh=false){
 const file=cacheDir+'segments-'+cik+'.json'
 if(!refresh)return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null
 const recent=(await (await sec('https://data.sec.gov/submissions/CIK'+cik+'.json')).json()).filings.recent
 const i=recent.form.indexOf('10-K'),doc=recent.primaryDocument[i],id=recent.accessionNumber[i]
 if(i<0||!/^[a-z0-9._-]+\.html?$/i.test(doc)||!/^\d{10}-\d\d-\d{6}$/.test(id))throw Error('No suitable annual filing.')
 const url='https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+id.replaceAll('-','')+'/'+doc
 const rows=readSegments(await (await sec(url)).text(),annual)
 const r={url,rows,filed:recent.filingDate[i],end:recent.reportDate[i]}
 fs.writeFileSync(file,JSON.stringify(r))
 return r
}
