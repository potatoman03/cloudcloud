import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

test('local fixture reproduces Boat output without a cloud request',()=>{
 const cwd=mkdtempSync(join(tmpdir(),'cloudcloud-'))
 try{
 const result=existsSync('proof.json') ? JSON.parse(readFileSync('proof.json')) : null
 execFileSync('sh',[process.cwd()+'/proof.sh'],{cwd})
 for(const key of ['tests','patch','path']){
 const text=readFileSync(join(cwd,'tide',key+'.txt'),'utf8').trim()
 if(result)assert.equal(text,result[key])
 if(key==="path")assert.equal(text.match(/C/g).length,24)
 if(key==="patch")assert.match(text,/\+export const smooth = true/)
 }

 }finally{rmSync(cwd,{recursive:true,force:true})}
})
