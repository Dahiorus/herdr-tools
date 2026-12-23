// Run: node mods/start-work/refresh.test.js — the PRs, issues and tickets follow GitHub and Jira while the window is open.
import assert from "node:assert/strict";
import { fake, reset, makeCx } from "./fake.js";
const { default: StartWork } = await import("./main.js");

const ok = (value) => ({ code: 0, stdout: typeof value === "string" ? value : JSON.stringify(value), stderr: "" });
const DOWN = { code: 1, stdout: "", stderr: "HTTP 502" };
const pr = (number) => ({ number, title: `T${number}`, author: { login: "bob" }, url: `u${number}`, isDraft: false, reviews: [] });
const issue = pr;
const fixes = (number, issueNumber) => ({ number, isDraft: false, closingIssuesReferences: [{ url: `u${issueNumber}` }] });
const ticket = (key) => ({ key, fields: { summary: key, status: { name: "À faire", statusCategory: { key: "new" } }, issuetype: { name: "Story" } } });
const pendingThread = { isResolved: false, all: { totalCount: 1 }, first: { nodes: [{ author: { __typename: "User" } }] }, last: { nodes: [{ author: { login: "alice" } }] } };
const threads = (numbers) => ({ data: { viewer: { login: "me" }, search: { nodes: numbers.map((number) => ({ number, reviewThreads: { nodes: [pendingThread] } })) } } });

const [PROFILES, CONFIG, REMAINING] = ["/home/.claude/profiles.json", "/app/mods/start-work/.config.json", "/repo/docs/reste-a-faire.md"];
const JIRA = { [CONFIG]: '{"jira":{"o/r":"filter=1"}}' };
const TASKS = { [REMAINING]: "## Features\n\n1. **Duels** : d.\n\n## Corrections\n\n1. **Compteurs** (#12) : c.\n" };

// What GitHub and Jira hold; a value set to DOWN fails its read. `gate`, a promise, holds every answer.
const EMPTY = { toReview: [], mine: [], pending: [], issues: [], fixing: [], tickets: [], gate: null, jiraGate: null };
let world;
const answer = (value, wrap = (v) => v) => (value === DOWN ? DOWN : ok(wrap(value)));
const GIT = { remote: "git@github.com:o/r.git\n", "rev-parse": "/repo\n", "ls-files": "docs/reste-a-faire.md\0" };
function ghAnswer(a) {
  if (a.includes("graphql")) return answer(world.pending, threads);
  if (a.includes("issue")) return answer(world.issues);
  if (a.includes("--author")) return answer(world.mine);
  return answer(a.includes("--search") ? world.toReview : world.fixing);
}
async function respond(cmd, a) {
  if (cmd === "git") return ok(GIT[a[0]]);
  await (cmd === "acli" ? world.jiraGate ?? world.gate : world.gate);
  if (cmd !== "acli") return ghAnswer(a);
  return a[1] === "auth" ? ok("Site: x.atlassian.net") : answer(world.tickets);
}

async function opened(state, files = JIRA, tab = "pr") {
  world = { ...EMPTY, ...state };
  reset(respond, files);
  const cx = makeCx(), w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { space: "s1", cwd: "/repo", machine: state.machine ?? null });
  await w.load(cx);
  Object.assign(w, { tab });
  const r = { w, cx, drawn: [] };
  cx.notify = () => r.drawn.push(ids(w));
  return r;
}
const ids = (w) => w.items().map((i) => i.id);
const rounds = (cx) => cx.timers.filter(([ms]) => ms === 120000);
const tick = (cx) => rounds(cx)[0][1](cx);
const pause = () => new Promise((done) => setImmediate(done));
// One round after the outside changed; returns what each redraw showed.
async function round(r, change = {}) {
  Object.assign(world, change);
  r.drawn.length = 0;
  tick(r.cx); await r.cx.settle();
  return r.drawn;
}
const selected = ({ w, cx }) => { w.render(cx); return w.items()[w.at]?.id; };
const groupOf = ({ w }, kind, id) => w.lists[kind].find((i) => i.id === id).group;
const programs = () => fake.calls.map(([cmd]) => cmd);
const READS = ["git remote", "git rev-parse", "git ls-files", "gh pr list", "gh issue list", "gh api graphql", "acli jira workitem search", "acli jira auth status"];
const isRead = (call) => READS.some((read) => call.join(" ").startsWith(read)) && !call.join(" ").includes("mutation");
const titles = () => fake.toasts.map((t) => t.title);

for (const [tab, key, before, after] of [
  ["pr", "toReview", [pr(5), pr(6)], [pr(4), pr(5), pr(6)]],
  ["issue", "issues", [issue(5), issue(6)], [issue(4), issue(5), issue(6)]],
  ["jira", "tickets", [ticket("A-5"), ticket("A-6")], [ticket("A-4"), ticket("A-5"), ticket("A-6")]],
]) { // one appeared above: listed, one redraw, the same item stays selected and hovered; unchanged: no redraw
  const r = await opened({ [key]: before }, JIRA, tab);
  r.w.at = 1; const id = r.w.items()[1].id; r.w.hovered = id;
  const scrolls = fake.scrolls.length;
  assert.deepEqual((await round(r, { [key]: after })).map((l) => l.length), [3], tab);
  assert.deepEqual([selected(r), r.w.hovered, r.w.tab, fake.scrolls.length], [id, id, tab, scrolls + 1], tab);
  assert.deepEqual(await round(r), [], `${tab}: unchanged`);
  assert.deepEqual([fake.writes, fake.toasts, fake.calls.filter((c) => !isRead(c))], [[], [], []]);
}
{ // the selected PR gets a pending thread: it changes group, stays selected
  const r = await opened({ mine: [pr(7), pr(8)] }); r.w.at = 1;
  await round(r, { pending: [8] });
  assert.deepEqual([selected(r), groupOf(r, "pr", "#8"), ids(r.w)], ["#8", "feedback", ["#8", "#7"]]);
}
{ // a fixing PR opened on the selected issue: it changes group, stays selected
  const r = await opened({ issues: [issue(1), issue(2)] }, JIRA, "issue");
  await round(r, { fixing: [fixes(9, 1)] });
  assert.deepEqual([selected(r), groupOf(r, "issue", "#1"), ids(r.w)], ["#1", "fixing", ["#2", "#1"]]);
}
for (const [at, left, expected] of [[0, [pr(6), pr(7)], "#6"], [2, [pr(5), pr(6)], "#6"]]) { // gone: the one in its place, or the new last
  const r = await opened({ toReview: [pr(5), pr(6), pr(7)] }); r.w.at = at;
  const scrolls = fake.scrolls.length;
  await round(r, { toReview: left });
  assert.deepEqual([selected(r), fake.scrolls.length], [expected, scrolls]);
}
{ // filter kept, the selection stays in the filtered list
  const r = await opened({ toReview: [pr(10), pr(20), pr(11), pr(12)] }); Object.assign(r.w, { filter: "T1", at: 2 });
  await round(r, { toReview: [pr(10), pr(20), pr(11)] });
  assert.deepEqual([r.w.filter, ids(r.w), selected(r)], ["T1", ["#10", "#11"], "#11"]);
}
{ // another tab changed: its count follows, the shown tab keeps its selection
  const r = await opened({ toReview: [pr(5), pr(6)], issues: [issue(1)] }); r.w.at = 1;
  await round(r, { issues: [issue(3), issue(2), issue(1)] });
  assert.deepEqual([r.w.lists.issue.length, selected(r)], [3, "#6"]);
}
{ // one added below: the selected item keeps its rank, no scroll
  const r = await opened({ toReview: [pr(5)] }); const scrolls = fake.scrolls.length;
  assert.equal((await round(r, { toReview: [pr(5), pr(6)] })).length, 1);
  assert.deepEqual([selected(r), fake.scrolls.length], ["#5", scrolls]);
}
{ // Tâches shown, a PR appeared: the selected task stays, even if another section has the same number
  const r = await opened({}, { [REMAINING]: "## Features\n\n1. **Duels** : d.\n\n## Corrections\n\n1. **Compteurs** : c.\n" }, "task"); r.w.at = 1;
  await round(r, { toReview: [pr(5)] }); r.w.render(r.cx);
  assert.equal(r.w.items()[r.w.at].title, "Compteurs");
}
{ // the last one closed, then one arrives
  const r = await opened({ issues: [issue(1)] }, JIRA, "issue");
  await round(r, { issues: [] }); assert.deepEqual(r.w.lists.issue, []);
  await round(r, { issues: [issue(2)] }); assert.equal(selected(r), "#2");
}
{ // Jira still answering: PRs and issues are already shown, and no second round starts beside it
  const r = await opened({}); let release;
  Object.assign(world, { toReview: [pr(5)], issues: [issue(1)], tickets: [ticket("A-1")], jiraGate: new Promise((done) => { release = done; }) });
  tick(r.cx); await pause();
  assert.deepEqual([r.w.lists.pr.length, r.w.lists.issue.length, r.w.lists.jira.length], [1, 1, 0]);
  const calls = fake.calls.length; tick(r.cx); await pause();
  assert.equal(fake.calls.length, calls);
  release(); await r.cx.settle();
  assert.equal(r.w.lists.jira.length, 1);
  await round(r); assert.ok(fake.calls.length > calls + 1); // then it resumes
}
{ // the issue of a hidden point is closed, unreadable, reopened: the point shows at the next task refresh, stays, hides
  const r = await opened({ issues: [issue(12)] }, TASKS, "task");
  const tasks = async (change) => { await round(r, change); r.cx.timers.find(([ms]) => ms === 5000)[1](r.cx); await r.cx.settle(); return r.w.lists.task.map((t) => t.title); };
  assert.deepEqual(await tasks({ issues: DOWN }), ["Duels"]);
  assert.deepEqual(await tasks({ issues: [] }), ["Duels", "Compteurs"]);
  assert.deepEqual(await tasks({ issues: [issue(12)] }), ["Duels"]);
  assert.ok(!programs().includes("acli")); // Tâches: no Jira
  assert.deepEqual(titles(), ["Issues non rafraîchies"]); // and no toast about tickets
}
for (const [name, on, off] of [
  ["hidden", () => { fake.visible = false; }, () => { fake.visible = true; }],
  ["busy", (w) => { w.busy = "#5"; }, (w) => { w.busy = null; }],
  ["confirming", (w) => { w.confirming = { item: {}, mine: false }; }, (w) => { w.confirming = null; }],
]) { // nothing read meanwhile, then it resumes
  const r = await opened({}); const calls = fake.calls.length;
  on(r.w); await round(r, { toReview: [pr(5)] }); assert.equal(fake.calls.length, calls, name);
  off(r.w); await round(r); assert.deepEqual(ids(r.w), ["#5"], name);
}
// A round held on its answers while `during` happens.
async function held(during) {
  const r = await opened({ tickets: [ticket("A-1")] }, JIRA, "jira"); let release;
  Object.assign(world, { tickets: [ticket("A-2")], gate: new Promise((done) => { release = done; }) });
  tick(r.cx); await pause();
  during(r.w); release(); await r.cx.settle();
  return ids(r.w);
}
assert.deepEqual(await held(() => {}), ["A-2"]);
assert.deepEqual(await held((w) => { w.busy = "A-1"; }), ["A-1"]); // a launch began
assert.deepEqual(await held((w) => { w.confirming = { item: {}, mine: false }; }), ["A-1"]);
assert.deepEqual(await held((w) => { w.lists.jira = [{ id: "A-3", title: "" }]; }), ["A-3"]); // loaded again

for (const [key, kind, title, value] of [
  ["toReview", "pr", "PR non rafraîchies", [pr(5)]],
  ["issues", "issue", "Issues non rafraîchies", [issue(1)]],
  ["tickets", "jira", "Tickets non rafraîchis", [ticket("A-1")]],
]) { // failing: the list stays, one toast until it answers again, even unchanged; the other lists follow
  const r = await opened({ [key]: value }); const shown = r.w.lists[kind];
  await round(r, { [key]: DOWN }); await round(r);
  assert.deepEqual(fake.toasts, [{ title, body: "HTTP 502", level: "warning" }]);
  assert.equal(r.w.lists[kind], shown);
  await round(r, { [key]: value }); await round(r, { [key]: DOWN });
  assert.deepEqual(titles(), [title, title]);
}
{ // tickets loaded again between two failures (after a failed launch): the second failure shows too
  const r = await opened({ tickets: [ticket("A-1")] }, JIRA, "jira");
  const { loadJira } = await import("./jiraTab.js");
  await round(r, { tickets: DOWN });
  world.tickets = [ticket("A-1")]; await loadJira(r.w, r.cx);
  await round(r, { tickets: DOWN });
  assert.deepEqual(titles(), Array(2).fill("Tickets non rafraîchis"));
}
{ // GitHub down, Jira follows; then the reverse
  const r = await opened({ toReview: [pr(5)], issues: [issue(1)] });
  await round(r, { toReview: DOWN, issues: DOWN, tickets: [ticket("A-1")] });
  assert.deepEqual([titles().sort(), r.w.lists.jira.length, r.w.lists.pr.length], [["Issues non rafraîchies", "PR non rafraîchies"], 1, 1]);
  await round(r, { toReview: [], issues: [], tickets: DOWN });
  assert.deepEqual([r.w.lists.pr, r.w.lists.issue, r.w.lists.jira.length], [[], [], 1]);
}
for (const [kind, state, change, title] of [
  ["pr", { mine: [pr(7)], pending: [7] }, { pending: DOWN, mine: [pr(7), pr(8)] }, "PR non rafraîchies"],
  ["pr", { mine: [pr(7)] }, { pending: DOWN, mine: [pr(7), pr(8)] }, "PR non rafraîchies"],
  ["issue", { issues: [issue(1)] }, { fixing: DOWN, issues: [issue(1), issue(2)] }, "Issues non rafraîchies"],
  ["issue", { issues: [issue(1)], fixing: [fixes(9, 1)] }, { fixing: DOWN, issues: [issue(1), issue(2)] }, "Issues non rafraîchies"],
]) { // groups shown, detection down: the list stays whole, one toast, not the opening's
  const r = await opened(state); const shown = r.w.lists[kind];
  await round(r, change);
  assert.deepEqual([r.w.lists[kind] === shown, titles()], [true, [title]]);
}
for (const [why, kind, state, change, back] of [
  ["opened without groups", "pr", { mine: [pr(7)], pending: DOWN }, {}, { pending: [] }],
  ["empty", "pr", {}, { pending: DOWN }, { pending: [] }],
  ["no PR of mine", "pr", { toReview: [pr(5)] }, { pending: DOWN }, { pending: [] }],
  ["opened in error", "pr", { mine: DOWN }, { pending: DOWN }, { pending: [] }],
  ["opened without groups", "issue", { issues: [issue(1)], fixing: DOWN }, {}, { fixing: [] }],
  ["empty", "issue", {}, { fixing: DOWN }, { fixing: [] }],
  ["opened in error", "issue", { issues: DOWN }, { fixing: DOWN }, { fixing: [] }],
]) { // nothing to lose: the new list shows without groups, no toast; the groups come back with the detection
  const r = await opened(state); fake.toasts.length = 0;
  const [key, list] = kind === "pr" ? ["mine", [pr(7), pr(8)]] : ["issues", [issue(1), issue(2)]];
  await round(r, { ...change, [key]: list });
  assert.deepEqual([groupOf(r, kind, "#" + list[1].number), titles()], [kind === "pr" ? "mineAll" : undefined, []], `${kind} ${why}`);
  await round(r, back);
  assert.equal(groupOf(r, kind, "#" + list[1].number), kind === "pr" ? "mine" : "toFix", `${kind} ${why}`);
}
for (const [kind, key, value] of [["pr", "toReview", [pr(5), pr(6)]], ["issue", "issues", [issue(5), issue(6)]], ["jira", "tickets", [ticket("#5"), ticket("#6")]]]) { // opened in error: it stays, without a toast, then the list shows from its first item
  const r = await opened({ [key]: DOWN }, JIRA, kind); const shown = r.w.lists[kind];
  await round(r); assert.deepEqual([r.w.lists[kind] === shown, titles()], [true, []]);
  await round(r, { [key]: value }); assert.equal(selected(r), "#5");
}
{ // no GitHub repo, or unreadable profiles: no round
  world = EMPTY; reset(respond, JIRA); const cx = makeCx(), w = new StartWork(); w.init({}, cx); w.cwd = null; await w.load(cx);
  assert.deepEqual(cx.timers, []);
  assert.deepEqual(rounds((await opened({}, { ...JIRA, [PROFILES]: new Error("EACCES") })).cx), []);
  assert.deepEqual((await opened({}, { ...TASKS, [PROFILES]: new Error("EACCES") })).cx.timers.map(([ms]) => ms), [5000]); // the tasks still follow
}
{ // no Jira source: no acli; saved, the tickets follow at the next round
  const r = await opened({}, { [REMAINING]: null }, "jira");
  assert.ok(r.w.lists.jira.setup);
  await round(r); assert.ok(!programs().includes("acli"));
  fake.files[CONFIG] = JIRA[CONFIG];
  const { saveJira } = await import("./jiraTab.js"); await saveJira(r.w, "filter=1", r.cx);
  await round(r, { tickets: [ticket("A-1")] }); assert.deepEqual(ids(r.w), ["A-1"]);
}
{ // tickets loading again (after a failed launch): the round leaves them alone
  const r = await opened({}, JIRA, "jira"); let release;
  const { loadJira } = await import("./jiraTab.js");
  world.jiraGate = new Promise((done) => { release = done; });
  const loading = loadJira(r.w, r.cx); await pause();
  const calls = programs().filter((p) => p === "acli").length;
  tick(r.cx); await pause();
  assert.equal(programs().filter((p) => p === "acli").length, calls);
  release(); await loading; await r.cx.settle();
}
{ // the round reads GitHub with the account of the profile, as at opening
  const r = await opened({ mine: [pr(7)] }, { ...JIRA, [PROFILES]: '{"p":{"owners":["o"],"account":"alice"}}' });
  const before = fake.calls.length; await round(r);
  const github = fake.calls.slice(before).filter(([cmd]) => cmd !== "acli");
  assert.deepEqual(github.map((c) => [c[0], c[4]]), Array(5).fill(["sh", "alice"]));
}
{ // every read of the round runs on the terminal's machine
  const r = await opened({ mine: [pr(7)], machine: "vps" }); const machines = new Set();
  fake.respond = (cmd, a, opts) => { machines.add(opts?.on); return respond(cmd, a); };
  await round(r);
  assert.deepEqual([...machines], ["vps"]);
}
console.log("refresh ok");
