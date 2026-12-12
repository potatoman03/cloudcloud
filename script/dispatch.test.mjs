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
test("one-off routes from a worker preserve the source and choose each provider", () => {
  const children = [{ ...owner, model: "adaptive" }];
  for (const [provider, slug] of [
    ["astra", "gpt-6.3-astra"],
    ["opus", "claude-opus-5-5"],
    ["neon", "gemini-4-neon"],
    ["fable", "claude-fable-5-2"],
  ]) {
    const result = send({ provider, children, threadId: owner.id });
    assert.equal(result.target, null);
    assert.equal(result.model.model, slug);
    assert.ok(result.prompt.includes(owner.id));
  }
  assert.equal(
    send({ provider: "adaptive", children, threadId: owner.id }).target,
    owner.id,
  );
  assert.equal(
    send({
      text: "Ask Claude to review the above",
      children,
      threadId: owner.id,
    }).model.id,
    "opus",
  );
});
test("new thread mode starts fresh even for a matched title", () => {
  const result = send({
    text: "/new Run Boat clamp tests",
    provider: "adaptive",
  });
  assert.equal(result.action, "create");
  assert.equal(result.target, null);
  assert.equal(result.model.provider, "acpRegistry_devin");
});
