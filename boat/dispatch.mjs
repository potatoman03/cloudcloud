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
  const { type, model, force } = selection({
    rules,
    provider,
    owner,
    text,
    explicit,
  });
  const pinned = owner && rules.threads[owner.id];
  const same =
    owner?.provider === model.provider && owner?.model === model.model;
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
    return { target: owner.id, prompt: text, reason: plan.reason };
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
    prompt: instruction(rules, model, type, hint) + text,
    reason: plan.reason,
    action: plan.action,
    type,
    model,
  };
}
