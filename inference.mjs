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

export function contextFor(question,rows,history){
 const q=question.trim()
 if(!rows||rows.review)return {rows,history:history.slice(-6)}
 // Only standalone definitions omit the screen and prior conversation.
 if(/^(?:what (?:is|does)|explain|define) (?:the )?(?:rsi|macd|p\/e|pe ratio|eps|free cash flow|fcf|vwap|bollinger bands)(?: mean| indicator)?[?.!]*$/i.test(q))
  return {definition:true,history:[],rows:{}}
 const data={...rows}
 const broad=/\b(portfolio|positions?|allocations?|holdings?|exposure|own|shares|transactions?|gains?|losses?|my stocks|balance|cash|account|ledger|bought|sold|cost basis|investments?)\b/i.test(q)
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
 return {rows:data,history:history.slice(selectedOnly&&!multi?-2:-6)}
}

export const sampleQuestion='A fictional company had revenue of 100 million last year and 120 million this year. What was the percentage increase? Answer in one sentence.'
export const sampleRows={selected:'DEMO',companies:[{ticker:'DEMO',company:'Fictional example',growth:20}],latestDaily:{c:25,v:100000},chart:{interval:'day',indicators:['RSI','MACD']}}
