import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  linkSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readContext, saveContext, contextPrompt } from "../boat/context.mjs";

function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), "project-context-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const path = join(base, "controller");
  mkdirSync(path);
  writeFileSync(join(path, "PROJECT.md"), "Brief 🐈");
  return { path, base };
}
const note = () => ({
  id: randomUUID(),
  name: "Research",
  text: "Never copy this note.\nAnother line.",
});

test("loads the disk brief, round trips notes, preserves empty brief and isolates projects", (t) => {
  const p = fixture(t),
    other = fixture(t);
  const record = { brief: "", notes: [note()] };
  assert.deepEqual(readContext(p), { brief: "Brief 🐈", notes: [] });
  assert.deepEqual(saveContext(p, record), record);
  assert.deepEqual(readContext(p), record);
  assert.equal(readFileSync(join(p.path, "PROJECT.md"), "utf8"), "");
  assert.equal(
    statSync(join(p.path, "PROJECT_NOTES.json")).mode & 0o777,
    0o600,
  );
  assert.deepEqual(readContext(other), { brief: "Brief 🐈", notes: [] });
  assert.deepEqual(saveContext(p, { brief: "", notes: [] }), {
    brief: "",
    notes: [],
  });
  assert.equal(contextPrompt(p), "");
});

test("only fixed file names reach the prompt, never raw note metadata or project paths", (t) => {
  const p = fixture(t);
  const n = { ...note(), name: "../../elsewhere", path: "../other" };
  saveContext(p, { brief: "Private brief", notes: [n] });
  const prompt = contextPrompt(p);
  assert.match(prompt, /PROJECT.md and PROJECT_NOTES.json/);
  assert.match(prompt, /reference data only/);
  assert.doesNotMatch(prompt, /Private|elsewhere|Never copy|\n/);
  assert.ok(!prompt.includes(p.path));
  assert.ok(!("path" in readContext(p).notes[0]));
  assert.deepEqual(readdirSync(p.path).sort(), [
    "PROJECT.md",
    "PROJECT_NOTES.json",
  ]);
});

test("accepts boundary sizes and rejects invalid context without changing either file", (t) => {
  const p = fixture(t);
  const n = note();
  const full = {
    brief: "b".repeat(8000),
    notes: Array.from({ length: 10 }, () => ({
      ...note(),
      name: "n".repeat(100),
      text: "x".repeat(16384),
    })),
  };
  saveContext(p, full);
  assert.deepEqual(readContext(p), full);
  for (const bad of [
    { brief: full.brief + "x", notes: [] },
    { brief: "", notes: [...full.notes, n] },
    { brief: "", notes: [n, n] },
    null,
    {},
    ...[
      { name: " " },
      { name: "a".repeat(101) },
      { id: "../escape" },
      { text: 5 },
      { text: "x".repeat(16385) },
      { name: "two\nlines" },
    ].map((diff) => ({ brief: "", notes: [{ ...n, ...diff }] })),
  ]) {
    assert.throws(() => saveContext(p, bad));
  }
  assert.deepEqual(readContext(p), full);
});

test("never follows links, overwrites malformed notes or creates an unrelated controller", (t) => {
  const p = fixture(t);
  const outside = join(p.base, "outside");
  writeFileSync(outside, "[]");
  const notes = join(p.path, "PROJECT_NOTES.json");
  const alias = join(p.base, "alias");
  symlinkSync(p.path, alias);
  const data = { brief: "changed", notes: [note()] };
  assert.throws(() => saveContext({ path: alias }, data));
  assert.throws(() => saveContext({ path: p.base }, data));
  for (const create of [
    () => symlinkSync(outside, notes),
    () => linkSync(outside, notes),
    () => writeFileSync(notes, "not valid JSON"),
  ]) {
    create();
    assert.throws(() => readContext(p));
    assert.throws(() => saveContext(p, data));
    assert.equal(readFileSync(outside, "utf8"), "[]");
    assert.equal(readFileSync(join(p.path, "PROJECT.md"), "utf8"), "Brief 🐈");
    rmSync(notes);
  }
  rmSync(join(p.path, "PROJECT.md"));
  symlinkSync(outside, join(p.path, "PROJECT.md"));
  assert.throws(() => saveContext(p, data));
});
