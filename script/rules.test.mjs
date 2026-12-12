import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults, category, validateRules } from "../boat/rules.mjs";
import { dispatch } from "../boat/dispatch.mjs";
const child = {
  id: "c",
  projectId: "p",
  title: "Checkout",
  provider: "acpRegistry_devin",
  model: "adaptive",
};
const plan = (text, extra = {}) =>
  dispatch({
    projectId: "p",
    text,
    children: [child],
    recentThreadId: "c",
    ...extra,
  });
for (const [text, role, preset] of [
  ["Design a landing page", "design", "opus"],
  ["Deploy Redis to Kubernetes", "infra", "astra"],
  ["Change database schema", "backend", "astra"],
  ["Write CLI help", "default", "astra"],
  ["Verify the backend endpoint", "verification", "fable"],
  ["Run a verification loop", "verification", "fable"],
  ["Optimise the SQL query", "optimization", "neon"],
  ["Improve UI performance", "optimization", "neon"],
  ["Design an API", "backend", "astra"],
])
  test(text, () => {
    assert.equal(category(text), role);
    assert.equal(plan(text).model.id, preset);
  });
test("provider targets include native option names", () => {
  assert.deepEqual(plan("Design navigation").model.options, {
    effort: "xhigh",
  });
  assert.deepEqual(plan("Build parser").model.options, {
    reasoningEffort: "medium",
  });
  assert.match(plan("Build parser").prompt, /claude-fable-5-2/);
});
test("project, thread and one-off rules apply in order", () => {
  const rules = { ...defaults, backend: "sol", threads: { c: "neon" } };
  assert.equal(plan("Build a backend", { rules }).model.id, "sol");
  assert.equal(plan("Change checkout backend", { rules }).model.id, "neon");
  assert.equal(
    plan("Change checkout backend", { rules, provider: "opus" }).model.id,
    "opus",
  );
  assert.equal(plan("Do it", { rules, threadId: "c" }).model.id, "neon");
  assert.equal(
    plan("Do it", {
      rules,
      threadId: "c",
      children: [{ ...child, provider: "antigravity", model: "gemini-4-neon" }],
    }).target,
    "c",
  );
});
test("refuse unknown overrides", () => {
  assert.throws(() =>
    validateRules({ ...defaults, threads: { foreign: "astra" } }, [child]),
  );
  assert.throws(() =>
    validateRules({ ...defaults, infra: "invalid" }, [child]),
  );
  assert.equal(validateRules(defaults, []), defaults);
});
