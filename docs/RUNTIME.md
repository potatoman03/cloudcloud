# T3 Code bridge for macOS

Cloudcloud can use a separately installed, user-owned T3 Code instance as a local worker. The native UI owns project routing. T3 Code owns its provider sessions, permissions, model selection and thread history. This path requires the Mac and local T3 server to remain available. It does not grant cloud execution or transfer a subscription.

## Evidence and compatibility

On 12 December 2026, a desktop beta installation placed its CLI at `~/.t3/bin/t3`, outside the shell PATH. This launcher belongs to `/Applications/T3 Code (Beta).app` and targets `Contents/Resources/app.asar/apps/server/dist/bin.mjs`. Invoke the launcher directly. Do not unpack the app. The [installation guide](https://github.com/pingdotgg/t3code/blob/main/docs/user/install.md) also documents `~/.local/bin/t3`. Version and help output confirmed v0.1.13 with the thread commands below. In a separate isolated project we verified a real Codex start, follow-up and reply. A native store test then handed the latest turn to Antigravity, which correctly repeated the synthetic result in a new T3 session under one Cloudcloud thread. This required an up-to-date managed Antigravity runtime. Check Providers in T3 after an upgrade. Model slugs can change. No end-to-end Claude or Devin handoff was verified through this bridge.

The source review used [pingdotgg/t3code at 726c83dd](https://github.com/pingdotgg/t3code/tree/726c83dd12a5c984fa8380f76cc4651935ef5960). The [server package](https://github.com/pingdotgg/t3code/blob/726c83dd12a5c984fa8380f76cc4651935ef5960/apps/server/package.json) says 0.1.15. Its JSON shapes are provisional until compared against installed releases. No upstream sources or binaries are required in this repository. See [distribution notes](COMPLIANCE.md) before reusing code or enabling provider access.

## Host interface

Use a trusted absolute executable path and individual Foundation Process arguments. The examples show argument order. Supply the prompt through stdin in place of the final dash. Never construct a shell command from a prompt.

| Intent | Local command |
| --- | --- |
| Inspect installation | `t3 --version`, `t3 thread --help` |
| Optional manual foreground server | `t3 serve --host 127.0.0.1` |
| Optional manual registration | `t3 project add /absolute/project` |
| Observe project threads | `t3 thread list --project /absolute/project --json` |
| Start | `t3 thread start --json --provider INSTANCE --model SLUG /absolute/project -` |
| Queue or resume | `t3 thread send --json THREAD_ID -` |
| Refresh | `t3 thread show --json --messages 10 THREAD_ID` |

Prefer the existing desktop server. The server command can print pairing information. Do not collect or log it. Confirm the selected workspace root in T3 Code first, since a path inside a larger project can resolve to that project. For separate worktrees the CLI supports `--worktree BASE_REF --branch NAME` on start. Require a separate review before enabling these options.

[CLI reference](https://github.com/pingdotgg/t3code/blob/main/docs/user/cli.md) and [host scripts](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md) describe this path. The [thread command implementation](https://github.com/pingdotgg/t3code/blob/726c83dd12a5c984fa8380f76cc4651935ef5960/apps/server/src/cli/thread.ts) issues a temporary owner-level MCP session and attempts to revoke it on completion. New threads use the project defaults. Even a list operation can create a temporary session. Keep this bridge behind a local owner action, away from web endpoints, plugins and untrusted issue text. Do not import server credentials. Inspect only non-secret [runtime metadata](https://github.com/pingdotgg/t3code/blob/726c83dd12a5c984fa8380f76cc4651935ef5960/apps/server/src/serverRuntimeState.ts) at `~/.t3/userdata/server-runtime.json` for a local bind, matching port and user-owned process.

## Limits and next checks

1. Confirm the owner has authorized the selected project and account. The CLI has no documented provider catalog command. Model pairs observed in project threads can be stale. Require an explicit instance ID and matching model, and verify plan billing in T3 before dispatch. The host can use paid profiles independently of Cloudcloud. Never retry with a different account or provider.
2. In a disposable registered project, compare launch, send and show JSON with the [contracts](https://github.com/pingdotgg/t3code/blob/726c83dd12a5c984fa8380f76cc4651935ef5960/packages/contracts/src/orchestratorMcp.ts). Persist the returned thread and run IDs before refresh. A launch acknowledgment is not completion. A busy worker queues a message, so show “Queued”. Recent upstream send can also answer a pending question. Handle questions and approvals in T3 until correlated responses are tested. CLI list filters out provider subagents.
3. Simulate disconnect after dispatch and reconcile using the existing thread before retrying. Stopping the client process does not stop an agent. The optional `--wait --json` path exits 1 on failure and 2 when input is required. Prefer nonblocking acknowledgment plus periodic show. Never log prompt contents, raw stdout, stderr, session data or private artifacts.
4. For streaming, provider discovery, real steering, cancellation and subagents, evaluate the supported [external MCP client](https://github.com/pingdotgg/t3code/blob/main/docs/user/outside-agents.md) with explicitly granted minimal scopes. Discover tool support at runtime. Reconcile dropped events from durable thread reads. Keep the user in T3 for unsupported operations. Check the [tool definitions](https://github.com/pingdotgg/t3code/blob/726c83dd12a5c984fa8380f76cc4651935ef5960/apps/server/src/mcp/toolkits/orchestrator/tools.ts) before advertising any feature.
