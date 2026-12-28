import https from 'node:https'
import {lookup} from 'node:dns/promises'
import {isIPv4} from 'node:net'
import {company} from './video.mjs'

export function publicAddress(ip){
 if(!isIPv4(ip))return false
 const [a,b,c]=ip.split('.').map(Number)
 return a>0&&a<224&&a!==10&&a!==127&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===100&&b>=64&&b<=127)&&!(a===192&&(b===168||b===0||b===88))&&!(a===198&&(b===18||b===19||b===51&&c===100))&&!(a===203&&b===0&&c===113)
}
function safeURL(s){
 try{
  const u=new URL(s)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname.includes('.')&&u.href.length<2048)return u
 }catch{}
 throw Error('Use a public HTTPS address without credentials or a custom port.')
}
async function read(url,limit,signal,hops=0){
 const u=safeURL(url)
 const {address}=await lookup(u.hostname,{family:4})
 if(!publicAddress(address))throw Error('Public publishers only.')
 const res=await new Promise((resolve,reject)=>{
  https.get(u,{family:4,agent:false,lookup:(_name,_opts,cb)=>cb(null,address,4),signal,headers:{'User-Agent':'GracePodcastReader/0.9.5.5','Accept-Encoding':'identity'}},resolve).on('error',reject)
 })
 if(res.statusCode>=300&&res.statusCode<400&&res.headers.location&&hops<4){
  res.destroy()
  return read(new URL(res.headers.location,u).href,limit,signal,hops+1)
 }
 if(res.statusCode!==200){res.destroy();throw Error('Publisher returned '+res.statusCode)}
 if(/^(audio|video|image)\//i.test(res.headers['content-type']||'')){res.destroy();throw Error('Choose a transcript or RSS feed, not media.')}
 const chunks=[]
 let bytes=0
 for await(const data of res){
  bytes+=data.length
  if(bytes>limit)throw Error('Publisher response exceeds the size limit.')
  chunks.push(data)
 }
 return {text:Buffer.concat(chunks).toString('utf8'),url:u.href}
}
const link=s=>{try{return safeURL(s).href}catch{return ''}}
export function listings(results){
 const items=[]
 for(const r of results){
  const title=String(r.trackName||r.collectionName||'').slice(0,240),url=link(r.trackViewUrl)||link(r.collectionViewUrl)
  if(!url||!title||items.some(i=>i.url===url))continue
  items.push({title,url,show:String(r.collectionName||r.artistName||'').slice(0,180),feed:link(r.feedUrl),date:String(r.releaseDate||'').slice(0,10),description:String(r.description||'').slice(0,260)})
 }
 return items
}
export async function podcasts({kind,ticker,terms,mode,url,online}){
 if(!online)throw Error('Enable Auto research to access public sources.')
 const signal=AbortSignal.timeout(16000)
 if(kind==='podSearch'){
  if(typeof terms!=='string'||terms.length>130||!['episodes','interviews','shows'].includes(mode))throw Error('Check the search terms.')
  const subject=terms.trim()||(/^[A-Z][A-Z0-9-]{0,12}$/.test(ticker||'')?company(ticker):'')
  if(!subject)throw Error('Choose a ticker or enter a topic.')
  const query=subject+(mode==='interviews'?' interview':'')
  const params=new URLSearchParams({media:'podcast',entity:mode==='shows'?'podcast':'podcastEpisode',limit:20,term:query,country:'US'})
  const data=await read('https://itunes.apple.com/search?'+params,3000000,signal)
  return {query,items:listings(JSON.parse(data.text).results)}
 }
 if(typeof url!=='string')throw Error('Missing source URL.')
 const r=await read(url,kind==='podFeed'?9000000:2500000,signal)
 if(kind==='podFeed'&&!/<rss[\s>]/i.test(r.text))throw Error('No RSS channel found at this address.')
 return r
}
