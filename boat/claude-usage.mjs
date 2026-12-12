import { execFile } from "node:child_process";
import { statSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { promisify } from "node:util";

// /usage in print mode reports local session statistics. The quota windows are
// in the interactive view only. No user prompt, keypresses or auth-file reads.
const tty = String.raw`
import os, pty, fcntl, termios, struct, signal, select, time, sys
pid, fd = pty.fork()
if pid == 0:
    fcntl.ioctl(0,termios.TIOCSWINSZ,struct.pack("HHHH",64,128,0,0))
    os.execve(sys.argv[1],["claude","--safe-mode","--tools","","--strict-mcp-config","--","/usage"],{k:os.environ[k] for k in ("USER","HOME","TERM","LANG","PATH")})
def stop(*args): raise SystemExit(1)
signal.signal(signal.SIGTERM, stop)
try:
    deadline = time.monotonic()+6
    data = bytearray()
    while time.monotonic() < deadline:
        if not select.select([fd],[],[],0.25)[0]: continue
        try: raw = os.read(fd,16384)
        except OSError: break
        if not raw: break
        data.extend(raw)
        if len(data) > 512*1024: stop()
        if b"trust this folder" in data: stop()
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()
finally:
    os.close(fd)
    try:
        os.killpg(pid,signal.SIGTERM)
        for _ in range(10):
            if os.waitpid(pid,os.WNOHANG)[0]: break
            time.sleep(0.05)
        else:
            os.killpg(pid,signal.SIGKILL)
            os.waitpid(pid,0)
    except ProcessLookupError: pass
`;

// Apply cursor updates before reading percentages. The first frame may still
// show cached figures, and progress overlays can repaint only one digit.
function screen(raw) {
  const rows = Array.from({ length: 64 }, () => Array(128).fill(" "));
  let x = 0,
    y = 0;
  for (const [token, args, op] of raw.matchAll(
    /\x1b\[([?\d;:]*)([ -~])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[\s\S]/gu,
  )) {
    const [a, b] = args?.split(";").map(Number) ?? [];
    const n = a || 1;
    if (op === "H" || op === "f") {
      y = n - 1;
      x = (b || 1) - 1;
    } else if (op === "G") x = n - 1;
    else if (op === "A") y -= n;
    else if (op === "B" || token === "\n") y += op ? n : 1;
    else if (op === "C") x += n;
    else if (op === "D") x -= n;
    else if (op === "K") rows[y].fill(" ", a === 2 ? 0 : x);
    else if (op === "J" && a === 2) rows.forEach((r) => r.fill(" "));
    else if (token === "\r") x = 0;
    else if (!op && token >= " " && x < 128) rows[y][x++] = token;
    x = Math.max(0, Math.min(x, 128));
    y = Math.max(0, Math.min(y, 63));
  }
  return rows.map((row) => row.join("").trim()).join("\n");
}

function parse(raw) {
  const text = screen(raw);
  if (
    /refreshing usage|failed to (?:fetch|load)|unable to (?:fetch|load)|usage unavailable/i.test(
      text,
    )
  )
    return null;
  const windows = [];
  for (const [, label, percent, unit] of text.matchAll(
    /^(Current (?:session|week(?: \([\w .-]+\))?))\n[^\n\d]*(\d{1,3}(?:\.\d+)?)%\s*(used|left|remaining)\b/gim,
  )) {
    if (+percent > 100) return null;
    windows.push({
      label,
      left:
        unit.toLowerCase() === "used" ? 100 - Number(percent) : Number(percent),
    });
  }
  return windows.length ? { date: new Date().toISOString(), windows } : null;
}

async function probe() {
  const home = homedir();
  const file = [
    home + "/.local/bin/claude",
    "/opt/homebrew/bin/claude",
    "/usr/local/bin/claude",
  ].find((path) => {
    const info = statSync(path, { throwIfNoEntry: false });
    return (
      info?.isFile() &&
      [0, process.getuid()].includes(info.uid) &&
      !(info.mode & 0o022) &&
      info.mode & 0o111
    );
  });
  if (!file) return null;
  const { stdout } = await promisify(execFile)(
    "/usr/bin/python3",
    ["-I", "-S", "-c", tty, file],
    {
      cwd: home,
      timeout: 8000,
      maxBuffer: 600 * 1024,
      env: {
        HOME: home,
        USER: userInfo().username,
        PATH: "/opt/homebrew/bin:/usr/bin:/bin",
        TERM: "xterm-256color",
        LANG: "en_US.UTF-8",
      },
    },
  );
  return parse(stdout);
}

let pending,
  expires = 0;
export async function claudeQuota() {
  if (!pending || Date.now() >= expires) {
    expires = Date.now() + 60000;
    pending = probe().catch(() => null);
  }
  return pending;
}
