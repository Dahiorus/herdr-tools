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
{ // click Créer la PR: the followed target
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  w.panel = { kind: "nopr", branch: "fix/x", merged: null };
  w.render(cx);
  fake.clicks["pr-push"]({}, cx); fake.clicks["pr-push"]({}, cx);
  await new Promise((r) => setImmediate(r));
  const tab = ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "fix/x", "--argv", '["claude"]', "--task", "/pr push"];
  assert.deepEqual(fake.calls, [tab, tab]);
}
{ // agent: switch — the tab, then the toast when tab.new fails
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  const panel = new PrPanel();
  await panel.agent(7, "switch", { space: "s1", cwd: "/repo" });
  assert.deepEqual(fake.calls[0], ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "#7", "--argv", '["claude"]', "--task", "/pr 7 switch"]);
  assert.equal(fake.toasts.length, 0);
  reset(() => ({ code: 1, stdout: '{"error":"no such space"}', stderr: "" }));
  await panel.agent(7, "switch", { space: "s1", cwd: "/repo" });
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "no such space", level: "error" }]);
}
{ // push: tab named after the branch, then the toast when tab.new fails
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  const panel = new PrPanel();
  await panel.push({ space: "s1", cwd: "/repo", branch: "feat/x" });
  assert.deepEqual(fake.calls[0], ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "feat/x", "--argv", '["claude"]', "--task", "/pr push"]);
  assert.equal(fake.toasts.length, 0);
  reset(() => ({ code: 1, stdout: '{"error":"no such space"}', stderr: "" }));
  await panel.push({ space: "s1", cwd: "/repo", branch: "feat/x" });
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "no such space", level: "error" }]);
}
{ // props.look: the HUD only on "jarvis"
  const panel = new PrPanel();
  panel.init({}, makeCx());
  for (const [look, hud] of [["jarvis", true], [undefined, false], ["autre", false]]) {
    reset(() => ({ code: 0, stdout: "", stderr: "" }));
    fake.props = { look };
    panel.render(makeCx());
    assert.equal(fake.fonts.includes("Orbitron"), hud, String(look));
  }
}
console.log("main.test.js ok");
