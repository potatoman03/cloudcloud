import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import {
  appendFileSync,
  renameSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { defaults, presets, byId, validateRules } from "./rules.mjs";
import { readContext, saveContext, contextPrompt } from "./context.mjs";
import { dispatch } from "./dispatch.mjs";

import { handleArtifacts } from "./artifacts.mjs";
import { usage, stopMachine } from "./usage.mjs";
process.umask(0o077);
const root = homedir() + "/.cloudcloud/projects",
  t3 = homedir() + "/.t3/bin/t3";
const here = import.meta.dirname,
  port = Number(process.env.CLOUDCLOUD_PORT || 4329),
  host = "127.0.0.1:" + port;
mkdirSync(root, { recursive: true });
const call = (file, args, input = "") =>
  new Promise((resolve, reject) => {
    const child = execFile(
      file,
      args,
      { timeout: 30000, maxBuffer: 8388608 },
      (err, out) =>
        err
          ? reject(
              Error(
                "Command failed. Check T3 Code and the project connection.",
              ),
            )
          : resolve(out.trim()),
    );
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
const thread = async (action, args, input) =>
  JSON.parse(await call(t3, ["thread", action, "--json", ...args], input));
const cache = new Map();
function cached(key, ms, load) {
  const now = Date.now(),
    hit = cache.get(key);
  if (hit && hit.until > now) return hit.value;
  const value = load();
  if (cache.size > 512) cache.delete(cache.keys().next().value);
  const item = { until: now + ms, value };
  cache.set(key, item);
  value.then(
    (data) => {
      if (data?.thread?.status === "completed")
        item.until = Date.now() + (key.startsWith("child:") ? 60000 : 16000);
    },
    () => {
      item.until = 0;
    },
  );
  return value;
}
function all() {
  return readdirSync(root)
    .sort((a, b) => Number(b === "boat.json") - Number(a === "boat.json"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(root + "/" + f, "utf8")));
}
function validate(ok, message = "Invalid request") {
  if (!ok) throw Error(message);
}
function save(p) {
  writeFileSync(root + "/" + p.id + ".json", JSON.stringify(p), { flag: "wx" });
}
const welcome =
  "You are the persistent project lead. Read AGENTS.md and PROJECT.md locally, follow the routing policy for future turns. For this turn only, greet the user with one short sentence about the project. Do not start any work.";
async function create({ name, brief = "" }) {
  validate(
    typeof name === "string" &&
      name.trim() &&
      name.length <= 72 &&
      typeof brief === "string" &&
      brief.length <= 8000,
  );
  name = name.trim();
  validate(
    !all().some((p) => p.name.toLowerCase() === name.toLowerCase()),
    "Project already exists",
  );
  const id = randomUUID(),
    path = root + "/" + id;
  mkdirSync(path);
  for (const file of ["boat.mjs", "sandbox.mjs", "run", "t3.json", "AGENTS.md"])
    copyFileSync(here + "/" + file, path + "/" + file);
  writeFileSync(path + "/.scope", id);
  writeFileSync(path + "/PROJECT.md", brief);
  await call(t3, ["project", "add", "--title", name, path]);
  const lead = await thread(
    "start",
    [
      "--provider",
      "codex",
      "--model",
      "gpt-6.3-astra",
      "--option",
      "reasoningEffort=medium",
      "--title",
      name + " · Project lead",
      path,
      "-",
    ],
    welcome,
  );
  save({
    id,
    path,
    name,
    brief,
    mainId: lead.threadId,
    projectId: lead.projectId,
  });
  return { id };
}
const view = (id) =>
  cached("view:" + id, 3000, () => thread("show", ["--messages", "200", id]));
const latestThreads = new Map();
function list(p) {
  return cached(p.id, 2500, async () => {
    const lead = await view(p.mainId);
    validate(lead.thread.projectId === p.projectId);
    const index = root + "/" + p.id + ".children";
    const known = existsSync(index)
      ? JSON.parse(readFileSync(index, "utf8"))
      : [];
    const ids = new Set(known);
    for (const m of lead.messages)
      if (m.role === "assistant") {
        for (const match of m.text.matchAll(
          /t3-thread:\/\/v2\/[\w-]+\/(thread:delegated-task:[\w%:-]+)/g,
        ))
          ids.add(match[1]);
      }
    const rows = [lead.thread];
    const queue = [...ids].reverse().slice(0, 32);
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (queue.length) {
          const id = queue.shift();
          const child = await cached("child:" + id, 10000, () =>
            thread("show", ["--messages", "1", id]),
          ).catch(() => null);
          if (
            child?.thread.parentThreadId === p.mainId &&
            child.thread.threadId === id
          )
            rows.push(child.thread);
        }
      }),
    );
    const verified = rows
      .slice(1)
      .map((t) => t.threadId)
      .filter((id) => !known.includes(id));
    if (verified.length)
      writeFileSync(index, JSON.stringify([...known, ...verified]));
    rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    const result = rows
      .filter((r) => r.projectId === p.projectId && !r.archived)
      .map((r) => ({
        id: r.threadId,
        title: r.title,
        status: r.status,
        provider: r.providerInstanceId,
        model: r.model,
        parentId: r.parentThreadId,
        link: r.link?.replace(
          "https://app.t3.codes/threads/",
          "t3code://threads/",
        ),
      }));
    latestThreads.set(p.id, result);
    return result;
  });
}
const ledger = (p) => root + "/" + p.id + ".events";
function events(p) {
  return existsSync(ledger(p))
    ? readFileSync(ledger(p), "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];
}
async function api(url, body) {
  if (url.pathname === "/api/devin" || url.pathname === "/api/devin/excerpt") {
    const { devinList, devinExcerpt } = await import("./devin.mjs");
    const {
      org = "",
      cursor = "",
      id = "",
    } = Object.fromEntries(url.searchParams);
    return url.pathname === "/api/devin"
      ? devinList(org, cursor)
      : devinExcerpt(org, id, cursor);
  }
  const projects = all();
  if (url.pathname === "/api/usage" || url.pathname === "/api/stop") {
    const groups = await Promise.all(
      projects.map(async (p) => ({
        ...p,
        threads:
          (!body && latestThreads.get(p.id)) || (await list(p).catch(() => [])),
      })),
    );
    if (body && url.pathname === "/api/stop") {
      await stopMachine(groups, body);
      cache.delete("usage");
      return { ok: true };
    }
    if (url.searchParams.get("refresh") === "1") cache.delete("usage");
    return cached("usage", 30000, () => usage(groups));
  }
  if (url.pathname === "/api/create") return create(body);
  if (url.pathname === "/api/state")
    return {
      projects: await Promise.all(
        projects.map(async (p) => ({
          id: p.id,
          name: p.name,
          brief: (() => {
            try {
              return readContext(p).brief;
            } catch {
              return "";
            }
          })(),
          mainId: p.mainId,
          threads: await list(p).catch(() => [
            { id: p.mainId, title: p.name, status: "offline" },
          ]),
        })),
      ),
      boat: await cached("vm", 15000, () =>
        call(process.execPath, [here + "/boat.mjs", "status"]).catch(
          () => "unknown",
        ),
      ),
    };
  const {
    project,
    id,
    text,
    provider = "auto",
  } = body || Object.fromEntries(url.searchParams);
  const p = projects.find((p) => p.id === project);
  validate(p, "Unknown project");
  if (url.pathname === "/api/context") {
    if (!body) return readContext(p);
    return saveContext(p, { brief: body.brief, notes: body.notes });
  }
  const file = root + "/" + p.id + ".rules";
  const rules = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : defaults;
  if (url.pathname === "/api/rules" && !body)
    return { rules, presets, defaults };
  const threads = await list(p);
  if (url.pathname === "/api/rules") {
    validateRules(
      body.rules,
      threads.filter((t) => t.parentId === p.mainId),
      rules.threads,
    );
    writeFileSync(file + ".tmp", JSON.stringify(body.rules));
    renameSync(file + ".tmp", file);
    return { ok: true };
  }
  validate(
    threads.some((t) => t.id === id),
    "Thread unavailable in this project",
  );
  if (url.pathname === "/api/thread") {
    const data = await view(id);
    validate(data.thread.projectId === p.projectId);
    const timeline = [...data.messages];
    if (id === p.mainId) {
      for (const e of events(p).reverse()) {
        const anchor = timeline.findLastIndex((m) => m.runId === e.after);
        if (anchor >= 0)
          timeline.splice(
            anchor + 1,
            0,
            { role: "user", text: e.text },
            {
              role: "assistant",
              text:
                "Resumed [" +
                e.title +
                "](t3-thread://v2/local/" +
                e.id +
                ") · " +
                e.reason,
            },
          );
      }
    }
    return {
      messages: timeline
        .filter(
          (m) =>
            m.text &&
            m.text !== welcome &&
            !m.text.startsWith(
              "You are the persistent project lead. Read AGENTS.md",
            ),
        )
        .map((m) => ({
          role: m.role,
          text: m.text
            .replace(/^\[Project context: .*?\]\n/, "")
            .replace(/^\[Project route: .*?\]\n/, "")
            .replace(/^\/new /, ""),
        })),
      status: data.thread.status,
    };
  }
  validate(
    url.pathname === "/api/send" &&
      typeof text === "string" &&
      text.trim() &&
      text.length <= 32000,
  );
  validate(provider === "auto" || byId(provider));
  let target = id,
    prompt = text,
    event;
  {
    const children = threads
      .filter((t) => t.parentId === p.mainId)
      .map((t) => ({ ...t, projectId: p.id }));
    const lead = await view(p.mainId);
    const plan = dispatch({
      projectId: p.id,
      text,
      provider,
      children,
      recentThreadId: children[0]?.id,
      rules,
      threadId: id === p.mainId ? undefined : id,
    });
    target = plan.target || p.mainId;
    if (plan.target && id === p.mainId) {
      target = plan.target;
      event = {
        after: lead.messages.at(-1)?.runId,
        text,
        id: target,
        title: children.find((t) => t.id === target).title,
        reason: plan.reason,
      };
    }
    prompt = plan.prompt;
  }
  const guidance = contextPrompt(p);
  if (guidance) prompt = "[Project context: " + guidance + "]\n" + prompt;
  const result = await thread("send", [target, "-"], prompt);
  if (event) appendFileSync(ledger(p), JSON.stringify(event) + "\n");
  cache.delete("child:" + target);
  cache.delete("view:" + target);
  cache.delete("view:" + id);
  cache.delete("view:" + p.mainId);
  cache.delete(p.id);
  return { runId: result.runId, target };
}
if (process.argv[2] === "adopt") {
  const path = process.argv[3],
    mainId = process.argv[4];
  const { thread: r } = await thread("show", ["--messages", "1", mainId]);
  validate(
    (await thread("list", ["--project", path])).some(
      (t) => t.threadId === mainId,
    ),
  );
  save({
    id: "boat",
    path,
    mainId,
    projectId: r.projectId,
    name: "Boat",
    brief: readFileSync(path + "/PROJECT.md", "utf8"),
  });
} else {
  createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; img-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader("Content-Type", "application/json");
    try {
      validate(
        req.headers.host === host &&
          (!req.headers.origin || req.headers.origin === "http://" + host),
      );
      const url = new URL(req.url, "http://" + host);
      if (url.pathname === "/" && req.method === "GET") {
        const page = readFileSync(here + "/projects.html");
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.end(page);
      }
      if (
        req.method === "GET" &&
        [
          "/usage.js",
          "/artifacts.js",
          "/context.js",
          "/dispatch.mjs",
          "/router.mjs",
          "/rules.mjs",
        ].includes(url.pathname)
      ) {
        res.setHeader("Content-Type", "text/javascript; charset=utf-8");
        return res.end(
          readFileSync(
            here + (url.pathname === "/router.mjs" ? "/.." : "") + url.pathname,
          ),
        );
      }
      if (["/api/artifacts", "/api/artifacts/file"].includes(url.pathname))
        return await handleArtifacts(req, res, url, all());
      validate(req.headers["x-projects"] === "1");
      let body;
      if (
        ["/api/create", "/api/send", "/api/stop"].includes(url.pathname) ||
        (["/api/rules", "/api/context"].includes(url.pathname) &&
          req.method === "POST")
      ) {
        validate(
          req.method === "POST" && req.headers.origin === "http://" + host,
        );
        let data = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          data += part;
          validate(
            data.length <= (url.pathname === "/api/context" ? 1100000 : 64000),
          );
        }
        body = JSON.parse(data);
        validate(body && typeof body === "object");
      } else validate(req.method === "GET");
      res.end(JSON.stringify(await api(url, body)));
    } catch (e) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: e.message.slice(0, 180) }));
    }
  }).listen(port, "127.0.0.1", () => console.log("Projects at http://" + host));
}
