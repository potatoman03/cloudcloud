# Cloudcloud Projects

Projects is a Mac companion to T3 Code. It uses a SwiftUI window with WebKit and a local Node process. The process listens on 127.0.0.1:4329 and exits when the app quits. Keep T3 Code running.

## First run

1. Install Node 22.12 or newer, Xcode, T3 Code desktop with its CLI at ~/.t3/bin/t3, and the signed-in Boat CLI. Check your personal plan limits. The first workspace command can start a billable small VM.
2. Sign in to Codex in T3. This build uses the codex instance and gpt-6.2-sol for the lead. Worker presets assume Claude Sonnet, Gemini 4 Neon, Codex and Devin Adaptive are available in T3. Configure Devin as a local ACP provider with the command `devin acp`. Provider access and plan limits are separate. Test your provider configuration in T3 first.
3. From this checkout run `./script/build-projects.sh`. The locally signed app in dist records your Node path at build time. Rebuild if the path changes. Alternatively use `npm run projects` and open http://127.0.0.1:4329 in a browser. Run one interface at a time.
4. Select **+**, give the project a name and describe the goal and conventions. Creating a project starts a real T3 lead turn. Keep secrets out of the brief. A fresh project starts with an empty directory. No repository is automatically uploaded.

## Using the workspace

Start with a request such as “Create a small Node module that converts inches to centimeters and test it.” Then try “Run those tests again with decimal inputs.” Click the linked thread to inspect its work or steer it directly. Use the arrow in a pane header to open T3 for permissions, detailed activity, provider settings and native thread controls.

The center pane persists as the project lead. A local router sends matched follow-ups directly to the owning T3 child. T3 wakes the lead on completion. New requests, ambiguous ownership, questions and provider changes go to the lead with routing guidance. The lead decides what to delegate and may ask for clarification. The selector requests a worker preset. Check the actual provider and model in the worker header. Switching providers can create another T3 child under the same lead. The selector does not change the lead model. Provider compliance with instructions is not guaranteed.

## Storage and limits

- The brief, controller files, thread references and local follow-up records are stored under ~/.cloudcloud/projects. T3 owns the live conversations. Controller files are copied at project creation. Keep those files updated separately for existing projects.
- The view polls T3's CLI and can lag. T3 omits delegated children from its default list. Projects discovers child links in the last 200 messages, verifies the parent and project, and caches IDs. It shows up to 32 discovered direct children. A child that the lead never links may only appear in T3.
- [Boat setup and network details](T3-BOAT.md) apply to every project. The first ./run command starts or resumes the VM. Commands share its remaining 30-minute lifetime. There is no automatic extension or idle detection. Back up work before expiry.
- Project directories share a VM and OS account. They organize work but provide no security boundary. Use only trusted projects. The local server checks browser origin and a custom header. Other local processes can access it. Agents retain the permissions of the T3 session on your Mac, including full access if configured there. Routing instructions do not enforce confinement.
- This is a development build. It is neither notarized nor configured for unattended production work.

## Evaluation

Run `npm test` for offline checks, including 58 routing examples in both candidate orders, dispatch decisions and simulated VM lifecycle tests. These measure the rules on a fixed set. They do not establish model accuracy.

For a live regression check, first complete a delegated task and a direct follow-up in Projects. Run `node script/eval-live.mjs PROJECT_ID` with the local project ID from the JSON filename under ~/.cloudcloud/projects. It verifies the most recent recorded follow-up against the real child, parent, response and visible routing record. With other projects present it checks rejection of cross-project reads. This check does not send prompts or wake Boat.
