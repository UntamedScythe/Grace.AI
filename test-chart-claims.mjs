import assert from 'node:assert/strict'
import {contextFacts,questionFacts,checkReply,askedPeriods} from './claims.mjs'
// One invented chart holds many saved prices. A sentence passes only when its number belongs to the item it names.
const last='2026-12-29',older='2026-10-21',mid='2026-11-30'
const levels=[{level:'0%',price:81.8},{level:'23.6%',price:77.41},{level:'38.2%',price:74.69},{level:'50%',price:72.5},{level:'61.8%',price:70.31},{level:'78.6%',price:67.18},{level:'100%',price:63.2}]
const rows={selected:'DEMO',chart:{interval:'day',start:'2026-10-28',end:last,high:88.1,low:62,changePct:4.2,endBar:{date:last,o:80,h:81,l:79,c:80,rsi:58.4,ma50:77.4,rvol:2.6,atr:1.9},
 lines:[{name:'SMA 34',price:76.55,closeVsLinePct:4.5},{name:'EMA 50',price:78.9,closeVsLinePct:1.4},{name:'BB 20 upper',price:84.2,closeVsLinePct:-5},{name:'BB 20 middle',price:76.3,closeVsLinePct:4.8},{name:'BB 20 lower',price:68.4,closeVsLinePct:17},{name:'VWAP 20',price:77.9,closeVsLinePct:2.7}],
 zones:[{side:'support',low:76.55,high:77.4,closeVsZonePct:3.9,levels:['SMA 34 76.55','Drawing 1 23.6% 77.4']},{side:'resistance',low:84.2,high:84.6,closeVsZonePct:-5.2,levels:['BB 20 upper 84.2','Drawing 2 50% 84.6']}],
 selected:{kind:'drawing',number:1,type:'Fibonacci',interval:'day',date:last,close:80,from:{date:older,price:63.2},to:{date:mid,price:81.8},levels,nearest:{level:'23.6%',price:77.41,closeVsLevelPct:3.3}}},
 marks:[{type:'Fibonacci',number:1,a:{date:older,p:63.2},b:{date:mid,p:81.8},levels:[[0,81.8],[.236,77.41],[.382,74.69],[.5,72.5],[.618,70.31],[.786,67.18],[1,63.2]]},{type:'Fibonacci',number:2,a:{date:'2026-11-02',p:95.2},b:{date:'2026-11-20',p:74},levels:[[.382,82.1],[.5,84.6],[.618,87.1]]},{type:'Horizontal',number:3,a:{date:last,p:89.25},b:{date:last,p:89.25}}],
 patterns:{asOf:last,nearestAuto:[{source:'auto',label:'Auto',from:{date:'2026-11-01',p:62},to:{date:'2026-12-10',p:88.1},price:78.13,ratio:'38.2%',kind:'Retracement'}],nearestDrawn:[]},latestDaily:{date:last,o:80,h:81,l:79,c:80,rsi:58.4,ma50:77.4,rvol:2.6}}
const question='Explain my selected Fibonacci drawing on the DEMO daily chart.',facts=[...contextFacts(rows),...questionFacts(question,true)]
const mentions=t=>[...t.matchAll(/\bDEMO\b/g)].map(m=>({symbol:'DEMO',start:m.index,end:m.index+4}))
const kept=t=>checkReply(t,{facts,targets:['DEMO'],mentions,asked:askedPeriods(question)})?.text===t
const good=`At $74.69, buyers may return.
At $74.69, DEMO would be testing the 38.2% level.
A price of $70.31 would test the 61.8% level.
DEMO is above $77.41, the 23.6% level.
The price is $80.00, near the support zone.
DEMO pulled back from $88.10 to $80.00.
The day range was $79.00 to $81.00.
An RSI of 58.4 is neutral.
Support: $77.41 (23.6%), $74.69 (38.2%), $70.31 (61.8%)
Support comes from EMA 50 ($78.90), VWAP ($77.90) and SMA 34 ($76.55).
The 38.2% retracement at $74.69 is the first line of defence.
Your drawing's 50% level sits at $72.50, with the 61.8% level below it at $70.31.
Below $74.69, the next level is $72.50 and then $70.31.
A close below $70.31 (61.8%) would weaken the reading.
If DEMO loses the 23.6% level at $77.41, the 38.2% level at $74.69 comes into play.
The 50% midpoint is $72.50.
Price is holding above the 23.6% level ($77.41).
DEMO closed at $80.00, about 3.3% above the 23.6% level.
At $80.00, DEMO trades above the 23.6% retracement at $77.41.
The levels at 38.2%, 50% and 61.8% are $74.69, $72.50 and $70.31.
Key levels: 38.2% at $74.69, 50% at $72.50, 61.8% at $70.31.
38.2%: $74.69
61.8% = $70.31
The drawing measures the move from $63.20 to $81.80.
The swing runs from the low of $63.20 to the high of $81.80.
The rally from $63.20 to $81.80 has only retraced to the 23.6% level.
The nearest level, 23.6% at $77.41, is close to EMA 50 at $78.90.
The 23.6% level at $77.41 lines up with SMA 34 at $76.55 and the support zone at $76.55 to $77.40.
The upper band at $84.20 is resistance.
Bollinger Bands span $68.40 to $84.20.
The Bollinger bands are at $68.40, $76.30 and $84.20.
The 20-day VWAP is $77.90.
VWAP 20 is $77.90 and the close is 2.7% above it.
The support zone ($76.55 to $77.40) sits just below the price.
The support zone between $76.55 and $77.40 is close to the 23.6% level.
Resistance is near $84.20, where the upper Bollinger band sits.
The price of DEMO is $80.00.
The last close was $80.00 on ${last}.
A break under the support zone, which spans $76.55 to $77.40, would be a warning.
SMA 34 is 4.5% below the close.
The close is 4.5% above SMA 34.
The automatic swing has its 38.2% level at $78.13.
Drawing 2 has its 61.8% level at $87.10.
In drawing 2, the 50% level is $84.60.
Your horizontal line at $89.25 is above the chart high of $88.10.
A move above $81.80 would extend the swing.
RSI is 58.4, and the 61.8% level at $70.31 is far below.
The 61.8% level, at $70.31, matters most.
The 61.8% level (your deepest marked support) is $70.31.
Your drawing puts the 61.8% level at $70.31.
The golden ratio level, 61.8%, is $70.31.
$74.69 is the 38.2% retracement.
$74.69 and $70.31 are the 38.2% and 61.8% levels.
The 0.618 level is $70.31.
Watch $77.41, $74.69 and $70.31.
Support sits at $76.55, the SMA 34.
The drawing suggests buyers defended $77.41.
The 23.6% level, 3.3% below the close, is $77.41.
Your drawing ended at $81.80 on ${mid}.
The close is between the 0% level at $81.80 and the 23.6% level at $77.41.`.split('\n')
const bad=`The 38.2% retracement at $72.50 is the first line of defence.
Your drawing's 50% level sits at $70.31, with the 61.8% level below it at $72.50.
A close below $72.50 (61.8%) would weaken the reading.
Price is holding above the 23.6% level ($74.69).
DEMO closed at $77.41, right on the 23.6% level.
At $77.41, DEMO trades on support.
The levels at 38.2%, 50% and 61.8% are $72.50, $74.69 and $70.31.
Key levels: 38.2% at $72.50, 50% at $74.69, 61.8% at $70.31.
38.2%: $70.31
61.8% = $74.69
$74.69 and $70.31 are the 61.8% and 38.2% levels.
The upper band at $68.40 is support.
Bollinger 20 lower: $76.30
The 20-day VWAP is $78.90.
The support zone between $76.55 and $78.90 is close to the 23.6% level.
The support zone ($70.31 to $74.69) sits just below the price.
The price of DEMO is $77.41.
The last close was $77.41.
The current price is $77.41, at the 23.6% level.
DEMO is trading near support at a price of $77.41.
SMA 34 is 4.5% above the close.
The close is 4.5% below SMA 34.
The close is 7.1% above the 23.6% level.
The automatic swing has its 38.2% level at $74.69.
Drawing 2 has its 61.8% level at $70.31.
In drawing 2, the 50% level is $72.50.
Your drawing ended at $63.20.
The drawing measures the move from $62.00 to $88.10.
The 61.8% level of your drawing from $63.20 to $81.80 is $74.69.
The 61.8% level, 7.1% below the close, is $74.69.
The 61.8% level, which many traders watch, is $74.69.
The 61.8% level acts as support at $74.69.
The 0.618 level is $74.69.
The stock is at $70.31 with support nearby.
The resistance zone is $76.55 to $77.40.
The 38.2% level is above $77.41.
The upper end of the support zone is $84.60.
The middle band is $84.20.
DEMO's price at the support level is $77.41.
The nearest level is $74.69.
Your trend line is at $89.25.
The 61.8% level was $70.31 on 2026-10-01.
ATR is $77.41.`.split('\n')
// Nothing on the chart shows that this price traded, so a level alone cannot prove it.
const unproven=['The price tested $77.41 and closed at $80.00.','DEMO fell to $70.31.']
for(const t of good)assert(kept(t),'Correct sentence was rejected. '+t)
for(const t of [...bad,...unproven])assert(!kept(t),'Wrong sentence was accepted. '+t)
console.log('Chart figure checks passed on '+good.length+' correct and '+(bad.length+unproven.length)+' wrong sentences')
