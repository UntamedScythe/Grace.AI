// Personal corrections. A flagged reply can be worked into a correction, and only the person using this PC can approve it.
// A correction stays in the local vault with the flag it grew from. It never enters a prompt, changes a lesson or rule, or leaves this PC.
// Shared lessons are separate. They ship with an app update after a developer has reviewed and tested them.
const correctionKinds={knowledge:'Knowledge error',calculation:'Calculation error',interpretation:'Wrong financial interpretation',company:'Wrong company',period:'Wrong reporting period',evidence:'Missing evidence',unsupported:'Unsupported claim',confidence:'Too confident',agreement:'Agreed with a wrong premise',explanation:'Poor explanation',refusal:'Rejected a valid statement'}
// Only the first three can support an approval. The last covers news, an earlier answer, another person's view and what a price did afterwards.
const correctionSources={filing:'SEC filing or company report',standard:'Accounting standard or regulator',calculation:'Calculation from filed figures',other:'Anything else'}
const correctionTests={original:'The original question, asked again',unfamiliar:'New questions on the same subject',regressions:'Other answers that must stay the same'}
const correctionLimits={note:500,excerpt:400,question:500,proposal:600,evidence:600,test:300}
const correctionText=(v,max)=>typeof v==='string'?v.trim().slice(0,max):''
// The filed period a note is about. Undefined means that it names none. Null means that one was saved and can no longer be read.
// A reopened conversation keeps only the question, so a period written there counts as well.
const correctionIntervals={'fiscal year':'annual','quarter':'quarter','trailing twelve months':'ttm'}
const correctionLabel=/([A-Z0-9][A-Z0-9.^=-]{0,14}) (fiscal year|quarter|trailing twelve months) ended (\d{4}-\d{2}-\d{2}):? ?/
function correctionPeriod(r){
 const f=r.financial
 if(f===undefined){const m=String(r.question??'').match(correctionLabel);return m?{ticker:m[1],interval:correctionIntervals[m[2]],end:m[3]}:undefined}
 return f&&typeof f.ticker==='string'&&f.ticker&&Object.values(correctionIntervals).includes(f.interval)&&/^\d{4}-\d{2}-\d{2}$/.test(f.end)?{ticker:f.ticker,interval:f.interval,end:f.end}:null
}
// A flag from an earlier version has a topic, a date, a note and an excerpt. Everything else starts empty, and unknown values are dropped.
function readCorrection(r){
 const pick=(v,options)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(options,v)?v:'',period=correctionPeriod(r),tests=r.tests&&typeof r.tests==='object'?r.tests:{}
 const c={...r,...(r.financial!==undefined&&!period&&{financial:null}),kind:pick(r.kind,correctionKinds),question:correctionText(r.question,correctionLimits.question),proposal:correctionText(r.proposal,correctionLimits.proposal),source:pick(r.source,correctionSources),evidence:correctionText(r.evidence,correctionLimits.evidence),tests:Object.fromEntries(Object.keys(correctionTests).map(k=>[k,correctionText(tests[k],correctionLimits.test)])),state:['approved','rejected'].includes(r.state)?r.state:'open',enabled:r.enabled===true}
 // A stored approval counts only while everything behind it is still there.
 if(c.state==='approved'&&correctionMissing(c).length)c.state='open'
 if(c.state!=='approved')c.enabled=false
 return c
}
// The steps in order. Each one names what is still needed before a decision.
function correctionMissing(c){
 return [!c.kind&&'the kind of mistake',!c.proposal&&'a proposed correction',!c.evidence&&'the evidence for it',c.evidence&&!c.source&&'the kind of evidence',c.source==='other'&&'a filing, an accounting standard or a calculation. News, earlier answers and price moves do not settle it',...Object.entries(correctionTests).map(([k,t])=>!c.tests[k]&&'a result for: '+t[0].toLowerCase()+t.slice(1))].filter(Boolean)
}
function correctionStage(c){
 if(c.state==='approved')return c.enabled?'Approved · shown with similar questions':'Approved · turned off'
 if(c.state==='rejected')return 'Rejected'
 return !c.proposal?'Identified':!c.evidence||!c.source||c.source==='other'?'Proposed · needs evidence':Object.values(c.tests).some(t=>!t)?'Evidence recorded · needs testing':'Ready for your decision'
}
// A changed proposal is a new proposal, so its old tests and approval no longer count.
function editCorrection(c,changes){
 const next=readCorrection({...c,...changes,tests:{...c.tests,...changes.tests}}),moved=['kind','proposal','source','evidence'].some(k=>k in changes&&next[k]!==c[k])
 if(moved){for(const k of Object.keys(correctionTests))if(next.tests[k]===c.tests[k])next.tests[k]='';}
 if(moved||c.state==='approved'&&Object.keys(correctionTests).some(k=>next.tests[k]!==c.tests[k])){next.state='open';next.enabled=false;delete next.decided}
 return next
}
function decideCorrection(c,decision,at=new Date().toISOString()){
 if(!['approved','rejected'].includes(decision))throw Error('Choose approve or reject.')
 const missing=correctionMissing(c)
 if(decision==='approved'&&missing.length)throw Error('Still needed: '+missing.join('; ')+'.')
 return {...c,state:decision,enabled:decision==='approved',decided:at}
}
const correctionCommon=new Set('about above after again also and any are because been before being between both but can company could did does doing down each for from had has have her here how into its just like made make many more most much not now off one only other our out over same should some such than that the their them then there these they this those through too under until very was were what when where which while who why will with would year years you your'.split(' '))
const correctionWords=t=>new Set((String(t).replace(correctionLabel,' ').toLowerCase().match(/[a-z]{3,}/g)||[]).filter(w=>!correctionCommon.has(w)).map(w=>w.replace(/(?:ing|ed|es|s)$/,'')))
// Approved corrections that belong beside a reply: the same company, the same filed period if the note has one, and a similar question.
// Similar means two words in common, or the same single word when that is all either question has.
function correctionsFor(items,{topic,question,financial}){
 const asked=correctionWords(question),years=t=>String(t).replace(correctionLabel,' ').match(/\b(?:19|20)\d{2}\b/g)||[]
 const alike=c=>{const words=[...correctionWords(c.question||c.note)],shared=words.filter(w=>asked.has(w)).length;return shared>=2||shared===1&&words.length===1&&asked.size===1}
 const fits=c=>{
  const p=correctionPeriod(c)
  if(p)return !!financial&&['ticker','interval','end'].every(k=>financial[k]===p[k])
  const named=years(c.question)
  return p===undefined&&(!named.length||named.some(y=>financial?String(financial.end).startsWith(y):years(question).includes(y)))
 }
 return items.map(readCorrection).filter(c=>c.state==='approved'&&c.enabled&&c.topic===topic&&fits(c)&&alike(c)).slice(0,2)
}
if(typeof module!=='undefined')module.exports={correctionKinds,correctionSources,correctionTests,correctionLimits,readCorrection,correctionMissing,correctionStage,editCorrection,decideCorrection,correctionPeriod,correctionsFor}
