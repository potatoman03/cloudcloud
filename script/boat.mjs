import {proof} from '../cloud.mjs'
import {writeFileSync} from 'node:fs'
const result=await proof(console.log)
writeFileSync('proof.json',JSON.stringify(result),{mode:0o600})
console.log(result.tests, '· check shutdown with boat list --label app=cloudcloud')
