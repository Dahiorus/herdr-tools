// Run: node mods/start-work/rows.test.js
import assert from "node:assert/strict";
import { tree } from "./tree.js";
const { listRow, groupedRows, header, idWidth, descriptionPanel } = await import("./rows.js");

const theme = new Proxy({}, { get: (_t, name) => name }); // t.accent → "accent"
const start = { label: "Lancer", shown: true, busy: false, onStart() {}, onHover() {} };
const row = (tab, item) => tree(listRow(item, tab, false, theme, () => {}, start));
// The tag column is the only child 76 px wide.
const tagColumns = (drawn) => drawn.filter((call) => call[0] === "child" && JSON.stringify(call[1]).startsWith('["h_flex",["w",76]')).length;

// Tag column: kept, empty, on a grouped issue without a tag; none on a ticket.
const issue = { id: "#12", title: "Bug", meta: "alice", tag: undefined, url: "u12", group: "toFix" };
assert.equal(tagColumns(row("issue", issue)), 1);
assert.equal(tagColumns(row("issue", { ...issue, group: "fixing", tag: "PR #40", tagColor: "ansi2" })), 1);
assert.equal(tagColumns(row("jira", { id: "ABC-1", title: "Ticket", meta: "À faire", url: "u" })), 0);
// None on a task, grouped as it is: always empty, it would only shorten the title.
assert.equal(tagColumns(row("task", { key: "t1", id: "1", title: "A", meta: "", group: "corrections" })), 0);
// Nor a meta column (150 px), always empty too; a ticket keeps its own.
const columns = (drawn) => drawn.filter((call) => call[0] === "child").map((call) => call[1].find((c) => c[0] === "w")?.[1] ?? "flex");
const point = { key: "t1", id: "1", title: "A", meta: "", group: "corrections" };
const taskColumns = (item, list) => columns(tree(listRow(item, "task", false, theme, () => {}, start, idWidth("task", list))));
assert.deepEqual(columns(row("jira", { id: "ABC-1", title: "Ticket", meta: "À faire", url: "u" })), [90, "flex", 150, 80]);
assert.deepEqual(taskColumns(point, [point]), [48, "flex", 80]);
// Id column: none when no task of the list has an id; kept, empty, when another one has.
const bare = { ...point, id: "" };
assert.deepEqual(taskColumns(bare, [bare]), ["flex", 80]);
assert.deepEqual(taskColumns(bare, [bare, point]), [48, "flex", 80]);
assert.deepEqual(["pr", "issue", "jira"].map((tab) => idWidth(tab, [bare])), [90, 90, 90]);
// Titles count the rows shown, the header counts the whole list; no count while loading.
const TASKS = [["features", "A"], ["corrections", "B"], ["corrections", "C"]].map(([group, title], n) => ({ key: `t${n}`, id: "", title, meta: "", group }));
const drawnTitles = (items) => tree(groupedRows(items, (i) => i.title, theme)).map((r) => (Array.isArray(r) ? r.at(-1)[1] : r));
assert.deepEqual(drawnTitles(TASKS), ["FEATURES 1", "A", "CORRECTIONS 2", "B", "C"]);
assert.deepEqual(drawnTitles(TASKS.slice(2)), ["CORRECTIONS 1", "C"]);
const headerText = (task) => JSON.stringify(tree(header("o/r", [["task", "Tâches"]], "task", { task }, theme, () => {}, () => {})));
assert.ok(headerText(TASKS).includes('"Tâches 3"'));
assert.ok(headerText(null).includes('"Tâches"'));
// Whole rows, call by call: a task, an issue, a ticket; then the description panel.
const frame = (id, ...children) => ["h_flex", ["id", id], ["flex_none"], ["h", 32], ["px", 10], ["gap", 10], ["items_center"], ["rounded", 7], ["cursor_pointer"],
  ["hover", ["style", ["bg", "hover"]]], ["on_click", "fn"], ["on_hover", "fn"], ...children.map((el) => ["child", el])];
const idCell = (w, id) => ["div", ["w", w], ["flex_none"], ["truncate"], ["text_color", "accent"], ["child", id]];
const titleCell = (title) => ["div", ["flex_1"], ["truncate"], ["text_color", "foreground"], ["child", title]];
const metaCell = (meta) => ["div", ["w", 150], ["flex_none"], ["truncate"], ["text_right"], ["text_size", 11], ["text_color", "undefined"], ["child", meta]];
const outlined = (id) => ["div", ["id", id], ["flex_none"], ["px", 8], ["py", 2], ["rounded", 5], ["border_1"], ["border_color", "accent"], ["text_size", 11], ["text_color", "accent"]];
const startCell = (key) => ["h_flex", ["w", 80], ["flex_none"], ["justify_end"], ["child", [...outlined(`sw-start-${key}`), ["on_click", "fn"], ["child", "Lancer"]]]];
const taskRow = tree(listRow(point, "task", false, theme, () => {}, start, 48));
assert.deepEqual(taskRow, frame("sw-task-t1", idCell(48, "1"), titleCell("A"), startCell("t1")));
assert.deepEqual(row("issue", issue), frame("sw-issue-#12", idCell(90, "#12"), titleCell("Bug"), metaCell("alice"), ["h_flex", ["w", 76], ["flex_none"], ["justify_end"]], startCell("#12")));
assert.deepEqual(row("jira", { id: "ABC-1", title: "Ticket", meta: "À faire", url: "u" }), frame("sw-jira-ABC-1", idCell(90, "ABC-1"), titleCell("Ticket"), metaCell("À faire"), startCell("ABC-1")));
const markdown = ["child", ["TextView", ["markdown", "sw-md-t1", "**A** : a"]]];
// A launched task: its date right of the title, no other change; the year when it is not this one.
const dates = (launched) => tree(listRow({ ...point, launched }, "task", false, theme, () => {}, start, 48));
const thisYear = new Date().getFullYear();
const dateCell = (text) => ["child", ["div", ["flex_none"], ["text_size", 11], ["text_color", "dim"], ["child", text]]];
const without = dates("");
assert.deepEqual(without, taskRow);
const titleAt = without.findIndex((call) => JSON.stringify(call).includes('"flex_1"'));
for (const [launched, text] of [[`${thisYear}-12-23`, "lancée le 23/12"], ["2020-03-04", "lancée le 04/03/2020"]]) {
  assert.deepEqual(dates(launched), without.toSpliced(titleAt + 1, 0, dateCell(text)));
}
// Two buttons above the text, which scrolls alone.
const panelButton = (id, label) => ["child", [...outlined(id), ["cursor_pointer"], ["hover", ["style", ["bg", "hover"]]], ["on_click", "fn"], ["child", label]]];
const panel = (launched) => tree(descriptionPanel({ ...point, launched, description: "**A** : a" }, theme, { onMark() {}, onDone() {} }));
for (const [launched, label] of [["", "Marquer lancée"], ["2026-12-23", "Effacer la marque"]]) {
  assert.deepEqual(panel(launched), ["v_flex", ["w", 340], ["h_full"], ["flex_none"], ["p", 10], ["gap", 8], ["rounded", 7], ["bg", "background"],
    ["child", ["h_flex", ["flex_none"], ["gap", 8], panelButton("sw-mark", label), panelButton("sw-done", "Solder")]],
    ["child", ["v_flex", ["id", "sw-desc"], ["flex_1"], ["min_h", 0], ["overflow_y_scrollbar"], markdown]]]);
}
console.log("rows ok");
