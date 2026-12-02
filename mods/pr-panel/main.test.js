// Run: node mods/pr-panel/main.test.js — main.js rendered against fake.js, which refuses cx.notify() during render.
import assert from "node:assert/strict";
import { fake, reset, makeCx } from "./fake.js";
const { default: PrPanel } = await import("./main.js");

// git remote fails: the panel shows "none"; enough to go through load and its notify.
reset(() => ({ code: 1, stdout: "", stderr: "no git" }));
fake.focused = { space: "s1", pane: "p1" };
fake.panes = [{ pane: "p1", terminal: "t1", cwd: "/repo", branch: "fix/x" }];
const cx = makeCx();
let notified = 0;
const notify = cx.notify;
cx.notify = () => { notify(); notified++; }; // still throws during render
const w = new PrPanel();
w.init({}, cx);
w.render(cx); // a new target: render starts load
await cx.settle(); // load's answer notifies, outside render
w.render(cx);
assert.ok(fake.calls.length > 0, "render starts loading the focused terminal's PR");
assert.equal(notified, 1, "load's answer notifies once, after render");
assert.deepEqual(w.panel, { kind: "none" });
assert.equal(w.busy, false, "the ↻ stops once the answer lands");
console.log("main.test.js ok");
