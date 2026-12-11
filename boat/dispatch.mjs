import { route } from "../router.mjs";

export function dispatch({
  projectId,
  text,
  provider = "auto",
  children,
  recentThreadId,
}) {
  const plan = route({ projectId, text, threads: children, recentThreadId });
  const owner = children.find(
    (c) => c.projectId === projectId && c.id === plan.threadId,
  );
  const choice = provider === "auto" ? plan.provider : provider;
  const canonical = {
    claudeAgent: "claude",
    acpRegistry_devin: "devin",
    agy: "antigravity",
  };
  const normalize = (name) =>
    Object.hasOwn(canonical, name) ? canonical[name] : name;
  if (
    owner &&
    ["continue", "steer"].includes(plan.action) &&
    (!choice || normalize(choice) === normalize(owner.provider)) &&
    !/^(stop|cancel|abort)\b/i.test(text.trim())
  ) {
    return { target: owner.id, prompt: text, reason: plan.reason };
  }
  const hint =
    plan.action === "inspect"
      ? "resolve ambiguity before edits"
      : plan.action + " " + (plan.threadId || "");
  const models = {
    codex: "Codex gpt-6.2-sol",
    claude: "Claude Code sonnet",
    antigravity: "Antigravity gemini-4-neon",
    devin: "Devin adaptive",
    auto: "auto",
  };
  return {
    target: null,
    prompt:
      "[Project route: advisory " +
      hint +
      "; verify against history. Worker choice: " +
      models[provider] +
      "]\n" +
      text,
    reason: plan.reason,
  };
}
