// Ollama emits one JSON object per line. A network chunk can split a UTF-8 character.
export async function readGeneration(response,emit){
 let buffer='',content=''
 const decoder=new TextDecoder()
 function consume(line){
  if(!line.trim())return
  const item=JSON.parse(line)
  if(item.error)throw Error('Ollama · '+String(item.error).slice(0,350))
  const text=item.message?.content
  if(text){content+=text;emit({text})}
  if(item.done===true)return {...item,message:{content}}
 }
 for await(const chunk of response.body){
  buffer+=decoder.decode(chunk,{stream:true})
  const lines=buffer.split('\n')
  buffer=lines.pop()
  for(const line of lines){
   const done=consume(line)
   if(done)return done
  }
 }
 const done=consume(buffer+decoder.decode())
 if(!done)throw Error('Ollama stopped before the answer finished. Try again.')
 return done
}

// `select` narrows the screen to the evidence a question needs. Definitions, reviews and other callers do without it.
export function contextFor(question,rows,history,select=r=>r){
 const q=question.trim()
 if(!rows||rows.review)return {rows:rows?.company?{...rows,company:companyContext(rows.company)}:rows,history:history.slice(-6)}
 // Only standalone definitions omit the screen and prior conversation.
 if(/^(?:what (?:is|does)|explain|define) (?:the )?(?:rsi|macd|p\/e|pe ratio|(?:(?:basic|diluted) )?(?:eps|earnings per share)|free cash flow|fcf|vwap|bollinger bands)(?: mean| indicator)?[?.!]*$/i.test(q))
  return {definition:true,history:[],rows:{}}
 const data={...rows}
 if(Array.isArray(data.companies))data.companies=data.companies.map(companyContext)
 if(data.limits)data.limits=companyContext(data.limits)
 // The dashboard's chart change covers the whole visible range. Say so, or models call it a daily move.
 if(Number.isFinite(data.chart?.changePct)){
  const {changePct,...chart}=data.chart
  data.chart={...chart,visibleRangeChangePct:changePct}
 }
 // "Free cash flow" is a company metric, not the cash in an account.
 const personal=q.replace(/\b(?:free |operating )?cash flows?\b|\bbalance sheets?\b|\bshares outstanding\b/gi,' ')
 const broad=/\b(portfolio|positions?|allocations?|holdings?|exposure|own|shares|transactions?|gains?|losses?|my stocks|balance|cash|account|ledger|bought|sold|cost basis|investments?)\b/i.test(personal)
 const paper=/\b(simulation|simulated|strategy|practice|paper|your trades|your account)\b/i.test(q)
 const multi=broad||paper||/\b(compare|versus|vs|both|these|watchlist|screen|scan|all|rank|stocks|companies|peers|market|them|best|worst)\b/i.test(q)
 const words=new Set(q.toUpperCase().match(/[A-Z][A-Z0-9.-]*/g)||[])
 const matches=row=>row.ticker===rows.selected||words.has(row.ticker)
 const selectedOnly=rows.selected&&(words.has(rows.selected)||/\b(this (stock|company|chart)|current chart|selected stock)\b/i.test(q))
 if(!multi&&selectedOnly){
  for(const key of ['companies','quotes'])if(Array.isArray(data[key]))data[key]=data[key].filter(matches)
  if(!/\b(alerts?|briefing|notifications?)\b/i.test(q))delete data.alerts
  if(!/\b(thresholds?|limits?|screening)\b/i.test(q))delete data.limits
  delete data.simulation
 }
 if(!multi&&selectedOnly&&!/\b(my|mine|me|i|we|our|trade|buy|sell|hold|risk|weight|diversification|returns?)\b/i.test(q))delete data.portfolio
 return {rows:select(data),history:history.slice(selectedOnly&&!multi?-2:-6)}
}

export const sampleQuestion='A fictional company had revenue of 100 million last year and 120 million this year. What was the percentage increase? Answer in one sentence.'
export const sampleRows={selected:'DEMO',companies:[{ticker:'DEMO',company:'Fictional example',growth:20}],latestDaily:{c:25,v:100000},chart:{interval:'day',indicators:['RSI','MACD']}}

export const briefFormat={
 type:'object',additionalProperties:false,required:['answer','points'],
 properties:{answer:{type:'string'},points:{type:'array',maxItems:3,items:{type:'string'}}}
}
export function replyStyle(question){
 const detailed=/\b(deep dive|in[- ]depth|detailed|in detail|step[- ]by[- ]step|full (analysis|report|breakdown)|more detail[s]?|comprehensive|expand on)\b/i.test(question)
 return detailed?{instructions:'Give the requested detail in short sections with bold labels. Start with a direct conclusion.'}:
 {format:briefFormat,instructions:'Return JSON only. Put the direct conclusion and key uncertainty in "answer" (one or two short sentences). In "points" give zero to three short supporting facts or risks as strings, most important first. Use **bold** for key figures. Aim for under 100 words total. Each point must add new evidence, a conflict, a limitation or what would invalidate the view. State each figure once. Do not repeat the conclusion or end with an offer.'}
}

// Answer length. An explicit request for detail in the question wins over the saved choice.
export const depths=['quick','analyst','deep']
export const deepParts={conclusion:'Conclusion',evidence:'Evidence',counter:'Counterevidence',risks:'Risks',limits:'Limitations'}
const deepFormat={type:'object',additionalProperties:false,required:Object.keys(deepParts),properties:Object.fromEntries(Object.keys(deepParts).map(k=>[k,{type:'string'}]))}
export function depthStyle(question,depth){
 const usual=replyStyle(question)
 if(!usual.format)return {...usual,depth:'deep',tokens:1400,read:r=>finalReply(r)}
 if(depth==='quick')return {depth,tokens:320,sentences:4,format:{type:'object',additionalProperties:false,required:['answer'],properties:{answer:{type:'string'}}},read:r=>writtenReply(r),
  instructions:'Return JSON only. In "answer" write two to four short sentences with the conclusion, the best evidence and the key uncertainty. Use under 70 words in total. State each figure once. No lists or closing offers.'}
 if(depth==='deep')return {depth,tokens:1400,format:deepFormat,read:r=>writtenReply(r,deepParts),
  instructions:'Return JSON only. Fill each field with two to four plain sentences. "conclusion" answers the question directly. "evidence" gives supplied facts with their dates. "counter" gives the strongest evidence against the conclusion. "risks" says what could go wrong and what would invalidate the view. "limits" says what is missing or unverified. Do not repeat a point in two fields.'}
 return {...usual,depth:'analyst',tokens:384,read:r=>finalReply(r,true)}
}
export function finalReply(result,structured){
 const retry=()=>{throw Error('Grace did not finish a clear answer. Try a narrower question or a different model.')}
 if(result.done_reason==='length')retry()
 let text=result.message?.content?.trim()
 if(!text)retry()
 text=text.replace(/<think>[\s\S]*?<\/think>/gi,'').trim()
 if(structured){
  let data
  try{data=JSON.parse(text)}catch{retry()}
  if(typeof data?.answer!=='string'||!data.answer.trim()||!Array.isArray(data.points)||data.points.length>3||data.points.some(p=>typeof p!=='string'))retry()
  const points=data.points.map(p=>p.trim()).filter(Boolean)
  text=data.answer.trim()+(points.length?'\n\n'+points.map(p=>'• '+p).join('\n'):'')
 }
 if(!text||/<\/?think>|^(?:[•#*\s-]*)(?:we are given\b|the user (?:asks|wants|is asking)\b|(?:my )?(?:plan|thinking|analysis plan)\s*:|i need to (?:analyze|answer|respond)\b)/im.test(text))retry()
 return text
}

// Some small models write out their planning unless they fill a field.
export const writtenFormat={type:'object',additionalProperties:false,required:['answer'],properties:{answer:{type:'string'}}}
export const writtenRule=' Return JSON with only the finished text in "answer". Omit planning.'
// A report must fill its sections. A title alone is not a report.
export const reportParts={conclusion:'Conclusion',business:'Business quality',cash:'Cash flow',risks:'Warning signs',counter:'Counterargument',missing:'Missing evidence',watch:'What to watch'}
export const reportFormat={type:'object',additionalProperties:false,required:Object.keys(reportParts),properties:Object.fromEntries(Object.keys(reportParts).map(k=>[k,{type:'string'}]))}
export function writtenReply(result,parts){
 const text=finalReply(result)
 if(!text.startsWith('{'))return text
 let answer
 try{
  const data=JSON.parse(text)
  if(parts){
   const filled=Object.keys(parts).filter(k=>typeof data[k]==='string'&&data[k].trim())
   if(filled.includes('conclusion')&&filled.length>=Math.min(5,Object.keys(parts).length-1))answer=filled.map(k=>'**'+parts[k]+'**\n'+data[k].trim()).join('\n\n')
  }else answer=data.answer
 }catch{ /* An unreadable reply is unfinished. */ }
 return finalReply({message:{content:typeof answer==='string'?answer:''}})
}

// 'eps' is a growth percentage in screening rows only. Never send it as a dollar field.
export function companyContext(row){
 if(!row||!Object.hasOwn(row,'eps'))return row
 const {eps,...company}=row
 company.annualDilutedEpsGrowthPct=eps
 if(row.sources?.eps){
  const {eps:source,...sources}=row.sources
  company.sources={...sources,annualDilutedEpsGrowthPct:source}
 }
 return company
}

const epsWords=/\beps\b|\bearnings\s+per\s+share\b|\bnet income\s*(?:\/|divided by|per)\s*(?:weighted.average\s+)?shares?\b/i
export function asksEps(question,history){
 return epsWords.test(question)||(/\bnot growth\b/i.test(question)&&history.slice(-2).some(m=>epsWords.test(m.content)))
}

// Answer simple lookups from exact SEC periods. Leave analysis and comparisons to chat.
export function epsLookup(question,ticker,report){
 const q=question.toLowerCase().replace(/[’']s\b/g,'').replace(/[?!.,/()$]/g,' ')
 const other=q.split(/\s+/).filter(w=>w&&w!==ticker.toLowerCase()&&!/^(?:what|is|was|are|the|its|their|for|of|on|in|this|stock|company|give|tell|show|me|please|can|you|i|want|actual|no|nope|not|growth|basic|diluted|eps|earnings|per|share|net|income|shares|outstanding|divided|by|weighted|average|latest|last|current|reported|gaap|ttm|trailing|12|twelve|months|annual|year|fiscal|fy|quarter|quarterly|qtr|and|yoy|ratio|dollars|usd)$/.test(w))
 if(other.length)return
 if(/\bbasic\b/.test(q)&&/\bdiluted\b/.test(q))return ['diluted','basic'].map(k=>epsLookup(q.replaceAll(k,' '),ticker,report)).join('\n\n')
 const growth=/\bgrowth\b/.test(q)&&!/\bnot growth\b/.test(q)
 const missing='Refresh SEC financials for '+ticker+' to check the latest filings.'
 if(!report)return ticker+(/\bbasic\b/.test(q)?' basic':' diluted')+' EPS is unavailable in saved SEC data. '+missing
 const basic=/\bbasic\b/.test(q),key=basic?'basicEPS':'eps',kind=basic?'basic':'diluted'
 const fy=report.annual.at(-1),quarter=report.quarter.at(-1),ttm=report.ttm.at(-1)
 const latest=[fy?.end,quarter?.end,ttm?.end].filter(Boolean).sort().at(-1)
 const lines=report.coverageNote?['Note. '+report.coverageNote]:[]
 function show(label,row){
  const number=row?.d[key]?.v
  if(!Number.isFinite(number))return
  const ref=report.refs[row.d[key].ids[0]]
  const usd=number.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:6})
  lines.push('• '+label+' ended '+row.end+' **'+usd+'** per share ('+ref.form+', filed '+ref.filed+').')
 }
 if(/\b(ttm|trailing|12|twelve)\b/.test(q)){
  if(ttm&&ttm.end===latest)show('TTM',ttm)
  if(!lines.length)lines.push('No directly reported TTM figure in the saved filings. Other periods are listed separately.')
 }
 if(!fy||quarter?.end>fy.end)show('Quarter',quarter)
 show('Fiscal year',fy)
 if(growth){
  const prev=report.annual.at(-2),base=prev?.d[key]?.v,current=fy?.d[key]?.v
  // Figures filed on either side of a split use different share counts.
  const filed=[prev,fy].map(r=>report.refs[r?.d[key]?.ids?.[0]]?.filed).sort()
  const split=report.qualitySplits?.some(d=>d>filed[0]&&d<=filed[1])
  if(!split&&base>0&&Number.isFinite(current)&&Date.parse(fy.start)-Date.parse(prev.end)===86400000){
   lines.push('Annual '+kind+' EPS growth vs '+prev.end+' **'+((current/base-1)*100).toFixed(2)+'%**.')
  }else lines.push('Comparable annual EPS growth unavailable.')
 }
 if(!lines.some(l=>l.startsWith('•')))return ticker+' '+kind+' EPS is unavailable for the requested periods. '+missing
 if(/\bnot growth\b|\bshares\b/.test(q))lines.push('Diluted EPS uses weighted-average shares adjusted for dilutive securities. EPS growth is a percentage.')
 return '**'+ticker+' '+kind+' EPS** · saved SEC filings\n'+lines.join('\n')
}
