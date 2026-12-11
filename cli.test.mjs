import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { planOpen } from './cli.mjs'

const cli = fileURLToPath(new URL('./cli.mjs', import.meta.url))
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'cloudcloud-local-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const project = join(root, 'a local project; echo ignored')
  mkdirSync(project)
  const marker = join(root, 'launched')
  for (const name of ['codex', 'agy', 'claude']) {
    writeFileSync(join(root, name), '#!/bin/sh\ntouch "' + marker + '"\n', { mode: 0o700 })
  }
  const env = {
    HOME: root, PATH: ['', '.', 'relative', root].join(delimiter), CODEX_HOME: '/sample/codex',
    CLAUDE_CONFIG_DIR: '/sample/claude', ANTHROPIC_API_KEY: 'fixture', OPENAI_API_KEY: 'fixture',
    GOOGLE_API_KEY: 'fixture', NODE_OPTIONS: '--inspect', BOAT_API_KEY: 'fixture',
    GITHUB_TOKEN: 'fixture', BASH_ENV: 'fixture', SHELL: '/bin/sh',
  }
  return { root, project, marker, env }
}

test('check reports presence without executing providers or disclosing local paths', t => {
  const { root, project, marker } = fixture(t)
  const env = { PATH: root + delimiter + '/usr/bin' }
  const output = execFileSync(process.execPath, [cli, 'check'], {cwd:project, env, encoding:'utf8'})
  assert.match(output,/codex \(codex\)  found/)
  assert.match(output,/antigravity \(agy\)  found/)
  assert.match(output,/claude \(claude\)  found/)
  assert.ok(!output.includes(root))
  assert.throws(() => realpathSync(marker), {code:'ENOENT'})
})

test('launch plan preserves the directory literally, sends no flags and filters environment', t => {
  const { project, root, env } = fixture(t)
  const { file, args, options } = planOpen(['open', 'codex', project], env, true)
  assert.equal(file, join(root,'codex'))
  assert.deepEqual(args, [])
  assert.equal(options.cwd, realpathSync(project))
  assert.equal(options.stdio,'inherit')
  assert.equal(options.shell,false)
  assert.deepEqual(options.env, {HOME:root, PATH:root, SHELL:'/bin/sh', CODEX_HOME:'/sample/codex'})
  assert.equal(planOpen(['open','antigravity',project],env,true).file, join(root,'agy'))
})

test('Claude agreement review is explicit and never sent to the provider', t => {
  const { project, env } = fixture(t)
  const args = ['open','claude',project]
  assert.throws(() => planOpen(args,env,true), /agreements/)
  const plan = planOpen([...args,'--claude-terms-reviewed'],env,true)
  assert.deepEqual(plan.args,[])
  assert.equal(plan.options.env.CLAUDE_CONFIG_DIR,env.CLAUDE_CONFIG_DIR)
  assert.ok(!('CODEX_HOME' in plan.options.env))
})

test('unsupported providers, extra flags, bad directory, missing runtime and pipes fail closed', t => {
  const { project, env, root } = fixture(t)
  const args = ['open','codex',project]
  for (const provider of ['acp','devin','toString','../../codex']) {
    assert.throws(() => planOpen(['open',provider,project],env,true))
  }
  assert.throws(() => planOpen([...args,'--auto'],env,true))
  assert.throws(() => planOpen(['open','codex',join(root,'codex')],env,true),/directory/)
  assert.throws(() => planOpen(args,{PATH:'.'},true),/Install/)
  assert.throws(() => planOpen(args,env,false),/interactive/)
})
