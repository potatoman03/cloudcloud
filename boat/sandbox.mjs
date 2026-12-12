#!/usr/bin/env node
import { spawn, execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  rmdirSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export function lane(scope, id) {
  if (!id?.trim() || !/^(root|[a-f0-9-]+)$/.test(scope))
    throw Error(
      "Missing thread or project. Use ./run --thread '<your T3 thread ID>' 'command'.",
    );
  return createHash("sha256")
    .update(scope + "\0" + id)
    .digest("hex")
    .slice(0, 24);
}
export function checkBudget(limits) {
  if (
    limits.canStart !== true ||
    limits.nextStartDollars !== 0 ||
    !(limits.subscriptionRemainingSeconds >= 1800)
  )
    throw Error(
      "No included start or less than 30 plan minutes left. Check Usage before resuming.",
    );
}
async function run(command) {
  const id = process.env.T3CODE_THREAD_ID;
  const key = lane(readFileSync(".scope", "utf8").trim(), id);
  if (!command?.trim()) throw Error("Missing command");
  process.umask(0o077);
  const home = homedir(),
    env = {
      HOME: home,
      PATH: home + "/.ascii/bin:/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin",
    };
  const dir = home + "/.cloudcloud/machines";
  mkdirSync(dir, { recursive: true });
  const file = dir + "/" + key;
  function boat(...args) {
    const raw = execFileSync("boat", ["--no-update", "--json", ...args], {
      env,
      timeout: 150000,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(raw.trim().split("\n").at(-1));
  }
  const deadline = Date.now() + 180000;
  while (true) {
    try {
      mkdirSync(file + ".lock");
      break;
    } catch (e) {
      if (e.code !== "EEXIST" || Date.now() > deadline)
        throw Error("Thread VM busy. Check Boat before retrying.");
      await sleep(300);
    }
  }
  let vm;
  try {
    const ttl = ["--ttl", "1800", "--no-env"];
    if (!existsSync(file)) {
      if (process.env.CLOUDCLOUD_EXISTING_ONLY === "1")
        throw Error("No existing VM for this thread.");
      checkBudget(boat("limits", "--all"));
      const found = boat("list", "--label", "lane=" + key).sandboxes;
      if (found.length)
        throw Error(
          "Untracked sandbox for this thread. Check Boat before starting another.",
        );
      const created = boat(
        "new",
        "--personal",
        "--type",
        "small",
        ...ttl,
        "--no-monitoring",
        "--inbound",
        "boat-only",
        "--name",
        "cc-" + key,
        "--label",
        "app=cloudcloud-worker",
        "--label",
        "lane=" + key,
      );
      if (!/^bx_[\w-]+$/.test(created.id))
        throw Error("Check Boat for an incomplete start.");
      writeFileSync(file, created.id, { flag: "wx" });
    }
    vm = readFileSync(file, "utf8").trim();
    if (!/^bx_[\w-]+$/.test(vm)) throw Error("Invalid VM reference.");
    let resumed = false;
    for (;;) {
      const s = boat("info", vm).sandbox;
      if (
        s.id !== vm ||
        s.labels?.lane !== key ||
        s.labels.app !== "cloudcloud-worker" ||
        s.type !== "small"
      )
        throw Error("Wrong thread VM.");
      if (["idle", "running", "active", "ready"].includes(s.state)) {
        if (
          s.network?.inbound !== "boat-only" ||
          !(s.ttlSeconds > 0 && s.ttlSeconds <= 1800)
        )
          throw Error("Expected private VM with 30 minute lifetime.");
        break;
      }
      if (s.state === "stopped" && !resumed) {
        checkBudget(boat("limits", "--all"));
        boat("resume", vm, ...ttl);
        resumed = true;
      } else if (
        ![
          "provisioned",
          "starting",
          "cloning",
          "stopping",
          "resuming",
          "stopped",
        ].includes(s.state) ||
        Date.now() > deadline
      )
        throw Error("VM unavailable. Check Boat status.");
      await sleep(1500);
    }
  } finally {
    rmdirSync(file + ".lock");
  }
  const child = spawn(
    "boat",
    [
      "--no-update",
      "--json",
      "exec",
      "--stream",
      "--timeout",
      "1800",
      vm,
      'mkdir -p "$HOME/workspace" && cd "$HOME/workspace" || exit 1\n' +
        command,
    ],
    { env, stdio: ["ignore", "pipe", "inherit"] },
  );
  const closed = once(child, "close").catch(() => [1]);
  let exit;
  for await (const line of createInterface({ input: child.stdout })) {
    const event = JSON.parse(line);
    if (event.type === "stdout") process.stdout.write(event.data);
    if (event.type === "stderr") process.stderr.write(event.data);
    if (event.type === "exit") exit = event.exitCode;
  }
  const [status] = await closed;
  process.exitCode = exit ?? (status || 1);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  run(process.argv[2]).catch((e) => {
    console.error(
      e.cmd || e.syscall
        ? "Boat operation failed. Check plan, login and VM status."
        : e.message,
    );
    process.exitCode = 1;
  });
