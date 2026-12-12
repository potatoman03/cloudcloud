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
#usagePanel{--faint:#a7a6aa;--hairline:#ffffff14;width:min(914px,96vw);height:min(742px,93dvh);max-height:93dvh;background:#201f20;border:1px solid #464547;border-radius:20px;padding:0;overflow:hidden;font:inherit;font-size:13px;font-variant-numeric:tabular-nums;box-shadow:0 26px 90px #0007;color:#f1efee}
#usagePanel::backdrop{background:#0b0a0aba}
#usagePanel[open]{display:flex;flex-direction:column}
#usagePanel :is(.uhead,.urow,.switch,.uprofile,.uend,.uname,.ustat,.udetail){display:flex;align-items:center;gap:10px}
#usagePanel :is(.uhead,.switch,.udata){padding-inline:30px}
#usagePanel .uhead{padding-block:23px 10px;gap:6px}
#usagePanel .uhead h1{font-size:23px;letter-spacing:-.75px;margin:0 auto 0 0;font-weight:560}
#usagePanel .uhead button{color:#c2c0c0}
#usagePanel .uhead button:hover{color:#fff}
#usagePanel .switch{border-bottom:1px solid var(--hairline);gap:23px}
#usagePanel .switch button{font-size:14px;padding:10px 1px;color:var(--faint);border-radius:0;border-bottom:2px solid transparent;font-weight:490}
#usagePanel .switch button:hover{color:white;background:none}
#usagePanel .switch button[aria-pressed=true]{border-color:#ded7ce;color:#f8f5f2}
#usagePanel .udata{overflow:auto;flex:1;scrollbar-width:thin;padding-bottom:18px;scroll-padding:15px}
#usagePanel .fill{flex:1;min-width:0;overflow-wrap:anywhere}
#usagePanel small,#usagePanel .dim{color:var(--faint);font-size:12px;font-weight:410}
#usagePanel small{display:block;margin-top:3px}
#usagePanel .provider{display:grid;align-items:center;grid-template-columns:185px minmax(0,1fr) 160px;gap:26px;border-bottom:1px solid var(--hairline);padding:16px 0}
#usagePanel .uconnect{font-size:12px;color:#cfc3f4;padding:2px 0;margin-top:2px}
#usagePanel .uconnect:hover{text-decoration:underline;text-underline-offset:3px;background:none}
#usagePanel .ustat strong{margin-left:auto}
#usagePanel .line .ustat>span:first-child{min-width:30%}
#usagePanel .line .ustat>.dim{flex:1;text-align:right}
#usagePanel .line .ustat strong{text-align:right;min-width:72px}
#usagePanel .provider:last-child{border-bottom:0}
#usagePanel .uprofile{gap:12px;align-items:flex-start}
#usagePanel .uprofile>svg{margin-top:1px;width:30px;height:30px;fill:currentColor;stroke:none}
#usagePanel .uname{padding:0;justify-content:flex-start;font-size:15px;letter-spacing:-.22px;font-weight:570;gap:6px}
#usagePanel .uname svg{width:13px;height:13px;color:#939297}
#usagePanel .uname:hover{background:transparent;text-decoration:underline;text-underline-offset:4px}
#usagePanel .uend{flex-direction:column;align-items:flex-end;gap:1px;text-align:right;overflow-wrap:anywhere}
#usagePanel .uend:empty:before{content:"—";color:var(--faint)}
#usagePanel .uend .big{line-height:1.22}
#usagePanel .uend small{margin-top:2px}
#usagePanel .big{font-size:23px;font-weight:520;letter-spacing:-.7px}
#usagePanel .unit{font-size:13px;color:#cecacc;letter-spacing:0;font-weight:450}
#usagePanel .line+.line{margin-top:12px}
#usagePanel .ustat{gap:12px;justify-content:space-between}
#usagePanel .ustat strong{font-weight:540;white-space:nowrap}
#usagePanel .udetail{margin-top:8px;gap:6px 15px;flex-wrap:wrap}
#usagePanel .bar{height:5px;border-radius:5px;overflow:hidden;background:#ffffff17;margin-top:6px}
#usagePanel .bar>div{height:100%;border-radius:5px}
#usagePanel .warn{color:#efb58b}
#usagePanel summary{cursor:pointer;color:#c5c3c8;font-size:12px;margin-top:14px}
#usagePanel details[open] summary{margin-bottom:10px}
#usagePanel .legend{display:flex;align-items:center;gap:18px;margin:12px 0 19px;flex-wrap:wrap}
#usagePanel .legend span:before{content:"";width:7px;height:7px;border-radius:50%;display:inline-block;background:var(--key);margin-right:6px}
#usagePanel .tag{color:#bbb9be;font-weight:500;font-size:13px}
#usagePanel select{max-width:50%;padding:6px;border-radius:7px;background:#353436}
#usagePanel .summary{padding:15px 0 8px;line-height:1.5;flex-wrap:wrap}
#usagePanel .cell{width:90px;text-align:right}
#usagePanel .colhead{margin:21px 0 8px;color:var(--faint);font-size:12px}
#usagePanel .thread{padding:13px 0;border-top:1px solid var(--hairline)}
#usagePanel .thread .fill{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#usagePanel .thread button{color:#e9bbab;font-size:12px;padding:4px 0}
#usagePanel .thread small{overflow:hidden;text-overflow:ellipsis}
#usagePanel .udata>.urow:first-child{margin-top:21px}
#usagePanel .udata>small:last-child{border-top:1px solid var(--hairline);padding:16px 0}
#usagePanel .uloader{background:#ffffff0c;border-radius:5px;height:8px;width:100%;margin:13px 0}
#usagePanel .uloader:last-child{width:63%}
#usagePanel .unotice:not(:empty){padding:12px 0;color:#efb58b}
@media(max-width:810px){
#usagePanel :is(.uhead,.switch,.udata){padding-inline:20px}
#usagePanel .provider{grid-template-columns:159px minmax(0,1fr) 140px;gap:17px}
#usagePanel .cell.detail{display:none}
#usagePanel .uprofile{gap:8px}
#usagePanel .uprofile>svg{width:25px;height:25px}
#usagePanel .ustat{flex-wrap:wrap;gap:0 8px}
#usagePanel .line .ustat>.dim{order:3;flex-basis:100%;text-align:left}
}
@media(max-width:660px){
#usagePanel :is(.uhead,.switch,.udata){padding-inline:17px}
#usagePanel .uhead{padding-block:14px 3px}
#usagePanel .provider{grid-template-columns:minmax(0,1fr) auto;gap:14px 8px}
#usagePanel .uend{grid-row:1;grid-column:2;max-width:42vw}
#usagePanel .uend:empty{display:none}
#usagePanel .umeters{grid-column:1/-1}
#usagePanel .big{font-size:19px}
#usagePanel .cell{width:75px}
#usagePanel .urow{gap:6px}
#usagePanel .uprofile>svg{width:22px;height:22px}
#usagePanel .uhead h1{font-size:20px}
#usagePanel .uhead{gap:3px}
}
`,
  );
  const dialog = el("dialog", document.body);
  dialog.id = "usagePanel";
  dialog.setAttribute("aria-label", "Usage");
  const head = el("div", dialog, null, "uhead");
  el("h1", head, "Usage");
  const stampNode = el("span", head, "", "dim");
  stampNode.setAttribute("role", "status");
  const tabs = el("div", dialog, null, "switch");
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
  const money = (n) => {
    if (!Number.isFinite(n)) return "—";
    const digits = n > 0 && n < 0.01 ? 4 : 2;
    return n.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  };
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
  const urls = {
    codex: "https://chatgpt.com/codex/settings/usage",
    claudeAgent: "https://claude.ai/settings/usage",
    antigravity: "https://one.google.com/ai/activity",
    acpRegistry_devin: "https://app.devin.ai/settings/usage",
    boat: "https://boat.dev/dashboard?tab=billing",
  };
  const colors = ["#94bcea", "#df9373", "#86c7b2", "#91bbff"];
  let data,
    pending,
    mode = "accounts",
    problem = "";
  const marks = {
    codex:
      '<defs><linearGradient id="ucBlue" x2="0.4" y2="1"><stop stop-color="#97dbff"/><stop offset="1" stop-color="#2677ff"/></linearGradient></defs><path fill="url(#ucBlue)" d="M10 26a8 8 0 0 1-4.2-14.8A10.8 10.8 0 0 1 26.6 13a6.8 6.8 0 0 1-3.2 13z"/><path d="m9 13 4 3.5L9 20m7 0h6" fill="none" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/>',
    claudeAgent: Array.from(
      { length: 13 },
      (_, i) =>
        '<path fill="#e38864" transform="rotate(' +
        (i * 27.69 + [0, -4, 0, 2][i % 4]) +
        ' 16 16)" d="M14 16.8 14.4 ' +
        (1.2 + (i % 3)) +
        'q1-1 2.6-.3L18 16.8Z"/>',
    ).join(""),
    antigravity:
      '<defs><linearGradient id="ucSpectrum" x1=".3" y1="1" x2=".8" y2="0"><stop stop-color="#659cff"/><stop offset=".4" stop-color="#4987ff"/><stop offset=".65" stop-color="#55c58e"/><stop offset=".82" stop-color="#f8bf38"/><stop offset="1" stop-color="#ff5040"/></linearGradient></defs><path fill="url(#ucSpectrum)" d="M.7 29C7 23 6.7 2 16 2s9 21 15.3 27q.2 2-2 1C23 27 22.6 17 16 17S9 27 2.7 30q-2 1-2-1Z"/>',
    acpRegistry_devin:
      '<defs><linearGradient id="ucIce" x2="0" y2="1"><stop stop-color="#32b3fb"/><stop offset="1" stop-color="#2467d9"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="8" fill="url(#ucIce)"/><path fill="#ffffffa6" d="m6 9 5-3 10 6 5-3v10l-10 6-5-3-5 3V15l5 3 5-3z"/><path fill="#fff" d="m11 6 5-3 5 3-5 3zm0 12 5-3v6zm10-6 5-3v6z"/>',
    boat: '<path fill="#8ac5dc" d="M14 2v17H3ZM17 6l11 13H17z"/><path fill="#b3ddf2" d="M1 21h30l-6 7H8z"/>',
  };
  function logo(key) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 32 32");
    s.setAttribute("aria-hidden", "true");
    // Only the static SVG shapes above are interpreted as markup.
    s.innerHTML = marks[key];
    return s;
  }
  function stamp(d) {
    if (!d || !Number.isFinite(new Date(d).getTime())) return "";
    const t = new Date(d);
    return (
      (t.toDateString() === new Date().toDateString() ? "" : day(d) + " · ") +
      time(d)
    );
  }
  function profile(group, k, q) {
    const holder = el("div", group, null, "uprofile");
    holder.append(logo(k));
    const info = el("div", holder, null, "fill"),
      link = el("a", info, names[k] || "Boat", "uname");
    link.href = urls[k];
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = "Open " + link.textContent + " account";
    const arrow = icon("close");
    arrow.firstChild.setAttribute("d", "M5 19 19 5M6 5h13v13");
    link.append(arrow);
    if (q?.plan) el("small", info, q.plan);
    if (q) {
      const source = q.source || (q.cached ? "T3 snapshot" : "");
      const note = el(
        "small",
        info,
        [
          q.stale ? "Last checked" : source === names[k] ? "" : source,
          q.source === "Aside" ? day(q.date) : stamp(q.date),
        ]
          .filter(Boolean)
          .join(" · "),
        q.stale ? "warn" : "",
      );
      note.title = [source, stamp(q.date) && new Date(q.date).toLocaleString()]
        .filter(Boolean)
        .join(" · ");
    }
    const login = window.webkit?.messageHandlers?.usageLogin;
    if (
      login &&
      (k === "claudeAgent" || k === "acpRegistry_devin" || k === "antigravity")
    ) {
      const connected = q?.connected;
      const connect = el(
        "button",
        info,
        connected ? "Disconnect" : "Connect",
        "uconnect",
      );
      connect.setAttribute(
        "aria-label",
        connect.textContent + " · " + names[k],
      );
      connect.onclick = () =>
        login.postMessage(connected ? "disconnect:" + k : k);
    }
  }
  function bar(parent, amount, color) {
    const rail = el("div", parent, null, "bar"),
      fill = el("div", rail);
    rail.setAttribute("aria-hidden", "true");
    fill.style.background = color;
    fill.style.width = Math.min(100, Math.max(0, amount)) + "%";
  }
  function balance(parent, value, unit) {
    const main = el("div", parent, value, "big");
    if (unit) el("span", main, " " + unit, "unit");
  }
  function meter(parent, key, w, color) {
    if (!Number.isFinite(w.left)) return;
    const item = el("div", parent, null, "line"),
      line = el("div", item, null, "ustat"),
      used = key === "claudeAgent" || key === "acpRegistry_devin",
      amount = used ? 100 - w.left : w.left;
    const name = w.label
      .replace("Current session", "Session")
      .replace("Current week", "Weekly")
      .replace(/^5 h$/, "5 hours")
      .replace("Gemini Models · ", "Gemini · ")
      .replace("Five Hour", "5 hours")
      .replace("Claude and GPT models · ", "Claude & GPT · ");
    el("span", line, name);
    const reset = stamp(w.reset) || w.resetText;
    if (reset)
      el("span", line, "Resets " + reset.replace(/^resets?\s+/i, ""), "dim");
    el(
      "strong",
      line,
      fmt(amount) + (used ? "% used" : "% left"),
      w.left <= 20 ? "warn" : "",
    );
    bar(item, amount, w.left <= 20 ? "#efb58b" : color);
  }
  function report() {
    let i = 0;
    for (const key of Object.keys(names)) {
      const q = data.quotas[key],
        group = el("div", body, null, "provider"),
        color = colors[i++];
      profile(group, key, q);
      const col = el("div", group, null, "umeters"),
        end = el("div", group, null, "uend");
      const limits = (q?.windows || []).filter((w) => Number.isFinite(w.left));
      if (!limits.length)
        el(
          "div",
          col,
          q?.credits != null
            ? "Credit balance"
            : key === "acpRegistry_devin"
              ? "Check your balance in Devin"
              : "Usage unavailable",
          "dim",
        );
      limits.slice(0, 2).forEach((w) => meter(col, key, w, color));
      if (limits.length > 2) {
        const extra = el("details", col);
        extra.open = expanded.has(key);
        extra.ontoggle = () => {
          if (extra.isConnected) {
            if (extra.open) expanded.add(key);
            else expanded.delete(key);
          }
        };
        el(
          "summary",
          extra,
          key === "antigravity" ? "Claude & GPT limits" : "More limits",
        );
        limits.slice(2).forEach((w) => meter(extra, key, w, color));
      }
      if (q?.credits != null)
        balance(
          end,
          q.creditUnit === "USD" ? money(q.credits) : fmt(q.credits),
          q.creditUnit === "USD" ? "" : q.creditUnit || "credits",
        );
      if (q?.resets != null && !q.creditStale)
        el(
          "small",
          end,
          fmt(q.resets) + " reset credit" + (q.resets === 1 ? "" : "s"),
        );
      if (key === "acpRegistry_devin" && q?.credits != null)
        el("small", end, "On-demand left");
      if (q?.spent != null) el("small", end, money(q.spent) + " spent");
      if (q?.creditDate)
        el(
          "small",
          end,
          (q.creditStale ? "Snapshot · " : "Web · ") +
            (q.connected ? stamp(q.creditDate) : day(q.creditDate)),
          q.creditStale ? "warn" : "",
        );
    }
    const b = data.boat,
      group = el("div", body, null, "provider");
    profile(
      group,
      "boat",
      b && {
        plan: b.price != null ? money(b.price) + " / month" : "",
        date: data.checked,
      },
    );
    const col = el("div", group, null, "umeters"),
      end = el("div", group, null, "uend");
    if (!b) {
      el("div", col, "Usage unavailable", "dim");
      return;
    }
    const line = el("div", col, null, "ustat");
    el("span", line, "Standard VM");
    el(
      "strong",
      line,
      b.hours == null
        ? "Unavailable"
        : fmt(b.hours) +
            (b.total != null ? " of " + fmt(b.total) : "") +
            " h left",
    );
    if (b.total && b.hours != null)
      bar(col, (100 * b.hours) / b.total, "#94c7ed");
    if (b.smallHours != null)
      el(
        "small",
        col,
        "Or approximately " + fmt(b.smallHours) + " h on a small VM",
      );
    const details = el("div", col, null, "udetail dim");
    if (b.active != null) el("span", details, fmt(b.active) + " active");
    if (b.starts != null)
      el("span", details, fmt(b.starts) + " starts left today");
    if (b.period)
      el(
        "span",
        details,
        (b.ends ? "Plan ends " : "Period ends ") + day(b.period),
        b.ends ? "warn" : "",
      );
    if (b.dollars != null) {
      balance(end, "$" + b.dollars.toFixed(4));
      el("small", end, "Plan balance");
      if (b.wallet != null) el("small", end, money(b.wallet) + " wallet");
    } else if (b.wallet != null) balance(end, money(b.wallet), "wallet");
    if (b.cost != null) el("small", end, money(b.cost) + " plan usage");
  }
  const expanded = new Set();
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
    stampNode.textContent = reload.disabled
      ? "Checking…"
      : data
        ? "Checked " + stamp(data.checked)
        : "";
    const y = body.scrollTop;
    body.replaceChildren();
    if (problem)
      el(
        "div",
        body,
        problem + (data ? " Showing the previous reading." : ""),
        "unotice",
      );
    if (data) {
      if (mode === "accounts") report();
      else activity();
    } else if (!problem) {
      for (const key of [...Object.keys(names), "boat"]) {
        const group = el("div", body, null, "provider");
        profile(group, key);
        const col = el("div", group, null, "umeters");
        el("div", col, null, "uloader");
        el("div", col, null, "uloader");
      }
    }
    body.scrollTop = y;
  }
  accounts.onclick = () => {
    mode = "accounts";
    render();
    body.scrollTop = 0;
  };
  threads.onclick = () => {
    mode = "threads";
    render();
    body.scrollTop = 0;
  };
  async function load(force = false) {
    if (pending) return pending;
    reload.disabled = true;
    stampNode.textContent = "Checking…";
    pending = api("/api/usage" + (force ? "?refresh=1" : ""))
      .then((x) => {
        data = x;
        problem = "";
        document.getElementById("usageMini").textContent =
          x.boat?.hours != null ? fmt(x.boat.hours) + " h left" : "";
      })
      .catch((e) => {
        problem = e.message || "Unable to refresh usage.";
        document.getElementById("usageMini").textContent = "";
      })
      .finally(() => {
        reload.disabled = false;
        pending = null;
        if (dialog.open) render();
      });
    return pending;
  }
  document.getElementById("usageOpen").onclick = () => {
    scope.replaceChildren(new Option("All projects", ""));
    const state = current();
    for (const p of state.projects) scope.add(new Option(p.name, p.id));
    scope.value = state.selected || "";
    dialog.showModal();
    load();
    render();
    body.scrollTop = 0;
  };
  scope.onchange = render;
  reload.onclick = () => load(true);
  window.refreshUsage = async () => {
    if (pending) await pending;
    await load(true);
  };
  document.addEventListener("visibilitychange", () => {
    if (dialog.open && !document.hidden) load();
  });
  setInterval(() => {
    if (dialog.open && !document.hidden) load();
    else document.getElementById("usageMini").textContent = "";
  }, 60000);
};
