import assert from 'node:assert/strict'
import fs from 'node:fs'
import {publicAddress,listings,podcasts} from './podcasts.mjs'
import {createStore} from './storage.mjs'
for(const ip of ['0.0.0.0','10.0.0.1','127.0.0.1','169.254.169.254','172.16.5.1','192.168.0.1','100.64.0.1','::1','224.0.0.1'])assert(!publicAddress(ip))
assert(publicAddress('8.8.8.8'))
for(const url of ['file:///C:/','https://127.0.0.1/','https://example.org:1234/','https://user:password@example.com'])await assert.rejects(podcasts({kind:'podFeed',url,online:true}))
await assert.rejects(podcasts({kind:'podSearch',terms:'test',mode:'shows',online:false}))
const item={trackViewUrl:'https://example.org/p',trackName:'Example',feedUrl:'https://example.org/rss'}
assert.equal(listings([item,item,{trackViewUrl:'javascript:alert(1)',trackName:'Bad'}]).length,1)
const {publishedText,publicSource}=new Function(fs.readFileSync('videos.js','utf8')+'\n'+fs.readFileSync('podcasts.js','utf8')+';return {publishedText,publicSource}')()
assert.equal(publicSource('caption.vtt','https://example.org/rss'),'https://example.org/caption.vtt')
assert.match(publishedText('{"segments":[{"startTime":65,"body":"Company outlook improves."}]}'),/^00:01:05 /)
const store=createStore(fs.mkdtempSync('cache/check-pods-'))
const {epoch}=store.dispatch({action:'boot'})
const r={url:item.feedUrl,title:'Example',at:new Date().toISOString(),items:listings([item])}
const value=JSON.stringify([r])
store.dispatch({action:'sync',epoch,patch:[{key:'grace.podFeeds',before:null,value}]})
store.dispatch({action:'restore',epoch,snapshot:store.dispatch({action:'export',epoch})})
assert.equal(store.dispatch({action:'boot'}).settings['grace.podFeeds'],value)
store.close()
console.log('Public feed limits, offline mode, transcript decoding, directory records and SQLite restore passed.')
if(process.argv.includes('--live')){
 const result=await podcasts({kind:'podSearch',ticker:'NVDA',terms:'Nvidia',mode:'interviews',online:true})
 const found=result.items.find(i=>i.feed?.includes('corbettreport.com/'))
 assert(result.items.length)
 const feed=await podcasts({online:true,kind:'podFeed',url:found?.feed||'https://www.corbettreport.com/newinterviewrss.xml'})
 const url=feed.text.match(/<podcast:transcript[^>]*url="(https:\/\/www\.corbettreport\.com\/vtt\/[^"]+)"/i)?.[1]
 assert(url)
 const sub=await podcasts({online:true,kind:'podTranscript',url})
 console.log('Public listings',result.items.length,'RSS bytes',feed.text.length,'WebVTT header',sub.text.trim().startsWith('WEBVTT'),'characters',sub.text.length)
 assert(sub.text.includes('-->'))
}
