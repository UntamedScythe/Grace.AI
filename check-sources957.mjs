import {sec} from './evidence.mjs'
import fs from 'node:fs'
for(const k of ['0000320193','0001801368']){
 const url=JSON.parse(fs.readFileSync('cache/segments-'+k+'.json')).url
 if(!/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d+\/[\w.-]+\.htm$/.test(url))throw Error('Unrecognized filing')
 const html=await (await sec(url)).text()
 fs.writeFileSync('cache/annual-'+k+'.htm',html)
 console.log(k,html.length)
}
