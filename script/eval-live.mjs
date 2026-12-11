// Read-only check of the real local Projects API and T3, without spending compute.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { readFileSync } from "node:fs";
const project = process.argv[2] || "boat";
const get = async (path) => {
  const response = await fetch("http://127.0.0.1:4329/api/" + path, {
    headers: { "X-Projects": "1" },
  });
  assert.equal(response.status, 200);
  return response.json();
};
const { projects, boat } = await get("state");
const p = projects.find((p) => p.id === project);
assert.ok(p, "Open a project and pass its local project ID");
const records = readFileSync(
  homedir() + "/.cloudcloud/projects/" + p.id + ".events",
  "utf8",
)
  .trim()
  .split("\n");
const event = JSON.parse(records.at(-1));
const owner = p.threads.find((t) => t.id === event.id);
assert.equal(owner?.parentId, p.mainId, "Missing original child");
const show = (id) =>
  JSON.parse(
    execFileSync(
      homedir() + "/.t3/bin/t3",
      ["thread", "show", "--json", "--messages", "200", id],
      { encoding: "utf8", maxBuffer: 8388608 },
    ),
  );
const lead = show(p.mainId),
  child = show(owner.id);
assert.equal(child.thread.projectId, lead.thread.projectId);
assert.equal(child.thread.parentThreadId, lead.thread.threadId);
assert.ok(child.thread.runCount >= 2);
assert.ok(
  child.messages.some((m) => m.role === "user" && m.text.includes(event.text)),
);
assert.equal(child.thread.status, "completed");
const anchor = lead.messages.findLastIndex((m) => m.runId === event.after);
assert.ok(
  anchor >= 0 &&
    lead.messages
      .slice(anchor + 1)
      .some((m) => m.role === "assistant" && m.text.trim()),
  "No lead response after follow-up",
);
const question = (project, id) =>
  "thread?" + new URLSearchParams({ project, id });
const history = await get(question(project, p.mainId));
assert.ok(
  history.messages.some(
    (m) => m.text.includes("Resumed [") && m.text.includes(event.id),
  ),
);
for (const other of projects.filter((q) => q.id !== project)) {
  const response = await fetch(
    "http://127.0.0.1:4329/api/" + question(other.id, owner.id),
    { headers: { "X-Projects": "1" } },
  );
  assert.equal(response.status, 400, "Cross-project thread was accessible");
}
console.log(
  "Verified the original child, follow-up, lead response and routing record. Cross-project denials:",
  projects.length - 1,
  "Boat:",
  boat,
);
