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

// HUD : le dépôt d'une session est celui du terminal affiché, pas le dossier figé à la création de l'espace.
{
  const src = readFileSync(new URL("main.js", import.meta.url), "utf8");
  const cut = (re) => src.match(re)?.[0] ?? "";
  const methods = ["activeSpace", "resolveSpace", "scope", "launch"].map((m) => cut(new RegExp(`^  ${m}\\([\\s\\S]*?^  }`, "m")));
  const helpers = ["folderOf", "folderOfAgent", "liveAgents"].map((f) => cut(new RegExp(`^function ${f}\\([\\s\\S]*?^}`, "m")));
  const space = (id, folder, over = {}) => ({ id, name: id, folder, machine: null, active: false, tabs: [{ id: `${id}-1`, active: false }, { id: `${id}-2`, active: true }], ...over });
  const pane = (tab, cwd, focused = false) => ({ pane: `p-${tab}`, tab, cwd, focused });
  const run = async (f, job) => {
    const launched = [], resolved = [];
    const host = { spaces: () => f.spaces, panes: () => f.panes, focused: () => f.focused ?? null, agents: () => f.agents ?? [],
      repoRoot: async (folder) => { resolved.push(folder); return f.repos[folder] ?? ""; }, notify() {}, tabError: () => null,
      launchAgent: async (_label, id) => { launched.push(id); }, exec: async (_cmd, args) => { launched.push(args[1]); } };
    const hud = new Function(...Object.keys(host), `${helpers.join("\n")}\nreturn { ${methods.join(",\n")},
      liveAgents: typeof liveAgents === "function" ? liveAgents : null };`)(...Object.values(host));
    const pending = [], cx = { notify() {}, spawn: (fn) => pending.push(fn(cx)) };
    Object.assign(hud, { roots: {}, launching: null, prefs: () => ({}), speak() {}, refresh() {}, data: { bindings: [{ root: "/claude" }, { root: "/herdr" }] } });
    hud.resolveSpace(cx);
    if (job) hud.launch(cx, { id: "1", label: "l", task: "t", spoken: "s", ...job });
    await Promise.all(pending);
    assert.equal(hud.launchError ?? null, null);
    return { bound: hud.scope().binding?.root ?? null, launched, hud, resolved };
  };
  const repos = { "/claude": "/claude", "/claude/wt": "/claude", "/herdr": "/herdr" };
  // Dossier de l'espace supprimé, ou d'un autre dépôt : celui du terminal compte, worktree compris.
  const claude = space("claude", "/supprimé"), herdr = space("herdr", "/claude", { active: true });
  const both = { spaces: [claude, herdr], repos, panes: [pane("claude-1", "/herdr"), pane("claude-2", "/claude"), pane("herdr-2", "/herdr")] };
  assert.equal((await run({ ...both, focused: { space: "claude", cwd: "/claude/wt" } })).bound, "/claude");
  assert.equal((await run({ ...both, focused: { space: "herdr", cwd: "/herdr" } })).bound, "/herdr");
  // Focus sans terminal : l'onglet affiché de l'espace. Sans terminal du tout : le dossier de l'espace.
  assert.equal((await run({ ...both, focused: { space: "claude", cwd: null } })).bound, "/claude");
  assert.equal((await run({ ...both, panes: [], focused: { space: "herdr", cwd: null } })).bound, "/claude");
  // Le terminal qui a le focus prime sur l'onglet affiché ; sinon, dans un onglet partagé, le dernier utilisé, sans les panneaux de mod.
  assert.equal((await run({ ...both, focused: { space: "claude", cwd: "/herdr" } })).bound, "/herdr");
  const split = { ...both, panes: [pane("claude-2", null), pane("claude-2", "/herdr"), pane("claude-2", "/claude", true)], focused: { space: "claude", cwd: null } };
  assert.equal((await run(split)).bound, "/claude");
  assert.equal((await run({ ...split, panes: split.panes.slice(0, 2) })).bound, "/herdr");
  // Dépôt pas encore cherché : en cours. Hors dépôt ou machine distante : non lié, et git n'est pas lancé ici pour l'autre machine.
  const away = { ...both, spaces: [claude, { ...herdr, machine: "m" }], focused: { space: "herdr", cwd: "/herdr" } };
  const none = await run({ ...both, focused: { space: "claude", cwd: "/ailleurs" } });
  assert.equal(none.hud.scope().locating, false);
  none.hud.roots = {};
  assert.equal(none.hud.scope().locating, true);
  const far = await run({ ...away, agents: [{ space: "herdr", pane: "p-herdr-2" }] }, { root: "/herdr" });
  assert.deepEqual([far.hud.scope().locating, far.resolved, far.launched], [false, ["/claude"], ["space.new"]]);
  // ▶ : l'agent va dans l'espace dont le terminal est sur le dépôt.
  const at = { ...both, focused: { space: "herdr", cwd: "/herdr" } };
  assert.deepEqual((await run(at, { root: "/claude" })).launched, ["claude"]);
  assert.deepEqual((await run(at, { root: "/herdr" })).launched, ["herdr"]);
  assert.deepEqual((await run(at, { root: "/autre" })).launched, ["space.new"]);
  // Activité : un agent compte pour le dépôt de son terminal.
  const live = await run({ ...at, agents: [{ space: "claude", pane: "p-claude-2" }, { space: "herdr", pane: "p-herdr-2" }, { space: "herdr", pane: "absent" }] });
  assert.deepEqual(live.hud.liveAgents(["/claude", "/herdr"]), { "/claude": 2, "/herdr": 1 });
  // Sous-dossier, et worktree à côté du dépôt.
  const beside = await run({ ...at, repos: { ...repos, "/claude.worktrees/x": "/claude" }, panes: [pane("a", "/claude/sub"), pane("b", "/claude.worktrees/x")], agents: [{ space: "herdr", pane: "p-a" }, { space: "herdr", pane: "p-b" }] });
  assert.deepEqual(beside.hud.liveAgents(["/claude", "/herdr"], beside.hud.roots), { "/claude": 2 });
}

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
