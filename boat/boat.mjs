#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  appendFileSync,
  rmdirSync,
} from "node:fs";
import { constants, homedir } from "node:os";
import { isIPv4 } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

process.umask(0o077);
const home = homedir(),
  dir = home + "/.ssh/t3-boat",
  config = home + "/.ssh/config";
const env = { HOME: home, PATH: home + "/.ascii/bin:" + process.env.PATH };
const read = (file) => readFileSync(file, "utf8").trim();
function save(file, value) {
  writeFileSync(file + ".tmp", value + "\n", { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
function run(program, args) {
  return execFileSync(program, args, {
    env,
    encoding: "utf8",
    timeout: 180000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}
function boat(...args) {
  const lines = run("boat", ["--no-update", "--json", ...args]).split("\n");
  return JSON.parse(lines.at(-1) || "{}");
}
let id;
function info() {
  const s = boat("info", id).sandbox;
  if (s.id !== id || s.labels?.app !== "t3-workspace")
    throw Error("Unexpected Boat workspace");
  return s;
}
function remote(command) {
  const r = boat("exec", id, command);
  if (!r.success) throw Error("Remote setup failed");
  return r.stdout.trim();
}
const ttl = 1800;
const readyStates = ["idle", "running", "active", "ready"];

// Serialize VM transitions and host pin installation, never the user's commands.
async function lock(wait) {
  const deadline = Date.now() + (wait ? 240000 : 0);
  while (true) {
    try {
      mkdirSync(dir + "/busy");
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (Date.now() >= deadline)
        throw Error(
          "Boat operation already in progress. If interrupted, verify with boat list before removing ~/.ssh/t3-boat/busy.",
        );
      await sleep(200);
    }
  }
  const release = () => {
    process.off("exit", release);
    rmdirSync(dir + "/busy");
  };
  process.once("exit", release);
  return release;
}

function execute(command) {
  // Pass the entire script as a single SSH argument. Never interpret it on this Mac.
  const result = spawnSync(
    "ssh",
    [
      "-T",
      "-F",
      dir + "/config",
      "t3-boat",
      "cd ~/workspace || exit 1\n" + command,
    ],
    { env, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  // A transport failure may occur after execution. Never replay a command.
  process.exitCode =
    result.status ?? 128 + (constants.signals[result.signal] ?? 1);
}

async function main(action) {
  const command = process.argv[3];
  const automatic = action === "run";
  if (
    !["up", "stop", "status", "check", "run"].includes(action) ||
    (automatic && (!command?.trim() || process.argv.length !== 4))
  )
    throw Error(
      "Usage: t3-boat up | stop | status | check | run 'shell command'",
    );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const start = automatic || action === "up";
  const release = start || action === "stop" ? await lock(automatic) : null;
  let refresh = action === "up";
  if (!existsSync(dir + "/id")) {
    if (!start) throw Error("Run t3-boat up first");
    refresh = true;
    const vm = boat(
      "new",
      "--personal",
      "--type",
      "small",
      "--ttl",
      String(ttl),
      "--no-env",
      "--no-monitoring",
      "--inbound",
      "boat-only",
      "--allow-from",
      "me",
      "--name",
      "t3-workspace",
      "--label",
      "app=t3-workspace",
    );
    if (!vm.id) throw Error("Check boat list before retrying");
    save(dir + "/id", vm.id);
  }
  id = read(dir + "/id");
  if (!/^bx_[a-zA-Z0-9_-]+$/.test(id)) throw Error("Invalid sandbox ID");
  let s = info();
  if (action === "status") return console.log(s.state);
  if (action === "stop") {
    if (!["stopped", "stopping"].includes(s.state)) boat("stop", id);
    for (let i = 0; i < 60 && s.state !== "stopped"; i++) {
      await sleep(2000);
      s = info();
    }
    if (s.state !== "stopped")
      throw Error("Stop pending. Check t3-boat status");
    return console.log("Boat stopped");
  }
  if (start) {
    for (let i = 0; i < 60 && s.state === "stopping"; i++) {
      await sleep(2000);
      s = info();
    }
  }
  if (start && s.state === "stopped") {
    refresh = true;
    boat("resume", id, "--no-env", "--ttl", String(ttl));
    s = info();
  }
  if (start) {
    for (
      let i = 0;
      i < 60 &&
      ["provisioned", "cloning", "starting", "resuming"].includes(s.state);
      i++
    ) {
      refresh = true;
      await sleep(2000);
      s = info();
    }
  }
  if (s.ttlSeconds != null && !(s.ttlSeconds > 0 && s.ttlSeconds <= ttl))
    throw Error("Unexpected VM lifetime. Stop the workspace before resuming.");
  if (!readyStates.includes(s.state) || s.network?.inbound !== "boat-only")
    throw Error(
      "Workspace is " + s.state + ". Expected a running, private workspace.",
    );
  const [host, port] = s.sshEndpoint.split(":");
  if (!isIPv4(host) || !/^\d{1,5}$/.test(port) || Number(port) > 65535)
    throw Error("Invalid SSH endpoint");
  const sshConfig = `Host t3-boat
  HostName ${host}
  Port ${port}
  User user
  IdentityFile ~/.ssh/t3-boat/key
  IdentitiesOnly yes
  IdentityAgent none
  ForwardAgent no
  HostKeyAlias t3-boat
  UserKnownHostsFile ~/.ssh/t3-boat/hosts
  StrictHostKeyChecking yes
  BatchMode yes
  ConnectTimeout 10
Host *`;
  const cached =
    ["key", "key.pub", "hosts", "config"].every((name) =>
      existsSync(dir + "/" + name),
    ) && read(dir + "/config") === sshConfig;
  if (start && (refresh || !cached)) {
    if (!existsSync(dir + "/key"))
      run("ssh-keygen", [
        "-q",
        "-t",
        "ed25519",
        "-N",
        "",
        "-C",
        "t3-boat",
        "-f",
        dir + "/key",
      ]);
    const pub = read(dir + "/key.pub");
    if (!/^ssh-ed25519 [A-Za-z0-9+/=]+ t3-boat$/.test(pub))
      throw Error("Unexpected public key");
    const pin = remote(
      `set -e; mkdir -p ~/workspace ~/.ssh; touch ~/.ssh/authorized_keys; chmod 600 ~/.ssh/authorized_keys; grep -qxF '${pub}' ~/.ssh/authorized_keys || echo '${pub}' >> ~/.ssh/authorized_keys; cat /etc/ssh/ssh_host_ed25519_key.pub`,
    );
    if (!/^ssh-ed25519 [A-Za-z0-9+/=]+( [^\r\n]*)?$/.test(pin))
      throw Error("Invalid host key");
    save(dir + "/hosts", "t3-boat " + pin);
    save(dir + "/config", sshConfig);
    const include = "Include ~/.ssh/t3-boat/config";
    const old = existsSync(config) ? read(config) : "";
    if (!old.split("\n").some((line) => line.trim() === include)) {
      if (/^Host\s+.*\bt3-boat\b/im.test(old))
        throw Error("Existing t3-boat SSH alias");
      appendFileSync(config, "\nHost *\n  " + include + "\n", { mode: 0o600 });
    }
  }
  if (automatic) {
    release();
    return execute(command);
  }
  const result = run("ssh", [
    "-T",
    "t3-boat",
    "cd ~/workspace && echo connected",
  ]);
  if (!result.endsWith("connected")) throw Error("SSH check failed");
  console.log(
    "Connected. T3 Code → Settings → Environments → SSH → t3-boat. Open /home/user/workspace.",
  );
}
main(process.argv[2]).catch((e) => {
  console.error(
    e.cmd || e.syscall
      ? "Failed: " +
          (e.cmd || e.syscall).split(" ")[0] +
          ". Check boat status and your network."
      : e.message,
  );
  process.exitCode = 1;
});
