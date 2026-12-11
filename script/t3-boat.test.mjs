import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

test("Boat creates once, refreshes SSH on resume and rejects open inbound", (t) => {
  const home = mkdtempSync(tmpdir() + "/boat-");
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(home + "/.ascii/bin", { recursive: true });
  const mock = (name, cmd) =>
    writeFileSync(home + "/.ascii/bin/" + name, "#!/bin/sh\nset -eu\n" + cmd, {
      mode: 0o700,
    });
  mock("ssh", "echo connected");
  mock(
    "boat",
    `shift 2
echo "$1" >> "$HOME/log"
case "$1" in
new) echo "$@" > "$HOME/args"; echo idle > "$HOME/state"; echo '{"id":"bx_test"}';;
info) echo '{"sandbox":{"id":"bx_test","labels":{"app":"t3-workspace"},"state":"'$(cat "$HOME/state")'","network":{"inbound":"'$(cat "$HOME/net")'"},"sshEndpoint":"192.0.2.1:'$(cat "$HOME/port")'"}}';;
stop) echo stopped > "$HOME/state";;
resume) echo idle > "$HOME/state";;
exec) echo '{"success":true,"stdout":"ssh-ed25519 AAAA"}';;
*) exit 1;;
esac`,
  );
  const run = (action, code = 0) => {
    const r = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("../boat/boat.mjs", import.meta.url)), action],
      { env: { HOME: home, PATH: "/usr/bin:/bin" }, encoding: "utf8" },
    );
    assert.equal(r.status, code, r.stderr);
  };
  const read = (name) => readFileSync(home + "/" + name, "utf8");
  writeFileSync(home + "/net", "boat-only");
  writeFileSync(home + "/port", "2222");
  run("up");
  assert.match(
    read("args"),
    /--ttl 1800 --no-env .*--inbound boat-only --allow-from me/,
  );
  run("stop");
  writeFileSync(home + "/port", "3333");
  run("up");
  assert.match(read(".ssh/t3-boat/config"), /Port 3333/);
  assert.match(read(".ssh/t3-boat/config"), /StrictHostKeyChecking yes/);
  assert.equal(read(".ssh/config").match(/Include/g).length, 1);
  assert.equal(read("log").match(/new/g).length, 1);
  assert.match(read("log"), /resume/);
  writeFileSync(home + "/net", "open");
  run("up", 1);
});

test("run serializes cold starts, streams commands and reuses private SSH", async (t) => {
  const home = mkdtempSync(tmpdir() + "/boat-run-");
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(home + "/.ascii/bin", { recursive: true });
  mkdirSync(home + "/workspace");
  const mock = (name, body) =>
    writeFileSync(home + "/.ascii/bin/" + name, "#!/bin/sh\nset -eu\n" + body, {
      mode: 0o700,
    });
  mock(
    "boat",
    `shift 2
echo "$@" >> "$HOME/log"
case "$1" in
new) sleep 0.4; echo idle > "$HOME/state"; echo '{"id":"bx_test"}';;
info) echo '{"sandbox":{"id":"bx_test","labels":{"app":"t3-workspace"},"state":"'$(cat "$HOME/state")'","ttlSeconds":'$(cat "$HOME/ttl")',"network":{"inbound":"'$(cat "$HOME/net")'"},"sshEndpoint":"192.0.2.1:'$(cat "$HOME/port")'"}}';;
resume) echo idle > "$HOME/state";;
exec) echo '{"success":true,"stdout":"ssh-ed25519 AAAA"}';;
*) exit 1;;
esac`,
  );
  mock(
    "ssh",
    `test "$#" = 5
test "$1" = -T && test "$2" = -F && test "$3" = "$HOME/.ssh/t3-boat/config" && test "$4" = t3-boat
echo invoked >> "$HOME/ssh-log"
exec sh -c "$5"`,
  );
  const env = { HOME: home, PATH: "/usr/bin:/bin" };
  const script = fileURLToPath(new URL("../boat/boat.mjs", import.meta.url));
  const cmd = (...args) =>
    spawnSync(process.execPath, [script, "run", ...args], {
      env,
      encoding: "utf8",
      timeout: 10000,
    });
  const read = (name) => readFileSync(home + "/" + name, "utf8");
  const put = (name, value) => writeFileSync(home + "/" + name, value);
  put("net", "boat-only");
  put("port", "2222");
  put("ttl", "1800");
  assert.equal(cmd().status, 1);
  assert.equal(cmd("echo", "wrong").status, 1);
  const cold = (command) =>
    promisify(execFile)(process.execPath, [script, "run", command], {
      env,
      timeout: 15000,
    });
  const [a, b] = await Promise.all([cold("echo hello"), cold("echo world")]);
  assert.equal(a.stdout, "hello\n");
  assert.equal(b.stdout, "world\n");
  assert.equal(read("log").match(/^new /gm).length, 1);
  assert.equal(read("log").match(/^exec /gm).length, 1);
  const warm = cmd(
    "printf '%s' 'literal $HOME' > marker; cat marker; echo warning >&2; exit 37",
  );
  assert.equal(warm.stdout, "literal $HOME");
  assert.equal(warm.stderr, "warning\n");
  assert.equal(warm.status, 37);
  assert.equal(read("workspace/marker"), "literal $HOME");
  assert.equal(read("log").match(/^exec /gm).length, 1);
  put("state", "stopped");
  put("port", "9999");
  assert.equal(cmd("cat marker").stdout, "literal $HOME");
  assert.match(read("log"), /^resume bx_test --no-env --ttl 1800$/m);
  assert.match(read(".ssh/t3-boat/config"), /Port 9999/);
  assert.equal(read("log").match(/^exec /gm).length, 2);
  put("ttl", "1801");
  assert.equal(cmd("echo no").status, 1);
  put("ttl", "1800");
  put("net", "open");
  assert.equal(cmd("echo no").status, 1);
  assert.equal(read("ssh-log").trim().split("\n").length, 4);
});
