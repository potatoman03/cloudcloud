import { spawn } from "node:child_process";
import { homedir } from "node:os";
import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import {
  constants,
  lstatSync,
  mkdirSync,
  realpathSync,
  readdirSync,
} from "node:fs";
import { open, rename, unlink, writeFile } from "node:fs/promises";
import { extname, isAbsolute, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";

const key = randomBytes(32);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const formats = new Map([
  [".mp4", "video/mp4"],
  [".m4v", "video/mp4"],
  [".mov", "video/quicktime"],
  [".webm", "video/webm"],
  [".html", "text/html; charset=utf-8"],
  [".htm", "text/html; charset=utf-8"],
]);
const maximum = {
  video: 256 * 1024 * 1024,
  canvas: 2 * 1024 * 1024,
  link: 16384,
};
const sandbox =
  "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'";

class Invalid extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function check(ok, status = 400, message = "Invalid artifact request.") {
  if (!ok) throw new Invalid(status, message);
}

// Project folders come exclusively from the controller's trusted registry. No user
// filename or external URL is ever used as a filesystem path.
function folder(p, create) {
  check(typeof p?.path === "string" && isAbsolute(p.path), 404);
  const root = resolve(p.path);
  const real = realpathSync.native(root);
  check(
    root !== "/" &&
      (real === root ||
        (process.platform === "darwin" &&
          /^\/(var|tmp)\//.test(root) &&
          real === "/private" + root)),
  );
  const info = lstatSync(root);
  check(info.isDirectory() && info.uid === process.getuid());
  const dir = join(real, ".cloudcloud-artifacts");
  if (create) {
    try {
      mkdirSync(dir, { mode: 0o700 });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
  }
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (!stat && !create) return null;
  check(
    stat?.isDirectory() &&
      stat.uid === process.getuid() &&
      !(stat.mode & 0o077),
  );
  return dir;
}

async function file(path, limit) {
  const f = await open(
    path,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = await f.stat();
    check(
      stat.isFile() &&
        stat.nlink === 1 &&
        stat.uid === process.getuid() &&
        stat.size > 0 &&
        stat.size <= limit,
    );
    return f;
  } catch (error) {
    await f.close();
    throw error;
  }
}

function validateName(name) {
  check(
    typeof name === "string" &&
      name.trim().length > 0 &&
      name.length <= 180 &&
      !/[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name),
    400,
    "Choose a name of 1–180 characters without path separators.",
  );
  return name.trim();
}
function external(value) {
  check(
    typeof value === "string" && value.length <= 4096 && URL.canParse(value),
    400,
    "Enter an HTTPS link.",
  );
  const url = new URL(value);
  check(
    url.protocol === "https:" && !url.username && !url.password,
    400,
    "Only HTTPS links without embedded credentials are supported.",
  );
  return url.href;
}
function format(name) {
  const mime = formats.get(extname(name).toLowerCase());
  check(mime, 415, "Choose an MP4, MOV, M4V, WebM or HTML file.");
  return { mime, type: mime.startsWith("video/") ? "video" : "canvas" };
}

// A video element or sandboxed iframe cannot set custom request headers. Bind its
// opaque capability to this process, this project and one immutable file ID.
function token(project, id) {
  return createHmac("sha256", key)
    .update(JSON.stringify([project, id]))
    .digest("hex");
}
function localURL(project, id) {
  return (
    "/api/artifacts/file?" +
    new URLSearchParams({ project, id, token: token(project, id) })
  );
}

async function metadata(dir, project, id) {
  check(uuid.test(id), 404);
  const f = await file(join(dir, id + ".json"), 32768);
  try {
    const data = JSON.parse(await f.readFile("utf8"));
    const name = validateName(data.name);
    const updatedAt = new Date(data.updatedAt).toISOString();
    if (data.type === "link")
      return {
        id,
        name,
        type: "link",
        size: null,
        source: "cloud",
        url: external(data.url),
        updatedAt,
      };
    const { type } = format(name);
    check(
      type === data.type &&
        Number.isSafeInteger(data.size) &&
        data.size > 0 &&
        data.size <= maximum[type],
    );
    return {
      id,
      name,
      type,
      size: data.size,
      source: data.source === "boat" ? "boat" : "local",
      url: localURL(project, id),
      updatedAt,
    };
  } finally {
    await f.close();
  }
}

async function receive(req, limit, sink) {
  const declared = req.headers["content-length"];
  const validateLength = (bytes) =>
    check(bytes <= limit, 413, "File exceeds the upload limit.");
  if (declared) validateLength(Number(declared));
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    validateLength(size);
    await sink(chunk);
  }
  check(
    size > 0 && (!declared || size === Number(declared)),
    400,
    "Empty or incomplete file.",
  );
  return size;
}

async function validateUpload(handle, type, mime, size) {
  const bytes = Buffer.alloc(type === "canvas" ? size : Math.min(size, 32));
  const read = await handle.read(bytes, 0, bytes.length, 0);
  check(read.bytesRead === bytes.length);
  if (type === "canvas") {
    let html;
    try {
      html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {}
    check(
      html && !html.includes("\0") && /<[a-z!]/i.test(html),
      415,
      "Choose a UTF-8 HTML document.",
    );
    check(
      !/-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{24,}|AKIA[A-Z0-9]{16}/.test(
        html,
      ),
      400,
      "Remove embedded credentials before importing HTML.",
    );
  } else {
    const signature =
      mime === "video/webm"
        ? bytes.subarray(0, 4).toString("hex") === "1a45dfa3"
        : ["ftyp", "moov", "mdat", "wide"].includes(
            bytes.toString("ascii", 4, 8),
          );
    check(signature, 415, "The video header does not match the file type.");
  }
}

// Neither the local shell nor the remote shell sees the submitted path as code.
// Open one component at a time, rejecting links even in the project prefix.
export function boatReadCommand(project, relative, dedicated = false) {
  check(project === "boat" || uuid.test(project), 400, "Unknown Boat project.");
  check(typeof relative === "string" && relative.length <= 768);
  const parts = relative.split("/");
  check(
    parts.every(
      (part) =>
        /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,179}$/u.test(part) &&
        !/(?:secret|credential|password|token|private[_-]?key|id_rsa|id_ed25519)/i.test(
          part,
        ),
    ),
    400,
    "Use a relative file path without hidden folders, credentials or special characters.",
  );
  const { type } = format(parts.at(-1));
  if (project === "boat" && !dedicated)
    check(parts[0] !== "projects", 403, "Open the owning project first.");
  const prefix = dedicated || project === "boat" ? [] : ["projects", project];
  const encoded = Buffer.from(
    JSON.stringify(["workspace", ...prefix, ...parts]),
  ).toString("base64");
  return `/usr/bin/python3 -I -S -c 'import os, stat, json, base64, sys, hashlib
parts = json.loads(base64.b64decode("${encoded}"))
flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
fd = os.open(os.path.expanduser("~"), flags | os.O_DIRECTORY)
for part in parts[:-1]:
    child = os.open(part, flags | os.O_DIRECTORY, dir_fd=fd)
    os.close(fd)
    fd = child
f = os.open(parts[-1], flags, dir_fd=fd)
s = os.fstat(f)
if not stat.S_ISREG(s.st_mode) or s.st_uid != os.getuid() or s.st_nlink != 1 or not 0 < s.st_size <= ${maximum[type]}:
    sys.exit(1)
left = s.st_size
digest = hashlib.sha256()
while left:
    data = os.read(f, min(left, 65536))
    if not data: sys.exit(1)
    left -= len(data)
    ${
      dedicated
        ? `digest.update(data)
    print(base64.b64encode(data).decode())
print("sha256:" + digest.hexdigest())`
        : "sys.stdout.buffer.write(data)"
    }
'`;
}

// The dedicated CLI relays UTF-8 JSONL. Decode independently framed records
// across arbitrary pipe boundaries and reject truncated or corrupt transfers.
export async function* decodeBoatBytes(chunks) {
  let buffer = "",
    verified = false;
  const digest = createHash("sha256");
  for await (const chunk of chunks) {
    buffer += chunk.toString("latin1");
    let i;
    while ((i = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, i).trimEnd();
      buffer = buffer.slice(i + 1);
      check(!verified && line.length <= 88000);
      if (line.startsWith("sha256:")) {
        check(
          line.slice(7) === digest.digest("hex"),
          400,
          "Boat output checksum mismatch.",
        );
        verified = true;
      } else {
        const bytes = Buffer.from(line, "base64");
        check(bytes.length > 0 && bytes.toString("base64") === line);
        digest.update(bytes);
        yield bytes;
      }
    }
    check(buffer.length <= 88000);
  }
  check(
    verified && !buffer,
    400,
    "Incomplete Boat import. Verify the workspace and file.",
  );
}

async function verifyThread(p, thread) {
  check(
    typeof thread === "string" && /^[a-zA-Z0-9:%_-]{1,512}$/.test(thread),
    403,
  );
  const scope = await file(join(p.path, ".scope"), 128);
  try {
    check(
      (await scope.readFile("utf8")).trim() ===
        (p.id === "boat" ? "root" : p.id),
      403,
    );
  } finally {
    await scope.close();
  }
  if (thread === p.mainId) return;
  const f = await file(
    join(homedir(), ".cloudcloud", "projects", p.id + ".children"),
    1024 * 1024,
  );
  try {
    const children = JSON.parse(await f.readFile("utf8"));
    check(
      Array.isArray(children) && children.includes(thread),
      403,
      "Thread unavailable in this project.",
    );
  } finally {
    await f.close();
  }
}

async function importBoat(p, payload, handle, type) {
  check(
    payload.wake === true,
    400,
    "Explicitly allow Boat to start before importing.",
  );
  const command = boatReadCommand(
    p.id,
    payload.boatPath,
    Boolean(payload.thread),
  );
  let vmFile = join(homedir(), ".ssh", "t3-boat", "id");
  const env = {
    CLOUDCLOUD_EXISTING_ONLY: "1",
    HOME: homedir(),
    PATH: "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin",
  };
  if (payload.thread) {
    await verifyThread(p, payload.thread);
    env.T3CODE_THREAD_ID = payload.thread;
    const { lane } = await import("./sandbox.mjs");
    vmFile = join(
      homedir(),
      ".cloudcloud",
      "machines",
      lane(p.id === "boat" ? "root" : p.id, payload.thread),
    );
  }
  // Never allocate an empty VM as a side effect of reading a file.
  const vm = await file(vmFile, 128).catch(() => null);
  check(vm, 404, "No existing Boat workspace found for this selection.");
  try {
    check(/^bx_[a-zA-Z0-9_-]+$/.test((await vm.readFile("utf8")).trim()), 403);
  } finally {
    await vm.close();
  }
  const args = payload.thread
    ? [join(import.meta.dirname, "sandbox.mjs"), command]
    : [join(import.meta.dirname, "boat.mjs"), "run", command];
  const child = spawn(process.execPath, args, {
    cwd: p.path,
    env,
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 300000,
  });
  const finished = new Promise((resolve) => {
    child.once("error", () => resolve(false));
    child.once("close", (code) => resolve(code === 0));
  });
  let size = 0;
  try {
    const stream = payload.thread
      ? decodeBoatBytes(child.stdout)
      : child.stdout;
    for await (const bytes of stream) {
      size += bytes.length;
      check(
        size <= maximum[type],
        413,
        "Boat artifact exceeds the import limit.",
      );
      await handle.writeFile(bytes);
    }
    check(
      (await finished) && size > 0,
      400,
      "Boat import failed. Check the workspace, file path and file size.",
    );
    return size;
  } finally {
    if (child.exitCode === null) child.kill();
  }
}

async function add(req, url, p, dir) {
  const id = randomUUID(),
    path = join(dir, id + ".bin"),
    tmp = join(dir, id + ".tmp");
  let created = false,
    pending = false;
  try {
    let data, payload;
    if (req.headers["content-type"]?.split(";")[0] === "application/json") {
      const parts = [];
      await receive(req, maximum.link, (chunk) => parts.push(chunk));
      try {
        payload = JSON.parse(Buffer.concat(parts).toString());
      } catch {
        throw new Invalid(400, "Invalid link request.");
      }
      check(payload && typeof payload === "object");
      if (!Object.hasOwn(payload, "boatPath"))
        data = {
          name: validateName(payload.name),
          type: "link",
          url: external(payload.url),
        };
      else check(typeof payload.boatPath === "string");
    }
    if (!data) {
      const name = validateName(
        payload
          ? payload.boatPath.split("/").at(-1)
          : url.searchParams.get("name"),
      );
      const { type, mime } = format(name);
      const handle = await open(path, "wx+", 0o600);
      created = true;
      try {
        const size = payload
          ? await importBoat(p, payload, handle, type)
          : await receive(req, maximum[type], (chunk) =>
              handle.writeFile(chunk),
            );
        await validateUpload(handle, type, mime, size);
        data = { name, type, size, source: payload ? "boat" : "local" };
      } finally {
        await handle.close();
      }
    }
    data.updatedAt = new Date().toISOString();
    await writeFile(tmp, JSON.stringify(data), { flag: "wx", mode: 0o600 });
    pending = true;
    await rename(tmp, join(dir, id + ".json"));
    pending = false;
    created = false;
    return metadata(dir, p.id, id);
  } finally {
    if (created) await unlink(path).catch(() => {});
    if (pending) await unlink(tmp).catch(() => {});
  }
}

function range(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end && end < size ? { start, end } : null;
}

async function serve(req, res, url, p) {
  check(["GET", "HEAD"].includes(req.method), 405);
  const id = url.searchParams.get("id"),
    supplied = url.searchParams.get("token") || "";
  check(
    uuid.test(id) &&
      /^[a-f0-9]{64}$/.test(supplied) &&
      timingSafeEqual(Buffer.from(supplied), Buffer.from(token(p.id, id))),
    403,
  );
  const dir = folder(p, false);
  check(dir, 404);
  const item = await metadata(dir, p.id, id);
  check(item.type !== "link", 404);
  const handle = await file(join(dir, id + ".bin"), maximum[item.type]);
  try {
    const { size } = await handle.stat();
    check(size === item.size, 404);
    const video = item.type === "video";
    res.setHeader("Content-Security-Policy", sandbox);
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Content-Type", format(item.name).mime);
    if (video) res.setHeader("Accept-Ranges", "bytes");
    let start = 0,
      end = size - 1;
    if (video && req.headers.range) {
      const slice = range(req.headers.range, size);
      if (!slice) {
        res.writeHead(416, {
          "Content-Range": "bytes */" + size,
          "Content-Length": 0,
        });
        return res.end();
      }
      ({ start, end } = slice);
      res.statusCode = 206;
      res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
    }
    res.setHeader("Content-Length", end - start + 1);
    if (req.method === "HEAD") return res.end();
    await pipeline(
      handle.createReadStream({ start, end, autoClose: false }),
      res,
    );
  } finally {
    await handle.close();
  }
}

export async function handleArtifacts(req, res, url, projects) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    const p = projects.find((p) => p.id === url.searchParams.get("project"));
    check(p, 404, "Unknown project.");
    if (url.pathname === "/api/artifacts/file")
      return await serve(req, res, url, p);
    check(
      url.pathname === "/api/artifacts" && req.headers["x-projects"] === "1",
      403,
    );
    if (req.method === "POST") {
      check(req.headers.origin === "http://" + req.headers.host, 403);
      const dir = folder(p, true);
      const artifact = await add(req, url, p, dir);
      res.end(JSON.stringify({ artifact }));
    } else {
      check(req.method === "GET", 405);
      const dir = folder(p, false);
      const artifacts = [];
      for (const name of dir ? readdirSync(dir) : []) {
        if (!name.endsWith(".json") || !uuid.test(name.slice(0, -5))) continue;
        artifacts.push(await metadata(dir, p.id, name.slice(0, -5)));
      }
      artifacts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      res.end(JSON.stringify({ artifacts }));
    }
  } catch (error) {
    if (res.headersSent || res.destroyed) return res.destroy();
    req.resume();
    res.statusCode =
      error instanceof Invalid
        ? error.status
        : error.code === "ENOENT"
          ? 404
          : 400;
    res.end(
      JSON.stringify({
        error:
          error instanceof Invalid
            ? error.message
            : "Could not open this project artifact.",
      }),
    );
  }
}
