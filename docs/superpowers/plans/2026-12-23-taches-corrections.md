# Corrections dans l'onglet Tâches — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** l'onglet Tâches de Start work liste les points ouverts de Features et de Corrections en deux groupes, et lance
une correction avec `/bugfix`.

**Architecture :** deux entrées de plus dans `GROUPS` (`github.js`) donnent titres, comptes, défilement et bouton.
`parseTasks` (`tasks.js`) range chaque point dans son groupe, `taskTask` (`start.js`) prend la skill du groupe et nomme la
section. `taskList` retire les points de Corrections dont l'onglet Issues montre déjà l'issue, et
`loadThird` attend donc cette liste.

**Tech Stack :** mod Herdr en JavaScript (gpui-kit) ; tests `node <fichier>.test.js` avec `node:assert/strict`.

**Spec :** `docs/superpowers/specs/2026-12-23-taches-corrections-design.md`

## Global Constraints

- Prompt : `/feature` ou `/bugfix`, puis `<description> (<chemin>, section <titre exact>[, point N | , issue #n])`.
- Titres de groupe : « Features », puis « Corrections », quel que soit le titre exact de la section.
- Pied d'une tâche : « Ctrl+Entrée lancer le travail » (« Cmd+Entrée » sur macOS), jamais « Entrée ouvrir ».
- `mods/pr-panel/{start,github}.js` sont des copies exactes de celles de `start-work` : les recopier dans le même commit.
  `mods/start-work/fake.js` a aussi sa copie : ne pas le modifier.
- `mods/mission-control-jarvis/` est hors git : après chaque changement de `start.js` ou `github.js`, lancer
  `patches/mission-control.sh` **sans argument**, jamais `save`. Rien à commiter de ce dossier.
- Grille `~/.claude/grille-qualite.md` ; vocabulaire de `docs/domaine.md`. Commentaires en anglais, sauf `tasks.js`
  (français, comme aujourd'hui).
- Chaque commit se termine par `Co-Authored-By: <modèle de l'implémenteur>`.

Toute la suite, citée plus bas « suite complète » (attendu : aucune ligne `ÉCHEC`) :

```bash
for f in mods/*/*.test.js; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done
```

Copies, citées plus bas « recopier » (attendu : `Mission Control à jour`) :

```bash
cp mods/start-work/start.js mods/start-work/github.js mods/pr-panel/
patches/mission-control.sh && patches/mission-control.sh check
```

## Review Focus

Entrées que la spec implique sans en faire un critère ; chacune a son test dans la tâche citée.

1. `↓` pendant « Chargement… » : la première tâche est sélectionnée quand la liste arrive (Task 5).
2. Issue `#120` listée, point de Corrections citant `#12` : il reste listé (Task 5).
3. Titre de section suivi d'espaces (`## Corrections  `) : le prompt nomme la section sans ces espaces (Task 4).
4. Titre en gras coupé sur deux lignes avant `(#12)` : issue non reconnue, le point reste listé (Task 4).
5. Point citant plusieurs issues (`(#327, #335)`) : seule la première compte (Task 4).

## Découpage en PR

Fichiers hors tests, spec et plans : `mods/start-work/{tasks,github,start,rows,launch,jiraTab,main}.js`,
`mods/pr-panel/{github,start}.js`, `README.md`, `docs/domaine.md` et `docs/reste-a-faire.md`, soit 12. Sous le seuil de
~15 : **une seule PR**, une seule story (P1). Aucune tâche parallélisable : elles partagent leurs fichiers.

## Table de traçabilité

| Exigence (spec) | Tâche | Test qui la prouve |
|---|---|---|
| §5 colonne de tag : présente sur une issue groupée sans tag, absente sur un ticket | 1 | `rows.test.js` « Tag column » |
| §5 arbre PR, Issues et Jira identique avant et après | 3 | `compare.mjs` (jetable), lancé contre `main` |
| §7 `footerText`, `taskTask`, `main.js` sous 200 lignes | 2 | tests existants inchangés, verts ; `wc -l` |
| §4 deux groupes titrés, comptes, filtre, en-tête | 3 | `rows.test.js` « Titles count » |
| §4 pas de colonne de tag sur une tâche | 3 | `rows.test.js` « None on a task » |
| §4, §5 ni colonne de droite, ni colonne de numéro vide sur une tâche | recette | `rows.test.js` « Nor a meta column », « Id column » |
| §4 pied, bouton « Lancer » des deux groupes | 3 | `start.test.js`, boucle sur les deux groupes |
| §4 Features d'abord, sections de même sorte réunies, casse ignorée | 4 | `tasks.test.js` `MIXED` |
| §4 points rayés ou cochés, autres sections ignorées | 4 | `tasks.test.js` `FIXTURE` |
| §4 prompts du tableau, numéros répétés | 4 | `start.test.js` (six prompts), `main.test.js` `BOTH` |
| §4 bouton et `Ctrl+Entrée` : même prompt ; `↓`/`↑` d'un groupe à l'autre | 4 | `main.test.js` `BOTH` (deux blocs) |
| §4 choix de l'onglet : Corrections seule, aucune section, source Jira | 4 | `main.test.js` `CORRECTIONS` ; existants l. 340-348 et 356 |
| §4 point de Corrections caché si son issue est listée (deux groupes d'issues) | 5 | `tasks.test.js` `taskList`, `main.test.js` `gated` |
| §4 numérotée et citant une issue ; `#n` ailleurs dans le texte | 4, 5 | `tasks.test.js` `issues(…)`, puis `taskList` |
| §4 Features citant une issue listée : reste | 5 | `tasks.test.js` `taskList` (`feature`) |
| §4 issue absente, Issues ou profils en erreur : listée | 5 | `tasks.test.js` ; `main.test.js` « issues in error » |
| §4 « Chargement… », ordre d'arrivée, erreur qui attend, Jira qui n'attend pas | 5 | `main.test.js`, blocs `gated` |
| §4 onglet redessiné pendant l'attente des issues, puis à l'arrivée de la liste | 7, review I1 | `main.test.js` « drawn while the issues are pending », « drawn again once its list is there » |
| « Les sections lues » : points sous un titre `###` toujours listés | review I2 | `tasks.test.js` « Points under a ### » |
| §4 tout caché : onglet Tâches, « Rien d'ouvert » | 5 | `main.test.js` « every Corrections point hidden » |
| §4 ticket, issue et PR se lancent comme avant | 2 à 5 | `start.test.js` et `main.test.js` existants, attendus inchangés |
| §3 comptes sur les vrais fichiers | 6 | commande sur GECCO et `claude-config` |
| — doc du projet | 6 | `git grep` des termes retirés |

Usages relevés à l'étape 1b, tous dans la Portée de la spec :

| Fichier | Usages | Ce qui fige l'inchangé |
|---|---|---|
| `tasks.js` | `launch.js` (`parseTasks`), `main.js` (`taskList`, `repoWithoutJira`, `taskName`) | `tasks.test.js` |
| `github.js` `GROUPS` | `start.js` (`groupOf`), `rows.js` (`groupLayout`), `main.js` (`listIndex`), copies | `github.test.js`, `copies.test.js` |
| `start.js` `agentTask` | `main.js` (`launch`), `mission-control-jarvis/skills.js` (tickets seulement) | `start.test.js`, `skills.test.js` |
| `start.js` `footerText` | `main.js` (`render`) | `start.test.js` l. 8-10, 23-25, 86-92, 106-120 |
| `rows.js` `listRow` | `main.js` (`row`) | `rows.test.js`, `compare.mjs` |
| `loadThird` | `main.js` (`load`, deux appels) | `main.test.js` l. 318-365 |

`/bugfix` prend une description libre : le format du prompt lui convient sans changement.

---

### Task 1 : Figer la colonne de tag

**Spec :** §5

**Files :**
- Create : `mods/start-work/tree.js`, `mods/start-work/rows.test.js`
- Modify : `README.md` (liste des commandes de test)

**Interfaces :**
- Produces : `tree(x)`, qui rend un élément dessiné en tableaux `[kind, [method, ...args], …]`, chaque fonction devenant
  `"fn"`. Importer `tree.js` remplace `gpui-kit` et `gpui-base` pour les imports dynamiques qui suivent.

- [ ] **Step 1 : écrire le faux kit enregistreur**

`mods/start-work/tree.js`

```js
// Tests only: a gpui-kit and gpui-base that keep every call, so a test can read what rows.js draws.
// Import it before rows.js, then load rows.js with `await import(...)`. fake.js keeps ids and handlers only.
import { registerHooks } from "node:module";

const SELF = import.meta.url;
registerHooks({ resolve: (spec, ctx, next) => (["gpui-kit", "gpui-base"].includes(spec) ? { url: SELF, shortCircuit: true } : next(spec, ctx)) });

const CALLS = Symbol("calls");
// An element as nested arrays: [kind, [method, ...args], ...]; a callback is "fn".
export const tree = (x) => (x?.[CALLS] ? x[CALLS].map(tree) : Array.isArray(x) ? x.map(tree) : typeof x === "function" ? "fn" : x);

const RUN = { // the callbacks that draw: their calls are kept in place
  when: (el, on, draw) => { if (on) draw(el); },
  hover: (el, style) => el[CALLS].push(["hover", style(element("style"))]),
};
function element(kind) {
  const calls = [kind];
  const el = new Proxy({}, {
    get: (_t, k) => (k === CALLS ? calls : typeof k === "symbol" ? undefined : (...args) => { (RUN[k] ?? ((_el, ...a) => calls.push([k, ...a])))(el, ...args); return el; }),
  });
  return el;
}
export const [div, h_flex, v_flex] = ["div", "h_flex", "v_flex"].map((kind) => () => element(kind));
export const Input = { new: () => element("Input") };
export const TextView = { markdown: (id, text) => element("TextView").markdown(id, text) };
```

- [ ] **Step 2 : écrire le test de caractérisation**

`mods/start-work/rows.test.js`

```js
// Run: node mods/start-work/rows.test.js
import assert from "node:assert/strict";
import { tree } from "./tree.js";
const { listRow } = await import("./rows.js");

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
console.log("rows ok");
```

- [ ] **Step 3 : vert sur le code actuel, puis rouge par mutation**

Run : `node mods/start-work/rows.test.js`. Attendu : `rows ok`.
Rouge attendu : par mutation (dans `listRow`, remplacer `Boolean(i.tag || i.group)` par `Boolean(i.tag)`, puis par
`true`) : `AssertionError` chaque fois. Défaire la mutation par l'édition inverse.

- [ ] **Step 4 : ajouter `node mods/start-work/rows.test.js` à la liste des tests du README**

Avec ce qu'il vérifie : la colonne de tag et les titres de groupe. Dire aussi, là où le README présente `fake.js`, que
`tree.js` garde chaque appel au kit, pour comparer un rendu.

- [ ] **Step 5 : suite complète, puis commit**

```bash
git add mods/start-work/tree.js mods/start-work/rows.test.js README.md
git commit -m "✅ Start work : colonne de tag figée par un test" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : Refacto sans changement de comportement

**Spec :** §7

**Files :**
- Modify : `mods/start-work/start.js`, `mods/start-work/main.js`, `mods/start-work/jiraTab.js`, `mods/pr-panel/start.js` (copie)
- Test : `start.test.js` et `main.test.js`, **aucun attendu changé**

**Interfaces :**
- Produces : `loadThird(view, noJiraProfile, on, cx)` exportée par `jiraTab.js` ; `oneLine(text)` interne à `start.js`.

- [ ] **Step 1 : `start.js`, sortir `oneLine` de `taskTask`**

```js
const oneLine = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean).join(" ");
const taskTask = (t) => `/feature ${oneLine(t.description)} (${t.path}${taskRef(t.id)})`;
```

- [ ] **Step 2 : `start.js`, `footerText` en retours anticipés, même sortie**

```js
export const footerText = (tab, platform, confirming, empty, group) => {
  if (confirming) return `${confirming.item.id} est attribué à ${confirming.item.assigneeName}. Le prendre ? Entrée oui · Échap non`;
  if (empty || (tab === "pr" && !group)) return null;
  const key = platform === "macos" ? "Cmd" : "Ctrl";
  if (group) return groupFooter(key, group);
  const launch = `${key}+Entrée lancer le travail`;
  return tab === "task" ? launch : `Entrée ouvrir · ${launch}`;
};
```

- [ ] **Step 3 : déplacer `loadThird` de `main.js` vers `jiraTab.js`**

Avec son commentaire ; `this` devient le paramètre `view`. Les deux appels de `load` deviennent
`loadThird(this, …, on, cx)`. `jiraTab.js` importe `fetchTasks` (`launch.js`), `repoWithoutJira` et `taskList`
(`tasks.js`) ; `main.js` perd ces trois imports et celui de `hasJiraSource`, qui n'est plus exportée. L'en-tête de
`jiraTab.js` dit que le module charge le troisième onglet, Jira ou Tâches.

- [ ] **Step 4 : recopier, suite complète**

Run : `wc -l mods/start-work/main.js`. Attendu : 188 lignes ou moins. Il n'en gagnera qu'une à la Task 5.

- [ ] **Step 5 : commit**

```bash
git add mods/start-work mods/pr-panel
git commit -m "♻️ Start work : loadThird dans jiraTab, footerText sans conditions enchaînées" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 3 : Groupes Features et Corrections à l'écran

**Spec :** § « La liste », § « Lancer » (bouton et pied), §2 (`GROUPS`, `footerText`, `listRow`), §5 (arbre d'éléments)

**Files :**
- Modify : `mods/start-work/github.js`, `mods/start-work/start.js`, `mods/start-work/rows.js`, copies dans `mods/pr-panel/`
- Test : `mods/start-work/start.test.js`, `mods/start-work/rows.test.js`

**Interfaces :**
- Produces : groupes `features` (`skill: "/feature"`) et `corrections` (`skill: "/bugfix"`) dans `GROUPS`.

- [ ] **Step 1 : tests qui échouent**

`mods/start-work/start.test.js`, après `assert.equal(footerText("task", "linux", null, true), null);`

```js
for (const group of ["features", "corrections"]) {
  assert.equal(launchKind("task", { ...task, group }), "task");
  assert.equal(startLabel("task", { ...task, group }), "Lancer");
  assert.equal(footerText("task", "linux", null, false, group), "Ctrl+Entrée lancer le travail"); // no page to open
}
```

`mods/start-work/rows.test.js`, avant le `console.log` ; l'import devient `{ listRow, groupedRows, header }`

```js
// None on a task, grouped as it is: always empty, it would only shorten the title.
assert.equal(tagColumns(row("task", { key: "t1", id: "1", title: "A", meta: "", group: "corrections" })), 0);
// Titles count the rows shown, the header counts the whole list; no count while loading.
const TASKS = [["features", "A"], ["corrections", "B"], ["corrections", "C"]].map(([group, title], n) => ({ key: `t${n}`, id: "", title, meta: "", group }));
const drawnTitles = (items) => tree(groupedRows(items, (i) => i.title, theme)).map((r) => (Array.isArray(r) ? r.at(-1)[1] : r));
assert.deepEqual(drawnTitles(TASKS), ["FEATURES 1", "A", "CORRECTIONS 2", "B", "C"]);
assert.deepEqual(drawnTitles(TASKS.slice(2)), ["CORRECTIONS 1", "C"]);
const headerText = (task) => JSON.stringify(tree(header("o/r", [["task", "Tâches"]], "task", { task }, theme, () => {}, () => {})));
assert.ok(headerText(TASKS).includes('"Tâches 3"'));
assert.ok(headerText(null).includes('"Tâches"'));
```

- [ ] **Step 2 : rouge**

Attendu : `start.test.js`, `TypeError` (groupe inconnu) ; `rows.test.js`, `1 !== 0`.

- [ ] **Step 3 : implémenter**

`mods/start-work/github.js`, à la fin de `GROUPS`

```js
  { id: "features", label: "Features", kind: "task", button: "Lancer", skill: "/feature" },
  { id: "corrections", label: "Corrections", kind: "task", button: "Lancer", skill: "/bugfix" },
```

`mods/start-work/start.js`, fin de `footerText`

```js
  const launch = `${key}+Entrée lancer le travail`;
  if (tab === "task") return launch; // grouped too, but a task has no page to open
  return group ? groupFooter(key, group) : `Entrée ouvrir · ${launch}`;
```

`mods/start-work/rows.js`, dans `listRow`

```js
    .when(tab !== "task" && Boolean(i.tag || i.group), (el) => el.child(statusTag(i, t)))
```

- [ ] **Step 4 : vert, recopier, suite complète**

- [ ] **Step 5 : comparer l'arbre d'éléments à celui de `main`**

Écrire ce script dans le dossier temporaire de la session, pas dans le dépôt.

`compare.mjs`

```js
// node compare.mjs <repo> <old version's folder>: same tree for the PR, Issues and Jira rows?
import assert from "node:assert/strict";
const [repo, old] = process.argv.slice(2);
const { tree } = await import(`${repo}/mods/start-work/tree.js`);
const theme = new Proxy({}, { get: (_t, name) => name });
const base = { title: "T", meta: "alice", url: "u" };
const LISTS = {
  pr: ["toReview", "feedback", "mine", "mineAll"].flatMap((group, n) => ["Prête", "Brouillon"].map((tag) => ({ ...base, id: `#${n}${tag}`, group, tag, meta: n ? "Changements demandés" : "alice" }))),
  issue: [{ ...base, id: "#1", group: "toFix" }, { ...base, id: "#2", group: "fixing", tag: "PR #3", tagColor: "muted" }, { ...base, id: "#4" }],
  jira: [{ ...base, id: "ABC-1", meta: "À faire" }],
};
const start = (shown, busy) => ({ label: "Lancer", shown, busy, onStart() {}, onHover() {} });
async function draw(root) {
  const { listRow, groupedRows } = await import(`${root}/mods/start-work/rows.js`);
  const rows = (tab, on) => groupedRows(LISTS[tab], (i) => listRow(i, tab, on, theme, () => {}, start(on, on)), theme);
  return Object.keys(LISTS).flatMap((tab) => [true, false].map((on) => [tab, on, tree(rows(tab, on))]));
}
const [before, after] = [await draw(old), await draw(repo)];
assert.deepEqual(after, before);
console.log(`${before.length} listes identiques, ${JSON.stringify(before).length} caractères comparés`);
```

```bash
old=$(mktemp -d) && git archive main mods/start-work | tar -x -C "$old" && node <dossier temporaire>/compare.mjs "$PWD" "$old"
```

Attendu : `6 listes identiques, 24960 caractères comparés`. Remplacer `76` par `77` dans `rows.js` doit le faire
échouer ; défaire par l'édition inverse.

- [ ] **Step 6 : commit**

```bash
git add mods/start-work mods/pr-panel
git commit -m "✨ Start work : groupes Features et Corrections" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 4 : Lire les deux sections et lancer la bonne skill

**Spec :** § « Les sections lues », § « Quand l'onglet Tâches remplace l'onglet Jira », § « Lancer », §2 (`tasks.js`, `taskTask`, `fetchTasks`)

**Files :**
- Modify : `mods/start-work/tasks.js`, `mods/start-work/start.js`, `mods/start-work/launch.js:132` et `mods/start-work/jiraTab.js` (commentaires), `mods/pr-panel/start.js` (copie)
- Test : `tasks.test.js`, `start.test.js`, `launch.test.js`, `main.test.js`

**Interfaces :**
- Consumes : `skill` des groupes de la Task 3.
- Produces : `parseTasks(md)` rend `null` ou des tâches
  `{ key, id, group, section, issue, title, description, meta }` ; `group` vaut `"features"` ou `"corrections"`,
  `issue` vaut `"#n"` ou `""`.

- [ ] **Step 1 : tests existants que cette tâche rend faux**

- `tasks.test.js`, `FIXTURE` : la ligne `"5. **Correction** : non listée.",` et les attendus.

```js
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
```

- `start.test.js`, constante `task` : ajouter `group: "features", section: "Features"`. Dans les quatre prompts qui
  suivent, `docs/reste-a-faire.md` devient `docs/reste-a-faire.md, section Features`.
- `launch.test.js` l. 69 : la tâche attendue gagne `group: "features", section: "Features", issue: ""`.
- `main.test.js`, `TASK1` : la parenthèse devient `(docs/reste-a-faire.md, section Features, point 1)`.

- [ ] **Step 2 : nouveaux tests**

`mods/start-work/tasks.test.js`, à la place du commentaire et de l'assertion de la l. 36-37 (`["F"]`)

```js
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
```

Le bloc de code qui contient `## Corrections` est déjà testé (`FENCED`) : son attendu ne change pas.

`mods/start-work/start.test.js`, après les prompts de `task`

```js
const correction = { ...task, description: "**A** : a", group: "corrections", section: "Corrections" };
assert.equal(agentTask("task", correction), "/bugfix **A** : a (docs/reste-a-faire.md, section Corrections, point 1)");
assert.equal(agentTask("task", { ...correction, id: "#50" }), "/bugfix **A** : a (docs/reste-a-faire.md, section Corrections, issue #50)");
assert.equal(agentTask("task", { ...correction, id: "" }), "/bugfix **A** : a (docs/reste-a-faire.md, section Corrections)");
assert.equal(agentTask("task", { ...task, id: "2", description: "**A** : a", section: "Features globales", path: "docs/RESTE-A-FAIRE.md" }), "/feature **A** : a (docs/RESTE-A-FAIRE.md, section Features globales, point 2)");
```

`mods/start-work/main.test.js`, avant le `console.log`

```js
// Two groups: ↓ and ↑ cross from one to the other; both have a point 1, Ctrl+Enter and the button launch the right one.
const BOTH = "# R\n\n## Corrections\n\n1. **Compteurs** : c.\n\n## Features\n\n1. **Duels** : d.\n";
const COMPTEURS = TAB_NEW("Compteurs", "/bugfix **Compteurs** : c. (docs/reste-a-faire.md, section Corrections, point 1)");
{
  const { w, cx, key } = await taskTab(BOTH);
  assert.deepEqual(w.items().map((i) => i.title), ["Duels", "Compteurs"]);
  key("down"); assert.equal(w.items()[w.at].title, "Compteurs");
  assert.equal(fake.scrolls.at(-1), 3); // title, Duels, title, Compteurs
  key("up"); assert.equal(w.items()[w.at].title, "Duels");
  key("down");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [COMPTEURS]);
}
{
  const { w, cx } = await taskTab(BOTH);
  w.render(cx); fake.respond = () => ok("{}"); const n = fake.calls.length;
  fake.clicks[`sw-start-${w.items()[1].key}`](null, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [COMPTEURS]);
}
// No Jira source: a Corrections section alone is enough for Tâches; a Jira source keeps Jira.
const CORRECTIONS = "# R\n\n## Corrections\n\n- **Compteurs** (#12) : c.\n- **Export** : e.\n";
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [REMAINING]: CORRECTIONS }); assert.equal(w.third, "task"); }
{ const { w } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC, [REMAINING]: CORRECTIONS }); assert.equal(w.third, "jira"); }
```

- [ ] **Step 3 : rouge** dans les quatre fichiers (`AssertionError`).

- [ ] **Step 4 : implémenter dans `tasks.js`**

- `issueOf(description)` rend le `#n` ou `""`, avec l'expression régulière actuelle de `closeTask` ; `id` vaut
  `number || issue`.
- `sectionOf(name)` rend `{ group, section: name.trim() }` ou `null`, à partir de la table ci-dessous.
- L'état remplace `inSection` par `section` (ce que rend `sectionOf`) ; `readLine` en copie les champs dans `current`.
- `parseTasks` rend les tâches groupe par groupe, dans l'ordre de `SECTIONS`, et l'ordre du fichier dans un groupe.

```js
// Les deux sortes de sections lues, dans l'ordre d'affichage de leurs groupes (GROUPS, github.js).
const SECTIONS = [["features", /^feature/i], ["corrections", /^correction/i]];
```

- [ ] **Step 5 : implémenter dans `start.js`, puis corriger deux commentaires**

```js
const taskTask = (t) => `${groupOf(t).skill} ${oneLine(t.description)} (${t.path}, section ${t.section}${taskRef(t.id)})`;
```

`launch.js:132` : `(null: no « Features » nor « Corrections » section)`. Commentaire de `loadThird` : `a Features or
Corrections section`.

- [ ] **Step 6 : vert, recopier, suite complète, commit**

```bash
git add mods/start-work mods/pr-panel
git commit -m "✨ Start work : Corrections dans l'onglet Tâches, lancées avec /bugfix" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 5 : Cacher les points de Corrections déjà dans Issues

**Modèle :** Opus — deux chargements concurrents, et une liste partagée entre les onglets Issues et Tâches

**Spec :** § « La liste » (point caché, « Tâches attend Issues »), §2 (`taskList`, `load`, `loadThird`)

**Files :**
- Modify : `mods/start-work/tasks.js`, `mods/start-work/jiraTab.js`, `mods/start-work/main.js`
- Test : `mods/start-work/tasks.test.js`, `mods/start-work/main.test.js`

**Interfaces :**
- Consumes : `group` et `issue` de la Task 4, `CORRECTIONS` de `main.test.js`.
- Produces : `taskList(found, issues)`, où `issues` est `lists.issue` (tableau ou `{ error }`) ;
  `loadThird(view, noJiraProfile, issuesLoaded, on, cx)`, où `issuesLoaded` est la promesse de `loadGh("issue")`, ou
  `null` s'il n'y a rien à attendre.

- [ ] **Step 1 : tests qui échouent**

`mods/start-work/tasks.test.js`, avant le `console.log`

```js
// A Corrections point whose issue the Issues tab lists is left out; without that list, everything stays.
const [listed, unlisted, feature] = [{ group: "corrections", issue: "#12" }, { group: "corrections", issue: "" }, { group: "features", issue: "#12" }];
const found = { tasks: [feature, listed, unlisted] };
assert.deepEqual(taskList(found, [{ id: "#12", group: "toFix" }]), [feature, unlisted]);
assert.deepEqual(taskList(found, [{ id: "#12", group: "fixing" }]), [feature, unlisted]);
assert.deepEqual(taskList(found, [{ id: "#120" }]), found.tasks);
assert.deepEqual(taskList(found, []), found.tasks);
assert.deepEqual(taskList(found, { error: "HTTP 502" }), found.tasks);
```

`mods/start-work/main.test.js`, avant le `console.log`

```js
// Tâches waits for the issues. gated(): a load held on the calls that `held` picks, until open().
const ISSUE_12 = JSON.stringify([{ number: 12, title: "Compteurs", author: { login: "alice" }, url: "u12" }]);
const isIssueList = (_c, a) => a.includes("issue");
const isFileList = (_c, a) => a[0] === "ls-files";
const tick = () => new Promise((r) => setTimeout(r, 5));
async function gated(files, held, issues = ok(ISSUE_12), ls = "docs/reste-a-faire.md\0") {
  let open; const gate = new Promise((r) => { open = r; });
  const answer = (c, a) => (isIssueList(c, a) ? issues : respondLoad(ls)(c, a));
  reset(async (c, a) => { if (held(c, a)) await gate; return answer(c, a); }, files);
  const cx = makeCx(), w = new StartWork();
  w.init({}, cx);
  Object.assign(w, { space: "s1", cwd: "/repo", machine: null });
  const loading = w.load(cx);
  await tick();
  return { w, cx, open: async () => { open(); await loading; } };
}
const titles = (w) => w.lists.task.map((i) => i.title);
{ // file read first: the tab is there, loading; nothing to launch; the point of a listed issue never shows
  const { w, cx, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isIssueList);
  assert.deepEqual([w.third, w.lists.task], ["task", null]);
  w.tab = "task"; w.render(cx);
  fake.keyDown({ key: "down", modifiers: { shift: false } }, cx); assert.equal(w.at, 0);
  const n = fake.calls.length;
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.equal(fake.calls.length, n);
  await open();
  assert.deepEqual(titles(w), ["Export"]);
}
{ // issues first
  const { w, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isFileList);
  assert.deepEqual([w.third, w.lists.issue.length], [null, 1]);
  await open();
  assert.deepEqual(titles(w), ["Export"]);
}
{ // issues in error, then unreadable profiles: nothing hidden
  const { w, open } = await gated({ [PROFILES]: NO_JIRA, [REMAINING]: CORRECTIONS }, isIssueList, { code: 1, stdout: "", stderr: "HTTP 502" });
  await open();
  assert.deepEqual([w.lists.issue.error, titles(w)], ["HTTP 502", ["Compteurs", "Export"]]);
  const b = await loaded({ [PROFILES]: ioErr("absent"), [REMAINING]: CORRECTIONS });
  assert.deepEqual(titles(b.w), ["Compteurs", "Export"]);
}
{ // remaining work unreadable: its error waits too
  const { w, open } = await gated({ [PROFILES]: NO_JIRA }, isIssueList, ok("[]"), "src/a.js\0");
  assert.deepEqual([w.third, w.lists.task], ["task", null]);
  await open();
  assert.ok(w.lists.task.error.startsWith("Pas de reste à faire dans o/r"));
}
{ // every Corrections point hidden: still Tâches, empty
  const { w, open } = await gated({ [PROFILES]: WITH_JIRA, [REMAINING]: "## Features\n\n## Corrections\n- **Compteurs** (#12) : c." }, isIssueList);
  await open();
  assert.deepEqual([w.third, w.lists.task], ["task", []]);
}
{ // Jira does not wait
  const { w, open } = await gated({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC }, isIssueList);
  assert.deepEqual([w.lists.issue, w.lists.jira], [null, []]);
  await open();
}
```

- [ ] **Step 2 : rouge**

Attendu : `AssertionError` dans les deux fichiers. « Jira does not wait » et « nothing hidden » passent avant le code ;
rouge attendu : par mutation (le premier, `await issuesLoaded` placé en tête de `loadThird` ; le second, `taskList` qui
retire tout point de Corrections dont `issue` n'est pas vide).

- [ ] **Step 3 : implémenter**

- `taskList` : retour anticipé sur `found.error` ; retire une tâche de `corrections` dont `issue` est l'`id` d'une ligne
  de `issues` ; si `issues` n'est pas un tableau, ne retire rien. Commentaire : pourquoi (doublon avec Issues).
- `loadThird`, branche Tâches :

```js
    [view.third, view.lists.task] = ["task", null];
    cx.notify();
    await issuesLoaded;
    view.lists.task = taskList(found, view.lists.issue);
    return cx.notify();
```

- `main.js` `load` ; l'appel des profils illisibles passe `null` :

```js
    const issuesLoaded = this.loadGh("issue", account, on, cx);
    await Promise.all([this.loadGh("pr", account, on, cx), issuesLoaded, loadThird(this, noJiraProfile, issuesLoaded, on, cx)]);
```

- [ ] **Step 4 : vert, suite complète, vérificateur de l'app**

Run : `wc -l mods/start-work/main.js` (attendu : 189 ou moins), puis `herdr-app check "$PWD/mods/start-work"`
(attendu : `check passed`).

- [ ] **Step 5 : commit**

```bash
git add mods/start-work
git commit -m "✨ Start work : points de Corrections déjà dans Issues cachés de l'onglet Tâches" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 6 : Documentation

**Spec :** — (§2, lignes `README.md`, `2026-11-18-onglet-taches-design.md`, `docs/reste-a-faire.md`)

**Files :**
- Modify : `README.md` § Onglet Tâches, `docs/superpowers/specs/2026-11-18-onglet-taches-design.md`, `docs/reste-a-faire.md`
- Vérifier sans modifier : `docs/domaine.md`, déjà à jour

- [ ] **Step 1 : README, § Onglet Tâches**

Y dire : une section Features **ou** Corrections suffit ; les deux groupes et leur ordre ; un point de Corrections caché quand
l'onglet Issues liste l'issue citée juste après son titre, d'où « Chargement… » tant que les issues n'ont pas répondu ;
`/feature` ou `/bugfix` selon la section ; la parenthèse
`(<chemin>, section <titre>, point N)`, ou `issue #n`, ou rien après la section.

- [ ] **Step 2 : spec `2026-11-18-onglet-taches-design.md`**

En tête, une ligne qui renvoie à `2026-12-23-taches-corrections-design.md`. Puis mettre à jour chaque passage :

| Passage | Devient |
|---|---|
| Langage, « Tâche » et « Section » | définitions de `docs/domaine.md` |
| « Le second cas exige une section Features » et son exemple dsi-docs | une section Features ou Corrections |
| « La liste », « Seule la section **Features** est listée » | deux groupes, points de Corrections cachés si leur issue est listée |
| Lancer : prompt, son exemple et l'identifiant absent | section toujours nommée |
| « Toujours `/feature` : seule la section Features est listée. » | skill selon la section |
| Erreurs, « ou sans section Features » | sans section Features ni Corrections |
| §2, lignes `parseTasks`, `agentTask` et `footerText` | deux sections ; prompt avec section ; inchangé |
| §4, critères sur Corrections, l'absence de section Features et les prompts | nouveau comportement |
| §6 hors périmètre, « lister les autres sections (Corrections, Vérifications non faites…) » | sans Corrections |

- [ ] **Step 3 : `docs/reste-a-faire.md`**

Rayer le point 1 (`1. ~~**Deux catégories … Corrections**~~ : livré par la branche feat/taches-corrections.`, sans le
reste du texte) et mettre la date du jour.

- [ ] **Step 4 : termes retirés**

```bash
git grep -nF -e "Seule la section Features" -e "a une section Features. Il" -e "no « Features » section" -- . ':!docs/superpowers'
git grep -nF -e "Toujours \`/feature\`" -e "Seule Features est listée" -e "sans section Features |" -- docs/superpowers/specs/2026-11-18-onglet-taches-design.md
```

Attendu : aucune ligne pour les deux.

- [ ] **Step 5 : comptes sur les vrais fichiers (substitut de recette)**

```bash
node --input-type=module -e '
import { readFileSync } from "node:fs";
const { parseTasks } = await import(`${process.cwd()}/mods/start-work/tasks.js`);
for (const repo of ["GECCO", "claude-config"]) {
  const tasks = parseTasks(readFileSync(`${process.env.HOME}/IdeaProjects/${repo}/docs/reste-a-faire.md`, "utf8"));
  const count = (group) => tasks.filter((t) => t.group === group).length;
  console.log(repo, count("features"), count("corrections"), tasks.filter((t) => t.group === "corrections" && t.issue).map((t) => t.issue).join());
}'
```

Relevé le 2026-12-23 : `GECCO 11 3 #327,#335,#346` et `claude-config 0 10`. Un écart se compare au fichier, qui a pu
changer depuis.

- [ ] **Step 6 : commit**

```bash
git add README.md docs/superpowers/specs/2026-11-18-onglet-taches-design.md docs/reste-a-faire.md
git commit -m "📝 Doc : Corrections dans l'onglet Tâches" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Convergence 1

### Task 7 : Prouver que l'onglet Tâches est redessiné pendant l'attente des issues

**Spec :** § « La liste » (« Tâches attend Issues »), §4 (« Reste à faire lu, issues pas encore arrivées »)

**Files :**
- Test : `mods/start-work/main.test.js` (aucun changement de code)

- [ ] **Step 1 : le test**

`mods/start-work/main.test.js`, avant le `console.log`. `loadThird` est appelée directement : par `w.load`, le `notify`
du chargement des PR masquerait celui qui manque.

```js
{ // Tâches is drawn while the issues are pending
  const { loadThird } = await import("./jiraTab.js");
  reset(respondLoad("docs/reste-a-faire.md\0"), { [REMAINING]: CORRECTIONS });
  const view = { repo: "o/r", lists: {} }, drawn = [];
  loadThird(view, true, new Promise(() => {}), { cwd: "/repo" }, { notify: () => drawn.push([view.third, view.lists.task]) });
  await tick();
  assert.deepEqual(drawn, [["task", null]]);
}
```

- [ ] **Step 2 : vert, puis rouge par mutation**

Rouge attendu : par mutation (dans `loadThird`, retirer le `cx.notify();` qui précède `await issuesLoaded;`) :
`AssertionError`, `[]` au lieu de `[["task", null]]`. Défaire par l'édition inverse.

- [ ] **Step 3 : suite complète, commit**

```bash
git add mods/start-work/main.test.js
git commit -m "✅ Start work : onglet Tâches redessiné pendant l'attente des issues" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Recette visuelle — à faire par l'utilisateur

Aucune frappe ne peut être injectée sous Wayland. La session peut ouvrir la fenêtre et la capturer (`herdr-app do
mod.open --name start-work`, `herdr-app shot`), mais elle s'ouvre sur l'onglet PR.

1. Dans `claude-config`, onglet Tâches : un seul groupe, « CORRECTIONS 10 ».
2. Dans GECCO, onglet Tâches : « FEATURES 11 », pas de groupe Corrections tant que #327, #335 et #346 sont dans Issues.
3. Titres des tâches aussi larges que ceux des tickets, sans vide à droite ; pied sans « Entrée ouvrir ».
4. `Ctrl+Entrée` sur une correction : nouvel onglet, prompt en `/bugfix … section Corrections…`.
5. Dans `claude-config`, onglet Tâches, taper un filtre : « CORRECTIONS n » compte les lignes affichées, l'en-tête reste
   à « Tâches 10 ».
6. Dans un repo qui a des tâches dans les deux groupes (GeccoAndroid, 10 et 2 selon la spec) : `↓` depuis la dernière
   tâche de Features sélectionne la première correction, `↑` y revient.
7. À l'ouverture, passer tout de suite sur Tâches : « Chargement… » sans nombre, puis la liste.
8. `Ctrl+Entrée` sur une tâche de GECCO : prompt en `/feature … section Features…`.
