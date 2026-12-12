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
  preset("sonnet", "Claude · Sonnet 5.5", "claudeAgent", "claude-sonnet-5-5"),
  preset("carbon", "Gemini 4 Carbon", "antigravity", "gemini-4-carbon"),
  preset(
    "carbon-low",
    "Gemini 4 Carbon · Low",
    "antigravity",
    "gemini-4-carbon",
    "low",
    "thought_level",
  ),
  preset(
    "swe-low",
    "Devin · SWE-2.1 Low",
    "acpRegistry_devin",
    "swe-2-1-medium",
    "low",
    "thought_level",
  ),
  preset(
    "fusion-opus",
    "Devin Fusion · Opus 5.5 + SWE-2.1",
    "acpRegistry_devin",
    "fusion-claude-opus-5-5-medium-sidekick-swe-2-1-medium",
  ),
  preset(
    "fusion-sonnet",
    "Devin Fusion · Sonnet 5.5 + SWE-2.1",
    "acpRegistry_devin",
    "fusion-claude-sonnet-5-5-high-sidekick-swe-2-1-medium",
  ),
  preset(
    "fusion-fable",
    "Devin Fusion · Fable 5.2 + SWE-2.1",
    "acpRegistry_devin",
    "fusion-claude-fable-5-2-medium-sidekick-swe-2-1-medium",
  ),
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
  conditions: [],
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
    if (!["threads", "conditions"].includes(k) && !byId(r[k])) invalid();
  if (Object.hasOwn(r, "conditions")) {
    if (!Array.isArray(r.conditions) || r.conditions.length > 24) invalid();
    for (const entry of r.conditions) {
      if (
        !entry ||
        typeof entry !== "object" ||
        Array.isArray(entry) ||
        Object.keys(entry).some(
          (k) => !["type", "scope", "system", "phrase", "preset"].includes(k),
        ) ||
        !types.includes(entry.type) ||
        !["any", "light", "heavy"].includes(entry.scope) ||
        !["any", "with", "without"].includes(entry.system) ||
        typeof entry.phrase !== "string" ||
        entry.phrase.length > 100 ||
        /[\u0000-\u001f]/.test(entry.phrase) ||
        !byId(entry.preset)
      )
        invalid();
    }
  }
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
  const first = text
    .trim()
    .replace(/^\/new\s+/i, "")
    .replace(/^(please |can you |could you )/i, "");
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
const types = [
  "any",
  "default",
  "design",
  "infra",
  "backend",
  "verification",
  "optimization",
];
const normalize = (value) =>
  value
    .toLowerCase()
    .replace(/[‐‑–—-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Concrete signals only. A missing mention of design systems is not the same
// as a request to work without one.
export function signals(text) {
  const words = normalize(text);
  const heavy =
    /\b(high lift|complex|large scale|thorough|comprehensive|deep|end to end|e2e|full (?:qa|review|test|suite|regression)|production critical)\b/.test(
      words,
    );
  const light =
    /\b(low lift|one off|small|minor|quick|light(?:weight)?|simple|tiny|trivial|smoke|sanity|low effort|low complexity)\b/.test(
      words,
    );
  const absent =
    /\b(?:without|no|skip|ignore|avoid|do not use|don't use|not using|no need for)\s+(?:(?:using|an?|the|our|existing|any|new|current|shared|this)\s+)*design systems?\b/.test(
      words,
    );
  const present = /\bdesign systems?\b/.test(words);
  return {
    scope: heavy ? "heavy" : light ? "light" : "any",
    system: absent ? "without" : present ? "with" : "any",
  };
}

// Translate a constrained, editable request into a draft. Never infer an
// unknown model ID. A blank preset blocks saving until explicitly resolved.
export function draftCondition(text) {
  const words = normalize(text);
  const phrase = text.match(/["“]([^"”\n]{1,100})["”]/)?.[1] || "";
  const inferred = category(words);
  const type = /\b(qa|verification|test(?:ing|s)?|review)\b/.test(words)
    ? "verification"
    : inferred === "default"
      ? /\bdefault\b/.test(words)
        ? "default"
        : "any"
      : inferred;
  const { scope, system } = signals(words);
  const fusion = /\bfusion\b/.test(words);
  const low = /\b(?:carbon|swe(?:\s*2\.1)?)\s+(?:on\s+)?low\b/.test(words);
  const models = [
    ["carbon", low ? "carbon-low" : "carbon"],
    ["sonnet", "sonnet"],
    ["opus", "opus"],
    ["fable", "fable"],
    ["neon", "neon"],
    ["sol", "sol"],
    ["adaptive", "adaptive"],
    ["astra", /astra 6\.2/.test(words) ? "codex-astra" : "astra"],
    ["swe", low ? "swe-low" : ""],
  ].filter(([name]) => words.split(/[^a-z0-9]+/).includes(name));
  let preset = models.length === 1 ? models[0][1] : "";
  if (fusion) {
    const pair = models.filter(([name]) =>
      ["opus", "sonnet", "fable"].includes(name),
    );
    preset = pair.length === 1 ? "fusion-" + pair[0][0] : "";
  }
  if (/\bseven\b/.test(words)) preset = "";
  return { type, scope, system, phrase, preset };
}

export function matchingRule(rules, text, type = category(text)) {
  const observed = signals(text);
  const normalized = normalize(text);
  return (rules.conditions || []).findIndex(
    (rule) =>
      (rule.type === "any" || rule.type === type) &&
      (rule.scope === "any" || rule.scope === observed.scope) &&
      (rule.system === "any" || rule.system === observed.system) &&
      normalized.includes(normalize(rule.phrase)),
  );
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
  const index = requested || override ? -1 : matchingRule(rules, text, type);
  const condition = rules.conditions?.[index];
  const key = requested
    ? Object.hasOwn(aliases, requested)
      ? aliases[requested]
      : requested
    : override || condition?.preset || rules[type];
  const model = byId(key);
  if (!model) throw Error("Unknown worker preset");
  return {
    type,
    model,
    condition: index < 0 ? null : index + 1,
    force: !!(requested || override || condition || type !== "default"),
  };
}
const target = (p) => ({
  providerInstanceId: p.provider,
  model: p.model,
  options: p.options,
});
export function instruction(rules, model, type, hint, text = "") {
  const policy = Object.fromEntries(
    Object.keys(defaults)
      .filter((k) => !["threads", "conditions"].includes(k))
      .map((k) => {
        const match = rules.conditions?.[matchingRule(rules, text, k)];
        return [k, target(byId(match?.preset || rules[k]))];
      }),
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
