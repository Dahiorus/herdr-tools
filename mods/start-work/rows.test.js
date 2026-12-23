// Run: node mods/start-work/rows.test.js
import assert from "node:assert/strict";
import { tree } from "./tree.js";
const { listRow, groupedRows, header, idWidth } = await import("./rows.js");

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
console.log("rows ok");
