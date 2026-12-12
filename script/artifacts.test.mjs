import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  linkSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  handleArtifacts,
  boatReadCommand,
  decodeBoatBytes,
} from "../boat/artifacts.mjs";

function home(t) {
  const path = mkdtempSync(join(tmpdir(), "artifact-fixture-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
async function setup(t) {
  const projects = [
    { id: randomUUID(), path: home(t) },
    { id: randomUUID(), path: home(t) },
  ];
  const server = createServer((req, res) =>
    handleArtifacts(req, res, new URL(req.url, "http://localhost"), projects),
  );
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const endpoint = origin + "/api/artifacts?project=" + projects[0].id;
  const headers = { "x-projects": "1", origin };
  const post = (name, body) =>
    fetch(endpoint + "&name=" + encodeURIComponent(name), {
      method: "POST",
      headers,
      body,
    });
  const json = (data) =>
    fetch(endpoint, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  return { projects, origin, endpoint, headers, post, json };
}

test("local video playback supports HEAD, prefix, suffix and unsatisfiable ranges", async (t) => {
  const { projects, origin, endpoint, headers, post } = await setup(t);
  const video = Buffer.from("0000ftyp0123456789");
  const upload = await post("Clip.mp4", video);
  assert.equal(upload.status, 200);
  const { artifact } = await upload.json();
  assert.equal(artifact.type, "video");
  const list = await (await fetch(endpoint, { headers })).json();
  assert.deepEqual(list.artifacts, [artifact]);
  const url = origin + artifact.url;
  const head = await fetch(url, { method: "HEAD" });
  assert.equal(head.headers.get("content-length"), String(video.length));
  assert.equal(head.headers.get("accept-ranges"), "bytes");
  assert.equal(head.headers.get("content-type"), "video/mp4");
  for (const [range, start, end] of [
    ["0-1", 0, 1],
    ["-3", 15, 17],
    ["8-", 8, 17],
    ["5-100", 5, 17],
  ]) {
    const part = await fetch(url, { headers: { range: "bytes=" + range } });
    assert.equal(part.status, 206);
    assert.equal(
      part.headers.get("content-range"),
      "bytes " + start + "-" + end + "/" + video.length,
    );
    assert.deepEqual(
      Buffer.from(await part.arrayBuffer()),
      video.subarray(start, end + 1),
    );
  }
  for (const range of ["-", "24-", "3-2", "0-1,3-4", "-0"]) {
    const result = await fetch(url, { headers: { range: "bytes=" + range } });
    assert.equal(result.status, 416);
    assert.equal(result.headers.get("content-range"), "bytes */18");
  }
  assert.equal(
    (await fetch(url.replace(projects[0].id, projects[1].id))).status,
    403,
  );
  assert.equal((await fetch(url.split("&token=")[0])).status, 403);
});

test("HTML has opaque origin and locked network policy, cloud links stay external", async (t) => {
  const { post, json, origin } = await setup(t);
  const html = "<canvas></canvas><script>console.log('demo')</script>";
  const { artifact } = await (await post("Example.HTML", html)).json();
  assert.equal(artifact.type, "canvas");
  const page = await fetch(origin + artifact.url);
  const policy = page.headers.get("content-security-policy");
  assert.match(policy, /sandbox allow-scripts;/);
  assert.match(policy, /connect-src 'none'/);
  assert.doesNotMatch(policy, /allow-same-origin/);
  assert.equal(await page.text(), html);
  const link = await json({
    name: "Demo",
    url: "https://example.invalid/demo",
  });
  const entry = (await link.json()).artifact;
  assert.equal(entry.source, "cloud");
  assert.equal(entry.type, "link");
  assert.equal(entry.url, "https://example.invalid/demo");
  for (const url of [
    "javascript:alert(1)",
    "http://localhost",
    "https://user:password@example.invalid/",
  ])
    assert.equal((await json({ name: "Invalid", url })).status, 400);
});

test("unknown, oversized or unauthorized uploads never publish an artifact or wake a VM", async (t) => {
  const { projects, endpoint, post, json } = await setup(t);
  assert.equal((await fetch(endpoint)).status, 403);
  assert.equal(
    (
      await fetch(endpoint, {
        method: "POST",
        headers: { "x-projects": "1", origin: "https://example.invalid" },
      })
    ).status,
    403,
  );
  assert.equal((await post("../test.mp4", "0000ftyp")).status, 400);
  assert.equal((await post("test.mp4", "not video")).status, 415);
  assert.equal((await post("test.js", "x")).status, 415);
  assert.equal(
    (await post("test.html", "x".repeat(2 * 1024 * 1024 + 1))).status,
    413,
  );
  assert.equal((await json({ boatPath: "movie.mp4" })).status, 400);
  assert.equal(
    (await json({ boatPath: "../files.html", wake: true })).status,
    400,
  );
  assert.equal(
    (await json({ boatPath: "files.html", wake: true, thread: "../evil" }))
      .status,
    403,
  );
  assert.deepEqual(
    readdirSync(join(projects[0].path, ".cloudcloud-artifacts")),
    [],
  );
});

test("Boat reader rejects traversal, credential names, symlinks, hard links and sibling projects offline", (t) => {
  const root = home(t),
    project = randomUUID();
  const path = join(root, "workspace/projects", project);
  mkdirSync(path, { recursive: true });
  const text = "<canvas>hello</canvas>";
  writeFileSync(join(path, "good sample.html"), text);
  writeFileSync(join(root, "private.html"), text);
  symlinkSync(root, join(path, "linked"));
  symlinkSync(join(root, "private.html"), join(path, "bad.html"));
  linkSync(join(root, "private.html"), join(path, "hard.html"));
  for (const bad of [
    "../escape.html",
    "/absolute.html",
    "file; ls.html",
    ".env.html",
    "secrets.html",
    "foo.txt",
  ]) {
    assert.throws(() => boatReadCommand(project, bad));
  }
  assert.throws(() => boatReadCommand("boat", "projects/example.html"));
  const run = (name) =>
    spawnSync("/bin/sh", ["-c", boatReadCommand(project, name)], {
      env: { HOME: root, PATH: "/usr/bin:/bin" },
      encoding: "utf8",
    });
  const sample = run("good sample.html");
  assert.equal(sample.status, 0, sample.stderr);
  assert.equal(sample.stdout, text);
  for (const bad of ["linked/private.html", "bad.html", "hard.html"])
    assert.notEqual(run(bad).status, 0);
});

test("artifact directory symlinks are rejected", async (t) => {
  const { projects, post } = await setup(t);
  symlinkSync(
    projects[1].path,
    join(projects[0].path, ".cloudcloud-artifacts"),
  );
  assert.equal((await post("a.html", "<html>")).status, 400);
  assert.deepEqual(readdirSync(projects[1].path), []);
});

test("thread video survives UTF-8 transport and arbitrary chunk boundaries", async (t) => {
  const root = home(t),
    project = randomUUID();
  const path = join(root, "workspace");
  mkdirSync(path);
  const binary = Buffer.alloc(150080);
  for (let i = 0; i < binary.length; i++) binary[i] = i % 256;
  writeFileSync(join(path, "movie.mp4"), binary);
  const result = spawnSync(
    "/bin/sh",
    ["-c", boatReadCommand(project, "movie.mp4", true)],
    { env: { HOME: root, PATH: "/usr/bin:/bin" } },
  );
  assert.equal(result.status, 0);
  async function unpack(input) {
    const out = [];
    function* chunks() {
      for (let i = 0; i < input.length; i += 3031)
        yield input.subarray(i, i + 3031);
    }
    for await (const bytes of decodeBoatBytes(chunks())) out.push(bytes);
    return Buffer.concat(out);
  }
  assert.deepEqual(await unpack(result.stdout), binary);
  await assert.rejects(unpack(result.stdout.subarray(0, -1)));
  result.stdout[0] = 66;
  await assert.rejects(unpack(result.stdout), /checksum/);
});
