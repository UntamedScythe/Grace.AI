// Local, bounded guidance. Numeric lookups use validated data outside the model.
const skills=[
 ['accounting',/\b(eps|earnings|dilution|diluted|shares|income|balance sheet)\b/i,'Separate basic and diluted per-share amounts from growth percentages. Use the requested reporting period. Never sum EPS or divide by current shares to invent diluted EPS.'],
 ['valuation',/\b(p\/?e|peg|valuation|cheap|expensive|enterprise value|multiple|overvalued|undervalued)\b/i,'Use dated valuation inputs only. Pair equity price with per-share earnings and enterprise value with operating measures. Keep analyst estimates distinct. State missing inputs.'],
 ['fundamentals',/\b(fcf|cash flow|sales|revenue|profit|margin|fundamentals?)\b/i,'Identify fiscal period and units. Separate quarter YoY, annual and trailing results. Check whether operating cash flow covers capital spending.'],
 ['technical',/\b(rsi|macd|fibonacci|fib|support|resistance|chart)\b/i,'Identify interval, date, confirmation and a condition that would invalidate the setup.'],
 ['risk',/\b(risk|downside|position size|stop loss|options?)\b/i,'Name the downside scenario and uncertainties. Never infer holdings or risk tolerance.'],
 ['research',/\b(compare|research|thesis|filings?|news|evidence)\b/i,'Separate dated source evidence from speculation. Look for contradictory evidence and identify what would change the conclusion.']
]
export function financeSkills(question){
 return Object.fromEntries(skills.filter(([,re])=>re.test(question)).slice(0,3).map(([id,,rule])=>[id,rule]))
}
export const valuationQuestion=q=>/\b(p\/?e|price[- ]to[- ]earnings|peg|valuation|market cap|p\/fcf|p\/s|p\/b)\b/i.test(q)
export function multipleLookup(q,symbol,v){
 const metric=/\bpeg\b/i.test(q)?'PEG':/\bforward\b/i.test(q)?'Forward P/E':'Trailing P/E'
 if(!/\b(p\/?e|price[- ]to[- ]earnings|peg)\b/i.test(q))return
 const words=q.toLowerCase().replace(/[’']s\b/g,'').replace(/price[- ]to[- ]earnings/g,'pe').split(/[\s?!.,$]+/)
 if(words.some(w=>w&&w!==symbol.toLowerCase()&&!/^(what|tell|me|show|give|please|can|you|is|the|this|its|stock|for|of|on|current|latest|ratio|trailing|ttm|forward|peg|p\/?e)$/.test(w)))return
 if(/\bpeg\b/i.test(q)&&/\bp\/?e\b/i.test(q))return
 const m=v.metrics.find(x=>x.name===metric)
 return '**'+symbol+' '+metric+'** · '+m.status+(m.label==='—'?'':' **'+m.label+'**')+'\n'+m.why+' '+m.inputs+(v.date&&Date.now()-Date.parse(v.date)>5*86400000?' Older quote. Refresh before relying on this figure.':'')
}
