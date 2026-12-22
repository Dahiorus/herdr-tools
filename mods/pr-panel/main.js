// PR panel: the open PR of the focused terminal's branch. Rules live in pr.js and load.js, drawing in sections.js.

import { View } from "gpui-kit";
import { exec, focused, panes, spaces, readTextFile, home, window, checking, notify, theme, run, props, openOverlay, closeOverlay } from "herdr";
import { launchAgent, openUrl } from "./actions.js";
import { targetOf, latestOf, loadPanel, resetsPanel } from "./load.js";
import { panelBody, menuBody, hudTheme } from "./sections.js";
import { menuOf } from "./pr.js";

export default class PrPanel extends View {
  init(_props, cx) {
    if (props()?.menu) return; // the ⋯ popup: no loading, no timer
    this.requests = latestOf();
    this.checksOpen = new Set(); // PR numbers whose check list is unfolded
    this.panel = this.target = this.key = null; // panel: null while loading
    if (checking()) return;
    cx.timer.every(120000, (cx) => window()?.visible && this.target && this.load(cx, false));
  }

  // No cx.notify() here: render calls it, and notify is refused while rendering.
  load(cx, reset) {
    const id = this.requests.start();
    if (reset) this.panel = null;
    this.busy = true; // ↻ spins until the latest request lands
    const target = this.target;
    cx.spawn(async (cx) => {
      try {
        const readProfiles = () => readTextFile(`${home()}/.claude/profiles.json`);
        const panel = await loadPanel({ ...target, run: exec, readProfiles });
        if (this.requests.isLatest(id)) this.panel = panel;
      } finally {
        if (this.requests.isLatest(id)) { this.busy = false; cx.notify(); }
      }
    });
  }

  // An agent tab; the toast is Start work's.
  async launch(name, task, target) {
    const error = await launchAgent(name, target.space, target.cwd, task);
    if (error) notify({ title: "Agent non lancé", body: error, level: "error" });
  }

  // Relire / Retours / Reprendre / Squash / Merge and the ⋯ menu: an agent tab on the PR.
  agent(n, kind, target = this.target) { return this.launch(`#${n}`, `/pr ${n} ${kind}`, target); }

  // Créer la PR: an agent tab named after the branch runs /pr push.
  push(target = this.target) { return this.launch(target.branch, "/pr push", target); }

  async open(url) {
    const error = await openUrl(url, window().platform);
    if (error) notify({ title: "Ouverture impossible", body: error, level: "error" });
  }

  render(cx) {
    const menu = props()?.menu;
    if (menu) return menuBody(menuOf(menu), theme(), async (a) => { await this.agent(menu.number, a.task, menu); closeOverlay(props().overlay); });
    // closed after the launch: closing the popup first would end this copy and could drop the error toast
    const t = targetOf(focused(), panes(), spaces());
    if (t && t.key !== this.key) {
      const reset = resetsPanel(this.target, t);
      [this.key, this.target] = [t.key, t];
      this.load(cx, reset);
    }
    const actions = { refresh: (cx) => { if (this.target) this.load(cx, false); cx.notify(); },
      menu: (pr) => openOverlay({ mod: "pr-panel", kind: "popup", width: 240, height: 10 + 31 * menuOf(pr).length,
        props: { menu: { number: pr.number, mine: pr.mine, space: this.target.space, cwd: this.target.cwd } } }),
      busy: () => this.busy, agent: (n, k) => this.agent(n, k), push: () => this.push(), open: (u) => this.open(u),
      isOpen: (n) => this.checksOpen.has(n),
      toggle: (n, cx) => { this.checksOpen.delete(n) || this.checksOpen.add(n); cx.notify(); } };
    return panelBody(this.target ? this.panel : { kind: "noterminal" }, props()?.look === "jarvis" ? hudTheme(theme()) : theme(), actions);
  }
}
