// Run: node mods/start-work/main.test.js — the Lancer and confirmation flow of the dialog, against fake.js.
import assert from "node:assert/strict";
import { fake, reset, makeCx } from "./fake.js";
const { default: StartWork } = await import("./main.js");
const { isoDay, taskName } = await import("./tasks.js");

const ok = (stdout = "") => ({ code: 0, stdout, stderr: "" });
const alice = { id: "POSO-127", title: "t", meta: "", type: "Story", statusName: "À faire", statusCategory: "new", assigneeName: "Alice", url: "https://x/browse/POSO-127" };
const issue = { id: "#12", title: "t", meta: "", url: "https://github.com/o/r/issues/12" };
const TAB_NEW = (name, task) => ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", name, "--argv", '["claude"]', "--task", task];
const ASSIGN = ["acli", "jira", "workitem", "assign", "--key", "POSO-127", "--assignee", "@me", "--yes"];
const TRANSITION = ["acli", "jira", "workitem", "transition", "--key", "POSO-127", "--status", "En cours", "--yes"];
const isSearch = (a) => a[2] === "search";

// Dialog on a tab with one item; acli answers through `respond` (search: not mine).
function dialog(tab, item, respond = (_c, a) => (isSearch(a) ? ok("[]") : ok("{}"))) {
  reset(respond);
  const cx = makeCx();
  const w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { tab, space: "s1", cwd: "/repo", machine: null, repo: "o/r", third: tab === "task" ? "task" : "jira" });
  w.lists[tab] = [item];
  const key = (k, shift = false) => { cx.stopped = false; w.render(cx); fake.keyDown({ key: k, modifiers: { shift } }, cx); };
  const enter = (secondary = false) => w.input.fire("submit", { secondary }, cx);
  return { w, cx, key, enter };
}
const writes = () => fake.calls.filter((c) => c[0] === "herdr-app" || (c[0] === "acli" && c[3] !== "search"));

// Issue: Ctrl+Enter opens the agent tab and closes the dialog; Enter only opens the browser.
{
  const { cx, enter } = dialog("issue", issue);
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#12", "/bugfix https://github.com/o/r/issues/12")]);
  assert.deepEqual(fake.closed, ["ov"]);
}
{
  const { cx, enter } = dialog("issue", issue);
  enter();
  await cx.settle();
  assert.deepEqual(fake.calls, [["xdg-open", "https://github.com/o/r/issues/12"]]);
}
// Issue to fix: Ctrl+Enter starts /bugfix as before.
{
  const { cx, enter } = dialog("issue", { ...issue, group: "toFix" });
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#12", "/bugfix https://github.com/o/r/issues/12")]);
}
// Issue being fixed: Ctrl+Enter starts nothing, Enter still opens it.
{
  const { cx, enter } = dialog("issue", { ...issue, group: "fixing", tag: "PR #40" });
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.calls, []);
  enter();
  await cx.settle();
  assert.deepEqual(fake.calls, [["xdg-open", "https://github.com/o/r/issues/12"]]);
}
const toReview = { id: "#5", title: "t", meta: "bob", tag: "Prête", group: "toReview", url: "https://github.com/o/r/pull/5" };
const mine = { id: "#7", title: "t", meta: "1/2", tag: "Prête", group: "mine", url: "https://github.com/o/r/pull/7" };
const feedback = { ...mine, group: "feedback" };
// PR to review: Ctrl+Enter starts /pr 5 review and closes the dialog.
{
  const { cx, enter } = dialog("pr", toReview);
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#5", "/pr 5 review")]);
  assert.deepEqual(fake.closed, ["ov"]);
}
// My PR with feedback: /pr 7 comments.
{
  const { cx, enter } = dialog("pr", feedback);
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#7", "/pr 7 comments")]);
}
// The row's button does the same as Ctrl+Enter.
{
  const { w, cx } = dialog("pr", toReview);
  w.render(cx);
  fake.clicks["sw-start-#5"]({}, cx);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#5", "/pr 5 review")]);
}
// PR: tab.new fails → toast, dialog stays.
{
  const { cx, enter } = dialog("pr", feedback, () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" }));
  enter(true);
  await cx.settle();
  assert.equal(fake.toasts[0].title, "Agent non lancé");
  assert.deepEqual(fake.closed, []);
}
// Mes PR: Reprendre — visible button, Ctrl+Enter starts /pr 7 switch once (busy), Enter only opens.
{
  const { w, cx, enter } = dialog("pr", mine);
  w.render(cx);
  assert.equal(fake.hidden, 0);
  enter(true);
  enter(true); // busy: ignored
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#7", "/pr 7 switch")]);
  assert.deepEqual(fake.closed, ["ov"]);
}
{
  const { cx, enter } = dialog("pr", mine);
  enter();
  await cx.settle();
  assert.deepEqual(fake.calls, [["xdg-open", "https://github.com/o/r/pull/7"]]);
}
// Mes PR: the button does the same as Ctrl+Enter.
{
  const { w, cx } = dialog("pr", mine);
  w.render(cx);
  fake.clicks["sw-start-#7"]({}, cx);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#7", "/pr 7 switch")]);
}
// Mes PR: tab.new fails → toast, dialog stays.
{
  const { cx, enter } = dialog("pr", mine, () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" }));
  enter(true);
  await cx.settle();
  assert.equal(fake.toasts[0].title, "Agent non lancé");
  assert.deepEqual(fake.closed, []);
}
// PR: Enter opens the browser.
{
  const { cx, enter } = dialog("pr", toReview);
  enter();
  await cx.settle();
  assert.deepEqual(fake.calls, [["xdg-open", "https://github.com/o/r/pull/5"]]);
}
// Scroll counts the group titles: ↓ from #5 to #7 reveals child 3 (title, #5, title, #7).
{
  const { w, key } = dialog("pr", toReview);
  w.lists.pr = [toReview, mine];
  key("down");
  assert.equal(fake.scrolls.at(-1), 3);
}
// ↑ from #7 back onto #5 reveals the À relire title (child 0).
{
  const { w, key } = dialog("pr", toReview);
  w.lists.pr = [toReview, mine];
  key("down");
  key("up");
  assert.equal(fake.scrolls.at(-1), 0);
}

// Ticket taken by Alice: confirmation, no Jira write until Enter.
{
  const { w, cx, key, enter } = dialog("jira", alice);
  enter(true);
  await cx.settle();
  assert.equal(w.confirming.item, alice);
  assert.deepEqual(writes(), []);
  const n = fake.calls.length;
  enter(true); // Ctrl+Enter does not confirm
  w.start(alice, cx); // nor does Lancer
  w.open(alice, cx); // a row click neither opens the browser nor closes the dialog
  key("tab"); // nor does a tab change, and the key stays in the dialog
  assert.equal(w.tab, "jira");
  assert.equal(cx.stopped, true);
  await cx.settle();
  assert.equal(fake.calls.length, n); // not even a Jira read
  enter(); // Enter takes it
  await cx.settle();
  assert.deepEqual(writes(), [ASSIGN, TRANSITION, TAB_NEW("POSO-127", "/feature POSO-127 https://x/browse/POSO-127")]);
  assert.deepEqual(fake.closed, ["ov"]);
}
// Close button: closes the dialog, even while confirming (nothing is written to Jira yet).
{
  const { w, cx, enter } = dialog("jira", alice);
  enter(true);
  await cx.settle();
  assert.equal(w.confirming.item, alice);
  w.dismiss();
  assert.deepEqual(fake.closed, ["ov"]);
  assert.deepEqual(writes(), []);
}

// Esc cancels the confirmation without closing the dialog, then closes it.
{
  const { w, cx, key, enter } = dialog("jira", alice);
  enter(true);
  await cx.settle();
  key("escape");
  assert.equal(w.confirming, null);
  assert.deepEqual(fake.closed, []);
  assert.deepEqual(writes(), []);
  key("escape");
  assert.deepEqual(fake.closed, ["ov"]);
}

// Escape is bound in the filter input and the dialog; its action cancels the confirmation, then closes.
{
  const { w, cx, enter } = dialog("jira", alice);
  assert.deepEqual(cx.bindings.map((b) => [b.keystroke, b.action, b.context]),
    [["escape", "start_work_escape", "StartWork > Input"], ["escape", "start_work_escape", "StartWork"]]);
  enter(true);
  await cx.settle();
  w.render(cx);
  fake.actions.start_work_escape({}, cx);
  assert.equal(w.confirming, null);
  assert.deepEqual(fake.closed, []);
  fake.actions.start_work_escape({}, cx);
  assert.deepEqual(fake.closed, ["ov"]);
}

// A click in the dialog (a tab, a row) gives the keyboard back to the filter input, so Escape still reaches our binding.
{
  const { w, cx } = dialog("issue", issue);
  w.render(cx);
  const before = fake.focus;
  fake.clicks["start-work"]({}, cx);
  assert.equal(fake.focus, before + 1);
  // fake.js does not propagate: a tab or row click that stopped would never reach the root's handler.
  for (const id of ["sw-tab-pr", "sw-issue-#12"]) {
    cx.stopped = false;
    fake.clicks[id]({}, cx);
    assert.equal(cx.stopped, false, id);
  }
  await cx.settle();
}
// The Lancer button stops its click before the root: it gives the keyboard back itself.
{
  const { w, cx } = dialog("jira", alice);
  w.render(cx);
  const before = fake.focus;
  fake.clicks["sw-start-POSO-127"]({}, cx);
  assert.equal(fake.focus, before + 1);
  await cx.settle();
}

// While the ticket is being taken: Enter and Esc are ignored, a second Lancer too.
{
  let release;
  const gate = new Promise((r) => { release = r; });
  const { w, cx, key, enter } = dialog("jira", { ...alice, assigneeName: null }, async (_c, a) => {
    if (isSearch(a)) return ok("[]");
    if (a[2] === "assign") await gate;
    return ok("{}");
  });
  enter(true);
  await new Promise((r) => setImmediate(r)); // assign is now pending
  assert.equal(w.busy, "POSO-127");
  enter(true);
  enter();
  key("escape");
  w.open(w.lists.jira[0], cx); // row click
  w.dismiss(); // close button
  assert.deepEqual(fake.closed, []);
  release();
  await cx.settle();
  assert.deepEqual(writes(), [ASSIGN, TRANSITION, TAB_NEW("POSO-127", "/feature POSO-127 https://x/browse/POSO-127")]);
  assert.deepEqual(fake.closed, ["ov"]);
}

// Failed assign: error toast, no transition, no agent, dialog open, Jira list reloaded.
{
  const { w, cx, enter } = dialog("jira", { ...alice, assigneeName: null }, (_c, a) =>
    isSearch(a) ? ok("[]") : a[2] === "assign" ? { code: 1, stdout: "", stderr: "refusé" } : ok("{}"));
  enter(true);
  await cx.settle();
  assert.deepEqual(writes(), [ASSIGN]);
  assert.deepEqual(fake.toasts, [{ title: "Attribution de POSO-127 impossible", body: "refusé", level: "error" }]);
  assert.deepEqual(fake.closed, []);
  assert.equal(w.busy, null);
  assert.equal(w.lists.jira?.setup, true); // reloaded: the fake .config.json has no source for o/r
}

// Agent tab refused after the take-over: « Agent non lancé », dialog open.
{
  const { w, cx, enter } = dialog("jira", { ...alice, assigneeName: null }, (c, a) =>
    c === "herdr-app" ? { code: 1, stdout: '{"error":"unknown space"}', stderr: "" } : isSearch(a) ? ok("[]") : ok("{}"));
  enter(true);
  await cx.settle();
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "unknown space", level: "error" }]);
  assert.deepEqual(fake.closed, []);
  assert.equal(w.busy, null);
  assert.equal(w.lists.jira?.setup, true); // reloaded
}

// Assignee unreadable: toast, nothing written, dialog open, Jira list reloaded.
{
  const { w, cx, enter } = dialog("jira", alice, () => ({ code: 1, stdout: "", stderr: "auth" }));
  enter(true);
  await cx.settle();
  assert.deepEqual(writes(), []);
  assert.deepEqual(fake.toasts, [{ title: "Prise en charge de POSO-127 impossible", body: "auth", level: "error" }]);
  assert.deepEqual(fake.closed, []);
  assert.equal(w.lists.jira?.setup, true); // reloaded
}

const PROFILES = "/home/.claude/profiles.json", CONFIG = "/app/mods/start-work/.config.json", REMAINING = "/repo/docs/reste-a-faire.md";
const profile = (on) => `{"p":{"owners":["o"],"account":"me","enabledPlugins":{"atlassian@claude-plugins-official":${on}}}}`;
const [WITH_JIRA, NO_JIRA] = [profile(true), profile(false)];
const FEATURES = "# Reste à faire\n\n## Features\n\n1. **Duels en concours Campagne** : les tableaux.\n2. **Autre** : x.\n";
// git, gh (direct or through sh -c with the profile's account) and acli, for a loading dialog on o/r at /repo.
const respondLoad = (ls) => (c, a) => {
  if (c === "git") return a[0] === "remote" ? ok("git@github.com:o/r.git\n") : a[0] === "rev-parse" ? ok("/repo\n") : ok(ls);
  if (c === "acli") return a[1] === "auth" ? ok("Site: x.atlassian.net") : ok("[]");
  if (a.includes("graphql")) return ok('{"data":{"viewer":{"login":"me"},"search":{"nodes":[]}}}'); // my PRs' threads: none
  return ok("[]"); // gh pr/issue list
};
async function loaded(files, ls = "docs/reste-a-faire.md\0") {
  reset(respondLoad(ls), files);
  const cx = makeCx();
  const w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { space: "s1", cwd: "/repo", machine: null });
  await w.load(cx);
  await cx.settle();
  const key = (k, shift = false) => { w.render(cx); fake.keyDown({ key: k, modifiers: { shift } }, cx); };
  return { w, cx, key };
}

// Characterization (§5): a vidal repo with a Jira source loads PR, Issues and Jira; Tab cycles through them.
{
  const { w, key } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: '{"jira":{"o/r":"ABC"}}' });
  assert.deepEqual([w.lists.pr, w.lists.issue, w.lists.jira], [[], [], []]);
  w.tab = "jira"; key("tab");
  assert.equal(w.tab, "pr");
  key("tab", true);
  assert.equal(w.tab, "jira");
}

const labels = (w) => w.tabs().map(([, l]) => l);
const noTasksRead = () => !fake.calls.some((c) => c[1] === "ls-files");
const configRead = () => fake.reads.some(([p]) => p === CONFIG);
const SRC = '{"jira":{"o/r":"ABC"}}';
const ioErr = (m) => new Error(m);

// Third tab: Tâches or Jira, chosen from the profile, the Jira source and the remaining work.
{ const { w, key } = await loaded({ [PROFILES]: NO_JIRA, [REMAINING]: FEATURES });
  assert.deepEqual(labels(w), ["PR", "Issues", "Tâches"]); assert.equal(w.lists.task.length, 2); assert.equal(configRead(), false);
  w.tab = "task"; key("tab"); assert.equal(w.tab, "pr"); key("tab", true); assert.equal(w.tab, "task"); }
{ const { w } = await loaded({ [PROFILES]: NO_JIRA, [CONFIG]: SRC, [REMAINING]: FEATURES });
  assert.equal(w.third, "task"); assert.equal(configRead(), false); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC });
  assert.equal(w.third, "jira"); assert.equal(noTasksRead(), true); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [REMAINING]: FEATURES }); assert.equal(w.third, "task"); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA }, "src/a.js\0"); assert.equal(w.third, "jira"); assert.equal(w.lists.jira.setup, true); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [REMAINING]: "# Idées\n- x" }); assert.equal(w.third, "jira"); assert.equal(w.lists.jira.setup, true); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA }, "a/todo.md\0b/TODO.md\0"); assert.equal(w.third, "jira"); assert.equal(w.lists.jira.setup, true); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [REMAINING]: ioErr("io") }); assert.equal(w.third, "jira"); assert.equal(w.lists.jira.setup, true); }
{ const a = await loaded({ [PROFILES]: "{}", [REMAINING]: FEATURES }); assert.equal(a.w.third, "task");
  const b = await loaded({ [PROFILES]: "{}", [REMAINING]: "# Idées" }); assert.equal(b.w.third, "jira"); }
{ const { w } = await loaded({ [PROFILES]: ioErr("absent"), [REMAINING]: FEATURES });
  assert.equal(w.third, "task"); assert.equal(w.lists.pr.error, `${PROFILES} illisible : absent`); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: ioErr("io"), [REMAINING]: FEATURES });
  assert.equal(w.third, "jira"); assert.ok(w.lists.jira.error.startsWith(".config.json illisible : io")); assert.equal(noTasksRead(), true); }
{ const { w } = await loaded({ [PROFILES]: NO_JIRA }, "src/a.js\0");
  assert.equal(w.third, "task"); assert.equal(w.lists.task.error, "Pas de reste à faire dans o/r. `/todo add` le crée dans docs/reste-a-faire.md."); }
{ const { w } = await loaded({ [PROFILES]: NO_JIRA, [CONFIG]: ioErr("io"), [REMAINING]: FEATURES }); assert.equal(w.third, "task"); }
{ const { w } = await loaded({ [PROFILES]: NO_JIRA, [REMAINING]: "# Idées" }); assert.equal(w.third, "task"); assert.deepEqual(w.lists.task, []); }
{ reset((c, a) => (c === "git" && a[0] === "remote" ? { code: 1, stdout: "", stderr: "no remote" } : ok("[]")), { [PROFILES]: NO_JIRA });
  const cx = makeCx(); const w = new StartWork(); w.init({}, cx); Object.assign(w, { space: "s1", cwd: "/repo", machine: null });
  await w.load(cx); await cx.settle();
  assert.deepEqual(labels(w), ["PR", "Issues", "Jira"]); assert.ok(w.lists.jira.error); }

// While loading, the header shows PR and Issues only.
{ reset(); const w = new StartWork(); w.init({}, makeCx()); assert.deepEqual(w.tabs().map(([, l]) => l), ["PR", "Issues"]); }
// Jira tab shown before lists.jira exists: « Chargement… », so render must not read lists.jira.error.
{ reset(); const w = new StartWork(); const cx = makeCx(); w.init({}, cx); Object.assign(w, { third: "jira", tab: "jira" }); assert.equal(w.lists.jira, undefined); w.render(cx); }
// Tasks tab: ↓ selects the next task, a row click selects without a browser, Enter does nothing, filter on title.
{
  const { w, cx, key } = await loaded({ [PROFILES]: NO_JIRA, [REMAINING]: FEATURES });
  w.tab = "task"; const n = fake.calls.length;
  key("down"); assert.equal(w.at, 1);
  w.rowClick(w.items()[0], 0, cx); assert.equal(w.at, 0);
  w.input.fire("submit", { secondary: false }, cx); await cx.settle();
  assert.equal(fake.calls.length, n); assert.deepEqual(fake.closed, []);
  w.filter = "campagne"; assert.deepEqual(w.items().map((i) => i.title), ["Duels en concours Campagne"]);
}

// Launch a task: Ctrl+Enter opens /feature in a tab named after the task; no acli.
const taskTab = async (remaining = FEATURES) => { const r = await loaded({ [PROFILES]: NO_JIRA, [REMAINING]: remaining }); r.w.tab = "task"; r.w.space = "s1"; return r; };
const TASK1 = TAB_NEW("Duels en concours Campagne", "/feature **Duels en concours Campagne** : les tableaux. (docs/reste-a-faire.md, section Features, point 1)");
{
  const { w, cx } = await taskTab();
  fake.respond = () => ok("{}");
  const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [TASK1]);
  assert.deepEqual(fake.closed, ["ov"]);
  assert.equal(fake.calls.some((c) => c[0] === "acli" && c[3] !== "search" && c[1] !== "auth"), false);
}
// Name cut at 30 characters.
{
  const { w, cx } = await taskTab("# R\n\n## Features\n\n1. **Un titre vraiment très long pour un onglet** : x.\n");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.equal(fake.calls[n][fake.calls[n].indexOf("--name") + 1], taskName(w.lists.task[0]));
  assert.equal(taskName(w.lists.task[0]).length <= 30, true);
}
// Refused: toast, dialog stays, list untouched.
{
  const { w, cx } = await taskTab();
  const before = w.lists.task;
  fake.respond = () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" });
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "unknown space", level: "error" }]);
  assert.deepEqual(fake.closed, []); assert.equal(w.busy, null); assert.equal(w.lists.task, before);
}
// Launching: everything else is ignored until herdr-app answers.
{
  const { w, cx, key } = await taskTab();
  let release; const gate = new Promise((r) => { release = r; });
  fake.respond = async () => { await gate; return ok("{}"); };
  const [item, at, n] = [w.items()[0], w.at, fake.calls.length];
  w.input.fire("submit", { secondary: true }, cx);
  await new Promise((r) => setImmediate(r));
  assert.equal(w.busy, "t4");
  w.input.fire("submit", { secondary: true }, cx); key("escape"); w.dismiss(); w.rowClick(item, 1, cx);
  assert.equal(w.at, at); assert.equal(fake.calls.slice(n).length, 1); assert.deepEqual(fake.closed, []);
  release(); await cx.settle();
  assert.deepEqual(fake.closed, ["ov"]);
}

// Two bullets without a number: the row key (distinct keys) drives ids and hover, so hovering one shows Lancer on it only.
{
  const { w, cx } = await taskTab("# R\n\n## Features\n\n- **A** : a\n- **B** : b\n");
  w.at = 99;
  const build = (n) => { Object.assign(fake, { ids: [], hovers: [], hidden: 0 }); w.row(w.items()[n], n, {}); return { ids: fake.ids, hover: fake.hovers[0], shown: fake.hidden === 0 }; };
  const [a, b] = [build(0), build(1)];
  const [ka, kb] = w.items().map((i) => i.key);
  assert.notEqual(ka, kb);
  assert.deepEqual(a.ids, [`sw-task-${ka}`, `sw-start-${ka}`]);
  assert.deepEqual(b.ids, [`sw-task-${kb}`, `sw-start-${kb}`]);
  assert.deepEqual([a.shown, b.shown], [false, false]);
  b.hover(true, cx);
  assert.equal(w.hovered, kb);
  assert.equal(build(1).shown, true);
  assert.equal(build(0).shown, false);
}

// Two groups: ↓ and ↑ cross from one to the other; both have a point 1, Ctrl+Enter and the button launch the right one.
const BOTH = "# R\n\n## Corrections\n\n1. **Compteurs** : c.\n\n## Features\n\n1. **Duels** : d.\n";
const COMPTEURS = TAB_NEW("Compteurs", "/bugfix **Compteurs** : c. (docs/reste-a-faire.md, section Corrections, point 1)");
{
  const { w, cx, key } = await taskTab(BOTH);
  assert.deepEqual(w.items().map((i) => i.title), ["Duels", "Compteurs"]);
  key("down"); assert.equal(w.items()[w.at].title, "Compteurs");
  assert.equal(fake.scrolls.at(-1), 3); // title, Duels, title, Compteurs
  key("up"); assert.equal(w.items()[w.at].title, "Duels");
  key("down");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [COMPTEURS]);
}
{
  const { w, cx } = await taskTab(BOTH);
  w.render(cx); fake.respond = () => ok("{}"); const n = fake.calls.length;
  fake.clicks[`sw-start-${w.items()[1].key}`](null, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [COMPTEURS]);
}
// No Jira source: a Corrections section alone is enough for Tâches; a Jira source keeps Jira.
const CORRECTIONS = "# R\n\n## Corrections\n\n- **Compteurs** (#12) : c.\n- **Export** : e.\n";
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [REMAINING]: CORRECTIONS }); assert.equal(w.third, "task"); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC, [REMAINING]: CORRECTIONS }); assert.equal(w.third, "jira"); }
// Tâches waits for the issues. gated(): a load held on the calls that `held` picks, until open().
const ISSUE_12 = JSON.stringify([{ number: 12, title: "Compteurs", author: { login: "alice" }, url: "u12" }]);
const isIssueList = (_c, a) => a.includes("issue");
const isFileList = (_c, a) => a[0] === "ls-files";
const tick = () => new Promise((r) => setTimeout(r, 5));
async function gated(files, held, issues = ok(ISSUE_12), ls = "docs/reste-a-faire.md\0") {
  let open; const gate = new Promise((r) => { open = r; });
  const answer = (c, a) => (isIssueList(c, a) ? issues : respondLoad(ls)(c, a));
  reset(async (c, a) => { if (held(c, a)) await gate; return answer(c, a); }, files);
  const cx = makeCx(), w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { space: "s1", cwd: "/repo", machine: null });
  const loading = w.load(cx);
  await tick();
  return { w, cx, open: async () => { open(); await loading; } };
}
const titles = (w) => w.lists.task.map((i) => i.title);
{ // file read first: the tab is there, loading; nothing to launch; the point of a listed issue never shows
  const { w, cx, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isIssueList);
  assert.deepEqual([w.third, w.lists.task], ["task", null]);
  w.tab = "task"; w.render(cx);
  fake.keyDown({ key: "down", modifiers: { shift: false } }, cx); assert.equal(w.at, 0);
  const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.equal(fake.calls.length, n);
  await open();
  assert.deepEqual(titles(w), ["Export"]);
}
{ // issues first
  const { w, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isFileList);
  assert.deepEqual([w.third, w.lists.issue.length], [null, 1]);
  await open();
  assert.deepEqual(titles(w), ["Export"]);
}
{ // issues in error, then unreadable profiles: nothing hidden
  const { w, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isIssueList, { code: 1, stdout: "", stderr: "HTTP 502" });
  await open();
  assert.deepEqual([w.lists.issue.error, titles(w)], ["HTTP 502", ["Compteurs", "Export"]]);
  const b = await loaded({ [PROFILES]: ioErr("absent"), [REMAINING]: CORRECTIONS });
  assert.deepEqual(titles(b.w), ["Compteurs", "Export"]);
}
{ // remaining work unreadable: its error waits too
  const { w, open } = await gated({ [PROFILES]: NO_JIRA }, isIssueList, ok("[]"), "src/a.js\0");
  assert.deepEqual([w.third, w.lists.task], ["task", null]);
  await open();
  assert.ok(w.lists.task.error.startsWith("Pas de reste à faire dans o/r"));
}
{ // every Corrections point hidden: still Tâches, empty
  const { w, open } = await gated({ [PROFILES]: WITH_JIRA, [REMAINING]: "## Features\n\n## Corrections\n- **Compteurs** (#12) : c." }, isIssueList);
  await open();
  assert.deepEqual([w.third, w.lists.task], ["task", []]);
}
{ // Jira does not wait
  const { w, open } = await gated({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC }, isIssueList);
  assert.deepEqual([w.lists.issue, w.lists.jira], [null, []]);
  await open();
}
{ // Tâches is drawn while the issues are pending
  const { loadThird } = await import("./jiraTab.js");
  reset(respondLoad("docs/reste-a-faire.md\0"), { [REMAINING]: CORRECTIONS });
  const view = { repo: "o/r", lists: {} }, drawn = [];
  loadThird(view, true, new Promise(() => {}), { cwd: "/repo" }, { timer: { every() {} }, notify: () => drawn.push([view.third, view.lists.task]) });
  await tick();
  assert.deepEqual(drawn, [["task", null]]);
}
{ // Tâches is drawn again once its list is there
  const { loadThird } = await import("./jiraTab.js");
  reset(respondLoad("docs/reste-a-faire.md\0"), { [REMAINING]: CORRECTIONS });
  const view = { repo: "o/r", lists: { issue: [] } }, drawn = [];
  await loadThird(view, true, null, { cwd: "/repo" }, { timer: { every() {} }, notify: () => drawn.push(view.lists.task?.length ?? null) });
  assert.deepEqual(drawn, [null, 2]);
}
// Launching a task marks it once the agent is there; whatever happens to the mark, the dialog closes.
const TODAY = isoDay(new Date());
const secondMarked = FEATURES.replace(" : x.\n", ` : x.\n   (lancée le ${TODAY})\n`);
const launchSecond = async (respond, change = () => {}) => {
  const { w, cx, key } = await taskTab();
  key("down"); fake.respond = respond; change(w);
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  return w;
};
{ // still busy while the mark is being written
  let seen;
  await launchSecond(() => ok("{}"), (w) => Object.defineProperty(fake.files, REMAINING, { get: () => { seen = w.busy; return FEATURES; } }));
  assert.equal(seen, "t5");
}
{ // and it is written before the dialog closes
  let closedAtWrite;
  await launchSecond(() => ok("{}"), () => { fake.writes.push = (write) => { closedAtWrite = fake.closed.length; delete fake.writes.push; return fake.writes.push(write); }; });
  assert.equal(closedAtWrite, 0);
  assert.deepEqual(fake.writes, [[REMAINING, secondMarked, FEATURES]]); assert.deepEqual([fake.closed, fake.toasts], [["ov"], []]);
}
{ const w = await launchSecond(() => ({ code: 1, stdout: '{"error":"x"}', stderr: "" })); assert.deepEqual([fake.writes, fake.closed, w.busy], [[], [], null]); }
const markNotWritten = (body) => [{ title: "Marque non écrite", body, level: "error" }];
for (const [change, body] of [
  [(w) => { w.machine = "vps"; }, "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci."],
  [() => { fake.files[REMAINING] = "# Idées"; }, "La tâche a changé dans le fichier."],
  [() => { fake.files[REMAINING] = ioErr("illisible"); }, "illisible"],
  [() => { fake.writeError = ioErr("périmé"); }, "périmé"],
]) {
  await launchSecond(() => ok("{}"), change);
  assert.deepEqual([fake.toasts, fake.closed, fake.writes], [markNotWritten(body), ["ov"], []]);
}
// Marked and citing an issue: relaunched, its prompt has no mark. The mark is not text to filter on.
{
  const { w, cx } = await taskTab("## Corrections\n- **A** (#12) : a\n  (lancée le 2020-01-02)\n");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  w.filter = "lancée"; assert.deepEqual(w.items(), []); w.filter = "";
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [TAB_NEW("A", "/bugfix **A** (#12) : a (docs/reste-a-faire.md, section Corrections, issue #12)")]);
  assert.deepEqual(fake.writes.map(([, text]) => text), [`## Corrections\n- **A** (#12) : a\n  (lancée le ${TODAY})\n`]);
}
// A PR, an issue or a ticket: nothing is written.
for (const [tab, item] of [["pr", toReview], ["issue", issue], ["jira", { ...alice, assigneeName: "" }]]) {
  const { cx, enter } = dialog(tab, item);
  enter(true); await cx.settle();
  assert.deepEqual([fake.closed, fake.writes], [["ov"], []], tab);
}
// The panel's mark button: writes or clears the mark, redraws, keeps the task selected and the dialog open.
const click = (w, cx, id) => { w.render(cx); fake.clicks[id](null, cx); };
{
  const { w, cx, key } = await taskTab();
  key("down");
  const drawn = [];
  cx.notify = () => drawn.push([w.busy, w.items()[1]?.launched]);
  const focus = fake.focus;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(fake.writes, [[REMAINING, secondMarked, FEATURES]]);
  assert.deepEqual(drawn, [["t5", ""], [null, TODAY]]);
  assert.deepEqual([w.at, w.items()[w.at].title, fake.closed, fake.toasts, fake.focus], [1, "Autre", [], [], focus + 1]);
  fake.files[REMAINING] = secondMarked;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(fake.writes[1], [REMAINING, FEATURES, secondMarked]);
  assert.deepEqual([w.at, w.items()[1].launched], [1, ""]);
}
{ // a point added above since the dialog opened, and a filter: the same task stays selected
  const { w, cx } = await taskTab();
  w.filter = "autre";
  fake.files[REMAINING] = FEATURES.replace("1. **Duels", "1. **Autre neuf** : n.\n1. **Duels");
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([w.filter, w.items().map((i) => i.title), w.items()[w.at].title], ["autre", ["Autre neuf", "Autre"], "Autre"]);
}
{ // a point whose issue the Issues tab lists stays hidden
  const { w, cx } = await taskTab(CORRECTIONS);
  w.lists.issue = [{ id: "#12" }]; w.lists.task = w.lists.task.slice(1);
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(titles(w), ["Export"]);
}
for (const [change, body] of [
  [(w) => { w.machine = "vps"; }, "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci."],
  [() => { fake.files[REMAINING] = "# Idées"; }, "La tâche a changé dans le fichier."],
  [() => { fake.files[REMAINING] = ioErr("illisible"); }, "illisible"],
  [() => { fake.writeError = ioErr("périmé"); }, "périmé"],
]) {
  const { w, cx } = await taskTab();
  const before = w.lists.task; change(w);
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([fake.toasts, fake.closed, w.busy], [markNotWritten(body), [], null]);
  assert.equal(w.lists.task, before);
}
// While the mark is being written, or an agent started, everything else is ignored.
const PANEL_BUTTONS = ["sw-mark", "sw-done"];
for (const id of PANEL_BUTTONS) {
  const { w, cx, key } = await taskTab();
  click(w, cx, id);
  const outside = () => [fake.calls.length, fake.reads.length];
  const [before, busy] = [outside(), w.busy];
  for (const other of PANEL_BUTTONS) click(w, cx, other);
  for (const secondary of [true, false]) w.input.fire("submit", { secondary }, cx);
  fake.clicks = {}; w.render(cx);
  const starts = Object.keys(fake.clicks).filter((name) => name.startsWith("sw-start-"));
  assert.ok(starts.length, id);
  for (const start of starts) fake.clicks[start](null, cx);
  key("escape"); w.dismiss(); w.rowClick(w.items()[1], 1, cx);
  assert.deepEqual([busy, w.busy, outside(), w.at, fake.closed], ["t4", "t4", before, 0, []], id);
  await cx.settle();
}
{ // another tab by the time it is written: its selection does not move
  const { w, cx } = await taskTab();
  click(w, cx, "sw-mark");
  w.tab = "pr"; w.lists.pr = [toReview, { ...toReview, id: "#6" }]; w.at = 1;
  await cx.settle();
  assert.equal(w.at, 1);
}
// No list, no panel: loading, error, nothing matching the filter.
for (const change of [(w) => { w.lists.task = null; }, (w) => { w.lists.task = { error: "x" }; }, (w) => { w.filter = "zzz"; }]) {
  const { w, cx } = await taskTab();
  change(w); fake.ids = []; w.render(cx);
  assert.equal(fake.ids.some((id) => PANEL_BUTTONS.includes(id)), false);
}
// Solder: an agent on /todo done for the selected task; Start work writes nothing itself.
const DONE_SECOND = TAB_NEW("Solder Autre", "/todo done 2 (docs/reste-a-faire.md, section Features) : Autre");
for (const machine of [null, "vps"]) {
  const { w, cx, key } = await taskTab();
  key("down"); w.machine = machine; fake.respond = () => ok("{}");
  const [n, focus] = [fake.calls.length, fake.focus];
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual([fake.calls.slice(n), fake.closed, fake.writes, fake.toasts, fake.focus], [[DONE_SECOND], ["ov"], [], [], focus + 1]);
}
{ // name: « Solder » then the title cut at 30 characters
  const { w, cx } = await taskTab("## Features\n- **Un titre vraiment très long pour un onglet** : x.\n");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [TAB_NEW("Solder Un titre vraiment très long po", "/todo done « Un titre vraiment très long pour un onglet » (docs/reste-a-faire.md, section Features)")]);
}
{
  const { w, cx } = await taskTab();
  const before = w.lists.task; fake.respond = () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" });
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual([fake.toasts, fake.closed, fake.writes, w.busy], [[{ title: "Agent non lancé", body: "unknown space", level: "error" }], [], [], null]);
  assert.equal(w.lists.task, before);
}
{ // mark set by hand, same rank: hover forgotten, no scroll
  const { w, cx, key } = await taskTab(); key("down"); w.hovered = "t5";
  const scrolls = fake.scrolls.length;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([w.items()[w.at].title, w.hovered, fake.scrolls.length], ["Autre", null, scrolls]);
}
// The tasks follow the file while the window is open: a refresh every 5 seconds.
const refresh = (cx) => { const [[ms, handler]] = cx.timers; assert.equal(ms, 5000); handler(cx); };
// Refreshes after the file became `md`: what each redraw saw (titles, or the error).
async function refreshed({ w, cx }, md) {
  fake.files[REMAINING] = md;
  const drawn = []; cx.notify = () => drawn.push(w.lists.task.error ?? titles(w));
  refresh(cx); await cx.settle();
  return drawn;
}
const selected = (w, cx) => { w.render(cx); return w.items()[w.at]?.title; };
const NEW_FIRST = FEATURES.replace("1. **Duels", "9. **Neuf** : n.\n1. **Duels");
const DUELS = "Duels en concours Campagne";
{ // a point added above: listed, drawn once, the same task stays selected; hover forgotten; nothing written
  const r = await taskTab(); r.key("down"); r.w.hovered = "t5"; const scrolls = fake.scrolls.length;
  assert.deepEqual(await refreshed(r, NEW_FIRST), [["Neuf", DUELS, "Autre"]]);
  assert.equal(fake.scrolls.length, scrolls + 1); // its rank changed: scrolled to
  assert.deepEqual([selected(r.w, r.cx), r.w.hovered, fake.writes], ["Autre", null, []]);
  assert.deepEqual(await refreshed(r, NEW_FIRST), []); // unchanged file: no redraw
}
{ // a mark set, then cleared elsewhere; same rank: no scroll
  const r = await taskTab(); r.key("down"); const scrolls = fake.scrolls.length;
  await refreshed(r, secondMarked); assert.deepEqual([selected(r.w, r.cx), r.w.items()[1].launched], ["Autre", TODAY]);
  await refreshed(r, FEATURES); assert.equal(r.w.items()[1].launched, "");
  assert.equal(fake.scrolls.length, scrolls);
}
for (const [md, list, title, why] of [
  [FEATURES.replace("1. **Duels", "1. ~~**Duels"), ["Autre"], "Autre", "another task settled"],
  [NEW_FIRST.replace(" : x.", " : précisé."), ["Neuf", DUELS, "Autre"], "Autre", "selected task rewritten, a point added above"],
  [FEATURES.replace("2. **Autre** : x.", "3. **Suivant** : s."), [DUELS, "Suivant"], "Suivant", "selected task gone: the one in its place"],
  [FEATURES.replace("2. **Autre** : x.\n", ""), [DUELS], DUELS, "last task gone: the new last"],
]) {
  const r = await taskTab(); r.key("down");
  assert.deepEqual(await refreshed(r, md), [list], why);
  assert.equal(selected(r.w, r.cx), title, why);
}
{ // filter kept: only a matching new point shows
  const r = await taskTab(); r.w.filter = "autre";
  await refreshed(r, `${NEW_FIRST}3. **Autre neuf** : n.\n`);
  assert.deepEqual([r.w.filter, r.w.items().map((i) => i.title)], ["autre", ["Autre", "Autre neuf"]]);
}
{ // PR tab shown: the count follows, the selected and hovered PR stay
  const r = await taskTab(); Object.assign(r.w, { tab: "pr", at: 1, hovered: "#6" }); r.w.lists.pr = [toReview, { ...toReview, id: "#6" }];
  assert.equal((await refreshed(r, NEW_FIRST))[0].length, 3);
  assert.deepEqual([r.w.at, r.w.hovered], [1, "#6"]);
}
{ // unreadable, no section left, then back: the error, « Rien d'ouvert », the list from its first task
  const r = await taskTab(); r.key("down");
  assert.deepEqual(await refreshed(r, null), ["Reste à faire illisible : docs/reste-a-faire.md absent"]);
  r.w.render(r.cx);
  assert.deepEqual(await refreshed(r, null), []); // same error: no redraw
  assert.deepEqual(await refreshed(r, "# Idées"), [[]]); assert.equal(r.w.third, "task");
  await refreshed(r, FEATURES); assert.equal(selected(r.w, r.cx), DUELS);
}
{ // two files once open, then one again: the search is done again, not only the read
  const r = await taskTab();
  fake.respond = respondLoad("docs/reste-a-faire.md\0docs/todo.md\0");
  assert.ok((await refreshed(r, FEATURES))[0].startsWith("Plusieurs reste à faire"));
  fake.respond = respondLoad("docs/reste-a-faire.md\0");
  assert.deepEqual(await refreshed(r, FEATURES), [[DUELS, "Autre"]]);
}
{ // no file when it opened, created since
  const r = await loaded({ [PROFILES]: NO_JIRA }, "src/a.js\0");
  assert.ok(r.w.lists.task.error); fake.respond = respondLoad("docs/reste-a-faire.md\0");
  assert.deepEqual(await refreshed(r, FEATURES), [[DUELS, "Autre"]]);
}
{ // a new point whose issue the Issues tab lists stays hidden
  const r = await taskTab(); r.w.lists.issue = [{ id: "#12" }];
  assert.deepEqual(await refreshed(r, `${FEATURES}## Corrections\n- **Compteurs** (#12) : c.\n- **Export** : e.\n`), [[DUELS, "Autre", "Export"]]);
}
{ // read on the terminal's machine
  const { loadThird } = await import("./jiraTab.js");
  reset(respondLoad("docs/reste-a-faire.md\0"), { [REMAINING]: FEATURES });
  const cx = makeCx(), view = { repo: "o/r", tab: "pr", lists: { issue: [] }, busy: null };
  await loadThird(view, true, null, { cwd: "/repo", on: "vps" }, cx);
  refresh(cx); await cx.settle();
  assert.deepEqual(fake.reads, [[REMAINING, { on: "vps" }], [REMAINING, { on: "vps" }]]);
}
{ const { cx } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC }); assert.deepEqual(cx.timers.map(([ms]) => ms), [120000]); } // Jira tab: no timer for the tasks
{ // hidden window, then a launch or a mark running: nothing read; then it resumes
  const { w, cx } = await taskTab();
  const reads = async () => { const n = fake.calls.length; refresh(cx); await cx.settle(); return fake.calls.length > n; };
  fake.visible = false; assert.equal(await reads(), false);
  fake.visible = true; w.busy = "t4"; assert.equal(await reads(), false);
  w.busy = null; assert.equal(await reads(), true);
}
// A refresh held on its file list, while `during` happens; `release` lets it end.
async function held(during) {
  const r = await taskTab(); let release; const gate = new Promise((done) => { release = done; });
  const listings = () => fake.calls.filter((c) => c[1] === "ls-files").length;
  const before = listings();
  fake.respond = async (c, a) => { if (isFileList(c, a)) await gate; return respondLoad("docs/reste-a-faire.md\0")(c, a); };
  refresh(r.cx); await tick();
  await during(r); release(); await r.cx.settle();
  return { ...r, listings: listings() - before };
}
{ // slower than 5 seconds: no second read beside it
  assert.equal((await held(async ({ cx }) => { refresh(cx); await tick(); })).listings, 1);
}
{ // started before a mark and ended after it, or while it is written: dropped, the mark stays
  const { w } = await held(async ({ w, cx }) => { click(w, cx, "sw-mark"); await tick(); assert.equal(w.busy, null); fake.files[REMAINING] = NEW_FIRST; }); // what that read brings back: no mark
  assert.deepEqual(w.lists.task.map((i) => i.launched), [TODAY, ""]);
  const during = await held(async ({ w }) => { fake.files[REMAINING] = NEW_FIRST; w.busy = "t4"; });
  assert.deepEqual(titles(during.w), [DUELS, "Autre"]);
}
{ // started before a refused mark: nothing was written, so it is applied
  const { w } = await held(async ({ w, cx }) => { w.machine = "vps"; click(w, cx, "sw-mark"); await tick(); assert.equal(w.busy, null); fake.files[REMAINING] = NEW_FIRST; });
  assert.deepEqual(titles(w), ["Neuf", DUELS, "Autre"]);
}
console.log("main ok");
