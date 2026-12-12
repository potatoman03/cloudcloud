# Boat inside T3 Code

Use the local **Boat** project for your usual provider logins and the SSH environment for direct access to the remote files, terminal and Git. These are separate T3 projects. Threads started on the Mac live there. Threads started on the VM use its provider setup.

## Install once

Use macOS with OpenSSH, Node 22.12+, a signed-in Boat CLI and T3 Code desktop with its CLI installed. Check your Boat plan and available starts first. Starting a VM consumes compute. From this checkout, with T3 running, run the following.

```sh
mkdir -p ~/Developer
mkdir ~/Developer/Boat && cp boat/{boat.mjs,sandbox.mjs,run,t3.json,AGENTS.md} ~/Developer/Boat/
cd ~/Developer/Boat
echo root > .scope
echo "Personal coding workspace" > PROJECT.md
~/.t3/bin/t3 project add --title Boat "$PWD"
./boat.mjs up
```

Use a fresh directory. The helper reserves the SSH alias `t3-boat`, creates a dedicated key and state in `~/.ssh/t3-boat`, and appends an Include to `~/.ssh/config`. It authorizes only the public key on the VM and reads the SSH host key through the authenticated Boat CLI on each start. No SSH agent forwarding. The small personal VM uses --no-env and --no-monitoring. Outbound networking is enabled. Direct inbound access is limited to your current public IP, including any other users behind the same NAT. A change of network may require updating the allowed address in Boat.

In T3 desktop select **Settings → Environments → Add environment → SSH**. Enter `t3-boat` and leave username and port empty. Add the folder `/home/user/workspace` on that machine. T3 installs its own remote runtime.

## Daily use

Start a thread in **Boat** on the Mac. Pick your signed-in provider and try this prompt.

> Use ./boat.mjs run to create and test a small JavaScript function in ~/workspace. Show the test output.

The project includes T3 script entries for start, status and stop. You can always run the following commands from its local terminal.

```sh
./boat.mjs up       # create or restore the same machine and refresh the SSH alias
./boat.mjs status   # read Boat state
./boat.mjs check    # test SSH without starting
./boat.mjs stop     # wait for stopped state
```

The Projects helper ./run instead uses independent thread VMs. For the shared SSH workspace use ./boat.mjs run. Use separate directories or branches for concurrent edits. Agents share the same filesystem. This helper does not synchronize files, switch providers automatically or transfer transcripts. Some providers ignore AGENTS.md. Explicitly specify the SSH target in prompts. Local provider permissions still apply. To run a provider directly inside the remote environment, authenticate there separately if your provider permits it. Never copy credentials into a repository. Resume uses --no-env, which can remove third-party credential files.

The 30-minute lifetime starts on creation or resume. Running up again on an active VM does not extend it. Save and push changes before expiry. Stopped storage is temporary (Boat CLI reports 14 days). A snapshot is not a backup. If creation is interrupted, check boat list before retrying. If SSH fails, check your network and SSH config before running up again. T3 may need to reconnect.

## Remove

Stop the machine, remove its environment and local controller project from T3 and remove the helper's Include block from your SSH config. Retain the local key and machine ID until work is backed up and the VM is retired. Removing a T3 project does not delete the VM.
