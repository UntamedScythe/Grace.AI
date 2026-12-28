import fs from 'node:fs'
import assert from 'node:assert/strict'
const {optionModel:m,optionSummary:s,optionTable:parse,optionMinutes,exampleOptions,validateOptions}=new Function(fs.readFileSync('options.js','utf8')+';return {optionModel,optionSummary,optionTable,optionMinutes,exampleOptions,validateOptions}')()
function near(a,b,tol=.0001){assert(Math.abs(a-b)<tol,a+' vs '+b)}
const c=m('Call',100,100,1,.2,.05,0),p=m('Put',100,100,1,.2,.05,0)
near(c.price,10.45058);near(p.price,5.57353);near(c.Delta,.63683);near(c.Gamma,.01876);near(c.Theta,-.01757);near(c.Vega,.37524);near(c.Rho,.53232)
for(const type of ['Call','Put']){
 const model=(price=105,t=.25,v=.3,r=.04)=>m(type,price,100,t,v,r,.02)
 const g=model()
 near(g.Delta,(model(105.01).price-model(104.99).price)/.02)
 near(g.Gamma,(model(105.01).Delta-model(104.99).Delta)/.02)
 near(g.Vega,(model(105,.25,.3001).price-model(105,.25,.2999).price)*50)
 near(g.Rho,(model(105,.25,.3,.0401).price-model(105,.25,.3,.0399).price)*50)
 near(g.Theta,(model(105,.24999).price-model(105,.25001).price)/.00002/365)
 const z=s({type,strike:55,bid:1.1,ask:1.15},50,1.15,2,15000)
 near(z.debit,230);near(z.payoff(z.be),0);near(z.payoff(55),-230)
 for(const a of [0,50,55,60])near(z.payoff(a),(m(type,a,55,0,.3,.04,0).price-1.15)*200)
}
const meta={ticker:'TEST',spot:42,time:'2024-01-02T15:35'}
assert.equal(optionMinutes(meta.time,'2024-01-02'),25)
const lines='expiry,type,strike,bid,ask,iv,volume,open interest\n2024-01-02,C,42,0,.25,32%,,100'
const data=parse(lines,meta)
assert.equal(data.rows[0].volume,null)
assert.equal(data.rows[0].iv,32)
assert.equal(parse('expiration\tstrike\tcall bid\tcall ask\tput bid\tput ask\n2024-01-02\t42\t1\t2\t2\t3',meta).rows.length,2)
for(const input of [lines.replace('0,.25','1,.25'),lines.replace('01-02','02-31'),lines.replace('0,.25',',.25'),lines+'\n'+lines.split('\n')[1]])assert.throws(()=>parse(input,meta))
assert.throws(()=>parse(lines,{...meta,time:'2024-01-02T16:00'}))
assert.equal(validateOptions(exampleOptions()).rows.length,72)
console.log('Option pricing, five Greeks, payoff parity, 0DTE, wide/long imports and invalid quote checks passed')
