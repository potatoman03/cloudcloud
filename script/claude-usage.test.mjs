import test from "node:test";
import assert from "node:assert/strict";
import { parseClaudeUsage } from "../boat/claude-usage.mjs";

const now = new Date("2025-04-28T02:20:00Z");
const session = "Current session\r\n 0% used\r\nResets 2:15pm (Asia/Singapore)";
const week =
  "Current week (all models)\r\n 0% used\r\nResets Apr 30 at 4pm (Asia/Singapore)";
const sample = session + "\r\n\r\n" + week;

test("zero utilization is valid despite unavailable per-model analytics", () => {
  const report =
    sample +
    "\r\nWhat's contributing to your usage?\r\nPer-model breakdown unavailable (rate limited until 11:37am)";
  assert.deepEqual(parseClaudeUsage(report, now), {
    date: now.toISOString(),
    windows: [
      {
        label: "Current session",
        left: 100,
        reset: "2025-04-28T06:15:00.000Z",
      },
      {
        label: "Current week (all models)",
        left: 100,
        reset: "2025-04-30T08:00:00.000Z",
      },
    ],
  });
});

test("only accepts plan windows and handles incremental terminal repaint", () => {
  const screen =
    "Current session\r\n 34% used\r\x1b[1C52\r\nCurrent week (Sonnet only)\r\n 8.5% left";
  assert.deepEqual(parseClaudeUsage(screen, now).windows, [
    { label: "Current session", left: 48 },
    { label: "Current week (Sonnet only)", left: 8.5 },
  ]);
  for (const line of [
    "No account found",
    "Current session\n101% used",
    "Last 24h\n63% used",
    sample + "\nRefreshing usage…",
    sample + "\nWhat's contributing to your usage?\nRefreshing usage…",
    sample + "\nUsage unavailable",
  ]) {
    assert.equal(parseClaudeUsage(line, now), null);
  }
});

test("dates cross local midnight, year boundaries and roll to the named weekday", () => {
  const clock = new Date("2025-12-31T15:00:00Z");
  const reset = (value) =>
    parseClaudeUsage("Current week\n 90% remaining\nResets " + value, clock)
      .windows[0].reset;
  assert.equal(reset("12:10 AM (Asia/Singapore)"), "2025-12-31T16:10:00.000Z");
  assert.equal(
    reset("Jan 2, 2026 at 3 PM (Asia/Singapore)"),
    "2026-01-02T07:00:00.000Z",
  );
  assert.equal(
    reset("Jan 2 at 3pm (Asia/Singapore)"),
    "2026-01-02T07:00:00.000Z",
  );
  assert.equal(
    reset("Friday 3:00 PM (Asia/Singapore)"),
    "2026-01-02T07:00:00.000Z",
  );
  assert.equal(reset("25:00 (UTC)"), undefined);
  assert.equal(reset("12:10pm (Invalid/Zone)"), undefined);
  assert.equal(reset("Jan 32 at 9pm (UTC)"), undefined);
});

test("omits ambiguous DST clocks and retains the quota", () => {
  const report = parseClaudeUsage(
    "Current session\n 5% used\nResets 1:30am (America/New_York)",
    new Date("2025-11-02T04:00:00Z"),
  );
  assert.deepEqual(report.windows, [{ label: "Current session", left: 95 }]);
});
