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
import { spawnSync } from "node:child_process";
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
