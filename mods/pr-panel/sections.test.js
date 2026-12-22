// Run: node mods/pr-panel/sections.test.js — sections.js rendered against fake.js (ids and on_click kept).
import assert from "node:assert/strict";
import { fake, reset } from "./fake.js";
const { panelBody, noPrMessage, hudTheme } = await import("./sections.js");

const prOf = (o = {}) => ({
  number: 7, title: "t", url: "https://github.com/o/r/pull/7", status: "Ouverte",
  diff: { additions: 1, deletions: 1, files: 1 }, approvals: "0/2", reviewers: [],
  mine: true, reviewAsked: false, checks: { ci: null, sonar: null, list: [] },
  discussion: { me: "me", threads: [], notes: [], pending: 0 }, body: null, ...o,
});
let launched;
const actions = { busy: () => false, open() {}, menu() {}, refresh: () => launched.push("refresh"), push: () => launched.push("push"), isOpen: () => false, toggle() {},
  agent: (n, kind) => launched.push([n, kind]) };
const render = (...prs) => { reset(() => ({ code: 0, stdout: "", stderr: "" })); launched = []; panelBody({ kind: "prs", prs }, {}, actions); };
const click = (id) => fake.clicks[id]({}, {});

// my PR with pending threads
render(prOf({ discussion: { me: "me", threads: [], notes: [], pending: 2 } }));
for (const id of ["pr-switch-7", "pr-squash-7", "pr-merge-7", "pr-comments-7"]) assert.ok(fake.ids.includes(id), id);
click("pr-switch-7"); click("pr-squash-7"); click("pr-merge-7"); click("pr-comments-7");
assert.deepEqual(launched, [[7, "switch"], [7, "squash"], [7, "merge"], [7, "comments"]]);

// someone else's PR, review asked
render(prOf({ number: 8, mine: false, reviewAsked: true }));
assert.ok(fake.ids.includes("pr-review-8"));
assert.ok(!fake.ids.includes("pr-squash-8"));
assert.ok(!fake.ids.includes("pr-switch-8"));
click("pr-review-8");
assert.deepEqual(launched, [[8, "review"]]);

// my PR: Reprendre before Squash, launches switch
render(prOf());
assert.ok(fake.ids.includes("pr-switch-7"));
assert.ok(fake.ids.indexOf("pr-switch-7") < fake.ids.indexOf("pr-squash-7"), "Travailler above Livrer");
click("pr-switch-7");
assert.deepEqual(launched, [[7, "switch"]]);

// someone else's PR, no review asked
render(prOf({ number: 9, mine: false }));
assert.ok(!fake.ids.includes("pr-switch-9"));

// two PRs of mine
render(prOf({ number: 1 }), prOf({ number: 2 }));
click("pr-switch-1"); click("pr-switch-2");
assert.deepEqual(launched, [[1, "switch"], [2, "switch"]]);

// states without a PR: no pr-push
const renderPanel = (panel) => { reset(() => ({ code: 0, stdout: "", stderr: "" })); launched = []; panelBody(panel, {}, actions); };
for (const panel of [{ kind: "noterminal" }, { kind: "none" }, { kind: "nobranch" }, { kind: "error", message: "boom" }, { kind: "prs", prs: [prOf()] }]) {
  renderPanel(panel);
  assert.ok(!fake.ids.includes("pr-push"), panel.kind);
}

// only error has pr-retry
for (const panel of [{ kind: "noterminal" }, { kind: "none" }, { kind: "nobranch" }]) {
  renderPanel(panel);
  assert.ok(!fake.ids.includes("pr-retry"), panel.kind);
}
renderPanel({ kind: "error", message: "boom" });
assert.ok(fake.ids.includes("pr-retry"));

// nopr: Créer la PR and Réessayer
renderPanel({ kind: "nopr", branch: "feat/x", merged: null });
assert.ok(fake.ids.includes("pr-push"));
click("pr-push"); click("pr-retry");
assert.deepEqual(launched, ["push", "refresh"]);
// nopr: two clicks, two launches
renderPanel({ kind: "nopr", branch: "feat/x", merged: null });
click("pr-push"); click("pr-push");
assert.deepEqual(launched, ["push", "push"]);
// nopr merged: Réessayer, no button
renderPanel({ kind: "nopr", branch: "feat/x", merged: 12 });
assert.ok(!fake.ids.includes("pr-push"));
click("pr-retry");
assert.deepEqual(launched, ["refresh"]);
// nopr while loading: Chargement… instead of Réessayer, button kept
for (const merged of [null, 12]) {
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  panelBody({ kind: "nopr", branch: "feat/x", merged }, {}, { ...actions, busy: () => true });
  assert.ok(!fake.ids.includes("pr-retry"), String(merged));
  assert.equal(fake.ids.includes("pr-push"), merged === null);
}
// noPrMessage
assert.equal(noPrMessage({ kind: "nopr", branch: "feat/x", merged: null }), "Pas de PR pour feat/x");
assert.equal(noPrMessage({ kind: "nopr", branch: "feat/x", merged: 12 }), "PR #12 de feat/x fusionnée");

// Jarvis look: same buttons, same actions, in every state
{
  const ids = (panel, t) => { reset(() => ({ code: 0, stdout: "", stderr: "" })); launched = []; panelBody(panel, t, actions); return new Set(fake.ids); };
  const pr = { discussion: { me: "me", threads: [{ where: "a.js:1", pending: true, comments: [{ author: "x", body: "y" }] }], notes: [], pending: 1 } };
  for (const panel of [null, { kind: "none" }, { kind: "error", message: "boom" }, { kind: "nopr", branch: "b", merged: null }, { kind: "nopr", branch: "b", merged: 3 },
    { kind: "prs", prs: [prOf(pr)] }, { kind: "prs", prs: [prOf({ mine: false, reviewAsked: true, discussion: null })] }]) {
    assert.deepEqual(ids(panel, hudTheme({})), ids(panel, {}), JSON.stringify(panel));
  }
  ids({ kind: "prs", prs: [prOf(pr)] }, hudTheme({}));
  click("pr-comments-7"); click("pr-refresh");
  assert.deepEqual(launched, [[7, "comments"], "refresh"]);
}

console.log("sections.test.js ok");
