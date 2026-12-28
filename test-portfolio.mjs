import {calculate,change,clean} from './portfolio.mjs'
import {handle} from './server.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const html=fs.readFileSync('index.html','utf8')
new Function([html.split('<script>')[1].split('</script>')[0],...['history','grace','panel','wallet','desk'].map(name=>fs.readFileSync(name+'.js','utf8'))].join('\n'))
const dates=['2025-01-02','2025-01-03','2025-01-06','2025-01-07']
function event(index,type,qty,price,fee=0,ticker='XYZ'){return {date:dates[index],type,qty,price,fee,ticker,note:''}}
const trades=[event(0,'Buy',2,100,2),event(1,'Buy',2,120,2),event(2,'Sell',1,150,1),event(2,'Dividend',0,6),event(3,'Buy',.01,10000,0,'BTC-USD')]
const bars=values=>values.map((c,i)=>({date:dates[i],c,adj:c}))
const feeds={XYZ:bars([100,120,150,140]),'BTC-USD':bars([9000,9100,9300,11500]),SPY:bars([100,100,105,110]),QQQ:bars([200,200,180,200])}
const a=calculate(trades,feeds,{XYZ:'Fictional'})
assert.equal(a.holdings[0].avg,111)
assert.equal(a.realized,38)
assert.equal(a.dividends,6)
assert.equal(a.cash,55)
assert.equal(a.unrealized,102)
assert.equal(a.total,590)
assert.equal(a.pnl,146)
assert.equal(a.pnl,a.realized+a.dividends+a.unrealized)
assert.equal(a.curve.at(-1).grace,146)
assert.ok(Math.abs(a.curve.at(-1).SPY-44.4)<1e-7)
assert.equal(a.curve.at(-1).QQQ,0)
assert.equal(calculate(trades,{}).total,null)
assert.equal(calculate([...trades,event(3,'Sell',.01,11000,0,'BTC-USD')],feeds).holdings[1].qty,0)
assert.throws(()=>clean(event(0,'Buy',-1,23)))
assert.throws(()=>clean(event(0,'Dividend',0,1,0,'ETH-USD')))
let book={revision:0,entries:[]}
for(const entry of trades)book=change(book,{revision:book.revision,operation:'add',entry})
assert.throws(()=>change(book,{revision:1,operation:'add',entry:trades[0]}))
assert.throws(()=>change(book,{revision:5,operation:'add',entry:event(0,'Sell',3,80)}))
const amended=change(book,{revision:5,operation:'edit',id:book.entries[0].id,entry:event(0,'Buy',2,90)})
assert.equal(amended.entries.length,5)
const reduced=change(amended,{revision:6,operation:'delete',id:book.entries[1].id})
assert.equal(reduced.entries.length,4)
for(const [ticker,expected] of [['btc','BTC-USD'],['Bitcoin','BTC-USD'],['Ethereum','ETH-USD'],['ETH','ETH-USD']]){
 assert.equal((await handle({kind:'lookup',ticker}))[0].ticker,expected)
 await assert.rejects(handle({ticker:expected,refresh:true}),/crypto/)
}
console.log('Portfolio calculations, transaction validation, crypto search and all UI scripts passed')
