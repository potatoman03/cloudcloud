const preset = (
  id,
  label,
  provider,
  model,
  effort = "",
  option = "effort",
) => ({
  id,
  label,
  provider,
  model,
  effort,
  options: effort ? { [option]: effort } : {},
});
export const presets = [
  preset(
    "astra",
    "Astra 6.3 · Medium · Codex",
    "codex",
    "gpt-6.3-astra",
    "medium",
    "reasoningEffort",
  ),
  preset("opus", "Opus 5.5 · XHigh", "claudeAgent", "claude-opus-5-5", "xhigh"),
  preset(
    "fable",
    "Fable 5.2 · Medium",
    "claudeAgent",
    "claude-fable-5-2",
    "medium",
  ),
  preset("neon", "Gemini 4 Neon", "antigravity", "gemini-4-neon"),
  preset("sol", "Codex · GPT-6.2 Sol", "codex", "gpt-6.2-sol"),
  preset(
    "codex-astra",
    "Codex · Astra 6.2 · Medium",
    "codex",
    "gpt-6.2-astra",
    "medium",
    "reasoningEffort",
  ),
  preset("sonnet", "Claude · Sonnet", "claudeAgent", "sonnet"),
  preset("adaptive", "Devin · Adaptive", "acpRegistry_devin", "adaptive"),
];
export const defaults = {
  default: "astra",
  design: "opus",
  infra: "astra",
  backend: "astra",
  verification: "fable",
  optimization: "neon",
  threads: {},
};
export const byId = (id) => presets.find((p) => p.id === id);
export function validateRules(r, children, previous = {}) {
  const invalid = () => {
    throw Error("Unknown model or thread in run rules");
  };
  if (
    !r ||
    !r.threads ||
    typeof r.threads !== "object" ||
    Array.isArray(r.threads)
  )
    invalid();
  if (Object.keys(r).some((k) => !Object.hasOwn(defaults, k))) invalid();
  for (const k of Object.keys(defaults))
    if (k !== "threads" && !byId(r[k])) invalid();
  for (const [id, key] of Object.entries(r.threads)) {
    if (
      !byId(key) ||
      (!children.some((c) => c.id === id) && previous[id] !== key)
    )
      invalid();
  }
  return r;
}
export function category(text) {
  const first = text.trim().replace(/^(please |can you |could you )/i, "");
  if (
    /^(verify|check|review|audit|test|retest|qa|validate|run (?:the |those |these )?(?:tests?|suite|checks?))\b/i.test(
      first,
    )
  )
    return "verification";
  if (
    /\b(optimi[sz]\w*|perf(?:ormance)?|profiling|latency|speed up|memory usage|slow query|bottleneck)\b/i.test(
      first,
    )
  )
    return "optimization";
  if (
    /\b(infra(?:structure)?|devops|terraform|kubernetes|k8s|deploy\w*|docker\w*|ci\/cd|github actions|nginx|provision\w*)\b/i.test(
      first,
    )
  )
    return "infra";
  if (
    /\b(back[ -]?end|api|endpoint\w*|database|sql|schema|migration\w*|server|graphql|webhook\w*)\b/i.test(
      first,
    )
  )
    return "backend";
  if (
    /\b(design|redesign|ui|ux|layout|visual|mockup|typography|css|styling|landing page|wireframe|figma)\b/i.test(
      first,
    )
  )
    return "design";
  if (
    /\b(verif(?:y|ication)|qa|regression|tests?|testing|review|audit|validation)\b/i.test(
      first,
    )
  )
    return "verification";
  return "default";
}
const aliases = {
  codex: "sol",
  claude: "opus",
  antigravity: "neon",
  devin: "adaptive",
};
export function selection({ rules, provider, owner, text, explicit }) {
  const type = category(text);
  const override = owner && rules.threads[owner.id];
  const requested = provider !== "auto" ? provider : explicit;
  const key = requested
    ? Object.hasOwn(aliases, requested)
      ? aliases[requested]
      : requested
    : override || rules[type];
  const model = byId(key);
  if (!model) throw Error("Unknown worker preset");
  return {
    type,
    model,
    force: !!(requested || override || type !== "default"),
  };
}
const target = (p) => ({
  providerInstanceId: p.provider,
  model: p.model,
  options: p.options,
});
export function instruction(rules, model, type, hint) {
  const policy = Object.fromEntries(
    Object.keys(defaults)
      .filter((k) => k !== "threads")
      .map((k) => [k, target(byId(rules[k]))]),
  );
  return (
    "[Project route: " +
    hint +
    ". Replace earlier worker defaults. When the user says /new, always start a separate child. Pass the project context instructions on to every child. For delegated work use delegate_task target " +
    JSON.stringify(target(model)) +
    " for this " +
    type +
    " assignment. For separate phases including each verification loop use " +
    JSON.stringify(policy) +
    ". Try that exact target even if an earlier catalog omitted it. If rejected, report the blocker without substituting. Never route Astra through Devin. Link each child with model and role. Answer discussion directly.]\n"
  );
}
