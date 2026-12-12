import test from "node:test";
import assert from "node:assert/strict";
import { lane, checkBudget } from "../boat/sandbox.mjs";
import { summarize, agyQuota } from "../boat/usage.mjs";
test("thread VM keys isolate scopes and remain stable", () => {
  assert.equal(lane("root", "test"), lane("root", "test"));
  assert.notEqual(lane("root", "test"), lane("root", "test2"));
  assert.notEqual(lane("root", "test"), lane("abcd", "test"));
  assert.throws(() => lane("root", ""));
});
test("new VMs require an included start and time for the full TTL", () => {
  const plan = {
    canStart: true,
    subscriptionRemainingSeconds: 1800,
    nextStartDollars: 0,
  };
  checkBudget(plan);
  for (const change of [
    { canStart: false },
    { subscriptionRemainingSeconds: 1799 },
    { nextStartDollars: 1 },
  ])
    assert.throws(() => checkBudget({ ...plan, ...change }));
});
test("metering prices cache reads, creation and output once, excludes missing prices", () => {
  const turnTokenUsage = {
    inputTokens: 100,
    outputTokens: 9,
    cachedInputTokens: 30,
    cacheCreationTokens: 10,
    reasoningTokens: 3,
  };
  const rates = {
    m: {
      input_cost_per_token: 2,
      output_cost_per_token: 5,
      cache_read_input_token_cost: 1,
      cache_creation_input_token_cost: 4,
    },
  };
  const x = summarize(
    [
      { turnTokenUsage, model: "m" },
      { turnTokenUsage, model: "new" },
      { tokenUsage: { usedTokens: 500 } },
    ],
    rates,
  );
  assert.deepEqual(x, {
    turns: 3,
    reported: 2,
    priced: 1,
    cost: 235,
    input: 200,
    output: 18,
    cached: 60,
  });
});
test("Antigravity reports remaining, not consumed percent", () => {
  assert.equal(
    agyQuota("Gemini\tWeekly Limit Remaining\t74%\t\n").windows[0].left,
    74,
  );
});

import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
test("thread runner reuses one VM per worker, fails closed and forwards exit codes", (t) => {
  const home = mkdtempSync(tmpdir() + "/cc-thread-");
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(home + "/.ascii/bin", { recursive: true });
  writeFileSync(home + "/.scope", "root");
  writeFileSync(
    home + "/.ascii/bin/boat",
    `#!/bin/sh
set -eu
shift 2
echo "$*" >> "$HOME/log"
case "$1" in
limits) echo '{"canStart":true,"nextStartDollars":0,"subscriptionRemainingSeconds":5000}';;
list) echo '{"sandboxes":[]}';;
new) for arg;do case "$arg" in lane=*) echo '{"id":"bx_'\${arg#lane=}'"}';;esac;done;;
info) echo '{"sandbox":{"id":"'$2'","labels":{"app":"cloudcloud-worker","lane":"'\${2#bx_}'"},"type":"small","state":"idle","network":{"inbound":"boat-only"},"ttlSeconds":1800}}';;
exec) echo '{"type":"stdout","data":"done"}'; echo '{"type":"exit","exitCode":17}';;
*) exit 1;;
esac`,
    { mode: 0o700 },
  );
  const run = (id, only = "0") =>
    spawnSync(
      process.execPath,
      [fileURLToPath(new URL("../boat/sandbox.mjs", import.meta.url)), "test"],
      {
        cwd: home,
        encoding: "utf8",
        env: {
          HOME: home,
          T3CODE_THREAD_ID: id,
          CLOUDCLOUD_EXISTING_ONLY: only,
        },
      },
    );
  assert.equal(run("a", "1").status, 1);
  for (const id of ["a", "a", "b"]) {
    const r = run(id);
    assert.equal(r.status, 17, r.stderr);
    assert.equal(r.stdout, "done");
  }
  const log = readFileSync(home + "/log", "utf8");
  assert.equal(log.match(/^new /gm).length, 2);
  assert.match(
    log,
    /--personal --type small --ttl 1800 --no-env --no-monitoring --inbound boat-only/,
  );
});
