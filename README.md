# Cloudcloud

An experimental macOS workspace for directing coding agents from a project conversation. Built in SwiftUI. This independent, unofficial project is not affiliated with, endorsed by, or maintained by T3 Tools, Inc. or the providers.

### Run Projects with T3 Code

[Cloudcloud Projects](docs/PROJECTS.md) connects a persistent project conversation to T3 child threads and an on-demand Boat workspace. With T3 Code open and the prerequisites configured, run `./script/build-projects.sh`. Use `npm test` for the offline routing and lifecycle checks.

### Use Boat with T3 Code

[Set up the Boat helper](docs/T3-BOAT.md) to start and restore a personal VM, use T3’s SSH environment and keep provider logins on your Mac. This path works independently of the SwiftUI app.

### Run the experimental Mac app

Use macOS 14 or newer, Xcode with Swift 5.10 or newer, and Git.

```sh
git clone https://github.com/potatoman03/cloudcloud.git
cd cloudcloud
./script/build_and_run.sh --verify
```

The script produces a locally signed `dist/Cloudcloud.app`. No server, subscription or npm install is needed for the sample. The bundle is a development build and is not notarized.

### Try it

- **Demo.** Open Tutor and select a thread. Switch the model below the right composer and send a message. The history stays in place with an attribution line. The simulated work is labeled Demo. Click the preview icon to try the local exercise.
- **Project routing.** Use the center composer for the project and the right composer for the selected thread. Try “Update the slope graph”, then “Have Claude review it”. Use `/new` to start fresh. The router uses rules, title matches and recent context. It is not a general model-based planner.
- **Live local runtime.** Install and sign in to T3 Code separately. Register an isolated folder in T3. Go to New project → T3 Code and select its root. Pick an observed instance and model or enter the exact IDs from T3 and click Add for each approved pair. Verify billing and access before creating the project. Send a task, then open its thread for the response. Refresh for long runs. Handle approvals and cancellation in T3.

Cloudcloud reuses the installed T3 CLI for sessions and provider execution. It does not ship T3 binaries, credentials or a second provider server. Tested with beta v0.1.13, including a real Codex follow-up and a Codex → Antigravity handoff. Claude and Devin handoffs are unverified. Only add providers that your T3 installation supports and that you have permission to use. [Runtime notes](docs/RUNTIME.md) · [Direct CLI option](docs/LOCAL.md).

### Boundaries

Live prompts run with the permissions configured in T3, potentially full access to your machine. Only use trusted folders and approved accounts. Provider charges may apply. The picker lists project-approved pairs, not entitlements. Changing provider or model starts a linked runtime session and sends up to six prior turns (12,000 characters) from that logical thread. Earlier tool state is not transferred. Avoid sensitive data and review prior messages before switching. Parallel work can share files. Use separate checkouts for concurrent edits. No automated retry after uncertain delivery.

The app stores drafts, messages, replies, model IDs, session references and paths unencrypted in `~/Library/Application Support/Cloudcloud/workspace.json`. Quit and remove that file to reset local state. Manage remote retention, account access, permissions and tokens separately in each runtime. Cloudcloud does not store subscription credentials. The demo does not contact providers. Use GitHub private vulnerability reporting when enabled. Do not post private logs or credentials in issues.

### Verify

```sh
npm test                    # Node 22+, offline, no dependencies
./script/test-native.sh     # Swift routing, persistence and handoff
```

Optional `npm run proof` uses your own authenticated Boat CLI. It starts a small personal VM, executes a synthetic Git/Node task without injected environment or outbound networking, stops, resumes, compares and requests shutdown. Two starts plus runtime consume plan allowance. Inspect `boat list --label app=cloudcloud` after interruption and stop leftover VMs with `boat stop ID`. Stopped data is subject to provider retention. This isolated proof is separate from live T3 execution.

A managed cloud scheduler, isolated multi-agent worktrees, full plugin support, live browser takeover and native Devin cloud sessions remain planned. [Product](docs/PRODUCT.md) · [Engineering](docs/SPEC.md) · [Provider boundaries](docs/COMPLIANCE.md) · [MIT license](LICENSE).
