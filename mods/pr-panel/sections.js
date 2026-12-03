// One function per section of the PR panel: (panel, t, actions) -> element. The lifecycle lives in main.js.
import { div } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { STATUS_COLORS, APPROVALS_FOR_QA } from "./github.js";

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
// Type roles, as pr-agents: 15 PR title, 13 base, 12 rows, 11 metadata and labels.
const title = (text, t) => div().pt(4).text_size(11).font_semibold().text_color(t.dim).child(text.toUpperCase());
const link = (id, text, url, color, actions) =>
  div().id(id).cursor_pointer().text_color(color).hover((s) => s.underline()).on_click(() => actions.open(url)).child(text);
const button = (id, label, t, onClick) =>
  h_flex().id(id).flex_none().h(24).px(10).items_center().rounded(6).bg(t.solid).text_color(t.solid_foreground).text_size(12)
    .cursor_pointer().hover((s) => s.opacity(0.85)).on_click((_e, cx) => onClick(cx)).child(label);
const section = (...children) => v_flex().gap(4).children(children);
const chip = (text, color) => div().flex_none().px(6).py(1).rounded(4).border_1().border_color(color).text_size(11).text_color(color).child(text);
// running blinks; ok and ko differ by color only, so a failed check also says so in words.
const dot = (state, t) => {
  const d = div().size(7).rounded(4).flex_none();
  return state === "ok" ? d.bg(t.done) : state === "ko" ? d.bg(t.ansi1)
    : d.border_1().border_color(t.working).loop("opacity", { from: 0.3, to: 1, period: 1200 });
};
// Label on the left, value on the right; a rule between rows.
const table = (rows, t) => v_flex().rounded(8).border_1().border_color(t.border).overflow_hidden().text_size(12)
  .children(rows.filter(Boolean).map(([label, value], i) => h_flex().gap(8).px(10).py(8).items_start()
    .when(i > 0, (e) => e.border_t_1().border_color(t.border))
    .child(div().w(64).flex_none().pt(1).text_size(11).text_color(t.dim).child(label))
    .child(v_flex().flex_1().min_w(0).gap(3).child(value))));

export const message = (text, t) => div().p(10).text_color(t.muted).child(text);
export const loading = (t) => div().p(10).text_color(t.muted).frames(FRAMES.map((f) => `${f} Chargement…`), 90);

export const headerOf = (pr, t, actions) =>
  v_flex().gap(6)
    .child(h_flex().gap(8).items_start()
      .child(div().flex_1().min_w(0).text_size(15).font_semibold().child(link(`pr-title-${pr.number}`, pr.title, pr.url, t.foreground, actions)))
      .child(div().id("pr-menu").flex_none().cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground)).on_click((e, cx) => actions.menu(pr, e, cx)).child("⋯"))
      .child(actions.busy?.() ? div().flex_none().text_color(t.muted).frames(FRAMES, 90)
        : div().id("pr-refresh").flex_none().cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => actions.refresh(cx)).child("↻")))
    .child(h_flex().flex_wrap().gap(6).items_center().text_size(11)
      .child(div().text_color(t.muted).child(`#${pr.number}`))
      .child(chip(pr.status, t[STATUS_COLORS[pr.status]] ?? t.muted))
      .child(div().text_color(t.ansi2).child(`+${pr.diff.additions}`))
      .child(div().text_color(t.ansi1).child(`−${pr.diff.deletions}`))
      .child(div().text_color(t.dim).child(`${pr.diff.files} fichiers`)));

const STATE_TEXT = { ok: "réussi", ko: "en échec", running: "en cours" };

const reviewRow = (pr, t) => {
  const blocked = pr.reviewers.some((r) => r.state !== "APPROVED");
  const approved = pr.reviewers.filter((r) => r.state === "APPROVED").length >= APPROVALS_FOR_QA;
  return ["Relecture", h_flex().flex_wrap().gap(6).items_center()
    .child(chip(pr.approvals, blocked ? t.ansi1 : approved ? t.done : t.muted))
    .children(pr.reviewers.map((r) => chip(`${r.login} ${r.state === "APPROVED" ? "✓" : "✗"}`, r.state === "APPROVED" ? t.done : t.ansi1)))];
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
    .when(Boolean(pr.mine && th.pending), (e) => e.child(chip("à toi", t.ansi3))),
  th.comments.map((c) => post(c, t)), t);

export const discussionOfPr = (pr, t, actions) => {
  const d = pr.discussion;
  const head = h_flex().gap(8).items_center()
    .child(div().flex_1().child(title("Fils et commentaires", t)))
    .when(Boolean(pr.mine && d?.pending), (el) => el
      .child(div().text_size(11).text_color(t.ansi3).child(`${d.pending} en attente`))
      .child(button(`pr-comments-${pr.number}`, "Retours", t, () => actions.agent(pr.number, "comments"))));
  if (!d) return section(head, div().text_size(12).text_color(t.muted).child("Fils non récupérés"));
  const notes = d.notes.length > 0 && card(`pr-notes-${pr.number}`,
    div().px(10).py(5).bg(t.raised).text_size(11).text_color(t.dim).child("Hors fil"),
    d.notes.map((n) => post(n, t)), t);
  return v_flex().gap(8).child(head)
    .children(d.threads.map((th, i) => threadCard(pr, th, i, t)))
    .when(Boolean(notes), (e) => e.child(notes));
};

export const bodyOf = (pr, t) =>
  section(title("Description", t),
    pr.body ? div().text_size(13).child(TextView.markdown(`pr-body-${pr.number}`, pr.body)) : div().text_size(12).text_color(t.muted).child("Pas de description"));

const prView = (pr, t, actions) =>
  v_flex().gap(12).p(12).border_t_1().border_color(t.border)
    .child(headerOf(pr, t, actions))
    .child(statusOf(pr, t, actions))
    .child(discussionOfPr(pr, t, actions))
    .child(bodyOf(pr, t));

// The ⋯ popup: one row per action, as Herdr's own menus.
export const menuBody = (items, t, pick) => v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
  .children(items.map((a, i) => h_flex().id(`pr-action-${i}`).h(31).px(8).rounded(7).items_center().text_color(t.foreground)
    .hover((el) => el.bg(t.hover)).on_click(() => pick(a)).child(a.label)));

const retry = (t, actions) => actions.busy?.() ? loading(t) : div().id("pr-retry").px(10).text_color(t.accent).cursor_pointer().on_click((_e, cx) => actions.refresh(cx)).child("↻ Réessayer");

export const noPrMessage = (panel) => panel.merged ? `PR #${panel.merged} de ${panel.branch} fusionnée` : `Pas de PR pour ${panel.branch}`;

// panel: null (loading) or what loadPanel returned.
export const panelBody = (panel, t, actions) => {
  const v = v_flex().id("pr-panel").size_full().overflow_y_scrollbar();
  if (!panel) return v.child(loading(t));
  switch (panel.kind) {
    case "noterminal": return v.child(message("Pas de terminal", t));
    case "none": return v.child(message("Pas de repo GitHub", t));
    case "nobranch": return v.child(message("Pas de branche", t));
    case "nopr": return v.child(message(noPrMessage(panel), t)).child(h_flex().items_center().gap(8).px(10)
      .when(!panel.merged, (r) => r.child(button("pr-push", "Créer la PR", t, () => actions.push())))
      .child(retry(t, actions)));
    case "error": return v.child(message(panel.message, t)).child(retry(t, actions));
    default: return v.children(panel.prs.map((pr) => prView(pr, t, actions)));
  }
};
