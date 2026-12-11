import { test } from 'node:test'
import assert from 'node:assert/strict'
import { route } from './router.mjs'

const threads = [
  {id:'voice', projectId:'tutor', title:'Voice sensitivity', aliases:['variant A', 'variant B','PR #42'], status:'sleeping', provider:'Claude Code'},
  {id:'billing', projectId:'tutor', title:'Billing reminders', status:'running', provider:'Codex'},
  {id:'booking', projectId:'tutor', title:'Booking reminders', status:'waiting'},
  {id:'leak', projectId:'other', title:'Private page', aliases:['variant B'], status:'running'},
]
const send = (text, opts) => route({projectId:'tutor',text,threads,...opts})
test('questions require no worker, include evidence references only from this project', () => {
  const r = send('What happened to variant B?')
  assert.equal(r.action,'answer')
  assert.deepEqual(r.candidateIds,['voice'])
  assert.equal(r.readOnly,true)
  assert.equal(send('Which one won?', {recentThreadId:'voice'}).threadId,'voice')
  assert.equal(send('Any updates?',{recentThreadId:'leak'}).threadId,null)
})
test('artifact ownership outranks recency and sleeping jobs resume', () => {
  for (const text of ['Make variant B less sensitive','Fix PR #42','Fix VOICE sensitivity']) {
    const r = send(text,{recentThreadId:'billing'})
    assert.equal(r.action,'continue')
    assert.equal(r.threadId,'voice')
  }
})
test('running jobs receive steering and replies bind to their own targets', () => {
  assert.equal(send('Fix billing').action,'steer')
  assert.equal(send('Try that again',{recentThreadId:'billing'}).threadId,'billing')
  assert.equal(send('Yes, update billing',{replyToThreadId:'booking'}).threadId,'booking')
  assert.equal(send('Fix voice',{threadId:'billing'}).threadId,'billing')
  assert.equal(send('@voice: fix billing').threadId,'voice')
  assert.equal(send('/thread voice fix billing').threadId,'voice')
})
test('unknown or cross-project target never dispatches or leaks evidence', () => {
  for(const r of [send('@leak do it'),send('/thread missing fix voice'),send('yes',{replyToThreadId:'leak'}),send('fix billing',{threadId:'leak'}),send('stop',{recentThreadId:'leak'})]) {
    assert.equal(r.action,'inspect')
    assert.equal(r.readOnly,true)
    assert.deepEqual(r.candidateIds,[])
  }
  assert.equal(send('Fix private page').action,'create')
})
test('new independent requests and explicit forced creation', () => {
  assert.equal(send('Add sign in',{recentThreadId:'voice'}).action,'create')
  const r = send('/new Fix voice')
  assert.equal(r.action,'create')
  assert.equal(r.text,'Fix voice')
})
test('equal candidates are read-only, without recency guessing', () => {
  const r = send('Change reminders',{recentThreadId:'billing'})
  assert.equal(r.action,'inspect')
  assert.deepEqual(r.candidateIds,['billing','booking'])
  assert.ok(r.readOnly)
})
test('provider handoff preserves the logical thread even when a matching child exists', () => {
  const child = {id:'qa',projectId:'tutor',title:'QA',provider:'Devin',parentThreadId:'voice',status:'running'}
  const r = send('Have Devin test both',{recentThreadId:'voice',threads:[...threads,child]})
  assert.equal(r.action,'continue')
  assert.equal(r.threadId,'voice')
  assert.equal(r.parentThreadId,null)
  assert.equal(r.provider,'devin')
  const busy = send('Ask Claude to check billing')
  assert.equal(busy.threadId,'billing')
  assert.equal(busy.action,'steer')
  assert.equal(busy.provider,'claude')
})
test('explicit child assignments start new threads linked to the relevant owner', () => {
  for (const prompt of ['In parallel, have Devin test both', 'Have Devin test voice as a separate task', 'Spawn a Devin subagent for voice', 'Use Devin on voice in parallel']) {
    const r = send(prompt,{recentThreadId:'voice'})
    assert.equal(r.action,'create',prompt)
    assert.equal(r.parentThreadId,'voice',prompt)
    assert.equal(r.provider,'devin',prompt)
  }
})
test('direct thread targets and linked replies support an explicit agy handoff', () => {
  for (const r of [
    send('Use agy',{threadId:'voice'}),
    send('Use agy',{replyToThreadId:'voice'}),
    send('@voice: use AGY to review'),
    send('Switch to agy',{recentThreadId:'voice'}),
    send('@agy continue this',{recentThreadId:'voice'}),
  ]) {
    assert.equal(r.threadId,'voice')
    assert.equal(r.action,'continue')
    assert.equal(r.provider,'antigravity')
  }
})
test('multiple assignments preserve destination, repeated instruction gets one writer', () => {
  const r = send('Fix voice and update billing and add animations')
  assert.equal(r.action,'split')
  assert.deepEqual(r.tasks.map(t => t.action),['continue','steer','create'])
  assert.equal(send('Fix billing and check billing').action,'steer')
  assert.equal(send('Fix billing and check voice',{threadId:'booking'}).threadId,'booking')
  const team = send('Ask Claude to review and have Devin test both',{recentThreadId:'voice'})
  assert.equal(team.action,'split')
  assert.deepEqual(team.tasks.map(t=>t.provider),['claude','devin'])
})
test('reject invalid requests', () => {
  assert.throws(() => route({text:'Fix billing'}), TypeError)
  assert.throws(() => send('   '), TypeError)
})
test('an intra-message follow-up uses the task in the current message', () => {
  const r = send('Fix voice and have Devin test it',{recentThreadId:'billing'})
  assert.equal(r.tasks[1].threadId,'voice')
  assert.equal(r.tasks[1].provider,'devin')
})
test('split coalesces multiple writes to the same running owner', () => {
  const r = send('Fix billing and update voice and review billing')
  assert.equal(r.tasks.length,2)
  assert.equal(r.tasks[0].text,'Fix billing\nreview billing')
  assert.equal(r.tasks[1].threadId,'voice')
})
test('sequential provider changes on one logical thread stay distinct and ordered', () => {
  const r = send('Codex fix voice and Claude review it and agy test it and Codex update voice')
  assert.equal(r.action,'split')
  assert.deepEqual(r.tasks.map(t => t.provider),['codex','claude','antigravity','codex'])
  assert.ok(r.tasks.every(t => t.threadId === 'voice'))
})
test('explicit parallel instruction stays attached to the new child during splitting', () => {
  const r = send('Fix voice and in parallel have Devin test it',{recentThreadId:'billing'})
  assert.equal(r.action,'split')
  assert.equal(r.tasks[0].threadId,'voice')
  assert.equal(r.tasks[1].action,'create')
  assert.equal(r.tasks[1].parentThreadId,'voice')
  assert.equal(r.tasks[1].provider,'devin')
})
