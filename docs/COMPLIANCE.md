# Subscription and distribution boundaries

Reviewed 12 December 2026. This engineering checklist records public terms, implementation choices and outstanding questions. It does not confer vendor approval or legal clearance. A private setup, a public code release and a managed service require separate review. Verify the current terms, account agreements and local requirements before enabling a provider or offering hosted access.

## Release model

Start with a free, self-hosted, single-owner application. Each operator supplies their own account and runs their own instance. Ship original UI and adapter source. Keep upstream executables, account data and private project work outside the distribution. Publish a clear independent-project notice. A successful sign-in verifies identity only. Confirm the host, plan, usage source, authorized account, supported features and actual test turn before calling a connection verified.

Automatic routing chooses a permitted task destination. It cannot grant credentials, expand scope, rotate accounts to bypass quotas, or switch to paid API billing. If a required authorization expires, save the task and pause. Mark unavailable capabilities individually. All controls below are release criteria, not claims about the current build.

## Provider decisions

### Codex and ChatGPT

- For a user's installed Codex runtime, use the documented [app-server interface](https://developers.openai.com/codex/app-server) and [native authentication](https://developers.openai.com/codex/auth). Never import a local session file into the app or clone it onto Boat.
- If Cloudcloud integrates Sign in with ChatGPT (SIWC), use its own identity and the supported [open-source flow](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt) and [Codex integration](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server). The [SIWC Terms §§1–5](https://openai.com/policies/sign-in-with-chatgpt-terms/) require persistent token storage to stay local under user control. A remote request origin must be exclusively user-controlled. A private VM label alone does not establish this. Do not store SIWC tokens in cloud databases, managed secret stores, logs, disk images or snapshots.
- Keep the plan feature free. Restrict requests to the connected app and the authenticated user's activity. Obtain explicit, revocable consent before background use, scoped to project and allowed triggers. A contributor's issue, push or comment cannot directly spend someone else's subscription. Prohibit quota evasion, account pooling, sharing, redistribution and generic inference endpoints.
- Show a privacy notice before processing user data, support revocation, and provide a vulnerability reporting path and prompt provider notification procedure. Exclude personal data of children below 13 or the applicable digital consent age. Use entirely synthetic learner fixtures.
- Default to local plan execution with authorized remote development tools. Only advertise Mac-off plan execution after validating exclusive user control, supported ephemeral authentication, expiry behavior and absence of remote token persistence. If that cannot be verified, label the limitation. An independently authorized API profile can support a different execution mode with its own billing.

### Claude Code

[Anthropic's Claude Code hosting and authentication rules](https://code.claude.com/docs/en/legal-and-compliance) require acceptance of the commercial terms for preinstallation or running Claude Code in a product or service unless otherwise agreed. Resolve who operates each deployment and verify applicable agreement coverage before enabling that integration. Open-source publication alone does not resolve this.

Use the official unmodified binary with every built-in sign-in method available. Users may sign in to that binary with their own eligible plan through Anthropic's flow. Cloudcloud must never collect or intermediate Claude.ai credentials, offer its own Claude.ai login, or broker user subscriptions. For a separate Agent SDK or inference integration, use separately authorized API or supported cloud credentials. Keep accurate compatibility statements in plain text and omit vendor branding.

Review [Commercial Terms D.4](https://www.anthropic.com/legal/commercial-terms) and [Consumer Terms](https://www.anthropic.com/legal/consumer-terms) on competitive use before using the service to develop Cloudcloud itself. Obtain clarification where the classification is uncertain. Testing unrelated authorized code and developing this orchestration product are separate use cases.

### Antigravity

[Google Antigravity Additional Terms §§3–8](https://antigravity.google/terms/) permit supported wrappers around the unmodified harness, including ACP, CLI headless operation and subagent use. Use [official sign-in](https://antigravity.google/docs/install/?tab=cli) inside that runtime. Never extract its entitlements or use its credentials to power another inference loop. Do not pool individual plans. Verify the relevant enterprise agreement or consumer data-use settings and selected model terms before private work. Use synthetic or public fixtures if confidentiality requirements remain unresolved.

### Devin

Use the [documented ACP interface](https://docs.devin.ai/api-reference/acp) with an owner-authorized personal access token where allowed. Enterprise ACP service users and OAuth may require Cognition enablement. Explicitly bind the organization and permitted repositories. An account token may have broader access than the project. Restrict imports, sessions and logs accordingly. Verify plan eligibility and usage charges separately.

[Cognition Platform Terms §§2.1–2.3](https://cognition.com/legal/platform-terms-of-service) limit access to authorized internal use and restrict using the service to develop competing products. Keep the UI original. Do not redistribute Cognition materials, expose a shared session to unlicensed users or use Devin to develop a potentially competing product without appropriate clearance. Confirm contract scope for public integration and hosted use. A private QA run on an independently authorized, unrelated project is a separate use case. Mock sessions with synthetic data until entitlement and project authorization are confirmed.

### Boat

Use each operator's own account. [Boat Terms TOS-6 through TOS-10](https://boat.dev/terms) distinguish value-added products from resale of raw infrastructure. A hosted operator supplying sandboxes to other users must address acceptable-use enforcement, content and data permissions, support, incident response and billing. Never give users access to operator credentials or machines with authority over the operator account. Stopping a VM does not establish erasure. Keep credentials out of snapshots, isolate project data, and verify retention and backup settings.

## Open-source publication

1. Choose an explicit license for the project's original contributions and identify the actual rights holder. Review dependency licenses, source provenance and redistributed binaries. Generated code can carry third-party obligations under the [OpenAI Service Terms](https://openai.com/policies/service-terms/). Record upstream URLs, immutable revisions, covered files and notices for reused material.
2. [T3 Code's MIT license](https://github.com/pingdotgg/t3code/blob/main/LICENSE) permits source reuse subject to notice retention. Include the complete upstream copyright and permission notice with copies or substantial portions. Review nested third-party licenses separately. The [branding policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md) reserves marks and trade dress. Use independent names, icons and visual design. Never reuse upstream OAuth registrations or imply endorsement.
3. Use public [plugin format documentation](https://docs.capy.ai/plugins) and independently authored fixtures for interoperability. [Capy's terms](https://capy.ai/terms-of-service) restrict copying, extraction, reverse engineering, publication of benchmarks and brand use. Validate each plugin's own distribution terms. Install user-provided packages separately and report compatibility by version, runtime and feature. Do not ship third-party code or logos without rights.
4. Before a public push, inspect the tracked tree and Git history. Exclude screenshots containing private work, credentials, run identifiers, provider responses, real logs, internal backlog details, personal paths and customer data. Ship reproducible synthetic samples. Keep private integration reports and PR artifacts in their authorized repository.
5. Document installation, data flows, revocation, deletion, support, vulnerability reporting and cost controls. Preserve native provider consent prompts. Recheck terms on adapter upgrades, before enabling managed hosting and when account terms change.

## Evidence required for a live run

- Record adapter version, account alias, authorized host and project, verified billing source and consent scope without credentials.
- Test revoked access, exhausted quota, duplicate dispatch, expired remote state, unauthorized cross-project selection and disabled background use. Confirm zero unauthorized dispatches and no automatic paid fallback.
- Inspect retrieved logs, traces, exports, snapshots and repository changes for sensitive data. Keep supported public progress summaries and tool evidence only.
- For private QA use synthetic fixtures and a disposable branch. Restrict artifacts to the repository's authorized audience. Cite evidence by commit and test result, record missing providers explicitly and never label a simulated run as a real provider check.
