import assert from "node:assert/strict";
import { targetOf, loadPanel, latestOf, resetsPanel } from "./load.js";
import { PR_FIELDS } from "./pr.js";

const pr = (n, extra = {}) => ({ number: n, title: `t${n}`, url: `u${n}`, isDraft: false, isCrossRepository: false, author: { login: "bob" },
  additions: 1, deletions: 2, changedFiles: 3, body: "", reviews: [], statusCheckRollup: [], ...extra });
const graphql = { data: { viewer: { login: "me" }, repository: { pullRequest: { reviewThreads: { nodes: [] }, comments: { nodes: [] }, reviews: { nodes: [] } } } } };

// Fake run: answers by the command line; records the calls.
const fake = (answers = {}, origin = "git@github.com:acme/app.git") => {
  const calls = [];
  const run = async (cmd, args, opts) => {
    calls.push({ cmd, args, opts });
    const line = [cmd, ...args].join(" ");
    if (line === "git remote get-url origin") return { code: 0, stdout: origin + "\n", stderr: "" };
    const hit = Object.entries(answers).find(([k]) => line.includes(k));
    if (hit) return typeof hit[1] === "function" ? hit[1]() : hit[1];
    if (line.includes("api user")) return { code: 0, stdout: "me\n", stderr: "" };
    if (line.includes("graphql")) return { code: 0, stdout: JSON.stringify(graphql), stderr: "" };
    if (line.includes("review-requested")) return { code: 0, stdout: "[]", stderr: "" };
    if (line.includes("pr list")) return { code: 0, stdout: JSON.stringify([pr(7)]), stderr: "" };
    return { code: 1, stdout: "", stderr: "inattendu" };
  };
  return { run, calls };
};
const ok = (v) => ({ code: 0, stdout: JSON.stringify(v), stderr: "" });
const MAIN = "--json " + PR_FIELDS;
const MERGED = "--state merged";
const load = (f, o = {}) => loadPanel({ cwd: "/r", branch: "feat/x", on: "vps", run: f.run, readProfiles: async () => null, ...o });

const focused = { pane: "p1", space: "s1" };
const spaces = [{ id: "s1", machine: "vps" }];
const terminalPane = { pane: "p1", terminal: "t1", cwd: "/r", branch: "feat/x" };

// cible terminal
assert.deepEqual(targetOf(focused, [terminalPane], spaces), { space: "s1", terminal: "t1", cwd: "/r", branch: "feat/x", on: "vps", key: "t1\n/r\nfeat/x\nvps" });
// cible mod pane / sans pane
assert.equal(targetOf(focused, [{ pane: "p1", terminal: null, mod: "files" }], spaces), null);
assert.equal(targetOf({ pane: null, space: "s1" }, [terminalPane], spaces), null);
assert.equal(targetOf(null, [terminalPane], spaces), null);
// clé de cible
assert.notEqual(targetOf(focused, [{ ...terminalPane, branch: "feat/y" }], spaces).key, targetOf(focused, [terminalPane], spaces).key);

// P5 : un simple cd garde la PR affichée ; terminal, branche, machine ou space qui changent la vident
const tg = targetOf(focused, [terminalPane], spaces);
const tgOf = (over) => targetOf(focused, [{ ...terminalPane, ...over }], spaces);
assert.equal(resetsPanel(null, tg), true);
assert.equal(resetsPanel(tg, tgOf({ cwd: "/r/sub" })), false);
assert.equal(resetsPanel(tg, tgOf({ branch: "feat/y" })), true);
assert.equal(resetsPanel(tg, tgOf({ terminal: "t2" })), true);
assert.equal(resetsPanel(tg, targetOf({ pane: "p1", space: "s2" }, [terminalPane], [{ id: "s2", machine: "vps" }])), true);
assert.equal(resetsPanel(tg, targetOf(focused, [terminalPane], [{ id: "s1", machine: null }])), true);

// none
assert.deepEqual(await load(fake({}, "https://gitlab.com/a/b")), { kind: "none" });
assert.deepEqual(await load({ run: async () => ({ code: 128, stdout: "", stderr: "fatal" }) }), { kind: "none" });
// nobranch : aucun appel gh
for (const branch of [null, ""]) {
  const f = fake();
  assert.deepEqual(await load(f, { branch }), { kind: "nobranch" });
  assert.equal(f.calls.filter((c) => c.cmd !== "git").length, 0);
}
// nopr
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: ok([]) })), { kind: "nopr", branch: "feat/x", merged: null });
// error
assert.deepEqual(await load(fake({ [MAIN]: { code: 1, stdout: "", stderr: "\nHTTP 401: Bad credentials\nx" } })),
  { kind: "error", message: "HTTP 401: Bad credentials" });
// merged PR of the repo
{
  const f = fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.deepEqual(await load(f), { kind: "nopr", branch: "feat/x", merged: 12 });
  assert.deepEqual(f.calls.at(-1).args.slice(-10), ["pr", "list", "--repo", "acme/app", "--head", "feat/x", "--state", "merged", "--json", "number,isCrossRepository"]);
}
// merged PR of a fork only
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 5, isCrossRepository: true }]) })), { kind: "nopr", branch: "feat/x", merged: null });
// fork then repo merged PR
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 5, isCrossRepository: true }, { number: 12, isCrossRepository: false }]) })), { kind: "nopr", branch: "feat/x", merged: 12 });
// merged search fails
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: { code: 1, stdout: "", stderr: "boom" } })), { kind: "nopr", branch: "feat/x", merged: null });
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: { code: 0, stdout: "pas du json", stderr: "" } })), { kind: "nopr", branch: "feat/x", merged: null });
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: { ...ok([{ number: 12, isCrossRepository: false }]), code: 1 } })), { kind: "nopr", branch: "feat/x", merged: null });
// merged search rejects
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: () => { throw new Error("injoignable"); } })), { kind: "nopr", branch: "feat/x", merged: null });
// main: no merged search
{
  const f = fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.deepEqual(await load(f, { branch: "main" }), { kind: "nopr", branch: "main", merged: null });
  assert.ok(!f.calls.some((c) => c.args.includes("merged")));
}
// open PR: no merged search
{
  const f = fake({ [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.equal((await load(f)).kind, "pr");
  assert.ok(!f.calls.some((c) => c.args.includes("merged")));
}
// deux PR
const two = await load(fake({ [MAIN]: ok([pr(7), pr(8)]) }));
assert.deepEqual(two.prs.map((p) => p.number), [7, 8]);
assert.equal(two.repo, "acme/app");
// fils non récupérés
const noThreads = await load(fake({ graphql: { code: 1, stdout: "", stderr: "boom" } }));
assert.equal(noThreads.kind, "pr");
assert.equal(noThreads.prs[0].discussion, null);
// stdout non JSON avec code 0 : même repli que le code d'erreur
const junk = await load(fake({ graphql: { code: 0, stdout: "oops", stderr: "" }, "review-requested": { code: 0, stdout: "oops", stderr: "" } }));
assert.equal(junk.kind, "pr");
assert.equal(junk.prs[0].discussion, null);
assert.equal(junk.prs[0].reviewAsked, false);
// compte du profil
const profiles = '{"vidal":{"owners":["softwarevidal"],"account":"brondon-ung"}}';
const pf = fake({}, "git@github.com:softwarevidal/app.git");
await load(pf, { readProfiles: async () => profiles });
const ghCalls = pf.calls.filter((c) => c.cmd !== "git");
assert.ok(ghCalls.length >= 3);
assert.ok(ghCalls.every((c) => c.cmd === "sh" && c.args.includes("brondon-ung")));
// profils invalides : erreur affichée, aucun appel gh sous un autre compte
const bad = fake();
const badPanel = await load(bad, { readProfiles: async () => "{oops" });
assert.equal(badPanel.kind, "error");
assert.match(badPanel.message, /^~\/\.claude\/profiles\.json illisible : /);
assert.equal(bad.calls.filter((c) => c.cmd !== "git").length, 0);
// profils illisibles (droits, I/O) : erreur affichée, pas de repli sur le compte actif
const unreadable = fake();
const up = await load(unreadable, { readProfiles: async () => { throw new Error("EACCES"); } });
assert.deepEqual(up, { kind: "error", message: "~/.claude/profiles.json illisible : EACCES" });
assert.equal(unreadable.calls.filter((c) => c.cmd !== "git").length, 0);
// on transmis
const on = fake();
await load(on);
assert.ok(on.calls.every((c) => c.opts.on === "vps" && c.opts.cwd === "/r"));
// PR de fork ignorée
assert.deepEqual(await load(fake({ [MAIN]: ok([pr(7, { isCrossRepository: true })]), [MERGED]: ok([]) })), { kind: "nopr", branch: "feat/x", merged: null });
const mixed = await load(fake({ [MAIN]: ok([pr(7, { isCrossRepository: true }), pr(8)]) }));
assert.deepEqual(mixed.prs.map((p) => p.number), [8]);
// run rejette
assert.deepEqual(await load({ run: async () => { throw new Error("ssh: connect to host vps"); } }), { kind: "error", message: "ssh: connect to host vps" });
// mine / me : viewer de la réponse GraphQL
const mine = await load(fake({ [MAIN]: ok([pr(7, { author: { login: "me" } })]) }));
assert.equal(mine.prs[0].mine, true);
// demandée : review-requested
const asked = await load(fake({ "review-requested": ok([{ number: 7 }]) }));
assert.equal(asked.prs[0].reviewAsked, true);
// me de repli : gh api user quand tous les fils échouent
const fb = fake({ graphql: { code: 1, stdout: "", stderr: "x" }, "api user": { code: 0, stdout: "bob\n", stderr: "" } });
assert.equal((await load(fb)).prs[0].mine, true);
assert.ok(fb.calls.some((c) => c.args.join(" ").includes("api user")));
// M1 : identité introuvable (fils et gh api user en échec) : erreur, pas un « mine » faux
const noMe = await load(fake({ graphql: { code: 1, stdout: "", stderr: "x" }, "api user": { code: 1, stdout: "", stderr: "HTTP 401: Bad credentials" } }));
assert.deepEqual(noMe, { kind: "error", message: "Compte GitHub introuvable : HTTP 401: Bad credentials" });
// réponse périmée ignorée
const l = latestOf(); const a = l.start(); const b = l.start();
assert.equal(l.isLatest(a), false);
assert.equal(l.isLatest(b), true);
// owner et name en -f (chaînes), number en -F (entier)
const gq = fake();
await load(gq);
const g = gq.calls.find((c) => c.args.includes("graphql")).args;
for (const [flag, kv] of [["-f", "owner=acme"], ["-f", "name=app"], ["-F", "number=7"]]) assert.equal(g[g.indexOf(kv) - 1], flag, kv);
// branche spéciale
const sp = fake();
await load(sp, { branch: "feat/a#1" });
const list = sp.calls.find((c) => c.args.includes("--head"));
assert.equal(list.args[list.args.indexOf("--head") + 1], "feat/a#1");

console.log("load.test.js ok");
