import fs from 'node:fs'
import assert from 'node:assert/strict'
const {sourceReview,claimChecks,sourceExcerpts}=new Function(fs.readFileSync('media.js','utf8')+';return {sourceReview,claimChecks,sourceExcerpts}')()
const data={annual:[{end:'2025-09-30',d:{revenue:{v:416161000000,ids:[0]},net:{v:1500000,ids:[0]}}}],refs:[{accn:'000001-25-001'}],cik:'123'}
const checks=s=>claimChecks(s,data)
assert.match(checks('FY 2025 revenue was $416 billion')[0].result,/Within rounding/)
assert.match(checks('FY2025 revenue: $416.0B')[0].result,/Possible difference/)
assert.match(checks('Fiscal year 2025 net income of $1,500K')[0].link,/sec.gov/)
assert.match(checks('FY 2022 revenue was $1M')[0].result,/No comparable/)
for(const p of ['Q1','non-GAAP','forecast','segment','adjusted','projected'])assert.equal(checks(p+' FY 2025 revenue was $416B').length,0)
assert.equal(sourceReview({},'Sponsored rumor guaranteed forecast','','Unknown source').flags.length,7)
assert.equal(sourceExcerpts(Array(20).fill({text:'2025'})).length,4)
console.log('Media source checks passed')
