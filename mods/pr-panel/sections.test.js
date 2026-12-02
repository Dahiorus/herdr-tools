// Run: node mods/pr-panel/sections.test.js — sections.js rendered against fake.js (ids and on_click kept).
import assert from "node:assert/strict";
import { fake, reset } from "./fake.js";
const { panelBody } = await import("./sections.js");

const prOf = (o = {}) => ({
  number: 7, title: "t", url: "https://github.com/o/r/pull/7", status: "Ouverte",
  diff: { additions: 1, deletions: 1, files: 1 }, approvals: "0/2", reviewers: [],
  mine: true, reviewAsked: false, checks: { ci: null, sonar: null, list: [] },
  discussion: { me: "me", threads: [], notes: [], pending: 0 }, body: null, ...o,
});
let launched;
const actions = { busy: () => false, open() {}, menu() {}, refresh() {}, isOpen: () => false, toggle() {},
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

console.log("sections.test.js ok");
