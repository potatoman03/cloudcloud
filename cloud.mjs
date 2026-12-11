import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const env={HOME:process.env.HOME,PATH:process.env.PATH}
export async function boat(...args){
 const {stdout}=await promisify(execFile)('boat',['--no-update','--json',...args],{env,timeout:90000})
 return JSON.parse(stdout.trim().split('\n').at(-1))
}
export async function proof(update,existing){
 const started=Date.now()
 const limits=await boat('limits','--all')
 if(!limits.canStart||limits.nextStartDollars!==0||!(limits.planIncluded?.vmHoursRemaining>1)||limits.keepGoing.enabled) throw Error('Check included Boat allowance')
 let id=existing
 async function run(cmd){
  const r=await boat('exec',id,cmd)
  if(!r.success)throw Error('Remote check failed')
  return r.stdout.trim()
 }
 try{
  update('Starting private VM')
  id??=(await boat('new','--personal','--type','small','--ttl','300','--no-env','--network','deny','--inbound','boat-only','--name','cloudcloud-proof','--label','app=cloudcloud')).id
  if(!/^bx_[a-z0-9]+$/.test(id))throw Error('Unexpected VM identifier')
  update('Building chart and testing')
  await run(readFileSync('proof.sh','utf8'))
  const path=await run('cat tide/path.txt')
  update('Stopping and restoring disk')
  await boat('stop',id)
  await boat('resume',id,'--ttl','300','--no-env')
  update('Checking restored files')
  if(!path||path!==await run('cat tide/path.txt'))throw Error('Restore mismatch')
  const patch=await run('cat tide/patch.txt'),tests=await run('cat tide/tests.txt')
  await run('cd tide && node build.mjs')
  return {id,path,patch,tests,at:new Date(),seconds:Math.round((Date.now()-started)/1000)}
 }finally{if(id){update('Stopping VM');await boat('stop',id)}}
}
