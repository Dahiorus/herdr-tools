// Run: node mods/start-work/tasks.test.js
import assert from "node:assert/strict";
import { remainingWorkFile, parseTasks, repoWithoutJira, taskList, taskName } from "./tasks.js";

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
console.log("tasks ok");
