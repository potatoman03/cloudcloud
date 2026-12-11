import { test } from "node:test";
import assert from "node:assert/strict";
import { dispatch } from "../boat/dispatch.mjs";
const owner = {
  id: "thread:delegated-task:command%3Aexample",
  projectId: "boat",
  title: "Run Boat clamp tests",
  status: "completed",
  provider: "acpRegistry_devin",
};
const follow =
  "Run those again and tell me which boundary cases are missing. No edits.";
const send = (extra = {}) =>
  dispatch({
    projectId: "boat",
    text: follow,
    children: [owner],
    recentThreadId: owner.id,
    ...extra,
  });
test("clear QA follow-up resumes the exact Devin child", () => {
  assert.equal(send().target, owner.id);
  assert.equal(send().prompt, follow);
  assert.equal(send({ provider: "devin" }).target, owner.id);
});
test("handoff, question, ambiguity and foreign task stay with lead", () => {
  for (const change of [
    { provider: "claude" },
    { text: "What is the status?" },
    { children: [{ ...owner, projectId: "other" }] },
    { text: "Fix clamp tests", children: [owner, { ...owner, id: "b" }] },
  ])
    assert.equal(send(change).target, null);
});
