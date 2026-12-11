# Cloudcloud · product plan

**Current release.** The primary client is a native SwiftUI macOS app. Its local demo uses sample data. Live projects use the installed T3 CLI bridge with an existing local T3 server and a registered project folder. Configure providers, permissions and billing in T3 Code. Resolve pending approvals there. A list of previously used models is not proof of current entitlement. The browser demo and optional Boat compute proof are separate from the live bridge.

**Thread continuity.** Selecting another model or requesting another provider automatically hands the next turn to that choice in the same visible thread. The bridge starts a linked T3 session and forwards recent conversation text to the selected provider. Account for that disclosure before switching. A request for separate or parallel work creates a child when a parent is identified. A provider change alone never creates a child. The live bridge waits for a completed turn before accepting another in that thread.

**Roadmap.** The sections below specify target behavior and acceptance tests. Remote execution, mobile access, full provider and plugin parity and cross-device recovery are future work. See [current setup](../README.md), [engineering design](SPEC.md) and [provider boundaries](COMPLIANCE.md).

## One project, many agents

Every project has one persistent orchestrator conversation. Open Storefront and say “Fix checkout on narrow screens.” The orchestrator finds the right existing checkout thread or starts one automatically. It selects an authorized runtime, supplies scoped context and links the work inline. You can stay in the project conversation for the entire task. No required thread creation, agent picker or routing confirmation.

Ask for parallel work explicitly, for example “In parallel, have Claude review this candidate and have Devin test it independently.” Each assignment becomes a child with its own session, permissions and cost. Devin receives a commit it can actually access. If publication is required, show the proposed push and wait. The parent shows independent results against that SHA. Select a finding, jump to its screenshot, pin feedback to the preview, apply the fix and invalidate stale reviews. Approve a PR after the new checks pass. Open the same thread from a second device with the Mac off.

## Planned navigation and context

| Route | Behavior |
| --- | --- |
| /inbox | Waiting questions, failed checks, reviews and finished work across projects. Open at the exact event |
| /p/:project | Persistent orchestrator conversation with inline links to active work. Project context, repos and settings are secondary views |
| /p/:project/new | Optional explicit new-thread draft with account, model, effort, environment, branch, tools, budget and context preview |
| /p/:project/t/:thread | Canonical conversation. Query parameters select run, event, panel and artifact. Child threads use their own canonical URLs with parent breadcrumbs |
| /p/:project/devin | Project-scoped Devin session list, search, attach and new session. Opening a linked session resolves to its canonical thread |
| /p/:project/changes/:candidate | Base and head revisions, selected hunks, checks, review decisions and PR |
| /settings/accounts and /settings/plugins | Account health by host, billing modes, quota availability, installation scope, permissions, updates and rollback |

Use immutable IDs, readable labels and stable deep links. Renames never break links. Check owner and project membership before loading nested resources. Back restores scroll, selection and drafts. Cmd-K searches projects, threads, files and actions. Cmd-N opens a fresh draft in the active project. Mobile uses the same URLs, with tabs replacing split panes.

**Project context.** Attach notes, docs, folders and repository references. Keep a versioned index with file origin, hash, access scope and last refresh. Show what was included, truncated or omitted. Project instructions and scoped repository rules apply to fresh threads. Prior chat is excluded unless linked or explicitly promoted to project memory. Split drafts by project and thread. Fork from a specific event and revision. Archive without deleting. Export a project with references, transcripts and patches, excluding credentials.

## Automatic project orchestration

**Default interaction.** Left rail holds pinned projects and expandable thread lists. The center always addresses the project orchestrator, even when inspecting another thread. The optional right pane holds the selected worker transcript, independent “Steer this thread” composer, agent identity, status, stop button, subagents, artifacts, PRs and trace. Both panes preserve their own scroll, drafts and model selection. A route appears as a compact inline link with live status. It never steals focus or replaces an open inspector. On mobile a back action returns from the worker to the same project message.

**Routing is always automatic for project messages.** A direct mention, explicit new-thread command or worker composer overrides the destination for that message only. Never ask the user to choose a thread for routine ambiguity. Keep routing separate from permission to execute a sensitive action.

| Input or condition | Automatic behavior |
| --- | --- |
| Question answerable from known evidence | Answer in the project conversation with links. Start no worker |
| Follow-up or revision | Resolve explicit references, replied-to messages, recent project outcomes and active work. Reuse the thread owning the relevant artifact, PR, branch or task |
| Worker already running | Steer if supported and compatible, otherwise append once to its queue. Do not start a second writer |
| Relevant sleeping workspace | Resume within budget. If expired, restore the checkpoint into a linked session while preserving the logical thread |
| New independent request | Create a titled thread with a scoped brief and project defaults, then start work |
| Switch model or provider | Continue in the same thread. Link a new provider session when necessary and disclose the context shared |
| Explicit parallel or separate assignment | Create a scoped child under its matched parent. Schedule dependencies and serialize overlapping writes |
| Multiple plausible targets | Inspect project-local evidence first. If still uncertain, create a read-only investigation and report the ambiguity. Ask only for missing intent when a consequential action cannot be resolved safely |
| Status, cancellation or correction | Resolve the referenced task or group. Report current evidence, propagate stops, or amend the assignment without duplicating work |

**Example.** “Make variant B less sensitive” goes to the experiment that produced A and B, even if the right pane shows an unrelated Devin session. “Have Devin test both” hands off in the same thread. “Have Devin test both in parallel” requests a separate QA child. “Which one won?” summarizes the evidence in the center. A message typed directly into the Devin pane reaches only that session.

**Implementation.** Keep a project thread index with goals, aliases, recent summaries, linked issues, paths, artifacts, revision, runtime, permissions and current leases. Retrieve only project-authorized candidates. Rank direct references and artifact ownership ahead of semantic similarity and recency. The project lead uses a configured subscription-backed runtime where available. Persist project memory outside the provider session. Use deterministic lookup for exact references and status before spending model quota. Validate the proposed action against scope, locks and budget. Record the incoming message, decision, targets and dispatch outbox transactionally. Deduplicate by project, message and task. Recheck thread state before delivery. Reconcile uncertain outcomes before retrying.

**Visibility.** Show “Continued · Checkout layout” or “Started · Devin QA” inline. Expand to see a concise reason, matched references, selected account, billing source, status and task lineage. Offer redirect, stop, open and pin. A redirect reconciles existing side effects first. Worker questions return to the project with a correlation ID so replies reach the correct waiting task. Summarize meaningful results, blockers and conflicting evidence with source links. Keep routine execution events in the worker pane.

**Account selection.** Within allowed scope use explicit selection, then compatible thread pin, project role default and personal default. Never silently change an existing thread's account, organization, location or billing mode. If the pinned login expires, preserve the route and pause execution. No silent API fallback. A project can use different authorized accounts for its lead and its workers.

## Bring your own subscriptions

Use a provider runtime on its authenticated host. A connection binds owner, provider, account alias, organization, billing type, host and runtime version. Keep secret references separate. Distinguish **signed in**, **verified by turn**, **limited**, **needs login**, **unsupported here** and **unknown**. Show last success and quota only when supplied. Revoke a connection without deleting work.

| Provider | Path to parity | Must verify |
| --- | --- | --- |
| Codex | Official app-server and ChatGPT login on the selected host | Account identity, model/effort selection, tool approval, image, interrupt, reconnect, billing source |
| Claude Code | Official unmodified CLI, direct Anthropic login and separate profile per account | Max/Pro plan use, tools, permission prompts, resume and native child reporting where exposed |
| Antigravity | Official CLI, Google account and remote OAuth where supported | Login on Linux, plan-backed turn, quota, structured events and resume or explicit handoff |
| Devin | ACP for interactive work, v3 APIs for supported metadata and automation | Organization, seat/API access, usage attribution, session identity and available events |
| Grok Build, Kiro, OpenCode, Pi, Muse Code, fx | Match the published T3 roster with individual adapters or compatible ACP backends | Verify each installed version and its actual authentication types. A generic adapter alone does not pass |
| Other ACP agents | Discover executable, capabilities, supported authentication and permission callbacks | Initialize, run, cancel, replay or clearly indicate unavailable features |
| Direct APIs and gateways | Explicit account profile, endpoint, model allowlist, secret reference and spending cap | Separate selection and accounting. No automatic API substitution |

Use the local [T3 CLI](https://github.com/pingdotgg/t3code/blob/main/docs/user/README.md) bridge as the baseline. Test future remote drivers separately for billing provenance, permission prompts, reconnect, model controls and event fidelity. Keep one driver per live session, record versions and rerun fixtures before upgrades.

Label Mac-dependent capabilities clearly. Validate remote authentication and token persistence against each provider's terms before enabling cloud execution. Never copy login directories into VM images or share a subscription across users.

## Native workspace

Left rail groups projects, pinned threads and children. Center shows the persistent project conversation with a sticky composer. The right inspector opens the selected thread and offers Preview, Changes, Files, Terminal, Agents, Trace and relevant plugin panels. Keyboard resizing, single-pane focus, persistent panel widths and per-thread state are required. Show only meaningful controls and preserve in-progress reading position while streaming. The default view answers what changed, what is running and what needs a decision.

**Devin.** Render organization picker, session search, active and archived filters, new session, attach, messages, follow-up composer, status, accessible artifact links, PRs and usage directly in Cloudcloud. On [ACP](https://docs.devin.ai/api-reference/acp), allocate the session, bind organization and repo before first prompt, persist the ID, and resume the same session after reconnect. Deduplicate by owner, organization and external session ID. Require a project mapping for imports. Do not submit a second prompt after uncertain delivery. Display last sync and backfill only available history. Offer an explicit Devin link for unavailable browser, IDE or takeover surfaces. Label any Boat replica with its own SHA and environment. Never present it as Devin's live desktop.

**Threads and children.** Only an explicit request for separate or parallel work creates a child. Distinguish fresh thread, fork, delegate, steer, retry and provider handoff. A handoff preserves the visible timeline and starts a new linked provider session with a reviewable summary, allowed attachments, revision, tests and open questions. A child receives the minimum scoped brief. Represent provider-native children and orchestrator-created children separately, coalescing duplicate IDs. Show owner, status, elapsed time, changed files, blockers and result. Selecting a child preserves parent position. Cancel one child, remaining siblings or the entire tree. If remote cancellation is uncertain show “stop pending”. Never merge partial work silently.

**Trace.** Start collapsed with plan, decisions, current action, verification and exceptions. Expand an event to see agent, timestamp, tool, scrubbed arguments, result, duration, file links, approval, usage and retry lineage. Link each decision summary to evidence and label its origin. Render provider-published summaries where available. Never fabricate private reasoning or infer hidden steps. For incomplete streams show a gap and the last confirmed event. Support search, per-agent filters, jump-to-diff and redacted export.

**Browser and design.** Pin viewport and revision, compare before/after, annotate a DOM element, attach screenshot and source location when available. Support keyboard entry, refresh, back, forward, responsive sizes and explicit human takeover. Keep app preview, agent-controlled browser and external session distinct. Run custom interactive artifacts on isolated origins. Record CPU, memory, startup, test duration, browser trace and model usage separately.

## Plugin compatibility program

Inventory every requested package by source, version, hash, license, runtime, capabilities and project scope. Compare the pinned [Capy plugin contract](https://docs.capy.ai/plugins) and T3 setup with installed packages. Import configuration into a preview, never execute on discovery. Require separate sign-in for OAuth and secret references. Show capability results per provider and host. Status is untested, passed, partial with gaps, blocked with reason or incompatible with a documented alternative. One successful tool does not certify a package.

| Surface | Implementation | Passing evidence |
| --- | --- | --- |
| Agent Plugins 1.0.0 and 1.1.0, Claude, Codex, Grok and Cursor layouts | Resolve root or hidden-directory manifests, validate paths and declared capabilities | Install from local fixture, reject malformed paths, pin, update and roll back |
| MCP | Import T3 and plugin server settings, local stdio or remote HTTP as supported, namespaced tools and account scopes | Discover, authorize, invoke, cancel, reconnect, refresh auth and remove |
| Skills and commands | Parse SKILL.md, scoped files, visibility settings, invocation arguments and collisions | Scope isolation, explicit invocation, discovery and disable |
| Agent hooks | Versioned JS/TS host with constrained permissions, timeout and per-runtime event mapping | Startup, prompt, tool before/after, completion and compaction tested individually. Block a mandatory hook when enforcement is unavailable |
| UI plugins | Map published thread and PR slots, panels, header strips, pages and composer commands to a scoped component bridge | Interactive state, navigation, resizing, keyboard, reconnect, mobile, denied actions and uninstall |
| Provider-specific features and built-ins | Preserve native runtime configuration where supported. Treat GitHub, Slack and other proprietary integrations as separate connectors | Verify actual calls, identity, event delivery, revocation and unavailable features per connector |

No blanket compatibility claim. A release promising full parity requires every package in the agreed inventory to pass every declared feature on each claimed host. For unavailable private APIs, record the exact gap and build a supported replacement where possible. Test the replacement separately. Require new permission review on upgrades and isolate one crashing plugin from the thread.

## Delivery order and acceptance

1. **Baseline and contract tests.** Preserve the existing VM proof. Pin reference versions. Inventory providers, plugin manifests and actual account availability without collecting credentials. Capture sanitized event fixtures. Establish a test repo and cloud budget.
2. **Subscription proof and automatic orchestrator.** Prove new, continue, answer, steer, automatic same-thread handoff and explicitly requested parallel work from the project composer. Check provider eligibility before login trials. Ship the first complete Codex path with project creation, repository selection, arbitrary prompts, approval, reconnect, preview, diff and patch export. Prove one cloud-backed subscription turn per claimed provider before expanding.
3. **Durable cloud controller.** Host authenticated service, event store, object storage and scheduler. Close the Mac, reconnect from another device, answer a pending question, restore the exact commit and verify no duplicate side effects. Confirm hosting cost before provisioning.
4. **Native Devin and multi-provider work.** Create and attach Devin sessions, resume a disconnected stream, hand off a thread, and return reviewed changes to Boat. Test wrong organization, quota exhaustion and unavailable IDE access.
5. **Parallel agents and review.** Run isolated writers and a reviewer, simulate conflicts, reject stale results, stop a subtree, inspect traces, rerun combined checks and create one explicitly approved PR.
6. **Compatibility and design.** Run the plugin matrix, remaining provider roster, interactive artifacts, browser feedback and profiling. Publish a versioned pass/fail report. Missing critical hooks, billing ambiguity or cross-project leakage block release.
7. **Daily use.** Test the same ten tasks in current tools and Cloudcloud. Measure time to accepted diff, idle VM spend, manual interventions and recovery. Target zero duplicate writes, lost acknowledged turns or unintended charges. Require keyboard-only and mobile review, long-thread scrolling, offline recovery, expiry warnings and backup restore before replacing existing tools.

## Non-negotiable regression cases

- Changing models preserves thread identity, links the new session and adds no child. An explicit parallel request creates one child per requested assignment.
- An unrelated open inspector never captures a project follow-up. Direct steering leaves the project draft untouched.
- A follow-up on a sleeping experiment resumes its original thread. A new unrelated request creates one thread. A status question starts zero VMs.
- Two concurrent requests for the same change cannot create duplicate writers. Replaying an accepted message after restart creates zero extra tasks.
- Two simultaneous questions from different children route replies by correlation ID. A QA request starts only after its referenced revisions are available.
- An ambiguous write stays read-only until resolved. A routine routing decision never displays a mandatory thread picker.
- Two projects with identical filenames and two accounts with the same provider cannot mix drafts, search results, credentials or histories.
- Refresh during a tool approval restores exactly one actionable prompt. Expired or modified actions require a fresh decision.
- A rate-limited subscription pauses without paid fallback. Project overrides cannot bypass account restrictions.
- A Devin disconnect between prompt submission and acknowledgement cannot create a second session or duplicate the task.
- A child editing the same file as a sibling produces a visible conflict. A new SHA invalidates old approvals and checks.
- A missing mandatory plugin hook prevents that action. A failed UI plugin cannot break the composer.
- A VM stop request remains pending until observed stopped. A cloud budget refusal never starts a machine.
