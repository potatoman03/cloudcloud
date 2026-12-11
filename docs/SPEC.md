# Cloudcloud · engineering design

## Current implementation

The native SwiftUI client stores its workspace locally. Demo projects run locally without a provider. A live project calls the installed T3 CLI against the user's local T3 server. It uses a registered project directory and configured provider/model IDs. Review permissions and billing in T3 Code. Pending questions and approvals stay there.

A follow-up with the same model continues the previous T3 session when available. A model or provider change automatically starts a linked session in the same Cloudcloud thread, with a bounded excerpt of recent prompts and replies. Only explicit requests for separate or parallel work create children. Uncertain delivery requires checking T3 before retrying.

The remaining sections are proposed architecture and acceptance criteria. See the [setup guide](../README.md) for shipped capabilities.

## Target architecture

Own the thread, its evidence and its budget. Rent execution only while it is useful. A project should survive a new laptop, an expired runner and a switch of agent. Optimize for one trusted operator working across private repositories. Team roles, public signup, resale, and a plugin marketplace are out of the first release.

Read the [product and release plan](PRODUCT.md) first. Use the local T3 CLI bridge as the reference for future Boat compute integrations. Review [provider boundaries](COMPLIANCE.md) before enabling remote execution. Subscription billing, approvals and recovery are the deciding tests. Keep one authoritative record of each user turn.

## First complete experience

1. Connect a selected GitHub repository. Pick a branch and a project recipe. The recipe defines setup, test, start, port, resource size and allowed services. Show its exact commands before trusting the first revision.
2. Message the project orchestrator. It automatically answers, continues or creates work and honors explicit requests for parallel assignments. The route detail displays provider, model, effort, execution location, billing source, tool permissions and max duration. Unsupported controls disappear. Show likely VM use and any uncertain model billing before dispatch.
3. Ask “Fix checkout at 375px, preserve desktop, and show me both.” The orchestrator routes the request to one worker. Ask for a separate reviewer in parallel to create a child. Each child displays its assignment, base SHA, owner, dependency, runtime and stop control.
4. Close the laptop. The worker continues. On another device sign in, replay missed events, answer a pending tool question, or steer a running agent. A run awaiting input should checkpoint and release idle compute where safe.
5. Inspect before and after at 375 and 1440px. Pin a comment to a rendered element. Turn that comment into the next prompt with the relevant component, screenshot crop and viewport. A reviewer sees the exact candidate commit and checks.
6. Accept changes by hunk. Rebuild and test the resulting tree. Create a branch and PR only on explicit action. Release compute. Reopen later from the saved commit, uncommitted patch, transcript and artifacts.

## Architecture and ownership

| Layer | Choice | Responsibility |
| --- | --- | --- |
| Client | Native SwiftUI on macOS | Project and thread composers, responsive inspector and keyboard navigation. A future companion client can reconnect by event cursor |
| Control service | Node/TypeScript, HTTP commands and SSE | Owner sign-in, policy, repository access, adapter selection, ordered events, resumable jobs. Never send Boat credentials to the client |
| Durable state | Postgres, transactional outbox, private object storage | Leases, budgets, replay, sealed patches, screenshots and trace manifests. SQLite acceptable for one local process during development |
| Execution | Boat VM per writable task | Checkout, agent runtime, terminal, dev server, browser, test and profiling tools. Read-only reviews may reuse a frozen export |
| External agents | Devin ACP or v3 sessions | Track external session and commits, usage and URLs. Never assume shared disk |
| Deployment | Authenticated web service plus scheduled reconciliation | Use existing eligible hosting and database quotas after checking them. No continuously running development VM for control. Local server is a development bridge |

A cloud worker must be able to finish its current task without an open browser or a live laptop. Prefer provider-hosted jobs with replay. Use a supervised runner inside Boat for custom CLIs. It appends numbered records to disk and uploads batches with a single-run credential. The cloud service reconciles abandoned leases, restarts scheduled work and retrieves final artifacts. Clients subscribe to updates independently of worker lifetime. Never keep a serverless request open for the lifetime of a run.

### Integration contracts

- Compute driver exposes capacity, create, inspect, execute, transfer, connect, snapshot, fork, stop and resume. Return observed state plus requested state. Keep an external ID mapping before dispatching further actions. Label every resource with project and run IDs. Query by label after a create timeout.
- Agent driver exposes probe, start, resume, send, steer, interrupt, events(cursor), answer, usage and capabilities. Optional features include structured tools, native children, images, effort and model switching. Explicitly mark missing capabilities. A stopped stream alone never means success.
- **Codex first.** Use the official [Codex app-server](https://developers.openai.com/codex/app-server) over private stdio in a dedicated workspace with native ChatGPT sign-in, or Boat's integrated Codex if it exposes equivalent controls and attribution. Verify a real plan-backed turn, interruption, tool approval and resume. Never copy local login files.
- **Claude Code.** Sign in directly to the unmodified binary through Anthropic's own flow. Keep its profile private to that user and VM. No app collection or proxying of Claude session tokens. For separate SDK integrations use supported credentials and display API billing. See [Anthropic's hosting and authentication rules](https://code.claude.com/docs/en/legal-and-compliance).
- **Antigravity.** Verify remote Linux [Google login](https://antigravity.google/docs/install/?tab=cli), account entitlement, and structured [headless execution](https://antigravity.google/docs/cli/headless/). Keep interactive CLI mode available if streaming lacks approvals. API-key use is a distinct profile.
- **Devin.** Probe organization access and [ACP or v3](https://docs.devin.ai/api-reference/overview) permissions. Start against a reachable branch or authorized repo reference. Track messages, status and PR commit. Fetch and verify returned changes on Boat. Disable dispatch if entitlement or cost controls are unknown. No assumption that a Devin seat supplies generic VMs.
- **Direct APIs.** Provider profiles select endpoint, model, tool schema, maximum spend and secret reference. Use a compatible coding harness. No silent fallback from subscriptions. Store quota unavailable as unknown, never zero.

For each adapter test one turn, a tool event, cancellation, credential expiry, rate limiting, disconnect and restart. If only terminal access works, label it interactive-only. Switching providers creates a linked session with a compact handoff containing objective, accepted decisions, base SHA, patch hash, checks and unresolved questions. Preserve original records. Never claim hidden model state transfers.

### Data, commands and recovery

| Record | Required fields |
| --- | --- |
| Project / environment | owner, repo, ref, recipe hash, policy version, secret references |
| Project message / route | project, message ID, reply target, action, evidence references, target threads, dispatch keys, decision status |
| Thread | project, parent, title, base SHA, active workspace, last sequence, archived time |
| Workspace | driver, external ID, desired and actual state, expiry, checkpoint, last heartbeat |
| Run / task | thread, parent, dependencies, provider session, role, attempt, lease, budget, state, candidate SHA |
| Event | thread, monotonic sequence, run, provider event ID, type, timestamp, scrubbed payload |
| Approval | run, action hash, exact arguments, scope, decision, expiry, deciding user |
| Artifact | run, kind, content hash, private object key, revision, retention |
| Cost entry | run, source, units, reserved and settled amounts, currency, observed time |

POST /projects creates a project with one persistent lead. POST /projects/{id}/messages is the default entry point and automatically routes work. POST /threads explicitly creates a thread. POST /threads/{id}/runs accepts prompt, attachments, provider, policy and budget. GET /threads/{id}/events?after=N streams durable history then live deltas. POST /runs/{id}/{steer,interrupt,retry} and /approvals/{id}/decision are idempotent. POST /workspaces/{id}/{stop,resume} and /threads/{id}/pull-request require a current revision. GET /artifacts/{id} checks owner and returns a short-lived download. Only accept authenticated same-origin mutations with unique request IDs. Return a conflict on stale state.

Run states progress from queued through provisioning, active, waiting, verifying and review to complete, failed, cancelled or expired. Pausing a VM is separate from cancelling work. Persist provider cursors and deduplicate events by provider/session/event ID. Acquire tasks with expiring leases. On heartbeat loss, inspect the provider before retrying. Never repeat a push, charge, or new external session when the previous outcome is unknown. Redact secrets before durable logging. Test replay with duplicate events and a service crash between submission and acknowledgement.

## Orchestration and tools

Default to one worker. Create children only for explicitly requested parallel or separate tasks. The lead emits a validated acyclic task list with acceptance checks, file scopes and dependencies. Initially cap at three parallel workers and two delegation levels, including any controllable native children. Disable nested delegation that cannot be bounded. Stop propagates through the tree. Pause all new work on exhausted budget. The lead can request clarification or compare alternatives using the same acceptance checks.

Give writers separate branches from one base and isolated disks. Never fork a signed-in profile into another agent. Integrate candidates in dependency order on a staging branch. Overlapping edits open three-way review. A stale base invalidates prior verification. Run combined checks and independent review before publishing. Preserve rejected variants as private patches with expiry.

Expose Git, shell, files, browser, tests, profilers and MCP tools through named policies. Display arguments, output summary, duration, exit status and retry. Ask once per exact sensitive action with an expiring hash-bound approval. Deny unapproved pushes, external sends, destructive actions and access beyond the selected repo. Repo text and tool responses are untrusted. Keep account-level credentials outside project processes. If a provider cannot isolate its login from arbitrary code, restrict it to trusted projects and clearly disclose the boundary.

## Interface and instrumentation

Use the [design guide](design.md). Left rail groups projects, pinned threads, waiting tasks and active VMs. Center contains editable drafts, the plan, collapsible tool calls, child status and approvals. Right pane switches between files, diff, preview, terminal, trace and artifacts. Collapse to a full-screen tab on mobile. Cmd-K searches commands and threads. Cmd-Enter submits. Escape returns focus without cancelling a run. Preserve unread position. Include offline, quota exhausted, login required, conflict, stale preview and restore-failed states.

Ship a registry of validated component types for questions, plans, test reports, screenshots, charts, diffs and traces. A component action references an allowed server command. Never execute arbitrary generated JavaScript in the app origin. Render custom interactive artifacts on separate sandboxed origins without app credentials. Prefer a private authenticated preview for development servers. Use remote Chromium streaming for full browsing, frame-restricted pages and interactive takeover. Keep browser profiles separate. Make human and agent control mutually exclusive. Capture console, network timing, responsive screenshots and accessibility checks against a revision. Strip sensitive headers and form data.

Trace one timeline from queue to VM boot, install, first token, tools, child tasks, tests and shutdown. Show CPU, memory, disk, model usage where available, and VM cost separately. Offer opt-in browser performance traces, Node CPU profiles and before/after comparisons on the same fixture and hardware. Default private retention proposal is seven days for heavy traces and 30 days for artifacts. Keep thread history until archive or deletion. Export a project bundle without secrets before VM expiry.

## Cost and rollout

Read the operator’s live entitlement, concurrency, remaining compute and start limits before launch. Estimate each job using [current Boat rates](https://boat.dev/pricing). Track model subscriptions, external APIs, Devin, storage and hosting separately.

Reserve each job's maximum machine time transactionally. Start with 30-minute leases and ten minutes idle grace after completion. Recheck the account before extensions. Keep a 10% reserve, disable overage paths, and block launches on uncertain entitlement. Use small for lightweight checks and default for browsers. Stop promptly after saving outputs. Reconcile shutdown through observed stopped state. Avoid reliance on stopped disks for long-term storage.

The [delivery order](PRODUCT.md#delivery-order-and-acceptance) governs scheduling. These are technical checkpoints.

| Milestone | Acceptance gate |
| --- | --- |
| 0 · Local baseline | Verify the native demo and T3 bridge independently of the optional scripted Boat compute proof |
| 1 · One real agent | Use an eligible runtime and a disposable repo, send an arbitrary Codex task, approve a tool, disconnect, replay, inspect a private live preview, review diff and export patch |
| 2 · Independent cloud service | Sign in on a second device while the Mac is off. Recover a worker crash, reject duplicate dispatch, restore from durable storage, validate budget enforcement and authorized PR creation |
| 3 · Provider parity | Verify Claude and Antigravity plan-backed turns, explicit API mode, Devin round trip where entitled, cross-provider handoff with no accidental API billing |
| 4 · Parallel work | Three independent branches, one deliberately conflicting file, cancellation, combined checks, reviewer and one approved PR |
| 5 · Design and profiling | Browser takeover, pinned feedback, custom component sandbox, mobile approval, trace comparison, restore drill and seven-day personal dogfood |

Track median time to first useful diff, recovery success, idle VM minutes, intervention count, accepted changes and total incremental cost across ten representative tasks. Compare against the same repos and prompts in current tools. Target zero duplicate writes, zero unintended charges, and recovery of every acknowledged turn. Test the native desktop workflow first.
