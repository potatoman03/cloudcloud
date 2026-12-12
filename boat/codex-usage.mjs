import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { createInterface } from "node:readline";

function normalize(result) {
  const limits = result?.rateLimitsByLimitId?.codex ?? result?.rateLimits;
  if (!limits) return null;
  const windows = [];
  for (const [name, window] of [
    ["Primary", limits.primary],
    ["Secondary", limits.secondary],
  ]) {
    if (
      !Number.isFinite(window?.usedPercent) ||
      !Number.isFinite(window.resetsAt)
    )
      continue;
    const reset = new Date(window.resetsAt * 1000);
    if (!Number.isFinite(reset.getTime())) continue;
    const mins = window.windowDurationMins;
    const label =
      mins === 10080
        ? "Weekly"
        : mins === 1440
          ? "Daily"
          : Number.isInteger(mins) && mins > 0
            ? mins % 60
              ? mins + " min"
              : mins / 60 + " h"
            : name;
    windows.push({
      label,
      left: Math.min(100, Math.max(0, 100 - window.usedPercent)),
      reset: reset.toISOString(),
    });
  }
  const raw = limits.credits?.balance;
  const balance = typeof raw === "string" && raw.trim() ? Number(raw) : raw;
  const resets = result.rateLimitResetCredits?.availableCount;
  // Only return the quota projection. The original reply includes account IDs.
  const quota = { date: new Date().toISOString(), windows };
  if (!limits.credits?.unlimited && Number.isFinite(balance) && balance >= 0)
    quota.credits = balance;
  if (Number.isInteger(resets) && resets >= 0) quota.resets = resets;
  return windows.length || quota.credits != null || quota.resets != null
    ? quota
    : null;
}

function probe() {
  const home = homedir();
  const dirs = [
    "/opt/homebrew/bin",
    "/usr/local/bin",
    home + "/.local/bin",
    "/usr/bin",
    "/bin",
  ];
  const binary = dirs.map((dir) => dir + "/codex").find(existsSync);
  if (!binary) return null;
  return new Promise((resolve) => {
    const child = spawn(binary, ["app-server", "--listen", "stdio://"], {
      cwd: home,
      env: { HOME: home, PATH: dirs.join(":") },
      stdio: ["pipe", "pipe", "ignore"],
    });
    const lines = createInterface({ input: child.stdout });
    const timer = setTimeout(() => finish(null), 7500);
    let done = false;
    let initialized = false;
    function finish(value) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      lines.close();
      child.stdin.end();
      if (child.pid && child.exitCode === null) child.kill();
      resolve(value);
    }
    function send(message) {
      child.stdin.write(JSON.stringify(message) + "\n");
    }
    for (const emitter of [child, child.stdin, child.stdout, lines])
      emitter.on("error", () => finish(null));
    lines.on("close", () => finish(null));
    lines.on("line", (line) => {
      if (done) return;
      try {
        const msg = JSON.parse(line);
        if (msg.method || ![1, 2].includes(msg.id)) return;
        if (msg.error || !msg.result) return finish(null);
        if (msg.id === 1 && !initialized) {
          initialized = true;
          send({ method: "initialized" });
          send({ id: 2, method: "account/rateLimits/read", params: {} });
        } else if (msg.id === 2 && initialized) finish(normalize(msg.result));
      } catch {
        finish(null);
      }
    });
    send({
      id: 1,
      method: "initialize",
      params: {
        clientInfo: {
          name: "cloudcloud",
          version: "0.1.0",
          title: "Cloudcloud",
        },
      },
    });
  });
}

let inFlight;
export async function codexQuota() {
  if (!inFlight) {
    inFlight = Promise.resolve()
      .then(probe)
      .catch(() => null)
      .finally(() => {
        inFlight = undefined;
      });
  }
  return inFlight;
}
