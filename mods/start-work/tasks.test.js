// Run: node mods/start-work/tasks.test.js
import assert from "node:assert/strict";
import { remainingWorkFile, parseTasks, repoWithoutJira, taskList, taskName, withMark, isoDay, launchedText, donePrompt, taskRank } from "./tasks.js";

// remainingWorkFile
assert.deepEqual(remainingWorkFile(["src/a.js", "docs/reste-a-faire.md"], "o/r"), { path: "docs/reste-a-faire.md" });
assert.deepEqual(remainingWorkFile(["TODO.md"], "o/r"), { path: "TODO.md" });
assert.deepEqual(remainingWorkFile(["docs/reste-a-faire.md", "notes/todo.md"], "o/r"), { path: "docs/reste-a-faire.md" });
assert.deepEqual(remainingWorkFile(["src/a.js"], "o/r"), { error: "Pas de reste à faire dans o/r. `/todo add` le crée dans docs/reste-a-faire.md." });
assert.deepEqual(remainingWorkFile(["a/todo.md", "b/TODO.md"], "o/r"), { error: "Plusieurs reste à faire : a/todo.md, b/TODO.md. Garde-en un seul, ou mets-le dans docs/." });
assert.deepEqual(remainingWorkFile(["docs/todo.md", "docs/x/reste-a-faire.md", "c/todo.md"], "o/r"), { error: "Plusieurs reste à faire : docs/todo.md, docs/x/reste-a-faire.md. Garde-en un seul, ou mets-le dans docs/." });

// parseTasks: fixture, line numbers on the left (not in the file).
const FIXTURE = [
  /* 0 */ "# Reste à faire", "", "Intro hors liste.", "",
  /* 4 */ "## Features", "",
  /* 6 */ "1. **Duels en concours Campagne** : les tableaux", "   ne couvrent que TAEI.", "   - sous-point",
  /* 9 */ "2. ~~**Fait**~~ (PR #135) Caduc : remplacé.", "3. [x] **Coché** : fini.", "4. [ ] **À cocher** : reste.",
  /* 12 */ "- **Puce** (#42, spec) : texte.", "- **Puce citée** : voir (PR #131).", "- Sans gras : texte `code`.",
  /* 15 */ "", "Paragraphe hors liste.",
  /* 17 */ "## Corrections", "", "5. **Correction** (#7, revue) : listée.", "6. ~~**Faite**~~", "- [x] **Cochée** : finie.",
  /* 22 */ "", "## Vérifications non faites", "", "- **Vérif** : ignorée.",
].join("\n");
const tasks = parseTasks(FIXTURE);
assert.deepEqual(tasks.map((t) => [t.key, t.id, t.title]), [
  ["t6", "1", "Duels en concours Campagne"], ["t11", "4", "À cocher"], ["t12", "#42", "Puce"],
  ["t13", "", "Puce citée"], ["t14", "", "Sans gras"], ["t19", "5", "Correction"],
]);
assert.deepEqual(tasks.map((t) => [t.group, t.section, t.issue]), [
  ["features", "Features", ""], ["features", "Features", ""], ["features", "Features", "#42"],
  ["features", "Features", ""], ["features", "Features", ""], ["corrections", "Corrections", "#7"],
]);
assert.equal(tasks[0].description, "**Duels en concours Campagne** : les tableaux\nne couvrent que TAEI.\n- sous-point");
assert.equal(tasks[1].description, "**À cocher** : reste.");
assert.equal(tasks[4].description, "Sans gras : texte `code`.");
assert.ok(tasks.every((t) => t.meta === ""));
// CRLF
assert.deepEqual(parseTasks(FIXTURE.replaceAll("\n", "\r\n")), tasks);
// Tab-indented continuation; [X] upper case is done.
assert.equal(parseTasks("## Features\n1. **A** : x\n\tsuite\n2. [X] **B** : y")[0].description, "**A** : x\nsuite");
// Features first whatever the file's order, case ignored; neither section → null; ### only closes the item.
const MIXED = parseTasks("## Features\n- **A** : a\n## corrections\n- **C** : c\n## features à venir \n- **F** : f");
assert.deepEqual(MIXED.map((t) => [t.title, t.group, t.section]), [["A", "features", "Features"], ["F", "features", "features à venir"], ["C", "corrections", "corrections"]]);
assert.deepEqual(parseTasks("## Correction à revoir\n- **A** : a").map((t) => [t.group, t.section]), [["corrections", "Correction à revoir"]]);
assert.deepEqual(parseTasks("## Corrections\n- ~~**A**~~"), []); // the section counts, not its points
assert.equal(parseTasks(""), null);
assert.equal(parseTasks("# Corrections\n- **A** : a"), null); // level 1: not a section
// The issue is the #n right after the bold title only.
const issues = (point) => parseTasks(`## Corrections\n${point}`).map((t) => t.issue);
assert.deepEqual(issues("- **A** : voir (#12)"), [""]);
assert.deepEqual(issues("- **A** (PR #12) : a"), [""]);
assert.deepEqual(issues("- Sans gras (#12)"), [""]);
assert.deepEqual(issues("- **Titre sur\n  deux lignes** (#12) : a"), [""]);
assert.deepEqual(issues("3. **A** (#12)"), ["#12"]); // no colon
assert.deepEqual(issues("- **A** (#327, #335) : a"), ["#327"]);
assert.equal(parseTasks("# Idées\n- **A** : a"), null);
assert.equal(parseTasks("## Features\n1. **A** : a\n### Détail\n   pas dans A")[0].description, "**A** : a");
// Points under a ### of the section are still listed.
assert.deepEqual(parseTasks("## Features\n### Lot 1\n- **A** : a").map((t) => t.title), ["A"]);
// Titles: backticks and italics removed.
assert.equal(parseTasks("## Features\n54. **`assets/print/scorecards-pdf.js` au-delà de 200 lignes** (*dette*) : x")[0].title, "assets/print/scorecards-pdf.js au-delà de 200 lignes");
assert.equal(parseTasks("## Features\n- Un *mot* sans gras")[0].title, "Un mot sans gras"); // no colon: the whole line

// Title: first line only, even without bold or colon.
assert.equal(parseTasks("## Features\n- Un mot sans gras\n  suite : x")[0].title, "Un mot sans gras");

// Fenced code: headings and items inside stay in the description (even unindented).
const FENCED = parseTasks("## Features\n- **A** : a\n```\n# cmd\n## Corrections\n- pas une tâche\n```\n- **B** : b");
assert.deepEqual(FENCED.map((t) => t.title), ["A", "B"]);
assert.equal(FENCED[0].description, "**A** : a\n```\n# cmd\n## Corrections\n- pas une tâche\n```");
assert.equal(parseTasks("## Features\n- **A** : a\n```\n## Corrections\n```\n- **B** : b").length, 2);

// repoWithoutJira / taskList / taskName
assert.equal(repoWithoutJira(true, { error: "x" }), true);
assert.equal(repoWithoutJira(false, { tasks: [] }), true);
assert.equal(repoWithoutJira(false, { tasks: null }), false);
assert.equal(repoWithoutJira(false, { error: "x" }), false);
assert.deepEqual(taskList({ error: "x" }), { error: "x" });
assert.deepEqual(taskList({ tasks: null }), []);
assert.equal(taskName({ title: "Recette navigateur des écrans du lot 5" }), "Recette navigateur des écrans");
// A Corrections point whose issue the Issues tab lists is left out; without that list, everything stays.
const [listed, unlisted, feature] = [{ group: "corrections", issue: "#12" }, { group: "corrections", issue: "" }, { group: "features", issue: "#12" }];
const found = { tasks: [feature, listed, unlisted] };
assert.deepEqual(taskList(found, [{ id: "#12", group: "toFix" }]), [feature, unlisted]);
assert.deepEqual(taskList(found, [{ id: "#12", group: "fixing" }]), [feature, unlisted]);
assert.deepEqual(taskList(found, [{ id: "#120" }]), found.tasks);
assert.deepEqual(taskList(found, []), found.tasks);
assert.deepEqual(taskList(found, { error: "HTTP 502" }), found.tasks);

// The mark of a launched task: the last line of its point, alone, in this exact form.
const MARK_LINE = "(lancée le 2026-12-23)", DAY = "2026-12-23";
const first = (md) => parseTasks(md)[0];
const marked = first(`## Features\n1. **A** (#12) : a\n   suite\n   ${MARK_LINE}\n\n2. **B** : b`);
assert.deepEqual([marked.launched, marked.description, marked.issue, marked.first, marked.last], [DAY, "**A** (#12) : a\nsuite", "#12", 1, 3]);
assert.equal(first(`## Corrections\n- **A** (#12) : a\n  ${MARK_LINE}`).id, "#12");
for (const point of [`1. **A** : vu ${MARK_LINE}`, `1. **A** : a\n   vu ${MARK_LINE}`, `1. **A** : a\n   ${MARK_LINE} puis`, `1. **A** : a\n   ${MARK_LINE}\n   suite`,
  `1. **A** : a\n   \`\`\`\n   ${MARK_LINE}\n   \`\`\``, `1. ${MARK_LINE}`, "1. **A** : a\n   (lancée le 23/12)"]) {
  const task = first(`## Features\n${point}`);
  assert.equal(task.launched, "", point);
  assert.equal(task.description, point.slice(3).replaceAll("\n   ", "\n"), point);
}

// withMark: one line added, every other byte kept; clearing gives the first text back.
const POINTS = {
  "one line": ["1. **A** : a\n2. **B** : b\n", "1. **A** : a\n   #\n2. **B** : b\n"],
  "blank line after": ["1. **A** : a\n\n2. **B** : b\n", "1. **A** : a\n   #\n\n2. **B** : b\n"],
  "no final newline": ["1. **A** : a", "1. **A** : a\n   #"],
  "continuation": ["1. **A** : a\n     suite\n", "1. **A** : a\n     suite\n     #\n"],
  "tab": ["1. **A** : a\n\tsuite\n", "1. **A** : a\n\tsuite\n\t#\n"],
  "sub-list": ["1. **A** : a\n   - s\n     - t\n", "1. **A** : a\n   - s\n     - t\n   #\n"],
  "code block": ["1. **A** : a\n   ```\n   x\n   ```\n2. **B** : b\n", "1. **A** : a\n   ```\n   x\n   ```\n   #\n2. **B** : b\n"],
  "code block never closed": ["1. **A** : a\n   ```\n   x\n", "1. **A** : a\n   ```\n   x\n   #\n"],
  "mark-like line in a code block": [`1. **A** : a\n   \`\`\`\n   ${MARK_LINE}\n   \`\`\`\n`, `1. **A** : a\n   \`\`\`\n   ${MARK_LINE}\n   \`\`\`\n   #\n`],
  "bullet": ["- **A** : a\n", "- **A** : a\n  #\n"],
  "unticked box": ["- [ ] **A** : a\n", "- [ ] **A** : a\n  #\n"],
  "empty point": ["- \n- **B** : b\n", "- \n  #\n- **B** : b\n"],
  "two digits": ["10. **A** : a\n", "10. **A** : a\n    #\n"],
  "replacement pattern": ["1. **A** : $& $1\n", "1. **A** : $& $1\n   #\n"],
  "CRLF": ["1. **A** : a\r\n   suite\r\n\r\n2. **B** : b\r\n", "1. **A** : a\r\n   suite\r\n   #\r\n\r\n2. **B** : b\r\n"],
};
for (const [name, points] of Object.entries(POINTS)) {
  const [before, after] = points.map((text) => `# R\n\nMis à jour le 2026-12-01.\n\n## Features\n${text}`);
  const dated = (day) => after.replace("#\n\nMis", "%").replace(/#(?=\r?\n|$)/, `(lancée le ${day})`).replace("%", "#\n\nMis");
  const task = first(before);
  assert.equal(withMark(before, task, DAY), dated(DAY), name);
  assert.equal(withMark(dated(DAY), task, DAY), dated(DAY), name); // same day: unchanged
  assert.equal(withMark(dated(DAY), task, "2027-01-02"), dated("2027-01-02"), name); // one mark only
  assert.equal(withMark(dated(DAY), task, ""), before, name);
  assert.equal(withMark(before, task, ""), before, name); // already cleared elsewhere
}
// The task is found by its section and description; gone, rewritten or done: null.
const TWIN = "## Features\n1. **A** : a\n## Corrections\n1. **A** : a\n1. **A** : a\n";
assert.equal(withMark(TWIN, parseTasks(TWIN)[1], DAY), `## Features\n1. **A** : a\n## Corrections\n1. **A** : a\n   ${MARK_LINE}\n1. **A** : a\n`);
const [A] = parseTasks("## Features\n1. **A** : a");
for (const md of ["## Features\n1. **A** : b", "## Features\n1. ~~**A**~~ : a", "## Corrections\n1. **A** : a", "# Idées", ""]) assert.equal(withMark(md, A, DAY), null, md);

// Dates: the local day.
assert.equal(isoDay(new Date(2026, 0, 5, 0, 30)), "2026-01-05");
assert.equal(isoDay(new Date(2026, 11, 23, 23, 30)), DAY);
assert.equal(launchedText(DAY, "2026-12-31"), "lancée le 23/12");
assert.equal(launchedText(DAY, "2027-01-01"), "lancée le 23/12/2026");
// donePrompt: the number then the title to check it, or the title alone; an issue is not a point number.
const done = (point) => donePrompt({ ...parseTasks(`## Corrections\n${point}`)[0], path: "docs/reste-a-faire.md" });
assert.equal(done("2. **Écrire** (#12) : x\n   suite\n   (lancée le 2026-12-23)"), "/todo done 2 (docs/reste-a-faire.md, section Corrections) : Écrire");
assert.equal(done("- **Titre** : x\n  suite"), "/todo done « Titre » (docs/reste-a-faire.md, section Corrections)");
assert.equal(done("- **Titre** (#12) : x"), "/todo done « Titre » (docs/reste-a-faire.md, section Corrections)");
// taskRank: where the selected task is in the refreshed list
{
  const [one, two, bullet] = parseTasks("## Features\n1. **A** : a\n2. **B** : b\n- **C** (#7) : c");
  const rank = (md, task) => taskRank(parseTasks(md), task);
  assert.equal(rank("## Features\n9. **Neuf** : n\n1. **A** : a\n2. **B** : b", two), 2); // same text
  assert.equal(rank("## Features\n5. **B** : b\n2. **Neuf** : n", two), 0); // same text wins over same number
  assert.equal(rank("## Features\n1. **A** : a\n2. **B** : précisé", two), 1); // rewritten: same number
  assert.equal(rank("## Features\n2. **B** : b\n## Corrections\n1. **A** : précisé", one), -1); // that number in the other section
  assert.equal(rank("## Features\n1. **A** : a", two), -1); // gone
  assert.equal(rank("## Features\n- **C** (#7) : précisé", bullet), -1); // rewritten without a number: gone, even with its issue
}
console.log("tasks ok");
