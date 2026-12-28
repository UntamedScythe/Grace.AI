import fs from 'node:fs'
import assert from 'node:assert/strict'
import {videoItems,videoFindings,discoverVideos} from './video.mjs'
const {videoChunks,videoLink,videoPassages}=new Function(fs.readFileSync('videos.js','utf8')+';return {videoChunks,videoLink,videoPassages}')()
assert.equal(videoLink('https://youtu.be/abcdefghi12?si=test',62),'https://www.youtube.com/watch?v=abcdefghi12&t=62s')
assert.equal(videoLink('https://youtube.com.example.com/watch?v=abcdefghi12'),'')
assert.equal(videoLink('javascript:alert(1)'),'')
assert.deepEqual(videoPassages('WEBVTT\n\n00:02:04.998 --> 00:02:07.110\n<b>First</b>\n\n00:02:45.012 --> 00:02:48.125\nSecond'),[{sec:124,text:'First'},{sec:165,text:'Second'}])
assert.equal(videoPassages('1\r\n00:00:01,200 --> 00:00:04,900\r\nHello')[0].text,'Hello')
assert.equal(videoPassages('2:43\nMargins improved')[0].sec,163)
assert.equal(videoPassages('Numbers\n2025')[0].text,'Numbers 2025')
const chunks=videoChunks('x'.repeat(120000))
assert.equal(chunks.flat().map(x=>x.text).join('').length,120000)
assert(chunks.every(c=>c.map(x=>x.text).join('').length<=12000))
const item='<item><title>One &amp; two - YouTube</title><link>https://news.google.com/rss/articles/abc?oc=5</link><pubDate>Wed, 23 Dec 2026 22:00:20 GMT</pubDate></item>'
assert.deepEqual(videoItems(item+item+item.replace('news.google.com','example.com').replace('One','other')).map(i=>i.title),['One & two'])
await assert.rejects(discoverVideos({ticker:'MP',angle:'business',online:false}))
const mock=async()=>({message:{content:JSON.stringify({findings:[1,44].map(passage=>({passage,claim:'Claim',importance:'Context',check:'Source'}))})}})
assert.equal((await videoFindings({ticker:'MP',parts:['test']},'test',mock)).findings.length,1)
console.log('Video source safety, timestamps, caption formats, chunk boundaries and citation checks passed')
if(process.argv.includes('--live')){
 const {handle}=await import('./server.mjs')
 const r=await discoverVideos({ticker:'NVDA',angle:'business',online:true})
 console.log('Indexed titles',r.items.length,r.query,r.items[0]?.title)
 const report=await handle({kind:'videoStudy',ticker:'NVDA',parts:['Synthetic interview for testing. The presenter claims Nvidia expects a hypothetical 15 percent rise in packaging costs next quarter and warns that this could reduce gross margin.']})
 console.log(report.findings)
 assert(report.findings.length>0)
}
