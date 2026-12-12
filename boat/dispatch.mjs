import { route } from "../router.mjs";
import { defaults, selection, instruction } from "./rules.mjs";
export function dispatch({
  projectId,
  text,
  provider = "auto",
  children,
  recentThreadId,
  rules = defaults,
  threadId,
}) {
  const plan = route({
    projectId,
    text,
    threads: children,
    recentThreadId,
    threadId,
  });
  const owner = children.find(
    (c) => c.projectId === projectId && c.id === plan.threadId,
  );
  const explicit =
    plan.reason.startsWith("Requested provider") || (!owner && plan.provider)
      ? plan.provider
      : null;
  const { type, model, force, condition } = selection({
    rules,
    provider,
    owner,
    text,
    explicit,
  });
  const reason = condition
    ? "Rule " + condition + " · " + model.label
    : plan.reason;
  // Resolve each assignment independently. A split returns to the project lead,
  // which owns execution order, permissions and the actual child sessions.
  const assignments = plan.tasks.map((task, i) => {
    const source = children.find(
      (c) => c.projectId === projectId && c.id === task.threadId,
    );
    const requested = task.reason.startsWith("Requested provider") || !source;
    const choice = selection({
      rules,
      provider,
      owner: source,
      text: task.text,
      explicit: requested ? task.provider : null,
    });
    return {
      task: i + 1,
      role: choice.type,
      providerInstanceId: choice.model.provider,
      model: choice.model.model,
      options: choice.model.options,
      ...(task.readOnly ? { readOnly: true } : {}),
    };
  });
  const pinned = owner && rules.threads[owner.id];
  const same =
    owner?.provider === model.provider &&
    owner?.model === model.model &&
    (!condition ||
      Object.entries(model.options).every(
        ([name, value]) => owner.options?.[name] === value,
      ));
  const direct = threadId && !pinned && !explicit && provider === "auto";
  const reuse =
    owner &&
    (direct ||
      !force ||
      same ||
      (owner.provider === model.provider &&
        !owner.model &&
        provider === "devin"));
  if (
    reuse &&
    ["continue", "steer"].includes(plan.action) &&
    !/^\s*(stop|cancel|abort)\b/i.test(text)
  ) {
    return {
      target: owner.id,
      prompt: text,
      reason: direct ? plan.reason : reason,
    };
  }
  const hint =
    plan.action === "inspect"
      ? "Resolve ambiguity before edits"
      : owner && !reuse
        ? "Handoff from " +
          owner.id +
          " to a new child. Read that thread for context and preserve its task and history"
        : plan.action + " " + (plan.threadId || "");
  return {
    target: null,
    prompt:
      instruction(rules, model, type, hint, text) +
      (assignments.length
        ? "[Use these ordered target overrides per task. Do not dispatch read-only questions. " +
          JSON.stringify(assignments) +
          "]\n"
        : "") +
      text,
    reason,
    condition,
    assignments,
    action: plan.action,
    type,
    model,
  };
}
