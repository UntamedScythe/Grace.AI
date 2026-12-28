import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {appRoot,stableRoot,prepareProfile,locations} from './profile.mjs'

// Only launchers use the stable profile. Test servers and scripts keep their
// fixtures in the workspace, even when a real profile exists on the machine.
const script=path.basename(process.argv[1]||'')
if(script==='server.mjs'&&process.argv[3]==='preview'&&!process.env.GRACE_PROFILE_ROOT)throw Error('An isolated preview folder is required.')
const stable=process.env.GRACE_LIFECYCLE_TEST!=='1'&&(
 (script==='server.mjs'&&process.argv[2]==='serve'&&process.argv[3]!=='test')||
 ['setup-voice.mjs','bench.mjs','check-sources957.mjs'].includes(script))
export const profile=stable?prepareProfile(process.env.GRACE_DEVELOPMENT==='1'?path.join(stableRoot(),'empty-source'):appRoot,stableRoot()):null
export const cacheDir=(profile?.cache||path.resolve('cache'))+path.sep
export const dataDir=profile?.data||path.resolve('private')
// A speech integration test may read the installed models while its data stays disposable.
const modelTest=script==='server.mjs'&&process.argv[3]==='test'&&process.env.GRACE_TEST_INSTALLED_VOICE==='1'
export const voiceDir=(modelTest?locations(stableRoot()).voice:profile?.voice||path.resolve('cache/voice'))+path.sep
export const contactFile=profile?path.join(dataDir,'sec-contact.txt'):path.join(cacheDir,'sec-contact.txt')
export const appFile=name=>fileURLToPath(new URL(name,import.meta.url))
