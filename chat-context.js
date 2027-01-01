// Keep a conversation, the open chart and each reply on the company they belong to.
// A choice covers one combination of conversation, chart and drafted setup. A change to any of them asks again.
let chatChoice={key:'',value:''}
const isSymbol=t=>/^[A-Z][A-Z0-9-]{0,12}$/.test(t||'')
const draftHolds=()=>!!draftedText&&$('q').value.includes(draftedText)&&isSymbol(draftedTicker)
// Send the source separately. Only the unchanged, generated portion belongs to it.
function draftInfo(question){
 if(!draftedText||!question.includes(draftedText))return {}
 return {supplied:draftedText,...(draftedFrame&&isSymbol(draftedTicker)&&{chartOrigin:{ticker:draftedTicker,frame:draftedFrame}})}
}
// One saved financial period attached to the draft. The request names it and the server finds the figures.
// Any draft written over it by a chart, a voice command or another tool detaches it.
let financialPick=null
function attachedPeriod(){
 if(financialPick&&(draftedText||$('q').value!==financialPick.last))financialPick=null
 return financialPick
}
const periodTitle=f=>f.ticker+' '+finPeriodName(f.interval,f.end)
function draftFinancial(financial,text=''){
 const q=$('q'),held=attachedPeriod()
 if(q.value.trim()&&q.value!==held?.text&&!confirm('Replace your unsent chat draft?'))return
 draftedText=draftedTicker=draftedFrame=''
 // The question names its own company and period, so it still reads correctly if the attachment is removed.
 q.value=text?(periodTitle(financial)+': '+text).slice(0,q.maxLength):''
 financialPick={financial,text:q.value,last:q.value}
 location.hash='desk';panel('Chat');$('chatState').textContent='Review the question, then send. The chart stays on '+selected+'.';showAlignment();q.focus()
}
function showAttached(issue){
 const pick=attachedPeriod(),box=$('finPick')
 if(!pick){box.hidden=true;box.replaceChildren();return}
 const f=pick.financial,line=element('div'),remove=act('Remove',()=>{financialPick=null;showAlignment();$('q').focus()})
 remove.type='button';remove.setAttribute('aria-label','Remove the attached financial period')
 line.append(element('span','Financials · '+periodTitle(f)+(f.compare?', compared with '+f.compare:'')),remove)
 box.replaceChildren(line);box.classList.toggle('asked',!!issue);box.hidden=false
 if(!issue)return
 const text=element('p',issue.text),row=element('div');text.setAttribute('role','alert')
 for(const o of issue.options||[]){
  const b=act('Use '+o.label,()=>{
   // The comparison period belongs to the old choice. The server pairs the new one.
   const {compare,...rest}=f,next={...rest,interval:o.interval,end:o.end},q=$('q')
   if(q.value.includes(periodTitle(f)))q.value=q.value.replace(periodTitle(f),periodTitle(next))
   financialPick={financial:next,text:q.value,last:q.value};showAlignment();$('chatState').textContent='Period changed. Review the question, then send.';q.focus()
  });b.type='button';row.append(b)
 }
 const plain=act('Ask without these figures',()=>{financialPick=null;showAlignment();$('chatState').textContent='The attached period was removed.';$('q').focus()});plain.type='button';row.append(plain)
 box.append(text,row);row.querySelector('button').focus()
}
function alignment(){
 const drafted=draftHolds(),said=historyLog.filter(m=>m.role==='user').at(-1)?.topic
 const subject=drafted?draftedTicker:isSymbol(said)?said:''
 const split=!!subject&&isSymbol(selected)&&subject!==selected
 const key=JSON.stringify([currentThread,subject,selected,drafted?draftedText:''])
 return {subject,drafted,split,key,choice:split&&chatChoice.key===key?chatChoice.value:''}
}
function rememberChoice(value){chatChoice={key:alignment().key,value}}
function showAlignment(asked=false){
 const a=alignment(),box=$('chatNotice'),pick=attachedPeriod(),open=a.split&&!a.choice&&!pick
 showAttached()
 $('q').placeholder=pick?'Ask about '+periodTitle(pick.financial)+'…':a.choice==='stay'?'Ask about '+a.subject+'…':'Ask about this chart…'
 if(!open){box.hidden=true;box.dataset.key='';box.replaceChildren();return a}
 if(box.dataset.key!==a.key){
  const choice=(label,fn)=>{const b=act(label,()=>{if(chatBusy){$('chatState').textContent='Wait for the current reply.';return}fn()});b.type='button';return b}
  const text=element('p'),row=element('div')
  row.append(choice('Switch conversation',()=>switchConversation().catch(e=>{$('chatState').textContent=e.message})),
   choice('Continue with '+a.subject,()=>{rememberChoice('stay');showAlignment();$('chatState').textContent='Discussing '+a.subject+'. The open chart is '+selected+'.';$('q').focus()}),
   choice('Compare both',()=>compareDraft([a.subject,selected])))
  box.replaceChildren(text,row);box.dataset.key=a.key
 }
 const note='You’re viewing '+selected+' while '+(a.drafted?'your draft is about ':'discussing ')+a.subject+'.'+(asked?' Choose which company to use before sending.':'')
 if(box.firstChild.textContent!==note)box.firstChild.textContent=note
 box.classList.toggle('asked',asked);box.hidden=false
 return a
}
// Open the latest conversation about the chart's company, or start one. The draft stays.
async function switchConversation(){
 const target=selected,from=generation
 chatBusy=true
 let found
 try{
  const list=(await vault('list',{query:target})).filter(c=>c.id!==currentThread).slice(0,8)
  for(const c of list){const full=await vault('open',{id:c.id});if(full.messages.filter(m=>m.role==='user').at(-1)?.topic===target){found=full;break}}
 }finally{chatBusy=false}
 if(target!==selected||from!==generation){showAlignment();return}
 displayThread(found)
 const a=alignment()
 // A drafted setup names its own company. Say so once and respect it.
 if(a.split&&a.drafted)rememberChoice('switch')
 showAlignment()
 $('chatState').textContent=(found?'Opened your '+target+' conversation.':'New '+target+' conversation.')+(a.split&&a.drafted?' Your draft still names '+a.subject+'. Edit it if you meant '+target+'.':'')
 $('q').focus()
}
// Prepared for review. Nothing is sent.
function compareDraft(pair){
 const q=$('q'),own=q.value.trim(),text='Compare '+pair.join(' and ')+(own?'. '+own:' on growth, profitability, valuation and risk, with dates.')
 if(text.length>q.maxLength){$('chatState').textContent='Shorten your draft to compare both companies.';return}
 rememberChoice('compare')
 q.value=text;showAlignment();q.focus()
 $('chatState').textContent='Review the comparison, then send. Only the '+selected+' chart is open.'
}
function holdDraft(text){
 chatChoice={key:'',value:''}
 $('chatState').textContent=text
 showAlignment(true)
 $('chatNotice').querySelector('button')?.focus()
 if(vQuestion){voiceChatFailure();vStatus('Choose a company in chat, then send.')}
}
// Decide the company before anything is saved or sent. Returns nothing while the choice is open.
async function settleSubject(question,review){
 const a=alignment()
 if(a.choice==='stay')return {topic:a.subject,subjects:[a.subject]}
 if(a.drafted&&!a.choice){holdDraft('Your draft is not sent.');return}
 if(review&&![selected,a.subject].includes(review.scope))return {topic:a.subject,subjects:[]}
 let scope
 chatBusy=true
 try{scope=await api({kind:'chatScope',question,selected,known:[...symbols],...draftInfo(question)})}
 catch(e){voiceChatFailure();$('chatState').textContent=e.message;return}
 finally{chatBusy=false}
 if(alignment().key!==a.key||$('q').value.trim()!==question){holdDraft('The chart or draft changed. Check it, then send again.');return}
 if(scope.targets.length)return {topic:scope.targets.includes(a.subject)?a.subject:scope.targets.includes(selected)?selected:a.subject,subjects:[]}
 // Greetings, definitions, account questions and unknown names do not depend on the chart.
 if(scope.standalone||scope.unmatched.length||scope.ambiguous.length||scope.account&&!scope.technical)return {topic:a.subject,subjects:[]}
 holdDraft('Your draft is not sent.')
}
// Copy the screen before the first await, so a later chart change cannot enter this request.
function captureTurn(question,{topic,subjects},review,spoken){
 const memories=contextGrace(question),own=topic===selected
 const rowsNow=review?{review,profile:memories.profile,mode:memories.mode,...(review.scope===topic&&own?{selected:topic,chart:contextPanel(),company:rows.find(r=>r.ticker===topic),pastDecisions:memories.pastDecisions.filter(d=>d.ticker===topic)}:{})}:{...memories,alerts:alertContext(),portfolio:walletContext(),simulation:paperContext(),...contextPanel(),selected,priceCoverage:allBars[selected]?.health,latestDaily:series.at(-1),limits,companies:[...rows].sort((a,b)=>Number(b.ticker===selected)-Number(a.ticker===selected)).slice(0,10),quotes:quotes.filter(r=>!r.error).sort((a,b)=>Number(b.ticker===selected)-Number(a.ticker===selected)).slice(0,8).map(chatQuote)}
 return {question,topic,at:new Date(),request:structuredClone({question,...draftInfo(question),...(subjects.length&&{subjects}),...($('online').checked&&{online:true}),depth:$('depth').value,spoken,topic,rows:rowsNow,history:review?[]:historyLog.slice(-6).map(m=>({role:m.role,content:'['+(m.topic||'Earlier')+'] '+m.content.slice(0,1400)})),
  // Your own earlier questions, only to see which company they were about.
  ...(!review&&{asked:historyLog.filter(m=>m.role==='user').slice(-40).map(m=>({role:'user',content:'['+(m.topic||'Earlier')+'] '+m.content.slice(0,400)}))})})}
}
// Send a question about the attached period. Nothing from the chart, accounts or earlier messages goes with it.
async function sendFinancial(pick,question){
 const {financial,text}=pick,supplied=text&&question.includes(text.trim())?text.trim():'',body={question,financial,...(supplied&&{supplied})}
 let scope
 chatBusy=true
 try{scope=await api({kind:'financialScope',...body,known:[...symbols]})}
 catch(e){voiceChatFailure();$('chatState').textContent=e.message;return}
 finally{chatBusy=false}
 if(attachedPeriod()!==pick||$('q').value.trim()!==question){$('chatState').textContent='The draft changed. Check it, then send again.';return}
 if(scope.issue){$('chatState').textContent='Your draft is not sent.';showAttached(scope);return}
 const turn={question,topic:financial.ticker,at:new Date(),request:structuredClone({...body,topic:financial.ticker,depth:$('depth').value})}
 if($('draftDialog').open)$('collapseDraft').click()
 financialPick=null;$('q').value='';bubble('You · '+turn.topic,question)
 await runTurn(turn)
}
async function sendDraft(){
 if(gamingPaused){$('chatState').textContent='Resume Grace in Performance to chat.';return}
 const question=$('q').value.trim()
 if(!question||chatBusy)return
 panel('Chat')
 const intent=chatIntent(question),a=alignment(),pick=attachedPeriod()
 if(pick&&!intent)return sendFinancial(pick,question)
 let review=intent?null:reviewForQuestion(question),about={topic:a.split?a.subject:selected,subjects:[]}
 // With one company there is nothing to settle, so the screen is copied before anything can change.
 if(!intent&&a.split){
  about=await settleSubject(question,review)
  if(!about)return
  if(review&&about.topic!==selected)review=reviewForQuestion(question,about.topic)
 }
 const spoken=takeVoiceQuestion(question)
 const turn=intent?{question,topic:about.topic,at:new Date(),request:{question,topic:about.topic}}:captureTurn(question,about,review,spoken!=null)
 turn.choice=a.choice
 if($('draftDialog').open)$('collapseDraft').click()
 $('q').value='';bubble('You · '+turn.topic,question)
 await runTurn(turn,{voice:spoken})
}
// Ask for one reply. A retry or a deeper reply uses the saved copy of the original request and adds no second question.
async function runTurn(turn,{voice=null,extra={},title='',node}={}){
 if(chatBusy)return
 if(gamingPaused){$('chatState').textContent='Resume Grace in Performance to chat.';return}
 const token=generation
 chatBusy=true;$('send').disabled=true;$('chatState').textContent='Saving…'
 const msg=node||bubble('Grace','Working locally…'),job=beginChat(msg)
 try{
  if(!turn.saved){
   // A short local write. Cancelling waits for it, so the question is never saved twice.
   const saved=await api({kind:'storage',action:'append',content:turn.question,id:currentThread,topic:turn.topic})
   turn.saved=true;turn.request.thread=currentThread=saved.id
   if(!historyLog.length)$('threadName').textContent=(turn.topic+' · '+turn.question).slice(0,80)
   historyLog.push({topic:turn.topic,role:'user',content:turn.question})
   // Sending the draft clears it. The company chosen for it still stands.
   if(turn.choice&&alignment().split)rememberChoice(turn.choice)
   showAlignment()
  }
  const {answer,instant,context}=await job.ask({...turn.request,...extra})
  if(token===generation){
   markdown(msg,'Grace'+(title?' · '+title:'')+'\n'+answer)
   historyLog.push({topic:turn.topic,role:'assistant',content:answer})
   replyTools(msg,turn,{answer,instant,context,extra})
   voiceAnswer(answer,voice);job.finish(instant)
   if(title&&turn.topic!==selected)$('chatState').textContent='Saved locally · Used the '+turn.topic+' evidence from '+turn.at.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.'
   $('messages').scrollTop=msg.offsetTop-$('messages').offsetTop
  }
 }catch(e){
  voiceChatFailure();job.fail(e)
  if(!turn.saved){if(!$('q').value)$('q').value=turn.question}
  else if(token===generation)msg.append(act('Try again',()=>{if(!chatBusy)runTurn(turn,{extra,title,node:msg})}))
 }finally{job.close();chatBusy=false;$('send').disabled=false;if(!chatIntent(turn.question)?.answer)statusAI()}
}
// Actions for a reply made in this session. They stay on its own question, company and evidence.
function replyTools(msg,turn,{answer,instant,context,extra}){
 const row=element('div');row.className='replyTools'
 if(context?.label){const given=element('small','Context supplied · '+context.label);given.className='given';msg.append(given)}
 msg.append(row)
 if(context?.evidence?.length){
  const list=element('ul');list.hidden=true;list.className='evidence'
  for(const e of context.evidence){
   const item=element('li',e.symbol+' · '+e.text)
   if(e.source){item.append(' · ');if(/^https:\/\//.test(e.url||'')){const a=element('a',e.source+' ↗');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';item.append(a)}else item.append(e.source)}
   for(const s of e.more||[])if(/^https:\/\//.test(s.url||'')){const a=element('a',s.source+' ↗');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';item.append(', ',a)}
   list.append(item)
  }
  const show=act('Show evidence',()=>{list.hidden=!list.hidden;show.textContent=list.hidden?'Show evidence':'Hide evidence';show.setAttribute('aria-expanded',!list.hidden)})
  show.setAttribute('aria-expanded',false);row.append(show);msg.append(list)
 }
 if(context?.openChart&&isSymbol(context.openChart.ticker)){
  const {ticker,frame}=context.openChart
  row.append(act('Open '+ticker+' chart',()=>{
   if(ticker!==selected)choose(ticker)
   if([...$('frame').options].some(o=>o.value===frame)&&$('frame').value!==frame){$('frame').value=frame;$('frame').onchange()}
   location.hash='desk'
  }))
 }
 const once=(label,title,extra)=>{
  const b=act(label,()=>{
   if(chatBusy){$('chatState').textContent='Wait for the current reply.';return}
   if(gamingPaused){$('chatState').textContent='Resume Grace in Performance to chat.';return}
   b.disabled=true;runTurn(turn,{title,extra})
  });row.append(b)
 }
 if(context&&(!instant||context.more)&&!extra.challenge){
  if(context.depth!=='deep')once('Deeper analysis','Deeper analysis',{depth:'deep'})
  if(turn.request.rows?.mode!=='Devil’s advocate')once('Challenge this','Challenge',{challenge:answer.slice(0,1400)})
 }
 if(context?.retry)once('Try again',Object.keys(extra).length?(extra.depth==='deep'?'Deeper analysis':'Challenge'):'New attempt',extra)
 const f=context?.financial
 if(f)row.append(act('Open figures',()=>openFinancial(f)),act('Ask about this period',()=>draftFinancial(f)))
 const target=context?.symbols?.[0]
 if((context?.kind==='company'||context?.kind==='financial'&&!turn.request.financial)&&context.symbols.length===1&&!turn.request.rows?.review&&!isCoin(target))row.append(act('Compare peers',()=>{
  const q=$('q'),peers=savedJSON('peers.'+target,[]).filter(t=>isSymbol(t)&&t!==target).slice(0,2)
  if(q.value.trim()){$('chatState').textContent='Send or clear your draft first.';q.focus();return}
  q.value='Compare '+target+' with '+(peers.length?peers.join(' and ')+' on growth, profitability and valuation.':'')
  $('chatState').textContent=peers.length?'Review the comparison, then send.':'Add one or two symbols to compare with '+target+', then send.'
  q.focus();q.setSelectionRange(q.value.length,q.value.length)
 }))
 // The user's own approved notes, beside the reply and clearly theirs. They were not part of what the model saw.
 // Each one says which period it is about, or when it was saved if it names none.
 for(const c of correctionsFor(readFlags(),{topic:turn.topic,question:turn.question,financial:context?.financial})){const p=correctionPeriod(c),own=element('small','Your reviewed note · '+(p?finPeriodName(p.interval,p.end):'saved '+c.at.slice(0,10)+', no period')+' · '+c.proposal);own.className='given';msg.insertBefore(own,row)}
 flagReply(row,turn.topic,answer,{question:turn.question,financial:context?.financial})
}
function initChatContext(){
 $('depth').value=['quick','deep'].includes(prefs.graceDepth)?prefs.graceDepth:'analyst'
 $('depth').onchange=()=>{prefs.graceDepth=$('depth').value}
 // Typing edits the question and keeps its period. Checking it first drops a period that another tool already replaced.
 $('q').addEventListener('input',()=>{if(financialPick)financialPick.last=$('q').value;showAlignment()})
 $('chat').onsubmit=e=>{e.preventDefault();return sendDraft()}
 showAlignment()
}
