// Evaluate only on the provider's own usage screen. Never return page text.
function dashboardReading(key, address, text) {
  const url = new URL(address);
  if (url.protocol !== "https:" || url.port || !text) return null;
  const content = text.replace(/\s+/g, " ");
  function amount(match) {
    if (!match) return undefined;
    const value = Number(match[1].replaceAll(",", ""));
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  }
  if (key === "acpRegistry_devin" && url.hostname === "app.devin.ai") {
    const route = url.pathname.match(
      /^\/org\/([a-zA-Z0-9_-]+)\/settings\/usage\/?$/,
    );
    if (!route || !content.includes("Your included usage")) return null;
    const credits = amount(
      content.match(/Remaining balance\s*\$\s*([\d,]+(?:\.\d+)?)(?![\d.,])/i),
    );
    const spent = amount(
      content.match(
        /Your on-demand usage(?: Your on-demand spend so far in this billing period\.)?\s*\$\s*([\d,]+(?:\.\d+)?)(?![\d.,])/i,
      ),
    );
    const windows = [];
    for (const [, label, percent, resetText] of content.matchAll(
      /(Daily|Weekly) quota\s*(\d{1,3}(?:\.\d+)?)% used(?: Resets (in \d+ (?:minute|hour|day)s?))?/gi,
    )) {
      if (Number(percent) > 100) return null;
      windows.push({ label, left: 100 - Number(percent), resetText });
    }
    if (
      credits == null ||
      windows.length !== 2 ||
      windows[0].label === windows[1].label
    )
      return null;
    return { plan: route[1], windows, credits, spent, creditUnit: "USD" };
  }
  if (
    key === "claudeAgent" &&
    url.hostname === "claude.ai" &&
    (url.pathname === "/settings/usage" ||
      (url.pathname === "/new" && url.hash === "#settings/usage"))
  ) {
    const credits = amount(
      content.match(
        /Usage credits\s*(?:Available for any task\.\s*)?\$\s*([\d,]+(?:\.\d+)?)(?![\d.,])/i,
      ),
    );
    if (
      credits == null ||
      !content.includes("Current session") ||
      !content.includes("This week")
    )
      return null;
    const windows = [];
    for (const [label, section] of [
      [
        "Current session",
        content.split("Current session").at(-1).split("This week")[0],
      ],
      [
        "Current week",
        content.split("This week").at(-1).split("Limit resets")[0],
      ],
    ]) {
      const pct = section.match(/(\d{1,3}(?:\.\d+)?)%/);
      const reset = section.match(
        /Resets (?:at )?((?:[a-z]+ )?\d{1,2}:\d{2} [AP]M)/i,
      );
      if (pct && Number(pct[1]) <= 100)
        windows.push({
          label,
          left: 100 - Number(pct[1]),
          resetText: reset?.[1],
        });
    }
    return {
      credits,
      windows,
      creditUnit: "USD",
      resets: content.includes("No resets right now") ? 0 : undefined,
    };
  }
  if (
    key === "antigravity" &&
    url.hostname === "one.google.com" &&
    url.pathname === "/ai/activity" &&
    content.includes("AI credits activity")
  ) {
    const credits = amount(content.match(/AI credits\s+([\d,]+)(?![\d.,])/));
    if (credits != null) return { credits, creditUnit: "Google AI credits" };
  }
  return null;
}
