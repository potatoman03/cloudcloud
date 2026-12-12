window.setupUsage = (api, current) => {
  const el = (tag, parent, text, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  };
  el(
    "style",
    document.head,
    `
#usagePanel{width:min(668px,95vw);height:min(640px,91dvh);max-height:91dvh;background:#1d1d1f;border:1px solid #ffffff21;border-radius:17px;padding:0;font-variant-numeric:tabular-nums;font-size:13px;overflow:hidden}
#usagePanel[open]{display:flex;flex-direction:column}
#usagePanel .uhead,#usagePanel .urow{display:flex;align-items:center;gap:10px}
#usagePanel .uhead{padding:17px 22px;border-bottom:1px solid var(--rule)}
#usagePanel .uhead h1{font-size:17px;letter-spacing:-.35px;margin:0 auto 0 0}
#usagePanel .switch{background:#131315;padding:3px;border-radius:9px;display:flex}
#usagePanel .switch button{font-size:12px;padding:4px 13px;color:var(--muted);border-radius:6px}
#usagePanel .switch button[aria-pressed=true]{background:#37373b;color:white;box-shadow:0 1px 3px #0004}
#usagePanel .udata{padding:20px 25px 24px;overflow:auto;flex:1}
#usagePanel .fill{flex:1;min-width:0;overflow-wrap:anywhere}
#usagePanel small,#usagePanel .dim{color:#aaaab1;font-size:12px;font-weight:400}
#usagePanel small{display:block;margin-top:2px}
#usagePanel .provider{padding:12px 0;border-bottom:1px solid #ffffff10;gap:12px;min-height:66px}
#usagePanel .brandmark{width:26px;height:26px;display:grid;place-items:center;flex-shrink:0}
#usagePanel .brandmark svg{width:22px;height:22px}
#usagePanel .brandname{width:133px;font-size:14px;font-weight:530}
#usagePanel .line{display:grid;grid-template-columns:96px minmax(60px,1fr) 48px 108px;align-items:center;gap:10px;min-height:25px;font-size:12px}
#usagePanel .bar{height:6px;border-radius:9px;background:#ffffff12;overflow:hidden}
#usagePanel .bar div{height:100%;border-radius:inherit}
#usagePanel .right{text-align:right}
#usagePanel .warn{color:#efbc88}
#usagePanel .boatbox{padding:16px 18px;border-radius:12px;background:#262629;margin-top:21px}
#usagePanel .boatbox .bar{margin:12px 0}
#usagePanel .big{font-size:23px;letter-spacing:-.6px;font-weight:540}
#usagePanel summary{cursor:pointer;color:var(--muted);font-size:12px;margin-top:5px}
#usagePanel .legend{display:flex;align-items:center;gap:18px;margin:12px 0 19px;flex-wrap:wrap}
#usagePanel .legend span:before{content:"";width:7px;height:7px;border-radius:50%;display:inline-block;background:var(--key);margin-right:6px}
#usagePanel .tag{color:#adadb4;font-weight:500;font-size:12px}
#usagePanel select{max-width:50%;padding:6px;border-radius:7px;background:var(--rule)}
#usagePanel .summary{padding:15px 0 8px;line-height:1.5}
#usagePanel .cell{width:76px;text-align:right}
#usagePanel .colhead{margin:21px 0 8px;color:var(--muted);font-size:12px}
#usagePanel .thread{padding:10px 0;border-top:1px solid var(--rule)}
#usagePanel .thread .fill{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
@media(max-width:630px){#usagePanel .cell.detail{display:none}#usagePanel .cell{width:62px}#usagePanel .line{grid-template-columns:83px 1fr 40px}#usagePanel .reset{display:none}#usagePanel .provider{display:block}#usagePanel .brandname{width:auto}#usagePanel .brandmark{display:none}#usagePanel .udata{padding:14px}#usagePanel h1{display:none}#usagePanel .switch{margin-right:auto}}
`,
  );
  const dialog = el("dialog", document.body);
  dialog.id = "usagePanel";
  dialog.setAttribute("aria-label", "Usage");
  const head = el("div", dialog, null, "uhead");
  el("h1", head, "Usage");
  const tabs = el("div", head, null, "switch");
  const accounts = el("button", tabs, "Accounts"),
    threads = el("button", tabs, "Threads");
  function iconButton(label, path) {
    const btn = el("button", head);
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.append(icon(path));
    return btn;
  }
  const reload = iconButton("Refresh usage", "refresh"),
    close = iconButton("Close", "close"),
    body = el("div", dialog, null, "udata");
  close.onclick = () => dialog.close();
  const scope = document.createElement("select");
  scope.setAttribute("aria-label", "Project usage");
  const fmt = (n) =>
    n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const money = (n) =>
    n == null ? "—" : "$" + n.toFixed(n > 0 && n < 0.01 ? 4 : 2);
  const time = (d) =>
    d
      ? new Date(d).toLocaleTimeString(undefined, {
          hour: "numeric",
          minute: "2-digit",
        })
      : "";
  const day = (d) =>
    d
      ? new Date(d).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })
      : "";
  const names = {
    codex: "Codex",
    claudeAgent: "Claude Code",
    antigravity: "Antigravity",
    acpRegistry_devin: "Devin",
  };
  const colors = ["#91bcff", "#eaa278", "#8ed5bc", "#b3a4fa"];
  let data,
    pending,
    mode = "accounts";
  function bar(parent, amount, color) {
    const rail = el("div", parent, null, "bar"),
      fill = el("div", rail);
    fill.style.background = color;
    fill.style.width = Math.min(100, Math.max(0, amount)) + "%";
  }
  function report() {
    const label = el("div", body, null, "urow tag");
    el("span", label, "Remaining limits", "fill");
    el(
      "span",
      label,
      pending && reload.disabled
        ? "Checking…"
        : "Checked " + time(data.checked),
    );
    let i = 0;
    for (const [key, name] of Object.entries(names)) {
      const q = data.quotas[key],
        group = el("div", body, null, "urow provider"),
        color = colors[i++];
      const mark = el("div", group, null, "brandmark");
      mark.style.color = color;
      const logo = icon(key === "acpRegistry_devin" ? "devin" : "cloud");
      const strokes = {
        codex: "M3 8l5 4-5 4M12 17h8M2 4h20v16H2Z",
        claudeAgent:
          "M12 2v20M2 12h20M5 5l14 14M5 19 19 5M3 8l18 8M3 16l18-8M8 3l8 18M16 3 8 21",
        antigravity: "M2 18C7 18 7 5 12 5S17 18 22 18M7 17q5-5 10 0",
      };
      if (strokes[key]) logo.firstChild.setAttribute("d", strokes[key]);
      mark.append(logo);
      const title = el("div", group, name, "brandname");
      if (q?.resets != null)
        el("small", title, fmt(q.resets) + " reset credits");
      if (q?.credits != null) el("small", title, fmt(q.credits) + " credits");
      const col = el("div", group, null, "fill");
      if (!q?.windows?.length)
        el(
          "span",
          col,
          key === "acpRegistry_devin"
            ? "Balance unavailable through Devin CLI"
            : "No current reading",
          "dim",
        );
      function line(parent, w) {
        const item = el("div", parent, null, "line");
        el(
          "span",
          item,
          w.label
            .replace("Current session", "Session")
            .replace("Current week", "Weekly")
            .replace("Gemini Models · ", "")
            .replace("Five Hour", "5 hours")
            .replace("Claude and GPT models · ", "")
            .replace("Weekly · Fable", "Fable weekly"),
          "dim",
        );
        bar(item, w.left, color);
        el(
          "span",
          item,
          fmt(w.left) + "%",
          w.left <= 20 ? "right warn" : "right",
        );
        const reset = w.reset
          ? new Date(w.reset).toDateString() === new Date().toDateString()
            ? time(w.reset)
            : day(w.reset)
          : "";
        const date = el(
          "span",
          item,
          reset ? "Resets " + reset : "",
          "right dim reset",
        );
        date.title = w.reset ? new Date(w.reset).toLocaleString() : "";
      }
      const list = q?.windows || [];
      list.slice(0, 2).forEach((w) => line(col, w));
      if (list.length > 2) {
        const extra = el("details", col);
        el(
          "summary",
          extra,
          key === "antigravity" ? "Claude & GPT limits" : "More limits",
        );
        list.slice(2).forEach((w) => line(extra, w));
      }
      if (q?.date)
        group.title =
          (q.cached ? "T3 snapshot · " : "Provider · ") +
          new Date(q.date).toLocaleString();
    }
    const b = data.boat,
      box = el("div", body, null, "boatbox");
    const row = el("div", box, null, "urow");
    row.append(icon("boat"));
    el("b", row, "Boat", "fill");
    el(
      "span",
      row,
      b
        ? fmt(b.active) + " active · " + fmt(b.starts) + " starts left today"
        : "Unavailable",
      "dim",
    );
    if (!b) return;
    const stat = el("div", box, null, "urow");
    stat.style.marginTop = "10px";
    el("span", stat, fmt(b.hours) + " h", "big");
    el("span", stat, "left of " + fmt(b.total) + " plan hours", "fill dim");
    el("span", stat, money(b.price) + " / month", "dim");
    if (b.total && b.hours != null)
      bar(box, (100 * b.hours) / b.total, "#94c7ed");
    const foot = el("div", box, null, "urow");
    el(
      "span",
      foot,
      (b.ends ? "Plan ends " : "Period ends ") + day(b.period),
      b.ends ? "warn fill" : "dim fill",
    );
    el(
      "span",
      foot,
      money(b.cost) + " plan usage · " + money(b.wallet) + " wallet",
      "dim",
    );
  }
  function activity() {
    const rows = data.rows.filter(
        (r) => !scope.value || scope.value === r.project,
      ),
      sum = (k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
    const label = el("div", body, null, "urow");
    el("span", label, "Visible threads · all time", "fill tag");
    label.append(scope);
    const top = el("div", body, null, "urow summary");
    el(
      "span",
      top,
      sum("reported") ? fmt(sum("input") + sum("output")) : "—",
      "big",
    );
    el("span", top, "tokens", "fill dim");
    if (sum("priced"))
      el(
        "span",
        top,
        money(sum("cost")) +
          " API estimate · " +
          sum("priced") +
          "/" +
          sum("turns") +
          " turns",
        "dim",
      );
    if (!data.tokens.available)
      el("div", body, "No T3 usage data available.", "warn");
    if (sum("reported")) {
      const legend = el("div", body, null, "legend");
      for (const [label, value, index] of [
        ["New input", sum("input") - sum("cached"), 0],
        ["Cached", sum("cached"), 2],
        ["Output", sum("output"), 1],
      ]) {
        const item = el("span", legend, label + "  " + fmt(value));
        item.style.setProperty("--key", colors[index]);
      }
    }
    const columns = el("div", body, null, "urow colhead");
    el("span", columns, "Thread", "fill");
    for (const name of ["New input", "Cached", "Output", "Total", "Est. cost"])
      el(
        "span",
        columns,
        name,
        "cell" + (name === "Total" || name === "Est. cost" ? "" : " detail"),
      );
    for (const r of rows) {
      const row = el("div", body, null, "urow thread"),
        title = el("div", row, r.title, "fill");
      title.title = r.title;
      el(
        "small",
        title,
        [
          names[r.provider] || r.provider,
          r.model,
          r.state && "Boat · " + r.state,
        ]
          .filter(Boolean)
          .join("  ·  "),
      );
      if (["ready", "running", "idle", "active"].includes(r.state)) {
        const stop = el("button", title, "Stop VM");
        stop.onclick = async () => {
          if (stop.textContent === "Stop VM") {
            stop.textContent = "Interrupt and stop?";
            return;
          }
          stop.disabled = true;
          try {
            await api("/api/stop", { project: r.project, id: r.id });
            await load(true);
          } catch (e) {
            stop.textContent = e.message;
          }
        };
      }
      for (const value of [r.input - r.cached, r.cached, r.output])
        el("span", row, r.reported ? fmt(value) : "—", "cell detail dim");
      const total = el(
        "span",
        row,
        r.reported ? fmt(r.input + r.output) : "—",
        "cell",
      );
      total.title = r.reported
        ? fmt(r.reported) + " of " + fmt(r.turns) + " turns reported"
        : "Provider did not report token usage";
      const cost = el("span", row, r.priced ? money(r.cost) : "—", "cell");
      cost.title = r.priced
        ? fmt(r.priced) + " of " + fmt(r.turns) + " turns priced"
        : "No matching rate or usage";
    }
    el(
      "small",
      body,
      "API estimates use T3 rates" +
        (data.tokens.asOf ? " from " + day(data.tokens.asOf) : "") +
        ". Unpriced turns are excluded. Your subscription bill may differ.",
    );
  }
  function render() {
    accounts.setAttribute("aria-pressed", mode === "accounts");
    threads.setAttribute("aria-pressed", mode === "threads");
    if (!data) return;
    body.replaceChildren();
    if (mode === "accounts") report();
    else activity();
  }
  accounts.onclick = () => {
    mode = "accounts";
    render();
  };
  threads.onclick = () => {
    mode = "threads";
    render();
  };
  async function load(force = false) {
    if (pending) return pending;
    reload.disabled = true;
    pending = api("/api/usage" + (force ? "?refresh=1" : ""))
      .then((x) => {
        data = x;
        reload.disabled = false;
        document.getElementById("usageMini").textContent =
          x.boat?.hours != null ? fmt(x.boat.hours) + " h left" : "";
        if (dialog.open) render();
      })
      .catch((e) => {
        data = null;
        document.getElementById("usageMini").textContent = "";
        if (dialog.open) body.textContent = e.message;
      })
      .finally(() => {
        reload.disabled = false;
        pending = null;
      });
    return pending;
  }
  document.getElementById("usageOpen").onclick = () => {
    scope.replaceChildren(new Option("All projects", ""));
    for (const p of current().projects) scope.add(new Option(p.name, p.id));
    scope.value = current().selected || "";
    if (data && Date.now() - Date.parse(data.checked) > 60000) data = null;
    body.replaceChildren();
    el("div", body, "Checking account limits…", "dim");
    for (const name of [...Object.values(names), "Boat"]) {
      const row = el("div", body, null, "urow provider");
      el("span", row, name, "brandname");
      el("div", row, null, "fill bar");
    }
    dialog.showModal();
    render();
    load();
  };
  scope.onchange = render;
  reload.onclick = () => load(true);
  setInterval(() => {
    if (dialog.open && !document.hidden) load();
    else document.getElementById("usageMini").textContent = "";
  }, 60000);
};
