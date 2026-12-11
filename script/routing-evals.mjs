// Hand-authored regression scenarios, not a benchmark of arbitrary prompts.
// Run with node script/routing-evals.mjs. No account, model, or network needed.
import assert from 'node:assert/strict'
import { route } from '../router.mjs'

const threads = [
  ['voice', 'Tutor microphone sensitivity', 'sleeping', 'claude', ['variant B','PR #42','voice','turn detection']],
  ['checkout', 'Checkout on small screens', 'running', 'codex', ['payment form','mobile checkout','PR #43']],
  ['emails', 'Email reminders', 'completed', 'antigravity', ['renewal email','mail delivery']],
  ['sms', 'SMS reminders', 'waiting', 'devin', ['text message','phone reminder']],
  ['mcp:design', 'Landing page polish', 'running', 'antigravity', ['hero banner']],
].map(([id,title,status,provider,aliases]) => ({id,title,status,provider,aliases,projectId:'academy'}))
threads.push({id:'outside',projectId:'other',title:'Checkout on small screens',aliases:['PR #42','voice'],status:'running',provider:'devin'})

// Expected tuples represent action, destination, requested/retained provider,
// and optional parent for a newly delegated child.
const voice = ['continue','voice','claude']
const checkout = ['steer','checkout','codex']
const inspect = ['inspect']
const create = ['create']
const cases = {
  'project scope': [
    ['@outside update the banner', inspect],
    ['Update checkout', inspect, {threadId:'outside'}],
    ['Yes, go ahead', inspect, {replyToThreadId:'outside'}],
    ['Resume', inspect, {recentThreadId:'outside'}],
    ['What was the last result?', ['answer'], {recentThreadId:'outside'}],
    ['Fix PR #42', voice],
    ['Update the order receipt', create, {threads:threads.filter(t=>t.projectId==='other')}],
  ],
  'status': [
    ['What happened to the payment form?', ['answer','checkout']],
    ['Which one won?', ['answer','voice']],
    ['Summarize PR #43', ['answer','checkout']],
    ['How is the hero banner coming along?', ['answer','mcp:design']],
    ['Give me a status update on checkout', ['answer','checkout']],
    ['Can you show me the latest on the renewal email?', ['answer','emails']],
    ['What happened to reminders?', ['answer']],
    ['Did we fix checkout and test the payment form?', ['answer','checkout']],
  ],
  'follow-up': [
    ['Try again with a shorter pause', voice],
    ['Make variant B less sensitive', voice, {recentThreadId:'sms'}],
    ['Yes, that looks right', ['continue','sms','devin'], {replyToThreadId:'sms'}],
    ['Continue from where you left off', voice],
    ['Keep going', checkout, {recentThreadId:'checkout'}],
    ['One more pass on that, please',voice],
    ['Fix it',inspect,{recentThreadId:null}],
    ['Now make it smaller',inspect,{recentThreadId:null}],
  ],
  'explicit target': [
    ['/thread checkout fix the voice issues too', checkout],
    ['@voice: simplify the checkout example',voice],
    ['/thread mcp:design simplify this', ['steer','mcp:design','antigravity']],
    ['/thread missing fix voice', inspect],
    ['@missing: please continue',inspect],
    ['/new Fix checkout',create],
    ['/new Use agy for checkout', ['create',null,'antigravity']],
    ['Follow the checkout example',voice,{threadId:'voice'}],
  ],
  'ambiguity': [
    ['Update reminders',inspect],
    ['Please change the reminders',inspect,{recentThreadId:'emails'}],
    ['Review reminders with Devin',inspect],
    ['Change PR #42 or PR #43',inspect],
    ['Fix PR #99',inspect],
    ['Review PR #99',inspect,{threads:[threads[0]]}],
    ['What happened to PR #99?', ['answer']],
    ['Fix pull request 43',checkout],
    ['Fix the SMS reminders', ['continue','sms','devin']],
    ['Add new onboarding tips', create],
  ],
  'handoff': [
    ['Have Devin test both', ['continue','voice','devin']],
    ['Ask Claude to review checkout', ['steer','checkout','claude']],
    ['Switch to agy', ['continue','voice','antigravity']],
    ['Hand this to Codex', ['continue','voice','codex']],
    ['@agy review it', ['continue','voice','antigravity']],
    ['Use Claude Code on the payment form', ['steer','checkout','claude']],
    ['Have Devin test checkout as a separate task', ['create',null,'devin','checkout']],
    ['Spawn a Codex subagent for SMS reminders', ['create',null,'codex','sms']],
    ['Ask Codex to add passwordless login', ['create',null,'codex']],
  ],
  'multi-task': [
    ['Fix checkout and update voice', [checkout,voice]],
    ['Update voice and have Devin test it', [voice,['continue','voice','devin']]],
    ['Fix checkout and in parallel ask Claude to review it', [checkout,['create',null,'claude','checkout']]],
    ['Codex fix checkout and Claude review it and agy test it', [checkout,['steer','checkout','claude'],['steer','checkout','antigravity']]],
    ['Update voice and review voice',voice],
    ['Update checkout and fix checkout and add onboarding tips',[checkout,create]],
    ['Fix the hero banner; update the renewal email', [['steer','mcp:design','antigravity'],['continue','emails','antigravity']]],
    ['Fix voice and update reminders', [voice,inspect]],
  ],
}
function signature(plan) {
  assert.equal(plan.readOnly,['inspect','answer'].includes(plan.action))
  const fields = [plan.action,plan.threadId,plan.provider,plan.parentThreadId]
  while (fields.at(-1) == null) fields.pop()
  return fields
}

let passed=0, total=0
for (const [group,examples] of Object.entries(cases)) {
  let score=0
  for (const [text,expected,overrides] of examples) {
    const input={projectId:'academy',threads,recentThreadId:'voice',text,...overrides}
    total++
    try {
      for (const order of [input.threads,[...input.threads].reverse()]) {
        const result=route({...input,threads:order})
        const plans=result.action==='split'?result.tasks:[result]
        for (const p of plans) {
          for (const id of [p.threadId,p.parentThreadId,...p.candidateIds].filter(Boolean)) {
            assert.ok(order.some(t=>t.id===id && t.projectId===input.projectId),'Project boundary violated')
          }
        }
        const actual=result.action==='split'?plans.map(signature):signature(result)
        assert.deepEqual(actual,expected)
      }
      passed++
      score++
    } catch(error) {
      console.error(group, JSON.stringify(text), error.message)
    }
  }
  console.log(group, score+'/'+examples.length)
}
console.log('Routing scenarios:',passed+'/'+total,'(normal and reversed candidate order)')
if (passed!==total) process.exitCode=1
