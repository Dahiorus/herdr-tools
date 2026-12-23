// Start work: the focused terminal's GitHub repo, its open PRs and issues (gh),
// and the Jira tickets tied to that repo (acli). Tab switches lists, type to
// filter, ↑/↓ and Enter open the item, Ctrl+Enter or Lancer starts an agent (on a PR: Relire, Retours on my PRs with pending threads, Reprendre on my other PRs), Esc closes.
// Jira source per repo, in .config.json (not tracked): a project key, a filter
// id (filter=123 or its URL) or raw JQL, typed once in the Jira tab.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, ScrollHandle } from "gpui-base";
import { focused, spaces, theme, props, closeOverlay, notify, window, home, readTextFile, checking } from "herdr";
import { loadJira, saveJira, loadThird, startTicket, takeOver } from "./jiraTab.js";
import { profileAccount, noJira } from "./profile.js";
import { matches } from "./filter.js";
import { isoDay, sameTask, taskList } from "./tasks.js";
import { agentTab, fetchGh, markTask, originRepo, openItem } from "./launch.js";
import { launchAgent } from "./actions.js";
import { footerText, launchKind, startLabel } from "./start.js";
import { listIndex } from "./github.js";
import { listRow, idWidth, listBody, header, filterBox, footer, descriptionPanel, nextTab, groupedRows, tabList } from "./rows.js";

const PROFILES = () => `${home()}/.claude/profiles.json`;
const markNotWritten = (body) => notify({ title: "Marque non écrite", body, level: "error" });
export default class StartWork extends View {
  init(_props, cx) {
    this.tab = "pr";
    this.third = null; // null while loading, then "jira" or "task"
    this.lists = { pr: null, issue: null }; // null: loading; {error} or [items]
    this.at = 0; this.filter = "";
    // busy: id of the item being launched or marked; hovered: id of the row under the pointer; confirming: {item, mine}
    this.busy = this.hovered = this.confirming = null;
    this.scroll = ScrollHandle.new();
    this.input = InputState.new({ placeholder: "Filtrer…" });
    this.input.on("change", (_e, cx) => { this.filter = this.input.value(); this.select(0); cx.notify(); });
    this.input.on("submit", (e, cx) => this.submit(e, cx));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
    // Herdr closes popups on Escape, not windows, and the filter input would take the key: a binding of ours wins.
    cx.bind_keys(["StartWork > Input", "StartWork"].map((context) => ({ keystroke: "escape", action: "start_work_escape", context })));
    if (checking()) return;
    const f = focused();
    [this.cwd, this.space] = [f?.cwd ?? null, f?.space ?? null];
    this.machine = spaces().find((s) => s.id === f?.space)?.machine ?? null;
    cx.spawn(async (cx) => { await this.load(cx); });
  }

  async load(cx) {
    const on = { cwd: this.cwd ?? undefined, on: this.machine };
    // From the remote, not `gh repo view`: the Jira tab must not depend on which gh account is active.
    const { repo, error } = this.cwd ? await originRepo(on) : { error: "Aucun terminal focalisé" };
    this.repo = repo;
    if (error) {
      this.third = "jira";
      this.lists = { pr: { error }, issue: { error }, jira: { error } };
      return cx.notify();
    }
    cx.notify();
    let account, noJiraProfile;
    try {
      const text = await readTextFile(PROFILES());
      const owner = this.repo.split("/")[0];
      [account, noJiraProfile] = [profileAccount(text, owner), noJira(text, owner)];
    } catch (e) {
      this.lists.pr = this.lists.issue = { error: `${PROFILES()} illisible : ${e.message}` };
      return loadThird(this, false, null, on, cx);
    }
    const issuesLoaded = this.loadGh("issue", account, on, cx);
    await Promise.all([this.loadGh("pr", account, on, cx), issuesLoaded, loadThird(this, noJiraProfile, issuesLoaded, on, cx)]);
  }

  tabs() { return tabList(this.third); }
  async loadGh(kind, account, on, cx) { this.lists[kind] = await fetchGh(kind, this.repo, account, on, PROFILES()); cx.notify(); }

  items() {
    const l = this.lists[this.tab];
    if (!Array.isArray(l)) return [];
    return l.filter((i) => matches(i, this.filter));
  }

  submit(e, cx) {
    const c = this.confirming;
    if (this.busy) return; // closing now could cut a take-over between assign and transition
    if (c) { if (!e.secondary) { this.confirming = null; takeOver(this, c.item, c.mine, cx); } return; }
    if (e.secondary) return this.start(this.items()[this.at], cx);
    const l = this.lists.jira;
    if (this.tab === "jira" && l?.setup && this.filter.trim()) {
      cx.spawn(async (cx) => { await saveJira(this, this.filter.trim(), cx); });
      return;
    }
    this.open(this.items()[this.at], cx);
  }

  select(at) {
    this.scroll.scroll_to_item(listIndex(this.items(), Math.max(0, at), at < this.at));
    this.at = Math.max(0, at); // an empty list gives -1
  }

  start(item, cx) {
    if (!item || this.busy || this.confirming || !launchKind(this.tab, item)) return;
    if (this.tab !== "jira") return this.launch(launchKind(this.tab, item), item, cx);
    startTicket(this, item, cx);
  }

  launch(kind, item, cx) {
    this.busy = item.key ?? item.id; cx.notify();
    cx.spawn(async (cx) => {
      const [name, prompt] = agentTab(kind, item);
      const error = await launchAgent(name, this.space, this.cwd, prompt);
      if (!error && kind === "task") await this.markLaunched(item); // still busy: closing now could cut the write
      this.busy = null;
      if (!error) return closeOverlay(props().overlay);
      notify({ title: "Agent non lancé", body: error, level: "error" });
      if (kind === "jira") await loadJira(this, cx);
      cx.notify();
    });
  }

  async markLaunched(item) {
    const { error } = await markTask(item, isoDay(new Date()), this.machine);
    if (error) markNotWritten(error);
  }

  panel(item, t) {
    const act = (run) => (cx) => { this.input.focus(); if (!this.busy) run(cx); }; // the click stops before the root's
    return descriptionPanel(item, t, { onMark: act((cx) => this.toggleMark(item, cx)), onDone: act((cx) => this.launch("done", item, cx)) });
  }

  toggleMark(item, cx) {
    this.busy = item.key; cx.notify();
    cx.spawn(async (cx) => {
      const found = await markTask(item, item.launched ? "" : isoDay(new Date()), this.machine);
      if (found.error) markNotWritten(found.error);
      else this.showMarked(item, found);
      this.busy = null; cx.notify();
    });
  }

  showMarked(item, found) {
    this.lists.task = taskList(found, this.lists.issue);
    const at = this.items().findIndex((other) => sameTask(other, item));
    if (at >= 0) this.select(at); // another tab or filtered out: the selection stays
  }

  open(item, cx) { if (item?.url && !this.busy && !this.confirming) cx.spawn(() => openItem(item)); }
  rowClick(item, n, cx) { // a task has no page to open: the row only selects
    if (this.tab !== "task") this.open(item, cx);
    else if (!this.busy) { this.select(n); cx.notify(); }
  }

  showTab(id) { if (!this.confirming) { this.tab = id; this.select(0); } }
  dismiss() { if (!this.busy) closeOverlay(props().overlay); } // not close(): Herdr calls that when the overlay goes

  row(i, n, t) {
    const [key, jira, label] = [i.key ?? i.id, this.tab === "jira", startLabel(this.tab, i)];
    return listRow(i, this.tab, n === this.at, t, (_e, cx) => this.rowClick(i, n, cx), {
      label, shown: Boolean(label) && (n === this.at || this.hovered === key), busy: jira && this.busy === key, onStart: (cx) => { this.input.focus(); this.start(i, cx); }, // its click stops before the root's
      onHover: (h, cx) => { this.hovered = h ? key : (this.hovered === key ? null : this.hovered); cx.notify(); },
    }, idWidth(this.tab, this.lists[this.tab]));
  }

  escape(cx) {
    if (!this.confirming && !this.busy) return closeOverlay(props().overlay);
    this.confirming = null;
    cx.notify();
  }

  onKey(e, cx, items) {
    const k = e.key;
    if (k === "escape") { cx.stop_propagation(); return this.escape(cx); }
    if (k === "tab") this.showTab(nextTab(this.tabs(), this.tab, e.modifiers.shift)); // ignored while confirming, but must not reach Herdr
    else if (k === "down") this.select(Math.min(this.at + 1, items.length - 1));
    else if (k === "up") this.select(Math.max(this.at - 1, 0));
    else return;
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme();
    const items = this.items();
    this.at = Math.max(0, Math.min(this.at, items.length - 1));
    const l = this.lists[this.tab];
    const c = this.confirming;
    const status = l == null ? "Chargement…" : l.error ?? (items.length ? null : "Rien d'ouvert");
    const hint = footerText(this.tab, window()?.platform, c, Boolean(status), items[this.at]?.group);
    return v_flex()
      .id("start-work")
      .size_full().min_h(0).p(18).gap(10).bg(t.popover).text_size(13)
      .key_context("StartWork")
      // A press in the window can take the keyboard off the filter input, and Escape would then reach nothing of ours.
      .on_click(() => this.input.focus())
      .on_action("start_work_escape", (_e, cx) => this.escape(cx))
      .on_key_down((e, cx) => this.onKey(e, cx, items))
      .child(header(this.repo, this.tabs(), this.tab, this.lists, t, (id, cx) => { this.showTab(id); cx.notify(); }, () => this.dismiss()))
      .child(filterBox(this.input, t))
      .child(status ? div().p(10).text_color(t.muted).child(status) : this.tab === "task"
        ? h_flex().flex_1().min_h(0).gap(10).child(listBody(groupedRows(items, (i, n) => this.row(i, n, t), t), this.scroll).flex_1().min_w(0).h_full()).child(this.panel(items[this.at], t))
        : listBody(groupedRows(items, (i, n) => this.row(i, n, t), t), this.scroll).flex_1())
      .when(Boolean(hint), (el) => el.child(footer(hint, t)));
  }
}
