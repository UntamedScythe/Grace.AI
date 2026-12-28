import {spawn} from 'node:child_process'

const server=spawn(process.execPath,['server.mjs','serve','test'])
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('exit',()=>reject(Error('Test port busy')))})
 const edge=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--disable-sync','--user-data-dir='+process.env.TEMP+'/myagent-ui-check-'+Date.now(),'--window-size=1440,960','--virtual-time-budget=8000','--screenshot='+process.cwd()+'/cache/panel-preview.png','http://127.0.0.1:4792'],{windowsHide:true,stdio:'inherit'})
 const timeout=setTimeout(()=>edge.kill(),30000); console.log('Chrome exit',await new Promise(resolve=>edge.once('exit',resolve)));clearTimeout(timeout)
}finally{server.kill()}

