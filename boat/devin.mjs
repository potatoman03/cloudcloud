import { spawn } from "node:child_process";
import { statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";

// The CLI owns sign-in. This module can only initialize ACP and list a page.
// An org ID seen on a page is not a membership directory.
const orgID = /^org-[a-zA-Z0-9-]{1,100}$/;
const sessionID = /^devin-[a-zA-Z0-9-]{1,100}$/;
const incompatible =
  "Unexpected Devin session response. Check your CLI version.";
const offline =
  "Check Devin CLI sign-in, connectivity and organization access.";

function launcher() {
  const locations = [
    ...(process.env.PATH || "").split(delimiter),
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ];
  for (const folder of locations) {
    if (!isAbsolute(folder)) continue;
    const file = join(folder, "devin");
    const info = statSync(file, { throwIfNoEntry: false });
    if (
      info?.isFile() &&
      [0, process.getuid()].includes(info.uid) &&
      info.mode & 0o111 &&
      !(info.mode & 0o022)
    )
      return file;
  }
  throw Error("Install the Devin CLI and sign in to browse cloud sessions.");
}

async function page(org, cursor) {
  if (typeof org !== "string" || (org && !orgID.test(org)))
    throw Error("Invalid Devin organization.");
  if (
    typeof cursor !== "string" ||
    cursor.length > 4096 ||
    /[\x00-\x1f]/.test(cursor)
  )
    throw Error("Invalid Devin page cursor.");
  const meta = { "cognition.ai/archivedStatus": "ALL" };
  if (org) meta["cognition.ai/orgIds"] = [org];
  const child = spawn(launcher(), ["acp", "--cloud"], {
    cwd: "/",
    stdio: ["pipe", "pipe", "ignore"],
    env: {
      HOME: homedir(),
      PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin",
      LANG: "en_US.UTF-8",
    },
  });
  return new Promise((resolve, reject) => {
    let completed = false,
      step = 1,
      buffer = "",
      remaining = 8 * 1024 * 1024;
    const timer = setTimeout(
      () => done("Devin took too long to respond."),
      25000,
    );
    function done(error, result) {
      if (completed) return;
      completed = true;
      clearTimeout(timer);
      child.stdin.end();
      child.kill();
      if (error) reject(Error(error));
      else resolve(result);
    }
    function send(method, params) {
      child.stdin.write(
        JSON.stringify({ jsonrpc: "2.0", id: step, method, params }) + "\n",
      );
    }
    child.on("error", () => done(offline));
    child.on("close", () => done(offline));
    child.stdin.on("error", () => done(offline));
    child.stdout.on("error", () => done(offline));
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      remaining -= Buffer.byteLength(chunk);
      if (remaining < 0) return done(incompatible);
      buffer += chunk;
      while (!completed) {
        const end = buffer.indexOf("\n");
        if (end === -1) return;
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        if (!line) continue;
        let response;
        try {
          response = JSON.parse(line);
        } catch {
          return done(incompatible);
        }
        if (response?.method || response?.id !== step) continue;
        if (response.error || !response.result) return done(offline);
        if (step === 1) {
          if (response.result.protocolVersion !== 2) return done(incompatible);
          step = 2;
          send("session/list", { _meta: meta, ...(cursor ? { cursor } : {}) });
        } else {
          if (!Array.isArray(response.result.sessions))
            return done(incompatible);
          done(null, response.result);
        }
      }
    });
    send("initialize", {
      protocolVersion: 2,
      info: { name: "cloudcloud", version: "0.1.0" },
      capabilities: {},
    });
  });
}

function session(row, scoped) {
  const meta = row?._meta;
  const org = meta?.["cognition.ai/orgId"],
    id = row?.sessionId;
  if (
    typeof org !== "string" ||
    !orgID.test(org) ||
    (scoped && scoped !== org) ||
    typeof id !== "string" ||
    !sessionID.test(id)
  )
    return null;
  const link = meta["cognition.ai/url"];
  const base = "https://app.devin.ai/sessions/";
  const repos = meta["cognition.ai/sessionRepos"];
  const status =
    meta["cognition.ai/statusEnum"] || meta["cognition.ai/sessionStatus"];
  return {
    id,
    org,
    title:
      (typeof row.title === "string" && row.title.trim()) || "Untitled session",
    status: typeof status === "string" ? status : "Unknown",
    repos: Array.isArray(repos)
      ? repos.map((r) => r?.name).filter((v) => typeof v === "string")
      : [],
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : null,
    link: link === base + id.slice(6) || link === base + id ? link : null,
  };
}

export async function devinList(org = "", cursor = "") {
  const data = await page(org, cursor);
  const sessions = data.sessions
    .map((row) => session(row, org))
    .filter(Boolean);
  if (data.sessions.length && !sessions.length) throw Error(incompatible);
  return {
    orgs: [...new Set(sessions.map((s) => s.org))].sort(),
    sessions,
    nextCursor:
      typeof data.nextCursor === "string" && data.nextCursor
        ? data.nextCursor
        : null,
  };
}

// Only return the selected session's excerpt, never the full private list metadata.
// Keep the cursor of the page containing the requested session (not nextCursor).
export async function devinExcerpt(org, id, cursor = "") {
  if (!org || typeof id !== "string" || !sessionID.test(id))
    throw Error("Select a Devin organization and session.");
  const data = await page(org, cursor);
  const row = data.sessions.find((item) => session(item, org)?.id === id);
  if (!row)
    throw Error("Session unavailable on this page. Refresh the session list.");
  const excerpt = row._meta["cognition.ai/messageExcerpts"];
  return {
    id,
    org,
    excerpt: typeof excerpt === "string" ? excerpt.slice(0, 32000) : "",
  };
}
