import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { devinList, devinExcerpt } from "../boat/devin.mjs";

test("the cloud browser only initializes and lists, scopes pages and hides private metadata", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "devin-fixture-"));
  const previous = process.env.PATH;
  t.after(() => {
    process.env.PATH = previous;
    rmSync(dir, { recursive: true, force: true });
  });
  const cli = join(dir, "devin");
  writeFileSync(
    cli,
    `#!${process.execPath}
const assert = require("node:assert/strict")
const readline = require("node:readline")
assert.deepEqual(process.argv.slice(2),["acp","--cloud"])
const stream = readline.createInterface({input:process.stdin})
let n=0
stream.on("line",line=>{
  const {method,id,params}=JSON.parse(line)
  const send=(result)=>console.log(JSON.stringify({jsonrpc:"2.0",id,result}))
  assert.equal(id,++n)
  if (id===1){
    assert.equal(method,"initialize")
    assert.equal(params.protocolVersion,2)
    console.log(JSON.stringify({method:"notification"}))
    return send({protocolVersion:2})
  }
  assert.equal(id,2)
  assert.equal(method,"session/list")
  assert.equal(params._meta["cognition.ai/archivedStatus"],"ALL")
  const orgs=params._meta["cognition.ai/orgIds"]
  if (orgs) assert.deepEqual(orgs,["org-a"])
  if (params.cursor==="error") return console.log(JSON.stringify({id,error:{message:"PRIVATE"}}))
  if (params.cursor==="end") return send({sessions:[]})
  const rows=["a","b"].map(name=>({sessionId:"devin-"+name,title:name==="b"?" ":"Example",
    updatedAt:"2026-02-01T00:00:00Z",
    _meta:{"cognition.ai/orgId":"org-"+name,"cognition.ai/sessionRepos":[{name:"repo"},null],
      "cognition.ai/statusEnum":"WORKING",
      "cognition.ai/url":name==="a"?"https://app.devin.ai/sessions/a":"https://evil.invalid/sessions/b",
      "cognition.ai/messageExcerpts":"PRIVATE-"+name
    }}))
  send({sessions:rows,nextCursor:"end"})
})
`,
    { mode: 0o700 },
  );
  process.env.PATH = dir;
  const result = await devinList();
  assert.deepEqual(result.orgs, ["org-a", "org-b"]);
  assert.equal(result.sessions[1].link, null);
  assert.equal(result.sessions[1].title, "Untitled session");
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
  const scoped = await devinList("org-a");
  assert.deepEqual(scoped.sessions, [
    {
      id: "devin-a",
      org: "org-a",
      title: "Example",
      status: "WORKING",
      repos: ["repo"],
      updatedAt: "2026-02-01T00:00:00Z",
      link: "https://app.devin.ai/sessions/a",
    },
  ]);
  assert.deepEqual(await devinList("org-a", scoped.nextCursor), {
    orgs: [],
    sessions: [],
    nextCursor: null,
  });
  assert.deepEqual(await devinExcerpt("org-a", "devin-a"), {
    id: "devin-a",
    org: "org-a",
    excerpt: "PRIVATE-a",
  });
  await assert.rejects(devinExcerpt("org-a", "devin-b"), /unavailable/);
  await assert.rejects(
    devinList("org-a", "error"),
    (error) => !error.message.includes("PRIVATE"),
  );
});

test("invalid IDs and cursor fail before launching a CLI", async () => {
  await assert.rejects(devinList("wrong"), /organization/);
  await assert.rejects(devinList("org-a", "x".repeat(4097)), /cursor/);
  await assert.rejects(devinExcerpt("", "devin-a"), /organization/);
  await assert.rejects(devinExcerpt("org-a", "devin-a/../b"), /session/);
});
