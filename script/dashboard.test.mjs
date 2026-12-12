import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { withDashboard } from "../boat/usage.mjs";
const parse = runInNewContext(
  readFileSync(new URL("../boat/dashboard.js", import.meta.url), "utf8") +
    "; dashboardReading",
  { URL },
);
test("Devin separates on-demand credit from matching grants and percentages", () => {
  const text =
    "$0 / $50,000 Your included usage Daily quota 0% used Resets in 4 hours Weekly quota 100% used Resets in 1 day Your on-demand usage $15.23 Remaining balance $1,200.01 Message usage limit $25";
  const read = (s, url = "https://app.devin.ai/org/example/settings/usage") =>
    parse("acpRegistry_devin", url, s);
  const q = read(text);
  assert.equal(q.credits, 1200.01);
  assert.equal(q.spent, 15.23);
  assert.equal(q.windows[1].left, 0);
  assert.equal(q.windows[0].left, 100);
  assert.equal(read(text.replace("Remaining balance", "Total")), null);
  assert.equal(read(text, "https://example.org/org/a/settings/usage"), null);
});
test("Claude and Google require explicit balances, including zero", () => {
  assert.equal(
    parse(
      "claudeAgent",
      "https://claude.ai/new#settings/usage",
      "Current session This week No resets right now Usage credits Available for any task. $0",
    ).credits,
    0,
  );
  assert.equal(
    parse(
      "antigravity",
      "https://one.google.com/ai/activity",
      "AI credits activity AI credits 3,210",
    ).credits,
    3210,
  );
  assert.equal(
    parse(
      "antigravity",
      "https://one.google.com/ai/activity",
      "AI credits activity Sign in",
    ),
    null,
  );
});
test("old balances never inherit live timestamps, preserve quota, expire in one day", () => {
  const now = Date.now(),
    page = {
      date: new Date(now - 600000).toISOString(),
      source: "Browser",
      credits: 0,
    };
  const live = { date: new Date(now).toISOString(), windows: [{ left: 50 }] };
  const merged = withDashboard(live, page, now);
  assert.equal(merged.creditDate, page.date);
  assert.equal(merged.creditStale, true);
  assert.equal(merged.windows[0].left, 50);
  assert.equal(withDashboard(live, page, now + 86400000), live);
  assert.equal(withDashboard(null, { ...page, credits: -5 }, now), null);
});
