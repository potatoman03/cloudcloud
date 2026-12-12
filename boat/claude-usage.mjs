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
    else if (op === "B") y += n;
    else if (token === "\n") {
      y++;
      x = 0;
    } else if (op === "C") x += n;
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

// Interpret the displayed clock in the CLI's own named zone. A local calendar
// date can cross UTC boundaries. Skip ambiguous or nonexistent DST clock times.
function resetTime(line, now) {
  const parts =
    /^Resets?\s+(?:(?:(\w+)\s+(\d{1,2})(?:,?\s+(\d{4}))?|(\w+)),?\s+(?:at\s+)?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:\(([^)]+)\))?$/i.exec(
      line,
    );
  if (!parts) return;
  const [, month, day, year, weekday, clock, minutes = "00", period, zone] =
    parts;
  if (+minutes > 59 || (period ? +clock < 1 || +clock > 12 : +clock > 23))
    return;
  const hour = period
    ? (+clock % 12) + (period.toLowerCase() === "pm" ? 12 : 0)
    : +clock;
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
  } catch {
    return;
  }
  // Express the zone's wall-clock fields as a UTC number for offset arithmetic.
  const localClock = (time) => {
    const { year, month, day, hour, minute } = Object.fromEntries(
      formatter.formatToParts(time).map(({ type, value }) => [type, +value]),
    );
    return Date.UTC(year, month - 1, day, hour, minute);
  };
  const localNow = localClock(now);
  const here = new Date(localNow);
  let y = here.getUTCFullYear(),
    m = here.getUTCMonth(),
    d = here.getUTCDate();
  if (month) {
    m = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ].indexOf(month.slice(0, 3).toLowerCase());
    if (m < 0 || !+day) return;
    d = +day;
    if (year) y = +year;
    else if (m < here.getUTCMonth()) y++;
    if (new Date(Date.UTC(y, m, d)).getUTCMonth() !== m) return;
  } else if (weekday) {
    const index = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(
      weekday.slice(0, 3).toLowerCase(),
    );
    if (index < 0) return;
    d += (index - here.getUTCDay() + 7) % 7;
  }
  const dayMs = 86400000;
  let target = Date.UTC(y, m, d, hour, +minutes);
  if (!month && target <= localNow) target += (weekday ? 7 : 1) * dayMs;
  if (target <= localNow || target - localNow > 7 * dayMs) return;
  const matches = new Set();
  for (const anchor of [target - dayMs, target, target + dayMs]) {
    const candidate = target - (localClock(anchor) - anchor);
    if (localClock(candidate) === target) matches.add(candidate);
  }
  if (matches.size === 1) return new Date([...matches][0]).toISOString();
}

export function parseClaudeUsage(raw, now = new Date()) {
  const text = screen(raw);
  // A separate per-model analytics request can be limited while the account
  // windows remain available. Only inspect the plan section for quota failures.
  const summary = text.split(
    /What's contributing to your usage\?|Per-model breakdown/i,
  )[0];
  if (
    /refreshing usage|stale usage/i.test(text) ||
    /failed to (?:fetch|load)|unable to (?:fetch|load)|usage unavailable|rate limited/i.test(
      summary,
    )
  )
    return null;
  const windows = [];
  const rows = summary.split("\n").filter(Boolean);
  for (let i = 0; i < rows.length; i++) {
    const label = rows[i];
    if (!/^Current (?:session|week(?: \([\w .-]+\))?)$/i.test(label)) continue;
    const bar = /^[^\d]*(\d{1,3}(?:\.\d+)?)%\s*(used|left|remaining)\b/i.exec(
      rows[i + 1] || "",
    );
    if (!bar) continue;
    const percent = Number(bar[1]);
    if (percent > 100) return null;
    const reset = resetTime(rows[i + 2] || "", now);
    windows.push({
      label,
      left: bar[2].toLowerCase() === "used" ? 100 - percent : percent,
      ...(reset ? { reset } : {}),
    });
  }
  return windows.length ? { date: now.toISOString(), windows } : null;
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
  return parseClaudeUsage(stdout);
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
