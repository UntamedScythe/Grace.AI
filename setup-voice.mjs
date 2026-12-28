import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
fs.mkdirSync('cache/voice',{recursive:true})
process.chdir('cache/voice')
if(!fs.existsSync('package.json'))fs.writeFileSync('package.json',JSON.stringify({name:'grace-local-voice',private:true}))
execFileSync('cmd.exe',['/d','/c','npm.cmd install --ignore-scripts --no-audit --no-fund --save-exact sherpa-onnx-node@1.12.23 sherpa-onnx-win-x64@1.12.23'],{stdio:'inherit',windowsHide:true})
for(const [tag,name,size,hash] of [
 ['asr-models','sherpa-onnx-whisper-base.en',208576005,'475bc7052ce299c007f6d5d5407ba8601f819a2867f6eecee510ed17df581542'],
 ['tts-models','kokoro-en-v0_19',319625534,'912804855a04745fa77a30be545b3f9a5d15c4d66db00b88cbcd4921df605ac7']
]){
 const archive=name+'.tar.bz2'
 if(fs.existsSync(name+'/.ready'))continue
 console.log('Downloading',name)
 if(!fs.existsSync(archive)||fs.statSync(archive).size!==size)execFileSync('curl.exe',['-fsSL','--retry','2','--max-time','600','-o',archive,'https://github.com/k2-fsa/sherpa-onnx/releases/download/'+tag+'/'+archive],{stdio:'inherit',windowsHide:true})
 if(fs.statSync(archive).size!==size)throw Error('Incomplete download '+archive)
 const digest=createHash('sha256')
 for await(const chunk of fs.createReadStream(archive))digest.update(chunk)
 const actual=digest.digest('hex')
 if(hash&&hash!==actual)throw Error('Unexpected digest '+name)
 console.log(name,actual)
 execFileSync('tar.exe',['-xf',archive],{stdio:'inherit',windowsHide:true})
 console.log(fs.readdirSync(name))
 fs.writeFileSync(name+'/.ready',actual)
 fs.unlinkSync(archive)
}
