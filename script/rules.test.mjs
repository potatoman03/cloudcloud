import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  category,
  validateRules,
  draftCondition,
  matchingRule,
  selection,
  byId,
} from "../boat/rules.mjs";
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

const custom = (lines) => ({
  ...defaults,
  conditions: lines.map(draftCondition),
});
const design = "For low lift one-off design without a design system use Sonnet";
const speed = "For optimisation use Carbon";
const smoke = "For quick QA use SWE-2.1 Low";
const full = "For QA use Devin Fusion with Opus and SWE-2.1";

test("design exceptions require both the right scope and explicit system intent", () => {
  const rules = custom([design]);
  assert.equal(validateRules(rules, []), rules);
  for (const input of [
    "Quick UI mockup without our design system",
    "Try a one-off landing page with no design system",
    "Low-lift design, do not use the existing design system",
  ]) {
    const decision = plan(input, { rules });
    assert.equal(decision.model.id, "sonnet");
    assert.equal(decision.condition, 1);
  }
  for (const input of [
    "Design a landing page without a design system",
    "Quick design using the existing design system",
    "Quick UI mockup",
    "Complex one-off design without a design system",
  ])
    assert.equal(plan(input, { rules }).model.id, "opus");
});

test("ordered QA conditions pick distinct verified Devin presets", () => {
  const rules = custom([smoke, full]);
  const light = plan("QA the mobile checkout, just a smoke test", { rules });
  assert.equal(light.model.provider, "acpRegistry_devin");
  assert.equal(light.model.model, "swe-2-1-medium");
  assert.deepEqual(light.model.options, { thought_level: "low" });
  assert.equal(plan("Run full QA", { rules }).model.id, "fusion-opus");
  assert.equal(
    plan("QA the smoke test", { rules: custom([full, smoke]) }).model.id,
    "fusion-opus",
  );
  assert.equal(
    plan("Quick QA", { rules, provider: "carbon" }).model.id,
    "carbon",
  );
  assert.equal(
    plan("QA checkout", { rules: { ...rules, threads: { c: "sol" } } }).model
      .id,
    "sol",
  );
  assert.equal(plan("QA checkout", { rules, threadId: "c" }).target, "c");
});

test("unresolved model names require an explicit choice", () => {
  for (const description of [
    "For QA use Seven, low, use Seven Fusion instead",
    "For QA use Fusion",
    "For QA use made-up-model",
  ]) {
    assert.equal(draftCondition(description).preset, "");
    assert.throws(() => validateRules(custom([description]), []));
  }
  assert.equal(byId("carbon").model, "gemini-4-carbon");
  assert.equal(byId("carbon-low").options.thought_level, "low");
});

test("optimization and verification retain distinct instructions when split", () => {
  const rules = custom([speed, smoke, full]);
  const result = plan("Optimize the query and test the landing page", {
    rules,
  });
  assert.deepEqual(
    result.assignments.map((x) => x.model),
    [byId("carbon").model, byId("fusion-opus").model],
  );
  assert.ok(result.prompt.includes("gemini-4-carbon"));
  assert.ok(result.prompt.includes(byId("fusion-opus").model));
});

test("literal phrase is matched locally and not inserted into lead instructions", () => {
  const rules = custom(['Use Carbon when a task includes "hot path"']);
  assert.equal(matchingRule(rules, "Refactor hot path"), 0);
  assert.equal(matchingRule(rules, "Refactor a cold path"), -1);
  assert.ok(
    !plan("Refactor a cold path", { rules }).prompt.includes("hot path"),
  );
  assert.equal(
    selection({ rules, text: "Refactor hot path", provider: "auto" }).model.id,
    "carbon",
  );
});

test("conditions are bounded and legacy rules still validate", () => {
  const { conditions, ...legacy } = defaults;
  assert.equal(validateRules(legacy, []), legacy);
  for (const bad of [
    null,
    {},
    [null],
    [{ ...draftCondition(speed), scope: "huge" }],
    [{ ...draftCondition(speed), unknown: 1 }],
    Array(25).fill(draftCondition(speed)),
  ]) {
    assert.throws(() => validateRules({ ...legacy, conditions: bad }, []));
  }
});
