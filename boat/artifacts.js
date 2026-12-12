// Project files come from the artifact API. Conversation links stay in memory until saved.
(() => {
  "use strict";
  const observed = new Map();
  let active;
  function https(raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" && !url.username && !url.password)
        return url;
    } catch {}
  }
  window.observeArtifacts = (projectId, threadId, messages) => {
    if (!Array.isArray(messages)) return;
    const threads = observed.get(projectId) || new Map(),
      links = new Map();
    for (const { text } of messages.slice(-200).reverse()) {
      if (typeof text !== "string") continue;
      for (const match of text
        .slice(0, 65536)
        .matchAll(/(?:\[([^\]\n]{1,120})\]\()?https:\/\/[^\s<>"'`\[\]]+/gi)) {
        let raw = match[0].slice(match[1] ? match[1].length + 3 : 0);
        if (raw.length > 4100) continue;
        raw = raw.replace(/[.,;:!?*]+$/, "");
        const extra = raw.split(")").length - raw.split("(").length;
        if (extra > 0)
          raw = raw.slice(
            0,
            raw.length - Math.min(extra, raw.match(/\)*$/)[0].length),
          );
        const url = raw.length <= 4096 && https(raw);
        if (!url || links.has(url.href)) continue;
        links.set(url.href, {
          type: "link",
          source: "thread",
          id: url.href,
          url: url.href,
          name: match[1] || url.hostname + url.pathname.replace(/\/$/, ""),
        });
        if (links.size === 75) break;
      }
      if (links.size === 75) break;
    }
    const prior = threads.get(threadId);
    if (!links.size) {
      if (!threads.delete(threadId)) return;
    } else if (
      prior &&
      prior.size === links.size &&
      [...links.values()].every((a) => prior.get(a.url)?.name === a.name)
    )
      return;
    threads.delete(threadId);
    if (links.size) threads.set(threadId, links);
    if (threads.size > 40) threads.delete(threads.keys().next().value);
    observed.set(projectId, threads);
    if (active?.id === projectId) active.refresh();
  };
  const css = document.createElement("style");
  css.textContent = `
#cc-artifacts{width:min(1120px,96vw);height:min(730px,94dvh);padding:0;overflow:hidden;border-radius:18px;background:#222123;box-shadow:0 30px 100px #0009}
#cc-artifacts[open]{display:flex;flex-direction:column}
#cc-artifacts::backdrop{background:#09090bb8}
#cc-artifacts :is(.atop,.ameta,.abuttons,.afoot,.apick){display:flex;align-items:center;gap:8px}
#cc-artifacts :is(.atop,.ameta,.afoot){padding:14px 18px}
#cc-artifacts :is(.atop,.ameta){border-bottom:1px solid #38373b}
#cc-artifacts h1{font-size:18px}
#cc-artifacts svg{width:16px;height:16px}
#cc-artifacts .atop>svg{color:var(--accent);width:20px;height:20px}
#cc-artifacts .abuttons{margin-left:auto;gap:4px;flex:none}
#cc-artifacts :is(button,a){font-size:13px;gap:6px;white-space:nowrap}
#cc-artifacts .asmall{font-size:12px;color:var(--muted);display:block}
#cc-artifacts .acut{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#cc-artifacts .agrid{display:grid;grid-template-columns:268px minmax(0,1fr);min-height:0;flex:1}
#cc-artifacts :is(.arail,.adetail){display:flex;flex-direction:column;min-height:0;min-width:0}
#cc-artifacts .arail{border-right:1px solid #39383a;background:#1c1b1d;padding:14px 10px 0}
#cc-artifacts input{margin:0;padding:8px 10px;border-color:#3d3c40;background:#171719;font-size:13px}
#cc-artifacts .alist{overflow:auto;scrollbar-width:thin;flex:1;padding:0 2px 12px}
#cc-artifacts .alist>div{padding:15px 7px 6px;font-size:12px;font-weight:550;color:var(--muted)}
#cc-artifacts .apick{width:100%;text-align:left;justify-content:flex-start;margin-bottom:2px;padding:9px}
#cc-artifacts .apick[aria-current=true]{background:#ffffff10;color:#faf7ff}
#cc-artifacts .apick>svg{box-sizing:content-box;border-radius:8px;padding:8px;background:#c6b8ff12;color:#c6b8ff}
#cc-artifacts .apick.video>svg{color:#ffba99;background:#ffba9912}
#cc-artifacts .apick.link>svg{color:#91cbc5;background:#91cbc512}
#cc-artifacts .apick .asmall{margin-top:2px}
#cc-artifacts .ameta{padding:11px 18px;min-height:62px}
#cc-artifacts .astage{display:grid;place-items:center;min-height:0;flex:1;overflow:auto;background:#171618;grid-template:100% / 100%}
#cc-artifacts :is(video,iframe){display:block;width:100%;height:100%;border:none;background:#09090a}
#cc-artifacts iframe{background:white;color-scheme:light}
#cc-artifacts .acard{text-align:center;max-width:min(430px,94%);padding:24px 12px;margin:auto;overflow-wrap:anywhere}
#cc-artifacts .acard>svg{color:var(--accent);width:30px;height:30px;stroke-width:1.4;margin-bottom:12px}
#cc-artifacts .acard h2{font-size:18px}
#cc-artifacts .acard p{color:var(--muted);line-height:1.65;margin:7px auto 18px;max-height:24vh;overflow:auto}
#cc-artifacts .acard input{margin:10px 0;text-align:left}
#cc-artifacts .acard select{display:block;width:100%;background:#232225;color:var(--text);border-radius:8px;border:1px solid #403e42;padding:8px 10px;font-size:13px}
#cc-artifacts .acard button{margin:0 3px}
#cc-artifacts .primary{background:#d5c8ff;color:#211c2d;padding:7px 12px}
#cc-artifacts .primary:hover{background:#e6dfff}
#cc-artifacts .afoot{border-top:1px solid #39383a;min-height:43px;padding:9px 16px}
#cc-artifacts .afoot span{overflow-wrap:anywhere;max-height:64px;overflow:auto}
#cc-artifacts .afoot .abad{color:#ffb3a9}
#cc-artifacts .aback{display:none}
#cc-artifacts.expanded{width:98vw;height:97dvh;max-width:98vw;max-height:97dvh}
#cc-artifacts.expanded :is(.arail,.atop,.afoot){display:none}
#cc-artifacts.expanded .agrid{grid-template-columns:100%}
#cc-artifacts.drop{outline:2px dashed var(--accent);outline-offset:-4px}
@media(max-width:730px){
#cc-artifacts .agrid{display:flex}
#cc-artifacts :is(.arail,.adetail){width:100%}
#cc-artifacts .aback{display:flex}
#cc-artifacts .atop{padding:11px;gap:5px}
#cc-artifacts .ameta{padding:10px 8px;gap:4px}
#cc-artifacts .atop .asmall,#cc-artifacts .optional,#cc-artifacts.show .arail,#cc-artifacts:not(.show) .adetail{display:none}
}
`;
  document.head.append(css);
  const paths = {
    files: "M4 4h7l2 3h7v13H4Z M4 10h16",
    link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
    video: "M3 5h18v14H3Z M10 9l5 3-5 3Z",
    canvas: "M3 4h18v16H3Z M3 9h18 M8 9v11",
    upload: "M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5",
    close: "M6 6l12 12M18 6 6 18",
    back: "M15 5l-7 7 7 7",
    refresh: "M20 10a8 8 0 1 0 0 5 M20 4v6h-6",
    download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
    expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
    shrink: "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6",
    external: "M10 5H4v15h15v-6M10 14 21 3m-8 0h8v8",
  };
  function icon(key) {
    const ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg"),
      path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", paths[key]);
    svg.append(path);
    return svg;
  }
  function el(tag, cls = "", text = "") {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    return n;
  }
  function button(label, click, key, visible = false) {
    const b = el("button");
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    b.onclick = click;
    if (key) b.append(icon(key));
    if (!key || visible) b.append(el("span", key ? "optional" : "", label));
    return b;
  }
  function size(bytes) {
    return bytes >= 1048576
      ? (bytes / 1048576).toFixed(1) + " MB"
      : Math.ceil(bytes / 1024) + " KB";
  }
  window.openArtifacts = (project, options = {}) => {
    if (active) return;
    const id = project.id,
      endpoint = "/api/artifacts?" + new URLSearchParams({ project: id });
    const dlg = el("dialog");
    dlg.id = "cc-artifacts";
    dlg.setAttribute("aria-label", "Project artifacts");
    const top = el("div", "atop"),
      controls = el("div", "abuttons"),
      grid = el("div", "agrid"),
      sidebar = el("div", "arail"),
      search = el("input"),
      list = el("div", "alist"),
      detail = el("div", "adetail"),
      meta = el("div", "ameta"),
      stage = el("div", "astage"),
      foot = el("div", "afoot"),
      status = el("span", "asmall"),
      picker = el("input");
    let items = [],
      selected,
      busy = false,
      editing = false,
      ready = false;
    search.type = "search";
    search.placeholder = "Find an artifact";
    search.setAttribute("aria-label", search.placeholder);
    picker.type = "file";
    picker.accept = ".mp4,.mov,.webm,.m4v,.html,.htm";
    picker.hidden = true;
    picker.onchange = () => {
      if (picker.files[0]) upload(picker.files[0]);
      picker.value = "";
    };
    const reload = button("Refresh", () => request(), "refresh"),
      add = button("Add link", () => addForm("link"), "link", true),
      boat = button("Import from Boat", () => addForm("boat"), "files", true),
      uploadBtn = button("Upload", () => picker.click(), "upload", true);
    uploadBtn.className = "primary";
    controls.append(
      reload,
      boat,
      add,
      uploadBtn,
      button("Close", () => dlg.close(), "close"),
    );
    top.append(
      icon("files"),
      el("h1", "", "Artifacts"),
      el("span", "asmall acut", project.name),
      controls,
    );
    sidebar.append(search, list);
    detail.append(meta, stage);
    grid.append(sidebar, detail);
    status.setAttribute("role", "status");
    foot.append(status);
    dlg.append(top, grid, foot, picker);
    document.body.append(dlg);
    function notice(text, bad = false) {
      status.textContent = text;
      status.classList.toggle("abad", bad);
    }
    const hint = "Drop a video up to 256 MB or an HTML canvas up to 2 MB here.";
    function entries() {
      const seen = new Set(items.map((a) => a.url)),
        all = items.slice();
      const sets = observed.get(id);
      if (sets)
        for (const group of [...sets.values()].reverse())
          for (const a of group.values()) {
            if (!seen.has(a.url)) {
              all.push(a);
              seen.add(a.url);
            }
            if (all.length >= items.length + 150) return all;
          }
      return all;
    }
    const labels = { video: "Video", canvas: "Canvas", link: "Link" };
    function subtitle(a) {
      if (a.type === "link") return https(a.url)?.host || "Unavailable";
      return [labels[a.type], size(a.size), a.source === "boat" ? "Boat" : ""]
        .filter(Boolean)
        .join(" · ");
    }
    function render() {
      const query = search.value.trim().toLowerCase();
      const matches = entries().filter((a) =>
        [a.name, subtitle(a), a.source].join(" ").toLowerCase().includes(query),
      );
      const rows = document.createDocumentFragment();
      for (const [title, thread] of [
        ["Project", false],
        ["From threads", true],
      ]) {
        const group = matches.filter((a) => (a.source === "thread") === thread);
        if (!group.length) continue;
        rows.append(el("div", "", title + " · " + group.length));
        for (const a of group) {
          const b = button(
            a.name,
            () => {
              if (!busy) select(a);
            },
            a.type,
          );
          b.className = "apick " + a.type;
          b.setAttribute(
            "aria-current",
            String(!editing && a.id === selected?.id),
          );
          const name = el("span", "acut", a.name);
          name.append(el("span", "asmall acut", subtitle(a)));
          b.append(name);
          rows.append(b);
        }
      }
      if (!matches.length)
        rows.append(
          el(
            "div",
            "",
            query ? "No matches" : ready ? "No artifacts yet" : "Loading…",
          ),
        );
      const hadFocus = list.contains(document.activeElement);
      list.replaceChildren(rows);
      if (hadFocus)
        list
          .querySelector("[aria-current=true]")
          ?.focus({ preventScroll: true });
    }
    search.oninput = render;
    function card(key, title, description) {
      const block = el("div", "acard");
      block.append(icon(key), el("h2", "", title), el("p", "", description));
      stage.replaceChildren(block);
      return block;
    }
    function back() {
      dlg.classList.remove("expanded", "show");
      if (editing) select(selected, false);
      stage.querySelector("video")?.pause();
      if (stage.querySelector("iframe")) select(selected, false);
      search.focus();
    }
    function header(title, sub) {
      const text = el("div", "acut"),
        actions = el("div", "abuttons");
      text.append(el("h2", "acut", title), el("span", "asmall acut", sub));
      text.title = title;
      meta.replaceChildren(button("Back", back, "back"), text, actions);
      meta.firstChild.className = "aback";
      return actions;
    }
    function select(a, open = true) {
      editing = false;
      selected = a;
      render();
      stage.replaceChildren();
      meta.hidden = !a;
      if (open) {
        dlg.classList.add("show");
        search.blur();
      }
      if (!a) {
        card(
          "files",
          "Your project library",
          "Upload videos and HTML canvases, import a file from Boat, or save a cloud link.",
        );
        return;
      }
      const date = Date.parse(a.updatedAt),
        actions = header(
          a.name,
          [
            subtitle(a),
            Number.isFinite(date) ? new Date(date).toLocaleDateString() : "",
          ]
            .filter(Boolean)
            .join(" · "),
        );
      if (a.type === "link") {
        const url = https(a.url);
        if (!url) {
          card(
            "link",
            "Invalid link",
            "Only HTTPS links without credentials can be opened.",
          );
          return;
        }
        const box = card("link", url.host, url.href),
          link = el("a", "primary", "Open externally");
        link.target = "_blank";
        link.href = url.href;
        link.rel = "noopener noreferrer";
        link.append(icon("external"));
        box.append(link);
        if (a.source === "thread")
          actions.append(button("Save link", () => addForm("link", a)));
        return;
      }
      const url = new URL(a.url, location.origin);
      if (
        url.origin !== location.origin ||
        url.pathname !== "/api/artifacts/file"
      ) {
        card("files", "Unavailable", "Refresh the library and try again.");
        return;
      }
      const download = el("a");
      download.href = url.href;
      download.download = a.name;
      download.title = "Download";
      download.setAttribute("aria-label", download.title);
      download.append(icon("download"));
      actions.append(download);
      const expand = button(
        "Expand",
        () => {
          const enlarged = dlg.classList.toggle("expanded");
          expand.title = enlarged ? "Restore" : "Expand";
          expand.setAttribute("aria-label", expand.title);
          expand.replaceChildren(icon(enlarged ? "shrink" : "expand"));
        },
        "expand",
      );
      actions.append(expand);
      if (a.type === "video") {
        const player = el("video");
        player.controls = true;
        player.playsInline = true;
        player.preload = "metadata";
        player.setAttribute("aria-label", a.name);
        player.onerror = () => {
          if (player.isConnected)
            card(
              "video",
              "Playback unavailable",
              "Download the video to play it locally, or refresh to renew access.",
            );
        };
        player.src = url.href;
        stage.append(player);
      } else if (a.type === "canvas") {
        const box = card(
          "canvas",
          "Interactive canvas",
          "This HTML file can run scripts in a sandbox. Only preview files you trust.",
        );
        const run = button("Preview canvas", () => {
          const frame = el("iframe");
          frame.title = a.name;
          frame.setAttribute("sandbox", "allow-scripts");
          frame.referrerPolicy = "no-referrer";
          frame.src = url.href;
          stage.replaceChildren(frame);
          const stop = button("Stop", () => {
            dlg.classList.remove("expanded");
            select(a);
          });
          actions.prepend(stop);
        });
        run.className = "primary";
        box.append(run);
      }
    }
    function addForm(kind, existing) {
      if (busy) return;
      editing = true;
      render();
      dlg.classList.add("show");
      meta.hidden = false;
      const remote = kind === "boat";
      header(remote ? "Import from Boat" : "Add link", project.name);
      const box = card(
        remote ? "files" : "link",
        remote ? "Copy a Boat file" : "Save a cloud link",
        remote
          ? "Importing can wake the VM and incur charges. Enter a video or HTML path relative to the selected workspace."
          : "The destination opens externally. The full address is saved to this project. Avoid links containing secrets.",
      );
      const form = el("form"),
        name = el("input"),
        value = el("input");
      name.placeholder = "Link name";
      name.maxLength = 180;
      name.required = true;
      name.setAttribute("aria-label", name.placeholder);
      value.placeholder = remote ? "output/preview.html" : "https://…";
      value.type = remote ? "text" : "url";
      value.maxLength = remote ? 768 : 4096;
      value.required = true;
      value.setAttribute(
        "aria-label",
        remote ? "Boat file path" : "HTTPS address",
      );
      if (existing) {
        name.value = existing.name.replace(/[\\/]/g, " ").trim().slice(0, 180);
        value.value = existing.url;
      }
      const source = el("select");
      if (remote) {
        source.setAttribute("aria-label", "Boat workspace");
        source.append(new Option("Shared · Project workspace", ""));
        for (const t of project.threads || []) {
          source.append(
            new Option(
              "Thread · " +
                (t.id === project.mainId ? "Orchestrator" : t.title || t.id),
              t.id,
            ),
          );
        }
        form.append(source);
      } else form.append(name);
      const submit = el(
        "button",
        "primary",
        remote ? "Wake and import" : "Save link",
      );
      form.append(value, button("Cancel", back), submit);
      box.append(form);
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!remote && (!name.value.trim() || !https(value.value))) {
          notice(
            "Enter a name and an HTTPS link without embedded credentials.",
            true,
          );
          return;
        }
        request(
          remote
            ? {
                boatPath: value.value.trim(),
                wake: true,
                thread: source.value || undefined,
              }
            : { name: name.value.trim(), url: value.value.trim() },
        );
      };
      (remote ? value : name).focus();
    }
    function upload(file) {
      if (busy) return;
      const limit = /\.(mp4|m4v|mov|webm)$/i.test(file.name)
        ? 256
        : /\.html?$/i.test(file.name)
          ? 2
          : 0;
      if (!limit || !file.size || file.size > limit * 1048576) {
        notice(
          limit
            ? "Choose a nonempty file up to " + limit + " MB."
            : "Choose MP4, M4V, MOV, WebM or HTML.",
          true,
        );
        return;
      }
      request(file);
    }
    async function request(payload) {
      if (busy) return;
      busy = true;
      const file = payload instanceof File;
      const buttons = [
        reload,
        add,
        boat,
        uploadBtn,
        ...stage.querySelectorAll("form button,form input,form select"),
      ];
      buttons.forEach((b) => (b.disabled = true));
      notice(
        !payload
          ? "Loading artifacts…"
          : file
            ? "Uploading " + payload.name + "…"
            : payload.boatPath
              ? "Importing from Boat…"
              : "Saving link…",
      );
      try {
        const headers = { "X-Projects": "1" };
        if (payload)
          headers["Content-Type"] = file
            ? "application/octet-stream"
            : "application/json";
        const response = await fetch(
          endpoint +
            (file ? "&" + new URLSearchParams({ name: payload.name }) : ""),
          {
            headers,
            method: payload ? "POST" : "GET",
            body: file ? payload : JSON.stringify(payload),
            cache: "no-store",
          },
        );
        const data = await response.json();
        if (!response.ok)
          throw Error(data.error || "Unable to load artifacts.");
        if (!dlg.open) return;
        if (payload) {
          items.unshift(data.artifact);
          search.value = "";
          list.scrollTop = 0;
          select(data.artifact);
          notice("Added " + data.artifact.name);
        } else {
          ready = true;
          items = data.artifacts;
          const all = entries();
          select(
            all.find((a) => a.id === (selected?.id || options.id)) || all[0],
            !!options.id,
          );
          notice(hint);
        }
      } catch (error) {
        notice(error.message, true);
      } finally {
        busy = false;
        buttons.forEach((b) => (b.disabled = false));
      }
    }
    dlg.ondragover = (e) => {
      e.preventDefault();
      dlg.classList.add("drop");
    };
    dlg.ondragleave = (e) => {
      if (!dlg.contains(e.relatedTarget)) dlg.classList.remove("drop");
    };
    dlg.ondrop = (e) => {
      e.preventDefault();
      dlg.classList.remove("drop");
      if (e.dataTransfer.files.length === 1) upload(e.dataTransfer.files[0]);
      else notice("Drop one file at a time.", true);
    };
    dlg.oncancel = (e) => {
      if (dlg.classList.contains("expanded")) {
        e.preventDefault();
        meta.querySelector(".abuttons button:last-child").click();
      }
    };
    dlg.onclose = () => {
      dlg.remove();
      active = null;
    };
    active = { id, refresh: render };
    dlg.showModal();
    request();
  };
})();
