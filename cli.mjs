#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { accessSync, constants, realpathSync, statSync } from 'node:fs'
import { delimiter, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const providers = new Map([
  ['codex', 'codex'],
  ['claude', 'claude'],
  ['antigravity', 'agy'],
])
const help = [
  'node cli.mjs check',
  'node cli.mjs open codex <project-directory>',
  'node cli.mjs open antigravity <project-directory>',
  'node cli.mjs open claude <project-directory> --claude-terms-reviewed',
  'Use trusted local directories only. Review docs/LOCAL.md before launching.',
].join('\n')

// Ignore relative PATH entries. A project-local file called "codex" must
// never be selected just because the user opens that project.
function searchPath(env) {
  return (env.PATH ?? '').split(delimiter).filter(isAbsolute)
}

function executable(binary, env) {
  for (const directory of searchPath(env)) {
    const file = join(directory, binary)
    try {
      if (!statSync(file).isFile()) continue
      accessSync(file, constants.X_OK)
      return file
    } catch {
      // No usable executable here. Do not probe the binary by running it.
    }
  }
}

function terminalEnv(provider, env) {
  const names = [
    'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LC_ALL', 'LC_CTYPE',
    'TERM', 'COLORTERM', 'TERM_PROGRAM', 'TZ', 'TMPDIR',
    'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_RUNTIME_DIR',
    'DISPLAY', 'WAYLAND_DISPLAY', 'DBUS_SESSION_BUS_ADDRESS',
  ]
  if (provider === 'codex') names.push('CODEX_HOME')
  if (provider === 'claude') names.push('CLAUDE_CONFIG_DIR')
  const child = { PATH: searchPath(env).join(delimiter) }
  for (const key of names) if (env[key] != null) child[key] = env[key]
  return child
}

// This function builds a command only. It does not create a process.
export function planOpen(args, env, interactive) {
  const [command, provider, directory, acknowledgement] = args
  if (command !== 'open' || !providers.has(provider) || !directory || args.length > 4) throw Error(help)
  if (provider === 'claude') {
    if (acknowledgement !== '--claude-terms-reviewed') {
      throw Error('Review the applicable Claude Code agreements in docs/COMPLIANCE.md before enabling this integration.')
    }
  } else if (acknowledgement != null) throw Error(help)
  if (!interactive) throw Error('Open from an interactive terminal. Piped input is disabled.')
  let cwd
  try {
    cwd = realpathSync(directory)
    if (!statSync(cwd).isDirectory()) throw Error()
  } catch {
    throw Error('Choose an existing local project directory.')
  }
  const binary = providers.get(provider)
  const file = executable(binary, env)
  if (!file) throw Error('Install ' + binary + ' separately and check your PATH.')
  return { file, args: [], options: { cwd, env: terminalEnv(provider, env), shell: false, stdio: 'inherit' } }
}

function main(args) {
  if (!args.length || args[0] === '--help') {
    console.log(help)
    return 0
  }
  if (process.platform === 'win32') throw Error('Use a macOS or Linux shell, including WSL.')
  if (args.length === 1 && args[0] === 'check') {
    for (const [name, binary] of providers) {
      const state = executable(binary, process.env) ? 'found' : 'missing'
      console.log(name + ' (' + binary + ')  ' + state)
    }
    console.log('Executable discovery only. Sign-in, plan and billing are unverified.')
    return 0
  }
  const interactive = process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY
  const launch = planOpen(args, process.env, interactive)
  console.error('Verify the account, permissions and billing in the provider terminal before submitting work.')
  const result = spawnSync(launch.file, launch.args, launch.options)
  if (result.error) throw Error('Could not launch the selected executable. Check your installation.')
  return result.status ?? (result.signal === 'SIGINT' ? 130 : 1)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
