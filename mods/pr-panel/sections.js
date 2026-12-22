// One function per section of the PR panel: (panel, t, actions) -> element. The lifecycle lives in main.js.
import { div } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { STATUS_COLORS, APPROVALS_FOR_QA } from "./github.js";

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
// Type roles, as pr-agents: 15 PR title, 13 base, 12 rows, 11 metadata and labels.
// t.hud (props.look "jarvis"): cards, Orbitron headings and outlined buttons of the Jarvis HUD, in the theme's colors.
const [HEAD, MONO] = ["Orbitron", "JetBrains Mono"];
export const hudTheme = (t) => ({ ...t, hud: true, dim: t.muted }); // dim is too dark to read on the HUD's cards
const hudCard = (heading, right, body, t) => v_flex().gap(10).p(12).rounded(8).bg(t.surface).border_1().border_color(t.border)
  .child(h_flex().gap(6).items_center()
    .child(div().w(3).h(10).rounded(1).flex_none().bg(t.accent))
    .child(div().flex_1().min_w(0).truncate().text_size(10).font_family(HEAD).font_semibold().text_color(t.accent).child(heading.toUpperCase()))
    .children(right.filter(Boolean)))
  .child(body);
const title = (text, t) => div().pt(4).text_size(11).font_semibold().text_color(t.dim).child(text.toUpperCase());
const link = (id, text, url, color, actions) =>
  div().id(id).cursor_pointer().text_color(color).hover((s) => s.underline()).on_click(() => actions.open(url)).child(text);
const button = (id, label, t, onClick) => t.hud
  ? h_flex().id(id).flex_none().h(24).px(9).items_center().rounded(5).border_1().border_color(t.input).bg(t.selected).text_color(t.accent)
    .text_size(10).font_family(HEAD).cursor_pointer().hover((s) => s.border_color(t.accent)).on_click((_e, cx) => onClick(cx)).child(label.toUpperCase())
  :
  h_flex().id(id).flex_none().h(24).px(10).items_center().rounded(6).bg(t.solid).text_color(t.solid_foreground).text_size(12)
    .cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => onClick(cx)).child(label);
const section = (...children) => v_flex().gap(4).children(children);
const chip = (text, color, t) => {
  const c = div().flex_none().px(6).py(1).border_1().border_color(color).text_color(color);
  return t.hud ? c.rounded(3).text_size(10).font_family(MONO).child(text) : c.rounded(4).text_size(11).child(text);
};
const iconButton = (id, icon, t, onClick) => {
  const b = div().id(id).flex_none().cursor_pointer().text_color(t.muted).on_click(onClick).child(icon);
  return t.hud ? b.size(24).flex().items_center().justify_center().rounded(6).border_1().border_color(t.border).hover((s) => s.text_color(t.accent).border_color(t.input))
    : b.hover((s) => s.text_color(t.foreground));
};
// running blinks; ok and ko differ by color only, so a failed check also says so in words.
const dot = (state, t) => {
  const d = div().size(7).rounded(4).flex_none();
  return state === "ok" ? d.bg(t.done) : state === "ko" ? d.bg(t.ansi1)
    : d.border_1().border_color(t.working).loop("opacity", { from: 0.3, to: 1, period: 1200 });
};
// Label on the left, value on the right; a rule between rows.
const table = (rows, t) => v_flex().text_size(12).when(!t.hud, (e) => e.rounded(8).border_1().border_color(t.border).overflow_hidden())
  .children(rows.filter(Boolean).map(([label, value], i) => h_flex().gap(8).px(t.hud ? 0 : 10).py(8).items_start()
    .when(i > 0, (e) => e.border_t_1().border_color(t.border))
    .child(div().w(t.hud ? 72 : 64).flex_none().pt(1).text_size(11).text_color(t.dim).when(Boolean(t.hud), (e) => e.text_size(9).pt(3).font_family(HEAD)).child(t.hud ? label.toUpperCase() : label))
    .child(v_flex().flex_1().min_w(0).gap(3).child(value))));

export const message = (text, t) => div().p(10).text_color(t.muted).child(text);
export const loading = (t) => div().p(10).text_color(t.muted).frames(FRAMES.map((f) => `${f} Chargement…`), 90);

const headerButtons = (pr, t, actions) => [
  iconButton("pr-menu", "⋯", t, (e, cx) => actions.menu(pr, e, cx)),
  actions.busy?.() ? div().flex_none().text_color(t.muted).when(Boolean(t.hud), (e) => e.w(24).text_center()).frames(FRAMES, 90)
    : iconButton("pr-refresh", "↻", t, (_e, cx) => actions.refresh(cx))];

export const headerOf = (pr, t, actions) =>
  v_flex().gap(6)
    .child(h_flex().gap(8).items_start()
      .child(div().flex_1().min_w(0).text_size(15).font_semibold().child(link(`pr-title-${pr.number}`, pr.title, pr.url, t.foreground, actions)))
      .when(!t.hud, (e) => e.children(headerButtons(pr, t, actions))))
    .child(h_flex().flex_wrap().gap(6).items_center().text_size(11).when(Boolean(t.hud), (e) => e.font_family(MONO).text_size(10))
      .when(!t.hud, (e) => e.child(div().text_color(t.muted).child(`#${pr.number}`)))
      .child(chip(pr.status, t[STATUS_COLORS[pr.status]] ?? t.muted, t))
      .child(div().text_color(t.ansi2).child(`+${pr.diff.additions}`))
      .child(div().text_color(t.ansi1).child(`−${pr.diff.deletions}`))
      .child(div().text_color(t.dim).child(`${pr.diff.files} fichiers`)));

const STATE_TEXT = { ok: "réussi", ko: "en échec", running: "en cours" };

const reviewRow = (pr, t) => {
  const blocked = pr.reviewers.some((r) => r.state !== "APPROVED");
  const approved = pr.reviewers.filter((r) => r.state === "APPROVED").length >= APPROVALS_FOR_QA;
  return ["Relecture", h_flex().flex_wrap().gap(6).items_center()
    .child(chip(pr.approvals, blocked ? t.ansi1 : approved ? t.done : t.muted, t))
    .children(pr.reviewers.map((r) => chip(`${r.login} ${r.state === "APPROVED" ? "✓" : "✗"}`, r.state === "APPROVED" ? t.done : t.ansi1, t)))];
};

// Summary line folds the list of every check but Sonar's; the fold is the view's (actions.isOpen / toggle).
const checksRow = (pr, t, actions) => {
  const { ci, list } = pr.checks;
  if (!ci) return null;
  const open = actions.isOpen(pr.number);
  return ["Checks", v_flex().gap(3)
    .child(h_flex().id(`pr-checks-${pr.number}`).gap(8).items_center().cursor_pointer().hover((s) => s.opacity(0.8))
      .on_click((_e, cx) => actions.toggle(pr.number, cx))
      .child(dot(ci.state, t)).child(div().flex_1().min_w(0).truncate().child(ci.text))
      .child(div().flex_none().text_color(t.dim).child(open ? "⌄" : "›")))
    .when(open, (e) => e.children(list.map((c, i) =>
      h_flex().id(`pr-check-${pr.number}-${i}`).h(22).gap(8).items_center().rounded(4).text_size(11)
        .when(Boolean(c.url), (r) => r.cursor_pointer().hover((s) => s.bg(t.hover)).on_click(() => actions.open(c.url)))
        .child(dot(c.state, t)).child(div().flex_1().min_w(0).truncate().child(c.state === "ko" ? `${c.name} · échec` : c.name)))))];
};

const sonarRow = (pr, t, actions) => {
  const { sonar } = pr.checks;
  return sonar && ["Sonar", h_flex().id(`pr-sonar-${pr.number}`).gap(8).items_center()
    .when(Boolean(sonar.url), (r) => r.cursor_pointer().hover((s) => s.opacity(0.8)).on_click(() => actions.open(sonar.url)))
    .child(dot(sonar.state, t)).child(div().child(STATE_TEXT[sonar.state]))];
};

const askedRow = (pr, t, actions) => pr.reviewAsked && ["Pour toi", h_flex().gap(8).items_center()
  .child(div().flex_1().text_color(t.ansi3).child("Relecture demandée"))
  .child(button(`pr-review-${pr.number}`, "Relire", t, () => actions.agent(pr.number, "review")))];

// My PR: an agent tab on /pr switch; the branch is already checked out here.
const workRow = (pr, t, actions) => pr.mine && ["Travailler", h_flex().gap(6).items_center()
  .child(button(`pr-switch-${pr.number}`, "Reprendre", t, () => actions.agent(pr.number, "switch")))];

// My PR: squash and merge go through /pr in an agent tab, which keeps its checks (draft refused, confirmations).
const shipRow = (pr, t, actions) => pr.mine && ["Livrer", h_flex().gap(6).items_center()
  .child(button(`pr-squash-${pr.number}`, "Squash", t, () => actions.agent(pr.number, "squash")))
  .child(button(`pr-merge-${pr.number}`, "Merge", t, () => actions.agent(pr.number, "merge")))];

export const statusOf = (pr, t, actions) =>
  table([reviewRow(pr, t), checksRow(pr, t, actions), sonarRow(pr, t, actions), askedRow(pr, t, actions), workRow(pr, t, actions), shipRow(pr, t, actions)], t);

// First non-empty line of a comment, cut at 200 characters.
const gist = (body) => {
  const first = body.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return first.length > 200 ? `${first.slice(0, 200)}…` : first;
};
// A message: author in bold, then its gist; bots in grey.
const post = (c, t) => v_flex().gap(1).px(10).py(6).text_size(12)
  .child(div().text_size(11).font_semibold().text_color(c.bot ? t.dim : t.foreground).child(c.author))
  .child(div().text_color(c.bot ? t.dim : t.muted).child(gist(c.body)));
// A card like the status table: a header band, then one message per row with a rule between them.
const card = (id, head, messages, t) => v_flex().id(id).rounded(8).border_1().border_color(t.border).overflow_hidden()
  .child(head)
  .children(messages.map((m, i) => m.border_t_1().border_color(t.border).when(i > 0, (e) => e.pl(20))));
const threadCard = (pr, th, i, t) => card(`pr-thread-${pr.number}-${i}`,
  h_flex().gap(8).items_center().px(10).py(5).bg(t.raised).text_size(11)
    .child(div().flex_1().min_w(0).truncate().text_color(t.accent).child(th.where))
    .when(Boolean(pr.mine && th.pending), (e) => e.child(chip("à toi", t.ansi3, t))),
  th.comments.map((c) => post(c, t)), t);

const pendingOf = (pr, t, actions) => pr.mine && pr.discussion?.pending ? [
  div().when(Boolean(t.hud), (e) => e.flex_none()).text_size(11).text_color(t.ansi3).child(`${pr.discussion.pending} en attente`),
  button(`pr-comments-${pr.number}`, "Retours", t, () => actions.agent(pr.number, "comments"))] : [];

const hint = (text, t) => div().text_size(12).text_color(t.muted).child(text);

export const discussionOfPr = (pr, t, actions) => {
  const d = pr.discussion;
  const pending = pendingOf(pr, t, actions);
  const wrap = (...items) => t.hud ? hudCard("Fils et commentaires", pending, v_flex().gap(8).children(items), t)
    : v_flex().gap(d ? 8 : 4).child(h_flex().gap(8).items_center().child(div().flex_1().child(title("Fils et commentaires", t))).children(pending)).children(items);
  if (!d) return wrap(hint("Fils non récupérés", t));
  const notes = d.notes.length > 0 && card(`pr-notes-${pr.number}`,
    div().px(10).py(5).bg(t.raised).text_size(11).text_color(t.dim).child("Hors fil"),
    d.notes.map((n) => post(n, t)), t);
  if (t.hud && !d.threads.length && !notes) return wrap(hint("Aucun fil en cours", t));
  return wrap(...d.threads.map((th, i) => threadCard(pr, th, i, t)), ...(notes ? [notes] : []));
};

export const bodyOf = (pr, t) => {
  const body = pr.body ? div().text_size(t.hud ? 12 : 13).child(TextView.markdown(`pr-body-${pr.number}`, pr.body)) : hint("Pas de description", t);
  return t.hud ? hudCard("Description", [], body, t) : section(title("Description", t), body);
};

const hudView = (pr, t, actions) => v_flex().gap(10)
  .child(hudCard(`Pull request · #${pr.number}`, headerButtons(pr, t, actions), headerOf(pr, t, actions), t))
  .child(hudCard("État", [], statusOf(pr, t, actions), t))
  .child(discussionOfPr(pr, t, actions))
  .child(bodyOf(pr, t));

const prView = (pr, t, actions) => t.hud ? hudView(pr, t, actions) :
  v_flex().gap(12).p(12).border_t_1().border_color(t.border)
    .child(headerOf(pr, t, actions))
    .child(statusOf(pr, t, actions))
    .child(discussionOfPr(pr, t, actions))
    .child(bodyOf(pr, t));

// The ⋯ popup: one row per action, as Herdr's own menus.
export const menuBody = (items, t, pick) => v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
  .children(items.map((a, i) => h_flex().id(`pr-action-${i}`).h(31).px(8).rounded(7).items_center().text_color(t.foreground)
    .hover((el) => el.bg(t.hover)).on_click(() => pick(a)).child(a.label)));

const retry = (t, actions) => actions.busy?.() ? loading(t) : t.hud ? button("pr-retry", "Réessayer", t, (cx) => actions.refresh(cx)) : div().id("pr-retry").px(10).text_color(t.accent).cursor_pointer().on_click((_e, cx) => actions.refresh(cx)).child("↻ Réessayer");

export const noPrMessage = (panel) => panel.merged ? `PR #${panel.merged} de ${panel.branch} fusionnée` : `Pas de PR pour ${panel.branch}`;

// The states without a PR: a text, then its buttons; one card in the HUD.
const emptyBody = (text, t, buttons = []) => t.hud
  ? [hudCard("Pull request", [], v_flex().gap(10).child(hint(text, t)).when(buttons.length > 0, (e) => e.child(h_flex().items_center().gap(8).children(buttons))), t)]
  : [message(text, t), ...(buttons.length ? [h_flex().items_center().gap(8).px(10).children(buttons)] : [])];

// panel: null (loading) or what loadPanel returned.
export const panelBody = (panel, t, actions) => {
  const v = v_flex().id("pr-panel").size_full().overflow_y_scrollbar().when(Boolean(t.hud), (e) => e.p(10).gap(10).bg(t.canvas));
  if (!panel) return v.child(loading(t));
  switch (panel.kind) {
    case "noterminal": return v.children(emptyBody("Pas de terminal", t));
    case "none": return v.children(emptyBody("Pas de repo GitHub", t));
    case "nobranch": return v.children(emptyBody("Pas de branche", t));
    case "nopr": return v.children(emptyBody(noPrMessage(panel), t,
      [!panel.merged && button("pr-push", "Créer la PR", t, () => actions.push()), retry(t, actions)].filter(Boolean)));
    case "error": return v.children(t.hud ? emptyBody(panel.message, t, [retry(t, actions)]) : [message(panel.message, t), retry(t, actions)]); // the link has its own padding
    default: return v.children(panel.prs.map((pr) => prView(pr, t, actions)));
  }
};
