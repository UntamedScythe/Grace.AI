import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'

export function desktopWindow(origin){
 const env=process.env
 const edge=[env['ProgramFiles(x86)'],env.ProgramFiles,env.LOCALAPPDATA].filter(Boolean)
  .map(root=>path.join(root,'Microsoft','Edge','Application','msedge.exe')).find(file=>fs.existsSync(file))
 if(!edge)throw Error('Microsoft Edge is missing. Use Start MyAgent.cmd instead.')
 const test=env.GRACE_DESKTOP_TEST==='1'&&env.GRACE_PROFILE_ROOT
 const profile=test?path.join(test,'Window'):path.join(env.LOCALAPPDATA,'Grace','Desktop','Window')
 const args=['--app='+origin+'/','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-mode']
 if(test)args.push('--remote-debugging-port=0','--window-position=-3000,-3000')
 return ()=>spawn(edge,args,{detached:true,stdio:'ignore'}).unref()
}
