// Project context lives in this dialog until the owner explicitly saves it.
(() => {
  "use strict";
  const maxNotes = 10,
    maxText = 16384,
    maxName = 100,
    maxBrief = 8000;
  const style = document.createElement("style");
  style.textContent = `
    #cc-context {width:min(830px,96vw);height:min(590px,94dvh);max-height:94dvh;
      border:1px solid #494849;border-radius:19px;padding:0;background:#222123;color:var(--text,#ececef);
      box-shadow:0 24px 90px #0008;overflow:hidden;color-scheme:dark}
    #cc-context[open]{display:flex;flex-direction:column}
    #cc-context::backdrop{background:#09090bb0}
    #cc-context [hidden]{display:none!important}
    #cc-context .top,#cc-context .bar,#cc-context .foot,#cc-context .actionsRow{display:flex;align-items:center;gap:9px}
    #cc-context .top{padding:17px 22px;border-bottom:1px solid #39383a}
    #cc-context .top h1{font-size:18px;letter-spacing:-.4px;flex:none}
    #cc-context .trim{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #cc-context .muted{color:var(--muted,#aaa7af);font-size:12px}
    #cc-context .push{margin-left:auto}
    #cc-context svg{width:16px;height:16px}
    #cc-context .top>svg{color:var(--accent,#c6b8ff);width:20px;height:20px}
    #cc-context .grid{display:grid;grid-template-columns:218px minmax(0,1fr);min-height:0;flex:1}
    #cc-context .rail{display:flex;flex-direction:column;min-height:0;background:#1c1b1d;border-right:1px solid #39383a;padding:16px 12px;gap:7px}
    #cc-context .items{overflow:auto;min-height:0;scrollbar-width:thin;padding:2px;flex:1}
    #cc-context .items button{width:100%;justify-content:flex-start;padding:8px 10px;font-size:13px;min-width:0;margin-bottom:2px}
    #cc-context .items button[aria-current=true]{background:#ffffff11;color:#f0eaff}
    #cc-context .items button[aria-current=true] svg{color:var(--accent,#c6b8ff)}
    #cc-context .items .muted{display:block;margin:18px 10px 8px}
    #cc-context .actionsRow{gap:4px;border-top:1px solid #363638;padding-top:9px}
    #cc-context .actionsRow button{font-size:13px;flex:1;white-space:nowrap;gap:5px}
    #cc-context .switcher{display:none}
    #cc-context .editor{display:flex;flex-direction:column;min-height:0;gap:12px;padding:20px 22px 14px}
    #cc-context .bar{min-height:32px}
    #cc-context .bar h2{font-size:16px}
    #cc-context .bar input,#cc-context .editor textarea{margin:0;outline:none}
    #cc-context .bar input{font-size:16px;font-weight:550;min-width:0;padding:7px 9px;background:#1b1a1c}
    #cc-context .bar button{flex:none;font-size:13px;color:#d3cdeb;padding:6px 8px}
    #cc-context .bar .remove{color:#bfb9c3}
    #cc-context .bar .remove:hover{color:#ffb0a9;background:#ffb0a90d}
    #cc-context .editor textarea,#cc-context .preview{min-height:0;flex:1;resize:none;line-height:1.65;font-size:14px;
      background:#1b1a1c;border:1px solid #403e42;padding:14px 16px;border-radius:11px}
    #cc-context .editor textarea:focus,#cc-context .bar input:focus{border-color:#827498}
    #cc-context .preview{overflow:auto;overflow-wrap:anywhere;white-space:pre-wrap;background:#282729}
    #cc-context .preview p,#cc-context .preview h3,#cc-context .preview pre{margin:0 0 .85em}
    #cc-context .preview pre,#cc-context .preview code{font:13px/1.6 ui-monospace,monospace;padding:2px 4px;background:#151416;border-radius:5px}
    #cc-context .preview pre{padding:12px;overflow:auto}
    #cc-context .preview ul{margin:.5em 0;padding-left:22px}
    #cc-context .helpRow{display:flex;gap:10px;align-items:baseline}
    #cc-context .foot{padding:13px 20px;border-top:1px solid #39383a}
    #cc-context .notice{min-width:0;flex:1;font-size:12px;color:var(--muted,#aaa7af);max-height:62px;overflow:auto;overflow-wrap:anywhere}
    #cc-context .notice.bad{color:#ffb3a9}
    #cc-context .notice button{color:var(--accent,#c6b8ff);padding:2px 6px}
    #cc-context .foot>button{flex:none;font-size:13px}
    #cc-context .primary{background:#d5c8ff;color:#211c2d}
    #cc-context .primary:hover{background:#e5ddff}
    #cc-context .load{margin:auto;padding:35px;text-align:center;overflow-wrap:anywhere}
    @media(max-width:665px){
      #cc-context .grid{display:flex;flex-direction:column}
      #cc-context .rail{flex:none;flex-direction:row;align-items:center;padding:10px 12px;border-bottom:1px solid #39383a;border-right:0}
      #cc-context .switcher{display:block;flex:1;min-width:0;padding:7px 3px;border-radius:7px;background:#302f32;color:inherit}
      #cc-context .items{display:none}
      #cc-context .actionsRow{border-top:0;padding:0;flex:none}
      #cc-context .actionsRow button{padding:7px}
      #cc-context .editor{flex:1;padding:12px;gap:8px}
      #cc-context .foot,#cc-context .top{padding:12px;gap:6px}
      #cc-context .bar button{padding:6px}
      #cc-context .bar{gap:4px}
      #cc-context .foot{flex-wrap:wrap}
      #cc-context .notice{flex-basis:100%}
      #cc-context .foot>button:first-of-type{margin-left:auto}
    }`;
  document.head.append(style);

  const paths = {
    book: "M12 6q-4-4-10-2v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15",
    note: "M5 3h9l5 5v13H5z M14 3v6h5M9 13h6M9 17h4",
    add: "M12 4v16M4 12h16",
    upload: "M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6",
    close: "M6 6l12 12M6 18 18 6",
    remove: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
    eye: "M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    edit: "M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4",
  };
  function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg"),
      path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", paths[name]);
    svg.append(path);
    return svg;
  }
  function element(tag, cls = "", text = "") {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }
  function button(title, symbol, compact = false) {
    const node = element("button");
    node.type = "button";
    if (symbol) node.append(icon(symbol));
    if (!compact) node.append(element("span", "trim", title));
    node.title = title;
    node.setAttribute("aria-label", title);
    return node;
  }
  async function request(id, data) {
    const response = await fetch(
      data
        ? "/api/context"
        : "/api/context?" + new URLSearchParams({ project: id }),
      {
        method: data ? "POST" : "GET",
        headers: {
          "X-Projects": "1",
          ...(data ? { "Content-Type": "application/json" } : {}),
        },
        body: data ? JSON.stringify({ project: id, ...data }) : undefined,
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      },
    );
    const value = await response.json().catch(() => null);
    if (
      !response.ok ||
      !Array.isArray(value?.notes) ||
      typeof value?.brief !== "string"
    )
      throw Error(
        value?.error ||
          "Project context is unavailable. Check the local server.",
      );
    return value;
  }

  // Render basic formatting without following links, loading images or parsing supplied HTML.
  function previewText(container, source) {
    container.replaceChildren();
    function inline(node, line) {
      let end = 0;
      for (const match of line.matchAll(
        /\*\*([^*\n]+)\*\*|\x60([^\x60\n]+)\x60/g,
      )) {
        node.append(
          line.slice(end, match.index),
          element(match[1] ? "strong" : "code", "", match[1] || match[2]),
        );
        end = match.index + match[0].length;
      }
      node.append(line.slice(end));
    }
    const lines = source.split(/\r?\n/);
    let current;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) {
        current = null;
        continue;
      }
      if (/^\s*\x60{3}/.test(line)) {
        const code = [];
        while (++i < lines.length && !/^\s*\x60{3}\s*$/.test(lines[i]))
          code.push(lines[i]);
        container.append(element("pre", "", code.join("\n")));
        current = null;
        continue;
      }
      const heading = line.match(/^#{1,6}\s+(.+)$/),
        bullet = line.match(/^\s*[-*+]\s+(.+)$/);
      const tag = heading ? "h3" : bullet ? "ul" : "p";
      if (!current || current.localName !== tag || heading) {
        current = element(tag);
        container.append(current);
      }
      if (bullet) {
        const li = element("li");
        inline(li, bullet[1]);
        current.append(li);
      } else {
        if (current.childNodes.length) current.append("\n");
        inline(current, heading ? heading[1] : line);
      }
    }
    if (!container.childNodes.length)
      container.append(element("p", "muted", "Nothing to preview yet."));
  }

  window.openContext = async (project, onSaved) => {
    if (document.getElementById("cc-context")) return;
    const id = typeof project === "string" ? project : project.id;
    const dialog = element("dialog");
    dialog.id = "cc-context";
    dialog.setAttribute("aria-label", "Project context");
    const top = element("div", "top"),
      close = button("Close context", "close", true);
    close.className = "push";
    top.append(
      icon("book"),
      element("h1", "", "Project context"),
      element("span", "muted trim", project.name || ""),
      close,
    );
    const load = element("div", "load muted", "Loading context…");
    dialog.append(top, load);
    document.body.append(dialog);
    dialog.onclose = () => dialog.remove();
    let busy = false,
      dirty = false;
    function cancel() {
      if (
        !busy &&
        (!dirty || confirm("Discard your unsaved project context changes?"))
      )
        dialog.close();
    }
    dialog.oncancel = (event) => {
      event.preventDefault();
      cancel();
    };
    close.onclick = cancel;
    dialog.showModal();
    let draft;
    try {
      const data = await request(id);
      draft = {
        brief: data.brief,
        notes: data.notes.map(({ id, name, text }) => ({ id, name, text })),
      };
    } catch (err) {
      load.textContent = err.message;
      return;
    }
    if (!dialog.open) return;
    load.remove();
    const original = JSON.stringify(draft);
    const grid = element("div", "grid"),
      rail = element("div", "rail"),
      items = element("div", "items"),
      actions = element("div", "actionsRow");
    const switcher = element("select", "switcher"),
      add = button("New", "add"),
      upload = button("Import", "upload"),
      picker = element("input");
    switcher.setAttribute("aria-label", "Choose a document");
    add.title = "Add a knowledge note";
    upload.title = "Import UTF-8 text or Markdown";
    picker.type = "file";
    picker.accept = ".txt,.md,.markdown,text/plain,text/markdown";
    picker.hidden = true;
    actions.append(add, upload, picker);
    rail.append(items, switcher, actions);

    const editor = element("div", "editor"),
      bar = element("div", "bar"),
      label = element("h2", "", "Project brief");
    const name = element("input"),
      remove = button("Delete note", "remove", true),
      toggle = button("Preview", "eye");
    name.placeholder = "Note name";
    name.maxLength = maxName;
    name.setAttribute("aria-label", "Note name");
    toggle.className = "push";
    remove.className = "remove";
    bar.append(label, name, toggle, remove);
    const text = element("textarea"),
      preview = element("div", "preview"),
      help = element("div", "helpRow muted");
    const hint = element("span"),
      counter = element("span", "push");
    preview.tabIndex = 0;
    help.append(hint, counter);
    editor.append(bar, text, preview, help);
    grid.append(rail, editor);
    const foot = element("div", "foot"),
      notice = element("div", "notice"),
      dismiss = button("Cancel"),
      save = button("Save context");
    notice.setAttribute("role", "status");
    dismiss.onclick = cancel;
    save.className = "primary";
    foot.append(notice, dismiss, save);
    dialog.append(grid, foot);

    let active = null,
      reading = false;
    function message(value = "", bad = false) {
      notice.textContent = value;
      notice.classList.toggle("bad", bad);
    }
    function update() {
      dirty = JSON.stringify(draft) !== original;
      save.disabled = busy || !dirty;
      add.disabled = upload.disabled = busy || draft.notes.length >= maxNotes;
      counter.textContent =
        text.value.length.toLocaleString() +
        " / " +
        text.maxLength.toLocaleString();
      if (!notice.classList.contains("bad") && !notice.querySelector("button"))
        message(
          dirty
            ? "Unsaved changes"
            : "Keep credentials and private keys out of context.",
        );
    }
    function lock(value) {
      busy = value;
      dialog
        .querySelectorAll("input,textarea,select,button")
        .forEach((node) => (node.disabled = value));
      update();
    }
    function list() {
      const offset = items.scrollTop;
      items.replaceChildren();
      switcher.replaceChildren();
      function entry(note) {
        const title =
          note?.name?.trim() || (note ? "Untitled note" : "Project brief");
        const entryButton = button(title, note ? "note" : "book");
        entryButton.setAttribute("aria-current", String(note === active));
        entryButton.onclick = () => select(note);
        items.append(entryButton);
        switcher.add(new Option(title, note?.id || "", false, note === active));
      }
      entry(null);
      items.append(
        element(
          "span",
          "muted",
          "Knowledge · " + draft.notes.length + " / " + maxNotes,
        ),
      );
      for (const note of draft.notes) entry(note);
      items.scrollTop = offset;
    }
    function mode(isReading) {
      reading = isReading;
      text.hidden = reading;
      preview.hidden = !reading;
      name.readOnly = reading;
      const title = reading ? "Edit" : "Preview";
      toggle.replaceChildren(icon(reading ? "edit" : "eye"), title);
      toggle.title = title;
      toggle.setAttribute("aria-label", title);
      if (reading) {
        previewText(preview, text.value);
        preview.scrollTop = 0;
      }
    }
    function select(note) {
      active = note;
      label.hidden = !!note;
      name.hidden = remove.hidden = !note;
      name.value = note?.name || "";
      text.maxLength = note ? maxText : maxBrief;
      text.value = note ? note.text : draft.brief;
      text.placeholder = note
        ? "Write or paste a reference note…"
        : "Describe the project, goals and working preferences…";
      text.setAttribute("aria-label", note ? "Note contents" : "Project brief");
      text.scrollTop = 0;
      hint.textContent = note
        ? "Reference text · Markdown supported"
        : "Shared project instructions";
      list();
      mode(false);
      update();
      items
        .querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: "nearest" });
    }
    switcher.onchange = () =>
      select(draft.notes.find((n) => n.id === switcher.value) || null);
    name.oninput = () => {
      active.name = name.value;
      message();
      list();
      update();
    };
    text.oninput = () => {
      if (active) active.text = text.value;
      else draft.brief = text.value;
      message();
      update();
    };
    toggle.onclick = () => {
      mode(!reading);
      if (!reading) text.focus();
    };
    function create(nameValue, contents) {
      if (draft.notes.length >= maxNotes) return;
      const note = { id: crypto.randomUUID(), name: nameValue, text: contents };
      draft.notes.push(note);
      message();
      select(note);
      if (!nameValue) name.focus();
    }
    add.onclick = () => create("", "");
    upload.onclick = () => picker.click();
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      picker.value = "";
      lock(true);
      message("Reading file…");
      try {
        if (!/\.(txt|md|markdown)$/i.test(file.name))
          throw Error("Choose a .txt, .md or .markdown file.");
        if (file.size > maxText * 4)
          throw Error("This file is too large for a note.");
        const contents = new TextDecoder("utf-8", { fatal: true }).decode(
          await file.arrayBuffer(),
        );
        if (contents.includes("\0"))
          throw Error("Only plain UTF-8 text files are supported.");
        if (contents.length > maxText)
          throw Error(
            "A note can contain up to " +
              maxText.toLocaleString() +
              " characters.",
          );
        const title = file.name
          .replace(/\.(txt|md|markdown)$/i, "")
          .trim()
          .slice(0, maxName);
        create(title || "Imported note", contents);
        mode(true);
      } catch (err) {
        message(
          err instanceof TypeError
            ? "Choose a UTF-8 text or Markdown file."
            : err.message,
          true,
        );
      } finally {
        lock(false);
      }
    };
    remove.onclick = () => {
      const note = active,
        index = draft.notes.indexOf(note);
      if (index < 0) return;
      draft.notes.splice(index, 1);
      select(draft.notes[index] || draft.notes[index - 1] || null);
      message("Note removed.");
      const undo = button("Undo");
      undo.onclick = () => {
        draft.notes.splice(index, 0, note);
        message();
        select(note);
      };
      notice.append(undo);
    };
    save.onclick = async () => {
      if (busy || !dirty) return;
      const invalid = draft.notes.find(
        (n) =>
          !n.name.trim() ||
          n.name.trim().length > maxName ||
          /[\x00-\x1f\x7f]/.test(n.name),
      );
      if (invalid) {
        select(invalid);
        name.focus();
        message("Give this note a valid name before saving.", true);
        return;
      }
      const notes = draft.notes.map((n) => ({ ...n, name: n.name.trim() }));
      lock(true);
      save.firstChild.textContent = "Saving…";
      let saved;
      try {
        saved = await request(id, { brief: draft.brief, notes });
      } catch (err) {
        lock(false);
        save.firstChild.textContent = "Save context";
        message(err.message, true);
        return;
      }
      dialog.close();
      onSaved?.(saved);
    };
    select(null);
  };
})();
