// node mods/mission-control-jarvis/adaptations.test.js : ce que nos adaptations changent dans les fichiers de Mission Control.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// backend.mjs avec de faux gh et acli : deux comptes voient la même PR, le troisième échoue.
const dir = mkdtempSync(join(tmpdir(), "jarvis-"));
try {
  mkdirSync(join(dir, "mission-control"));
  const bin = (name, body) => writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const pr = { number: 7, url: "https://github.com/o/r/pull/7", title: "t", repository: { nameWithOwner: "o/r" } };
  bin("gh", `case "$*" in *"-u c"*) echo "keyring timeout" >&2; exit 1;; auth*) echo tok;; *) echo '${JSON.stringify({ data: { mine: { nodes: [pr] }, reviews: { nodes: [] } } })}';; esac`);
  bin("acli", `echo '${JSON.stringify([{ key: "AB-1", fields: { summary: "s", status: { name: "En cours", statusCategory: { key: "indeterminate" } }, issuetype: { name: "Bug" } } }])}'`);
  const gh = (account) => ({ gh: { account } });
  writeFileSync(join(dir, "mission-control/config.json"), JSON.stringify({
    connections: { j: { kind: "cli", site: "https://x/", execution: { command: "acli" } }, a: gh("a"), b: gh("b"), c: gh("c") },
    bindings: { r: { repoRoot: "/r", jira: { connectionId: "j", project: "AB" } } },
  }));
  const out = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL("backend.mjs", import.meta.url)), dir],
    { env: { ...process.env, HOME: dir, PATH: `${dir}:${process.env.PATH}` }, encoding: "utf8" }).trim().split("\n").pop());
  assert.equal(out.github.mine.length, 1);
  assert.equal(out.github.error, "c · GitHub: keyring timeout");
  const { project, type, cat, url } = out.jira.issues[0];
  assert.deepEqual([project, type, cat, url], ["AB", "Bug", "indeterminate", "https://x/browse/AB-1"]);
} finally { rmSync(dir, { recursive: true }); }

// La consigne des onglets Jira et Issues : la fonction taskText de chaque main.js.
const taskOf = (mod) => {
  const src = readFileSync(new URL(`../mission-control-${mod}/main.js`, import.meta.url), "utf8").match(/^function taskText[\s\S]*?^}/m)[0];
  const taskText = new Function("fail8", `${src}; return taskText;`)((code, message) => { throw new Error(message); });
  return (kind, body, toolKey = "claude") => taskText({ toolKey, source: { kind, key: "AB-1", title: "T", url: "https://x/1", body } });
};
const jira = taskOf("jira"), github = taskOf("github");
assert.equal(jira("jira", "Bug"), "/bugfix AB-1 https://x/1");
assert.equal(jira("jira", "Story"), "/feature AB-1 https://x/1");
assert.throws(() => jira("jira", "Epic"), /une de ses stories/);
for (const body of ["", undefined, "Une description\nsur deux lignes"]) assert.throws(() => jira("jira", body), /inconnu/);
assert.match(jira("jira", "", "codex"), /^Work on AB-1/);
assert.equal(github("github", "corps"), "/bugfix https://x/1");

// GitHub ajoute un curseur after au lien de la page suivante des issues.
const source = readFileSync(new URL("../mission-control-github/backend.mjs", import.meta.url), "utf8").match(/^function nextPage\([\s\S]*?^}/m)[0];
const nextPage = new Function("text3", "fail5", "number", "lower", "httpsUrl", `${source}; return nextPage;`)(
  () => true, (code) => { throw new Error(code); }, Number.isSafeInteger, (v) => v.toLowerCase(), (v) => new URL(v));
const issues = "https://api.github.com/repos/o/r/issues?state=open&page=";
assert.equal(nextPage(`<${issues}2&after=abc>; rel="next"`, new URL(`${issues}1`), 1), 2);
assert.throws(() => nextPage(`<${issues}2&autre=abc>; rel="next"`, new URL(`${issues}1`), 1), /INVALID_SCOPE/);

// Sessions : les transcriptions de sous-agents ne sont pas listées.
const logs = mkdtempSync(join(tmpdir(), "sessions-"));
try {
  mkdirSync(join(logs, "p/subagents"), { recursive: true });
  for (const f of ["p/a.jsonl", "p/subagents/b.jsonl"]) writeFileSync(join(logs, f), "{}\n");
  const list = `import json, runpy, sys
r = runpy.run_path(sys.argv[1])["CollectorReaders"]({}, {"provider": "claude"}, [sys.argv[2]], 50)
r.enumerate()
print(json.dumps([e["relative"] for e in r.entries]))`;
  const collector = fileURLToPath(new URL("../mission-control-sessions/collector.py", import.meta.url));
  assert.deepEqual(JSON.parse(execFileSync("python3", ["-B", "-c", list, collector, logs], { encoding: "utf8" })), ["0/p/a.jsonl"]);
} finally { rmSync(logs, { recursive: true }); }
console.log("adaptations ok");
