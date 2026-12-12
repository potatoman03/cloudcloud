import { codexQuota } from "./codex-usage.mjs";
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { lane } from "./sandbox.mjs";
const home = homedir(),
  t3 = home + "/.t3/",
  machines = home + "/.cloudcloud/machines/";
const read = (path) => readFileSync(path, "utf8").trim();
function json(path) {
  try {
    return JSON.parse(read(path));
  } catch {
    return {};
  }
}
async function probe(file, ...args) {
  const { stdout } = await promisify(execFile)(file, args, {
    timeout: 7500,
    maxBuffer: 8388608,
    env: { HOME: home, PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin" },
  });
  return JSON.parse(stdout.trim().split("\n").at(-1));
}
const boat = (...args) =>
  probe(home + "/.ascii/bin/boat", "--no-update", "--json", ...args);
const number = (v) => (Number.isFinite(v) && v >= 0 ? v : null);
export function summarize(turns, rates, model) {
  const row = {
    turns: turns.length,
    reported: 0,
    priced: 0,
    input: 0,
    output: 0,
    cached: 0,
    cost: 0,
  };
  for (const t of turns) {
    const u = t.turnTokenUsage;
    if (
      !u ||
      number(u.inputTokens) == null ||
      number(u.outputTokens) == null ||
      u.usageStatus === "unavailable"
    )
      continue;
    const {
      inputTokens: i,
      outputTokens: o,
      cachedInputTokens: c = 0,
      cacheCreationTokens: w = 0,
    } = u;
    row.reported++;
    row.input += i;
    row.output += o;
    row.cached += number(c) ?? 0;
    const r = rates[t.model || u.models?.[0] || model];
    if (
      !r ||
      u.models?.length > 1 ||
      number(c) == null ||
      number(w) == null ||
      i < c + w
    )
      continue;
    const units = [
      [i - c - w, r.input_cost_per_token],
      [o, r.output_cost_per_token],
      [c, r.cache_read_input_token_cost],
      [w, r.cache_creation_input_token_cost],
    ];
    if (units.some(([count, price]) => count && number(price) == null))
      continue;
    row.priced++;
    row.cost += units.reduce(
      (s, [count, price]) => s + (count ? count * price : 0),
      0,
    );
  }
  return row;
}
function threads(groups) {
  return groups.flatMap((p) =>
    p.threads.map((t) => ({
      project: p.id,
      id: t.id,
      title: t.title,
      provider: t.provider,
      model: t.model,
      key: lane(p.id === "boat" ? "root" : p.id, t.id),
    })),
  );
}
async function measure(rows) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(t3 + "userdata/statev2.sqlite", {
    readOnly: true,
  });
  try {
    const rates = json(t3 + "userdata/usage-model-rates.json");
    const q = db.prepare(
      "SELECT payload_json FROM orchestration_v2_projection_provider_turns WHERE thread_id=?",
    );
    for (const r of rows)
      Object.assign(
        r,
        summarize(
          q.all(r.id).map((t) => JSON.parse(t.payload_json)),
          rates.document || {},
          r.model,
        ),
      );
    return { asOf: rates.fetchedAtMs || null, available: true };
  } finally {
    db.close();
  }
}
export function agyQuota(response) {
  return {
    date: new Date().toISOString(),
    windows: response.split("\n").flatMap((line) => {
      const [group, window, value, reset] = line.split("\t");
      if (!/^\d+(\.\d+)?%$/.test(value)) return [];
      return [
        {
          label: group + " · " + window.replace(/ Limit Remaining$/, ""),
          left: parseFloat(value),
          reset,
        },
      ];
    }),
  };
}
async function getMachines() {
  const { sandboxes } = await boat("list", "--label", "app=cloudcloud-worker");
  return sandboxes.filter(
    (s) =>
      s.labels?.app === "cloudcloud-worker" &&
      /^[0-9a-f]{24}$/.test(s.labels.lane) &&
      existsSync(machines + s.labels.lane) &&
      read(machines + s.labels.lane) === s.id,
  );
}
export async function stopMachine(groups, { project, id }) {
  const row = threads(groups).find((r) => r.project === project && r.id === id);
  const vm =
    row && (await getMachines()).find((s) => s.labels.lane === row.key);
  if (!vm || !["idle", "ready", "running", "active"].includes(vm.state))
    throw Error("No running VM for this thread.");
  await boat("stop", vm.id).catch(() => {
    throw Error("Stop unconfirmed. Check Boat.");
  });
}
// Web balances and CLI limits can belong to different accounts. Their
// timestamps and provenance travel independently, even when one probe fails.
export function withDashboard(live, page, now = Date.now()) {
  const age = now - Date.parse(page?.date);
  if (
    !Number.isFinite(age) ||
    age < 0 ||
    age > 86400000 ||
    number(page?.credits) == null
  )
    return live;
  const stale = page.source !== "Browser" || age > 360000;
  const windows = Array.isArray(page.windows)
    ? page.windows
        .filter((w) => number(w?.left) != null && w.left <= 100)
        .map((w) => (stale ? { label: w.label, left: w.left } : w))
    : [];
  return {
    ...(live || {
      source: page.source,
      date: page.date,
      windows,
      stale,
      plan: page.plan,
    }),
    credits: page.credits,
    creditUnit: page.creditUnit,
    creditDate: page.date,
    creditStale: stale,
    connected: page.source === "Browser",
    spent: page.spent,
    resets: page.resets,
  };
}
function dashboard(key, live = null) {
  return withDashboard(
    live,
    json(home + "/.cloudcloud/usage/" + key + ".json"),
  );
}
export async function usage(groups) {
  const rows = threads(groups);
  const [tokens, limits, agy, vms, codex, claude] = await Promise.all([
    measure(rows).catch(() => ({ available: false })),
    boat("limits", "--all").catch(() => null),
    probe(home + "/.local/bin/agy", "usage", "--json")
      .then((x) => agyQuota(x.response))
      .catch(() => null),
    getMachines().catch(() => null),
    codexQuota(),
    import("./claude-usage.mjs").then((x) => x.claudeQuota()).catch(() => null),
  ]);
  for (const r of rows)
    r.state = vms?.find((s) => s.labels.lane === r.key)?.state;
  const b = limits;
  return {
    rows,
    tokens,
    checked: new Date().toISOString(),
    quotas: {
      codex,
      claudeAgent: dashboard("claudeAgent", claude),
      antigravity: dashboard("antigravity", agy),
      acpRegistry_devin: dashboard("acpRegistry_devin"),
    },
    boat: b && {
      hours: b.planIncluded?.vmHoursRemaining,
      dollars:
        b.creditSecondsPerDollar > 0 &&
        number(b.subscriptionRemainingSeconds) != null
          ? b.subscriptionRemainingSeconds / b.creditSecondsPerDollar
          : null,
      smallHours:
        number(b.planIncluded?.vmHoursRemaining) != null
          ? b.planIncluded.vmHoursRemaining * 2
          : null,
      total: b.planIncluded?.vmHours,
      price: b.sandboxPlanDollars,
      wallet: b.wallet?.balanceDollars,
      ends: b.subscriptionCancelAtPeriodEnd,
      period: b.subscriptionCurrentPeriodEnd,
      active: b.activeSandboxes,
      starts: b.starts?.day?.remaining,
      cost:
        b.creditSecondsPerDollar > 0
          ? b.creditUsedSeconds / b.creditSecondsPerDollar
          : null,
    },
  };
}
