# Tâches lancées et soldées depuis l'onglet Tâches — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Start work date dans le reste à faire la tâche qu'il lance, la montre dans la liste, et permet de poser ou
d'effacer cette marque et de solder la tâche par un agent.

**Architecture :** `tasks.js` lit et écrit la marque par des fonctions pures. `markTask` (`launch.js`) relit le fichier,
le marque et l'écrit seulement s'il n'a pas bougé. `main.js` l'appelle après un lancement réussi ou depuis le bouton du
panneau ; « Solder » passe par le `launch` existant.

**Tech Stack :** mod Herdr en JavaScript (gpui-kit) ; tests `node <fichier>.test.js` avec `node:assert/strict`, Node 24.

**Spec :** `docs/superpowers/specs/2026-12-23-taches-lancees-design.md`

## Global Constraints

- Marque dans le fichier : `(lancée le AAAA-MM-JJ)`, seule sur la dernière ligne non vide du point. Date **locale**.
- Dans la liste : « lancée le JJ/MM », « lancée le JJ/MM/AAAA » si l'année n'est pas l'année en cours.
- Boutons : « Marquer lancée », « Effacer la marque », « Solder ». Toast : « Marque non écrite ».
- Start work n'écrit que la marque, ne commite rien, et n'écrit que sur cette machine.
- `mods/start-work/fake.js` a une copie exacte dans `mods/pr-panel/` : la recopier dans le même commit. `start.js`,
  `github.js`, `actions.js` et `profile.js` ne changent pas, donc `mods/mission-control-jarvis/` non plus.
- Grille `~/.claude/grille-qualite.md` ; vocabulaire de `docs/domaine.md`. Commentaires en anglais, sauf `tasks.js`
  (français, comme aujourd'hui).
- Les tests s'ajoutent à la fin du fichier cité, avant son dernier `console.log`. Ils réutilisent les noms de premier
  niveau de ce fichier et ceux des tâches précédentes : ne pas les redéclarer.
- Chaque commit se termine par `Co-Authored-By: <modèle de l'implémenteur>`.

Toute la suite, citée plus bas « suite complète » (attendu : aucune ligne `ÉCHEC`) :

```bash
for f in mods/*/*.test.js; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done
```

## Review Focus

Entrées que la spec implique sans en faire un critère ; chacune a son test dans la tâche citée.

1. Bloc de code jamais refermé à la fin d'un point : la marque écrite est reconnue, un second lancement n'en ajoute pas
   une autre (Task 3, « code block never closed »).
2. Lancement juste après minuit : la date est celle du jour local, pas celle de la veille en UTC (Task 3, `isoDay`).
3. Point ajouté au-dessus depuis l'ouverture : après le bouton, la même tâche reste sélectionnée, pas le même rang (Task 6).
4. Changement d'onglet pendant l'écriture : la sélection de l'autre onglet ne bouge pas (Task 6).
5. Point de Corrections caché parce que son issue est listée : il ne réapparaît pas après une marque (Task 6).

## Découpage en PR

Fichiers hors tests, spec et plan : `mods/start-work/{tasks,launch,main,rows,jiraTab,fake}.js`, `mods/pr-panel/fake.js`,
`README.md`, `docs/domaine.md`, `docs/reste-a-faire.md`, soit 10. Sous le seuil de ~15 : **une seule PR**, avec les
stories P1 (Tasks 3 à 5), P2 (Task 6) et P3 (Task 7). Aucune tâche parallélisable : elles partagent leurs fichiers.

**Avant de livrer** : `/bugfix` doit accepter un arbre où seules des marques du reste à faire sont en attente, et
`/todo done` accepter un titre (dépôt `claude-config`). Sans le premier, chaque correction lancée s'arrête sur sa propre
marque. À vérifier avant `/pr push` :

```bash
grep -n '^| 2 | Branche' ~/.claude/skills/bugfix/SKILL.md   # attendu : continue si le reste à faire n'a que des marques
grep -n '^- \*\*`done' ~/.claude/skills/todo/SKILL.md       # attendu : accepte un titre
```

## Taille des fichiers

`main.js` (189 lignes) approche du seuil de 200. La prise en charge d'un ticket en sort dès la Task 2, vers `jiraTab.js`. La
logique nouvelle va dans `tasks.js` et `launch.js`. Mesuré sur un prototype de ce plan :

| Fichier | Avant | Task 2 | Après Task 7 |
|---|---|---|---|
| `main.js` | 189 | 170 | 194 |
| `jiraTab.js` | 69 | 93 | 93 |
| `tasks.js` | 79 | 79 | 121 |
| `launch.js` | 144 | 144 | 167 |
| `rows.js` | 75 | 75 | 89 |

## Table de traçabilité

| Exigence (spec) | Tâche | Test qui la prouve |
|---|---|---|
| §5 arbre d'une ligne de tâche, d'issue, de ticket, et du panneau | 1 | `rows.test.js` « Whole rows » |
| §7 `main.js` sous 200 lignes | 2 | `main.test.js` inchangé, vert ; `wc -l` |
| §4 P1 marque en dernière ligne, indentée, reste identique octet pour octet | 3 | `tasks.test.js` `POINTS` (fichier entier comparé) |
| §4 P1 une ligne, ligne vide après, sans retour final, sous-liste, bloc de code, puce, deux chiffres, CRLF | 3 | `tasks.test.js` `POINTS`, une entrée par cas |
| §4 P1 autre jour : date remplacée ; même jour : fichier inchangé | 3, 4 | `POINTS` ; `launch.test.js` « same day: nothing to write » |
| §4 P1 même description dans deux sections | 3 | `tasks.test.js` `TWIN` |
| §4 P1 marque dans une phrase, un bloc de code, ou suivie de texte | 3 | `tasks.test.js`, boucle sur `point` |
| §4 P1 tâche marquée citant une issue : identifiant gardé, prompt sans marque | 3, 4 | `tasks.test.js` `marked` ; `main.test.js` « Marked and citing an issue » |
| §4 P1 lancement réussi : marque puis fermeture ; échec de `tab.new` : rien d'écrit | 4 | `main.test.js` `launchSecond` |
| §4 P1 fichier changé ailleurs, tâche intacte | 4 | `launch.test.js` `NOW` |
| §4 P1 quatre raisons d'échec : toast, fichier inchangé, dialogue fermé | 4 | `launch.test.js` `refused` ; `main.test.js`, boucle sur `change` |
| §4 P1 PR, issue, ticket : aucune écriture | 4 | `main.test.js` « nothing is written » |
| §4 P1 date sur la ligne lancée seulement, année passée | 5 | `tasks.test.js` `launchedText` ; `rows.test.js` « A launched task » |
| §4 P1 filtre inchangé ; lignes PR, Issues, Jira et tâche non lancée identiques | 1, 4, 5 | `rows.test.js` « Whole rows », toujours vert ; `main.test.js` « not text to filter on » |
| §4 P1 `/bugfix` crée sa branche avec la marque | recette | à faire par l'utilisateur |
| §4 P1 aucun bouton avant P2 et P3 | — | sans objet : les trois stories partent dans la même PR |
| §4 P2 poser, effacer, date affichée, dialogue ouvert, même tâche, libellé du bouton | 6 | `main.test.js` « The panel's mark button » ; `rows.test.js` « above the text » |
| §4 P2 effacer rend le fichier d'avant | 3 | `tasks.test.js` `POINTS` (date vide) |
| §4 P2 filtre actif | 6 | `main.test.js` « a filter: the same task stays selected » |
| §4 P2 chaque échec : toast, dialogue ouvert, liste inchangée | 6 | `main.test.js`, boucle sur `change` |
| §4 P2 tout est ignoré pendant l'écriture ou un lancement | 4, 6, 7 | `main.test.js` « still busy while the mark is being written », `PANEL_BUTTONS` |
| §4 P3 trois prompts, sur une ligne | 7 | `tasks.test.js` `donePrompt` |
| §4 P3 succès, nom coupé à 30, échec, machine distante | 7 | `main.test.js` « Solder » |
| §4 P3 après `↓`, les boutons visent la nouvelle tâche | 6, 7 | `main.test.js` (`key("down")` avant le clic, pour chaque bouton) |
| §4 P3 pas de panneau sans liste | 6, 7 | `main.test.js` « No list, no panel » |
| §4 P3 le clic rend le clavier au filtre | 6, 7 | `main.test.js` `fake.focus` |
| §4 P3 boutons visibles quand le texte défile | 6, 7 | `rows.test.js` (seul `sw-desc` défile) ; recette |
| §4 P3 solder dans un fichier qui raye et un qui retire | recette | à faire par l'utilisateur |
| — doc du projet | 8 | `git grep` des termes retirés |

Usages relevés à l'étape 1b, tous dans la Portée de la spec, sauf `jiraTab.js` (Task 2, sans changement de comportement) :

| Fichier | Usages | Ce qui fige l'inchangé |
|---|---|---|
| `tasks.js` `parseTasks` | `launch.js` `fetchTasks` | `tasks.test.js` existant |
| `launch.js` `fetchTasks` | `jiraTab.js` `loadThird` | `launch.test.js`, `main.test.js` |
| `rows.js` `listRow`, `descriptionPanel` | `main.js` `row`, `render` | `rows.test.js`, Task 1 |
| `main.js` `launch` | `start`, prise en charge d'un ticket | `main.test.js` existant |
| `fake.js` `writeTextFile` | `jiraTab.js` `saveJira` (appel inchangé), copie de `pr-panel` | `main.test.js`, `copies.test.js` |

---

### Task 1 : Figer les lignes et le panneau

**Spec :** §5

**Files :**
- Test : `mods/start-work/rows.test.js`

**Interfaces :**
- Produces (dans le test, pour les Tasks 5 à 7) : `outlined(id)`, `taskRow`, `markdown`.

- [ ] **Step 1 : écrire la caractérisation**

Ajouter `descriptionPanel` à l'import de `rows.js`.

`mods/start-work/rows.test.js`

```js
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
assert.deepEqual(tree(descriptionPanel({ ...point, description: "**A** : a" }, theme)),
  ["v_flex", ["id", "sw-desc"], ["w", 340], ["h_full"], ["flex_none"], ["p", 10], ["rounded", 7], ["bg", "background"], ["overflow_y_scrollbar"], markdown]);
```

- [ ] **Step 2 : vérifier**

Run : `node mods/start-work/rows.test.js`. Attendu : `rows ok`, sans toucher à `rows.js`.
Rouge attendu : par mutation (`flex_1()` retiré du titre dans `listRow`, puis `overflow_y_scrollbar()` retiré de
`descriptionPanel`), à défaire par l'édition inverse.

- [ ] **Step 3 : commiter**

```bash
git add mods/start-work/rows.test.js
git commit -m "✅ Start work : lignes et panneau de description figés" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : Sortir la prise en charge d'un ticket de `main.js`

**Spec :** §7

**Files :**
- Modify : `mods/start-work/main.js` (`submit`, `start`, `take`), `mods/start-work/jiraTab.js`

**Interfaces :**
- Produces : `startTicket(view, item, cx)` et `takeOver(view, item, mine, cx)`, exportées par `jiraTab.js`.

- [ ] **Step 1 : déplacer, sans changer le comportement**

- `startTicket` reçoit la fin de `start` (à partir de `this.busy = item.id`), `takeOver` le corps de `take`. `this` y devient
  `view`, et `startTicket` appelle `takeOver`.
- `main.js` : `start` finit par `startTicket(this, item, cx)`, `submit` appelle `takeOver(this, c.item, c.mine, cx)`,
  la méthode `take` disparaît. `assess` et `takeTicket` s'importent dans `jiraTab.js`, `notify` aussi.

- [ ] **Step 2 : vérifier**

Run : suite complète, puis `wc -l mods/start-work/main.js`. Attendu : aucun `ÉCHEC`, aucun test modifié, 170 lignes.
Rouge attendu : par mutation (`else if (d.reload) await loadJira(view, cx);` retiré de `startTicket`) : `main.test.js` échoue.

- [ ] **Step 3 : commiter**

```bash
git add mods/start-work/main.js mods/start-work/jiraTab.js
git commit -m "♻️ Start work : prise en charge d'un ticket dans jiraTab.js" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Story P1 — Voir les tâches lancées

### Task 3 : Lire et écrire la marque dans un texte

**Spec :** « La marque dans le fichier », §2, §4 P1

**Files :**
- Modify : `mods/start-work/tasks.js`
- Test : `mods/start-work/tasks.test.js`, `mods/start-work/launch.test.js`

**Interfaces :**
- Produces :
  - une tâche porte en plus `launched` (`"AAAA-MM-JJ"` ou `""`), `first` et `last` (rangs de sa première et de sa
    dernière ligne non vide dans le fichier) ;
  - `sameTask(a, b): boolean` : même section et même description ;
  - `withMark(md, task, date): string | null` : le texte avec la marque datée, ou retirée si `date` vaut `""` ; `null`
    si la tâche n'y est plus ;
  - `isoDay(day: Date): string` : `"AAAA-MM-JJ"` local.

- [ ] **Step 1 : écrire les tests**

Ajouter `withMark` et `isoDay` à l'import de `tasks.js`. Dans `POINTS`, `#` tient la place de la marque.

`mods/start-work/tasks.test.js`

```js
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
```

`launch.test.js` : l'assertion existante sur `fetchTasks("o/r", ON)` devient fausse, les tâches ayant trois champs de plus.
Dans son attendu, ajouter `launched: "", first: 1, last: 1` après `meta: ""`.

- [ ] **Step 2 : constater le rouge**

Run : `node mods/start-work/tasks.test.js; node mods/start-work/launch.test.js`
Attendu : échec de compilation (`does not provide an export named`) pour le premier, `deepEqual` pour le second.

- [ ] **Step 3 : implémenter dans `tasks.js`**

L'en-tête « lecture seule, fonctions pures » devient faux : « Tâches du reste à faire, fonctions pures. Seule la marque
d'une tâche lancée s'y écrit (withMark). »

`closeTask` retire les lignes vides de fin (jamais la première ligne), puis lit la marque avant l'issue et le titre. La marque se
cherche sur la dernière ligne seulement : un bloc de code fermé finit par ses accents graves, donc rien d'autre à vérifier.

`mods/start-work/tasks.js`

```js
const MARK = /^\s*\(lancée le (\d{4}-\d{2}-\d{2})\)\s*$/;

// Sépare le texte d'un point de sa marque, qui n'est jamais sa première ligne.
function readMark(lines) {
  const launched = lines.length > 1 ? lines.at(-1).match(MARK)?.[1] ?? "" : "";
  return { launched, description: (launched ? lines.slice(0, -1) : lines).join("\n").trimEnd() };
}
```

`mods/start-work/tasks.js`

```js
// Le retrait des lignes de suite, sinon la largeur de « 1. » ou « - ».
function markIndent([head, ...rest]) {
  const next = rest.find((text) => /^\s+\S/.test(text));
  return next ? next.match(/^\s+/)[0] : " ".repeat(head.match(/^\S+\s+/)[0].length);
}

// Le texte du fichier avec la marque de la tâche datée, ou retirée (date vide) ; null si la tâche n'y est plus.
export function withMark(md, task, date) {
  const found = parseTasks(md)?.find((t) => sameTask(t, task));
  if (!found) return null;
  const parts = md.split(/(\r?\n)/); // les lignes aux rangs pairs, leurs fins aux rangs impairs
  const at = found.last * 2;
  const lines = parts.filter((_part, n) => n % 2 === 0).slice(found.first, found.last + 1);
  if (found.launched && date) parts[at] = parts[at].replace(found.launched, date);
  else if (found.launched) parts.splice(at - 1, 2);
  else if (date) parts.splice(at + 1, 0, parts[at - 1], `${markIndent(lines)}(lancée le ${date})`);
  return parts.join("");
}
```

- [ ] **Step 4 : vérifier**

Run : suite complète. Attendu : aucun `ÉCHEC`.

- [ ] **Step 5 : commiter**

```bash
git add mods/start-work/tasks.js mods/start-work/tasks.test.js mods/start-work/launch.test.js
git commit -m "✨ Start work : marque d'une tâche lancée, lue et écrite" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 4 : Marquer la tâche quand Lancer réussit

**Modèle :** Opus — écrit un fichier que des agents et l'utilisateur modifient en même temps (écriture refusée sur un texte périmé).

**Spec :** « Écrire sans rien écraser », « Quand la marque se pose », §4 P1

**Files :**
- Modify : `mods/start-work/launch.js`, `mods/start-work/main.js` (`launch`), `mods/start-work/fake.js`,
  `mods/pr-panel/fake.js` (copie)
- Test : `mods/start-work/launch.test.js`, `mods/start-work/main.test.js`

**Interfaces :**
- Consumes : `withMark`, `isoDay` (Task 3).
- Produces :
  - chaque tâche de `fetchTasks` porte aussi `file`, le chemin absolu du reste à faire ;
  - `markTask(task, date, machine): Promise<{ tasks } | { error }>` dans `launch.js`, `machine` valant `null` ici ; ne
    rejette jamais ;
  - `markNotWritten(body)` dans `main.js` : toast « Marque non écrite » ;
  - `fake.writes` note `[path, text, expected]` ; `fake.writeError` (remis à `null` par `reset`) fait échouer l'écriture.

- [ ] **Step 1 : étendre `fake.js`**

`mods/start-work/fake.js`

```js
export const writeTextFile = async (path, text, expected) => {
  if (fake.writeError) throw fake.writeError;
  fake.writes.push([path, text, expected]);
};
```

Ajouter `writeError: null` à côté des deux `writes: []`, puis `cp mods/start-work/fake.js mods/pr-panel/`.

- [ ] **Step 2 : écrire les tests**

`launch.test.js` : importer `markTask` ; dans l'attendu de `fetchTasks("o/r", ON)`, ajouter
`file: "/r/docs/reste-a-faire.md"` après `path`.

`mods/start-work/launch.test.js`

```js
// markTask: re-reads the file, writes over the text it read, on this machine only; never rejects.
const NOTES = "/r/docs/reste-a-faire.md", DAY = "2026-12-23";
const readTask = async (md) => { reset(gitOk, { [NOTES]: md }); return (await fetchTasks("o/r", { cwd: "/r", on: null })).tasks[0]; };
const OLD = "## Features\n1. **A** : a\n", NOW = "## Features\n1. **Neuf** : n\n2. **A** : a\n";
{
  const task = await readTask(OLD);
  reset(gitOk, { [NOTES]: NOW }); // changed since, the task did not
  const { tasks, error } = await markTask(task, DAY, null);
  assert.equal(error, undefined);
  assert.deepEqual(fake.writes, [[NOTES, `${NOW}   (lancée le ${DAY})\n`, NOW]]);
  assert.deepEqual(tasks.map((t) => [t.title, t.launched, t.path, t.file]), [["Neuf", "", "docs/reste-a-faire.md", NOTES], ["A", DAY, "docs/reste-a-faire.md", NOTES]]);
  reset(gitOk, { [NOTES]: `${OLD}   (lancée le ${DAY})\n` });
  assert.equal((await markTask(task, DAY, null)).tasks[0].launched, DAY);
  assert.deepEqual(fake.writes, []); // same day: nothing to write
}
{
  const task = await readTask(OLD);
  const refused = async (file, machine, writeError = null) => { reset(gitOk, { [NOTES]: file }); fake.writeError = writeError; const found = await markTask(task, DAY, machine); assert.deepEqual(fake.writes, []); return found; };
  assert.deepEqual(await refused(OLD, "vps"), { error: "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci." });
  assert.deepEqual(fake.reads, []); // not even read: the same path here may be another file
  assert.deepEqual(await refused("## Features\n1. **A** : b\n", null), { error: "La tâche a changé dans le fichier. Rouvre Start work." });
  assert.deepEqual(await refused(null, null), { error: "La tâche a changé dans le fichier. Rouvre Start work." });
  assert.deepEqual(await refused(new Error("permission refusée\nligne 2"), null), { error: "permission refusée" });
  assert.deepEqual(await refused(OLD, null, new Error("file changed")), { error: "file changed" });
}
```

`main.test.js` : importer `isoDay` avec `taskName`. Retirer `assert.deepEqual(fake.writes, []);` à la ligne 386, après
un lancement de tâche réussi : devenue fausse, la marque s'écrit. Le commentaire de la ligne 377 devient
`// Launch a task: Ctrl+Enter opens /feature in a tab named after the task; no acli.`

`mods/start-work/main.test.js`

```js
// Launching a task marks it once the agent is there; whatever happens to the mark, the dialog closes.
const TODAY = isoDay(new Date());
const secondMarked = FEATURES.replace(" : x.\n", ` : x.\n   (lancée le ${TODAY})\n`);
const launchSecond = async (respond, change = () => {}) => {
  const { w, cx, key } = await taskTab();
  key("down"); fake.respond = respond; change(w);
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  return w;
};
{ // still busy while the mark is being written
  let seen;
  await launchSecond(() => ok("{}"), (w) => Object.defineProperty(fake.files, REMAINING, { get: () => { seen = w.busy; return FEATURES; } }));
  assert.equal(seen, "t5");
}
{ await launchSecond(() => ok("{}")); assert.deepEqual(fake.writes, [[REMAINING, secondMarked, FEATURES]]); assert.deepEqual([fake.closed, fake.toasts], [["ov"], []]); }
{ const w = await launchSecond(() => ({ code: 1, stdout: '{"error":"x"}', stderr: "" })); assert.deepEqual([fake.writes, fake.closed, w.busy], [[], [], null]); }
const markNotWritten = (body) => [{ title: "Marque non écrite", body, level: "error" }];
for (const [change, body] of [
  [(w) => { w.machine = "vps"; }, "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci."],
  [() => { fake.files[REMAINING] = "# Idées"; }, "La tâche a changé dans le fichier. Rouvre Start work."],
  [() => { fake.files[REMAINING] = ioErr("illisible"); }, "illisible"],
  [() => { fake.writeError = ioErr("périmé"); }, "périmé"],
]) {
  await launchSecond(() => ok("{}"), change);
  assert.deepEqual([fake.toasts, fake.closed, fake.writes], [markNotWritten(body), ["ov"], []]);
}
// Marked and citing an issue: relaunched, its prompt has no mark. The mark is not text to filter on.
{
  const { w, cx } = await taskTab("## Corrections\n- **A** (#12) : a\n  (lancée le 2020-01-02)\n");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  w.filter = "lancée"; assert.deepEqual(w.items(), []); w.filter = "";
  w.input.fire("submit", { secondary: true }, cx); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [TAB_NEW("A", "/bugfix **A** (#12) : a (docs/reste-a-faire.md, section Corrections, issue #12)")]);
  assert.deepEqual(fake.writes.map(([, text]) => text), [`## Corrections\n- **A** (#12) : a\n  (lancée le ${TODAY})\n`]);
}
// A PR, an issue or a ticket: nothing is written.
for (const [tab, item] of [["pr", toReview], ["issue", issue], ["jira", { ...alice, assigneeName: "" }]]) {
  const { cx, enter } = dialog(tab, item);
  enter(true); await cx.settle();
  assert.deepEqual([fake.closed, fake.writes], [["ov"], []], tab);
}
```

- [ ] **Step 3 : constater le rouge**

Run : `node mods/start-work/launch.test.js; node mods/start-work/main.test.js`
Attendu : `deepEqual` en échec dans les deux (`file` absent ; `fake.writes` vide).

- [ ] **Step 4 : implémenter**

- `markTask`, dans l'ordre : machine distante → erreur, sans rien lire ; `readTextFile(task.file)` ; `withMark` rend `null` →
  erreur ; texte changé seulement → `writeTextFile(task.file, text, md)`, où `md` est le texte relu ; rend les tâches
  relues dans le nouveau texte. Une exception donne `{ error: firstLine({ stderr: e.message }) }`.
- `fetchTasks` et `markTask` partagent la composition des tâches (`path`, `file`) par une fonction locale.
- Textes : « Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci. » et « La tâche a changé dans
  le fichier. Rouvre Start work. »
- `launch` (`main.js`) : après `launchAgent` sans erreur et pour `kind === "task"` seulement, attend
  `markTask(item, isoDay(new Date()), this.machine)`, affiche `markNotWritten(error)` s'il y a une erreur, puis ferme dans tous les cas.
  `busy` reste posé pendant l'écriture.

- [ ] **Step 5 : vérifier et commiter**

Run : suite complète. Attendu : aucun `ÉCHEC` (`copies.test.js` compris).

```bash
git add mods/start-work mods/pr-panel/fake.js
git commit -m "✨ Start work : une tâche lancée est marquée dans le reste à faire" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 5 : Montrer la date dans la liste

**Spec :** « La liste », §4 P1

**Files :**
- Modify : `mods/start-work/tasks.js`, `mods/start-work/rows.js` (`listRow`)
- Test : `mods/start-work/tasks.test.js`, `mods/start-work/rows.test.js`

**Interfaces :**
- Consumes : `isoDay` ; `taskRow` (Task 1).
- Produces : `launchedText(date, today): string`, les deux dates en `"AAAA-MM-JJ"`.

- [ ] **Step 1 : écrire les tests**

Importer `launchedText` dans `tasks.test.js`.

`mods/start-work/tasks.test.js`

```js
assert.equal(launchedText(DAY, "2026-12-31"), "lancée le 23/12");
assert.equal(launchedText(DAY, "2027-01-01"), "lancée le 23/12/2026");
```

`mods/start-work/rows.test.js`

```js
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
```

- [ ] **Step 2 : constater le rouge**

Run : `node mods/start-work/tasks.test.js; node mods/start-work/rows.test.js`
Attendu : échec de compilation (`launchedText`) ; `deepEqual` (la cellule manque).

- [ ] **Step 3 : implémenter**

`listRow` ajoute la cellule juste après le titre, seulement si `launched` est rempli. Pas de largeur fixe : le titre, en
`flex_1`, se tronque. Relire les largeurs fixes de la ligne de tâche (numéro, bouton de 80) : aucune ne change.

- [ ] **Step 4 : vérifier et commiter**

Run : suite complète. Attendu : aucun `ÉCHEC` ; les arbres de la Task 1 sont inchangés.

```bash
git add mods/start-work
git commit -m "✨ Start work : date de lancement dans l'onglet Tâches" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Story P2 — Poser ou effacer la marque à la main

### Task 6 : Bouton de marque dans le panneau

**Spec :** « Quand la marque se pose », « La liste », §4 P2, §4 P3 (panneau)

**Files :**
- Modify : `mods/start-work/rows.js` (`descriptionPanel`), `mods/start-work/main.js` (`render`)
- Test : `mods/start-work/rows.test.js`, `mods/start-work/main.test.js`

**Interfaces :**
- Consumes : `markTask`, `markNotWritten` (Task 4), `sameTask` (Task 3), `outlined`, `markdown` (Task 1).
- Produces :
  - `descriptionPanel(item, t, { onMark })`, `onMark(cx)` ; bouton d'id `sw-mark` ;
  - `panel(item, t)` et `toggleMark(item, cx)` dans la vue ; dans `panel`, `act(run)` rend le clavier au filtre, puis
    n'appelle `run(cx)` que si rien n'est en cours.

- [ ] **Step 1 : écrire les tests**

Retirer de `rows.test.js` l'assertion de la Task 1 sur `descriptionPanel` (les trois lignes restent) : devenue fausse, seul le texte
défile maintenant.

`mods/start-work/rows.test.js`

```js
// One button above the text, which scrolls alone.
const panelButton = (id, label) => ["child", [...outlined(id), ["cursor_pointer"], ["hover", ["style", ["bg", "hover"]]], ["on_click", "fn"], ["child", label]]];
const panel = (launched) => tree(descriptionPanel({ ...point, launched, description: "**A** : a" }, theme, { onMark() {} }));
for (const [launched, label] of [["", "Marquer lancée"], ["2026-12-23", "Effacer la marque"]]) {
  assert.deepEqual(panel(launched), ["v_flex", ["w", 340], ["h_full"], ["flex_none"], ["p", 10], ["gap", 8], ["rounded", 7], ["bg", "background"],
    ["child", ["h_flex", ["flex_none"], ["gap", 8], panelButton("sw-mark", label)]],
    ["child", ["v_flex", ["id", "sw-desc"], ["flex_1"], ["min_h", 0], ["overflow_y_scrollbar"], markdown]]]);
}
```

`mods/start-work/main.test.js`

```js
// The panel's mark button: writes or clears the mark, redraws, keeps the task selected and the dialog open.
const click = (w, cx, id) => { w.render(cx); fake.clicks[id](null, cx); };
{
  const { w, cx, key } = await taskTab();
  key("down");
  const drawn = [];
  cx.notify = () => drawn.push([w.busy, w.items()[1]?.launched]);
  const focus = fake.focus;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(fake.writes, [[REMAINING, secondMarked, FEATURES]]);
  assert.deepEqual(drawn, [["t5", ""], [null, TODAY]]);
  assert.deepEqual([w.at, w.items()[w.at].title, fake.closed, fake.toasts, fake.focus], [1, "Autre", [], [], focus + 1]);
  fake.files[REMAINING] = secondMarked;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(fake.writes[1], [REMAINING, FEATURES, secondMarked]);
  assert.deepEqual([w.at, w.items()[1].launched], [1, ""]);
}
{ // a point added above since the dialog opened, and a filter: the same task stays selected
  const { w, cx } = await taskTab();
  w.filter = "autre";
  fake.files[REMAINING] = FEATURES.replace("1. **Duels", "1. **Autre neuf** : n.\n1. **Duels");
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([w.filter, w.items().map((i) => i.title), w.items()[w.at].title], ["autre", ["Autre neuf", "Autre"], "Autre"]);
}
{ // a point whose issue the Issues tab lists stays hidden
  const { w, cx } = await taskTab(CORRECTIONS);
  w.lists.issue = [{ id: "#12" }]; w.lists.task = w.lists.task.slice(1);
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual(titles(w), ["Export"]);
}
for (const [change, body] of [
  [(w) => { w.machine = "vps"; }, "Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci."],
  [() => { fake.files[REMAINING] = "# Idées"; }, "La tâche a changé dans le fichier. Rouvre Start work."],
  [() => { fake.files[REMAINING] = ioErr("illisible"); }, "illisible"],
  [() => { fake.writeError = ioErr("périmé"); }, "périmé"],
]) {
  const { w, cx } = await taskTab();
  const before = w.lists.task; change(w);
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([fake.toasts, fake.closed, w.busy], [markNotWritten(body), [], null]);
  assert.equal(w.lists.task, before);
}
// While the mark is being written, or an agent started, everything else is ignored.
const PANEL_BUTTONS = ["sw-mark"];
for (const id of PANEL_BUTTONS) {
  const { w, cx, key } = await taskTab();
  click(w, cx, id);
  const outside = () => [fake.calls.length, fake.reads.length];
  const [before, busy] = [outside(), w.busy];
  for (const other of PANEL_BUTTONS) click(w, cx, other);
  for (const secondary of [true, false]) w.input.fire("submit", { secondary }, cx);
  key("escape"); w.dismiss(); w.rowClick(w.items()[1], 1, cx);
  assert.deepEqual([busy, w.busy, outside(), w.at, fake.closed], ["t4", "t4", before, 0, []], id);
  await cx.settle();
}
{ // another tab by the time it is written: its selection does not move
  const { w, cx } = await taskTab();
  click(w, cx, "sw-mark");
  w.tab = "pr"; w.lists.pr = [toReview, { ...toReview, id: "#6" }]; w.at = 1;
  await cx.settle();
  assert.equal(w.at, 1);
}
// No list, no panel: loading, error, nothing matching the filter.
for (const change of [(w) => { w.lists.task = null; }, (w) => { w.lists.task = { error: "x" }; }, (w) => { w.filter = "zzz"; }]) {
  const { w, cx } = await taskTab();
  change(w); fake.ids = []; w.render(cx);
  assert.equal(fake.ids.some((id) => PANEL_BUTTONS.includes(id)), false);
}
```

- [ ] **Step 2 : constater le rouge**

Run : `node mods/start-work/rows.test.js; node mods/start-work/main.test.js`
Attendu : `deepEqual` ; `fake.clicks[id] is not a function`.

- [ ] **Step 3 : implémenter**

- `rows.js` : une fonction locale `smallButton(id, t)` porte le style commun de « Lancer » et des boutons du panneau. Le
  clic du panneau arrête sa propagation, comme celui de « Lancer ».
- `toggleMark` pose `busy` et redessine, attend `markTask` (date vide si la tâche est lancée), puis en cas de succès remplace
  `lists.task` par `taskList(found, this.lists.issue)`. Elle resélectionne la tâche par `sameTask` parmi `this.items()` ;
  introuvable (autre onglet, filtre) : la sélection ne bouge pas. Elle redessine dans tous les cas.

- [ ] **Step 4 : vérifier et commiter**

Run : suite complète, puis `herdr-app check mods/start-work`. Attendu : aucun `ÉCHEC` ; `check passed`.

```bash
git add mods/start-work
git commit -m "✨ Start work : marquer une tâche lancée, ou effacer sa marque" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Story P3 — Solder une tâche

### Task 7 : Bouton « Solder »

**Spec :** « Solder une tâche », §4 P3

**Files :**
- Modify : `mods/start-work/tasks.js`, `mods/start-work/launch.js`, `mods/start-work/rows.js`, `mods/start-work/main.js`
- Test : `mods/start-work/tasks.test.js`, `mods/start-work/rows.test.js`, `mods/start-work/main.test.js`

**Interfaces :**
- Consumes : `panel`, `act`, `panelButton` (Task 6).
- Produces :
  - `donePrompt({ id, path, section, title }): string` dans `tasks.js` ;
  - `agentTab(kind, item): [name, prompt]` dans `launch.js`, pour `"done"` et pour chaque sorte déjà lancée ;
  - `descriptionPanel(item, t, { onMark, onDone })` ; bouton d'id `sw-done`.

- [ ] **Step 1 : écrire les tests**

Importer `donePrompt` dans `tasks.test.js`.

`mods/start-work/tasks.test.js`

```js
// donePrompt: the number then the title to check it, or the title alone; an issue is not a point number.
const done = (point) => donePrompt({ ...parseTasks(`## Corrections\n${point}`)[0], path: "docs/reste-a-faire.md" });
assert.equal(done("2. **Écrire** (#12) : x\n   suite\n   (lancée le 2026-12-23)"), "/todo done 2 (docs/reste-a-faire.md, section Corrections) : Écrire");
assert.equal(done("- **Titre** : x\n  suite"), "/todo done « Titre » (docs/reste-a-faire.md, section Corrections)");
assert.equal(done("- **Titre** (#12) : x"), "/todo done « Titre » (docs/reste-a-faire.md, section Corrections)");
```

`mods/start-work/rows.test.js` : remplacer le bloc de la Task 6.

```js
// Two buttons above the text, which scrolls alone.
const panelButton = (id, label) => ["child", [...outlined(id), ["cursor_pointer"], ["hover", ["style", ["bg", "hover"]]], ["on_click", "fn"], ["child", label]]];
const panel = (launched) => tree(descriptionPanel({ ...point, launched, description: "**A** : a" }, theme, { onMark() {}, onDone() {} }));
for (const [launched, label] of [["", "Marquer lancée"], ["2026-12-23", "Effacer la marque"]]) {
  assert.deepEqual(panel(launched), ["v_flex", ["w", 340], ["h_full"], ["flex_none"], ["p", 10], ["gap", 8], ["rounded", 7], ["bg", "background"],
    ["child", ["h_flex", ["flex_none"], ["gap", 8], panelButton("sw-mark", label), panelButton("sw-done", "Solder")]],
    ["child", ["v_flex", ["id", "sw-desc"], ["flex_1"], ["min_h", 0], ["overflow_y_scrollbar"], markdown]]]);
}
```

`mods/start-work/main.test.js` : le bloc de la Task 6 prend `const PANEL_BUTTONS = ["sw-mark", "sw-done"];`, ce qui
étend ses gardes à « Solder ». Puis ajouter :

```js
// Solder: an agent on /todo done for the selected task; Start work writes nothing itself.
const DONE_SECOND = TAB_NEW("Solder Autre", "/todo done 2 (docs/reste-a-faire.md, section Features) : Autre");
for (const machine of [null, "vps"]) {
  const { w, cx, key } = await taskTab();
  key("down"); w.machine = machine; fake.respond = () => ok("{}");
  const [n, focus] = [fake.calls.length, fake.focus];
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual([fake.calls.slice(n), fake.closed, fake.writes, fake.toasts, fake.focus], [[DONE_SECOND], ["ov"], [], [], focus + 1]);
}
{ // name: « Solder » then the title cut at 30 characters
  const { w, cx } = await taskTab("## Features\n- **Un titre vraiment très long pour un onglet** : x.\n");
  fake.respond = () => ok("{}"); const n = fake.calls.length;
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual(fake.calls.slice(n), [TAB_NEW("Solder Un titre vraiment très long po", "/todo done « Un titre vraiment très long pour un onglet » (docs/reste-a-faire.md, section Features)")]);
}
{
  const { w, cx } = await taskTab();
  const before = w.lists.task; fake.respond = () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" });
  click(w, cx, "sw-done"); await cx.settle();
  assert.deepEqual([fake.toasts, fake.closed, fake.writes, w.busy], [[{ title: "Agent non lancé", body: "unknown space", level: "error" }], [], [], null]);
  assert.equal(w.lists.task, before);
}
```

- [ ] **Step 2 : constater le rouge**

Run : `for t in tasks rows main; do node mods/start-work/$t.test.js; done`
Attendu : échec de compilation (`donePrompt`) ; `deepEqual` ; `fake.clicks[id] is not a function`.

- [ ] **Step 3 : implémenter**

- Un numéro de tâche commence par un chiffre ; `#12` est une issue, le prompt prend alors le titre.
- `agentTab` reprend le nom et le prompt que `launch` calculait, et ajoute « Solder » + `taskName(item)`.
- `panel` passe `onDone`, qui appelle `launch("done", item, cx)` par `act`. `launch` ne marque que `"task"` : solder n'écrit rien.

- [ ] **Step 4 : vérifier et commiter**

Run : suite complète, `herdr-app check mods/start-work`, `wc -l mods/start-work/main.js`. Attendu : aucun `ÉCHEC` ;
`check passed` ; moins de 200 lignes.

```bash
git add mods/start-work
git commit -m "✨ Start work : solder une tâche par un agent" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 8 : Documentation

**Spec :** — (doc du projet ; §2 Portée)

**Files :**
- Modify : `README.md` (§ Onglet Tâches et description des tests), `docs/domaine.md`, `docs/reste-a-faire.md`,
  `docs/superpowers/specs/2026-11-18-onglet-taches-design.md`,
  `docs/superpowers/specs/2026-12-23-taches-corrections-design.md`

- [ ] **Step 1 : `README.md`**

- « sur la machine du terminal, sans jamais l'écrire ni appeler `acli` » devient « sur la machine du terminal, sans appeler `acli` ».
- « Le reste à faire n'est pas modifié. » disparaît, et ce paragraphe s'ajoute à la fin du § Onglet Tâches :

```markdown
Une tâche lancée reçoit une marque dans le reste à faire : `(lancée le AAAA-MM-JJ)`, sur la dernière ligne du point.
La liste montre alors « lancée le JJ/MM » à droite du titre. Start work n'écrit rien d'autre dans ce fichier, ne commite pas, et
n'écrit que sur cette machine : sinon, ou si la tâche a changé entre-temps, un toast « Marque non écrite » dit pourquoi.
Au-dessus de la description, « Marquer lancée » ou « Effacer la marque » pose ou efface la marque à la main, et « Solder »
démarre un agent sur `/todo done`, qui raye ou retire le point selon le fichier.
```

- Liste des tests : « la lecture du reste à faire » devient « la lecture du reste à faire et sa marque ».

- [ ] **Step 2 : les deux specs**

Après chaque passage devenu faux, ajouter « (depuis `2026-12-23-taches-lancees-design.md`, Start work y écrit la marque d'une tâche lancée) » :

- `2026-11-18-onglet-taches-design.md` : Langage (« ne l'écrit jamais »), « Lancer le travail » (« le reste à faire n'est
  pas modifié »), § 3 (« jamais écrit »), § 4 P2 (« le reste à faire n'est pas modifié »), § 6 (« écrire dans le reste à faire ») ;
- `2026-12-23-taches-corrections-design.md` : § 3 (« Le mod n'écrit rien ») et § 6 (« écrire dans le reste à faire »).

- [ ] **Step 3 : `docs/reste-a-faire.md`**

Rayer le point 2 : `2. ~~**Écrire dans le reste à faire depuis l'onglet Tâches**~~ : livré par la branche feat/taches-lancees.`
Ajouter à Features le hors périmètre de la spec, sans numéro déjà pris :

```markdown
3. **Marquer une tâche sur une machine distante** : Start work n'écrit la marque que sur cette machine. Origine : hors périmètre de la spec 2026-12-23-taches-lancees-design.md.
4. **Raccourci clavier pour « Marquer lancée » et « Solder »** : ces boutons ne répondent qu'à la souris. Origine : hors périmètre de la spec 2026-12-23-taches-lancees-design.md.
5. **Relire le reste à faire pendant que Start work est ouvert** : la liste date de l'ouverture. Origine : hors périmètre de la spec 2026-12-23-taches-lancees-design.md.
6. **Lister les autres sections du reste à faire** : seules Features et Corrections donnent des tâches. Origine : hors périmètre de la spec 2026-12-23-taches-lancees-design.md.
```

- [ ] **Step 4 : `docs/domaine.md`**, colonne « Dans le code », aujourd'hui « — »

| Terme | Dans le code |
|---|---|
| Tâche lancée | `launched` d'un élément `task` (date, vide sinon) |
| Marque | `withMark` (`tasks.js`), `markTask` (`launch.js`) |
| Prompt de solder | `donePrompt` (`tasks.js`) |

- [ ] **Step 5 : vérifier les termes retirés**

```bash
git grep -nF -e "sans jamais l'écrire" -e "Le reste à faire n'est pas modifié" -e "lecture seule, fonctions pures" -- . ':!docs/superpowers'
```

Attendu : vide.

```bash
git grep -nF -e "ne l'écrit jamais" -e "jamais écrit" -e "écrit rien" -- docs/superpowers/specs/2026-11-18-onglet-taches-design.md docs/superpowers/specs/2026-12-23-taches-corrections-design.md
```

Attendu : chaque passage est suivi de son renvoi.

- [ ] **Step 6 : commiter**

```bash
git add README.md docs
git commit -m "📝 Start work : tâches lancées et soldées" -m "Co-Authored-By: <modèle de l'implémenteur>"
```

## Vérification finale

**Sur les vrais fichiers, sans les modifier** (substitut à la recette). Écrire ce script hors du dépôt, puis le lancer depuis la racine
avec `node <script> "$PWD" <reste-a-faire.md>…`, sur ce repo, GECCO et `claude-config` :

```js
import { readFileSync } from "node:fs";
const [root, ...files] = process.argv.slice(2);
const { parseTasks, withMark } = await import(`${root}/mods/start-work/tasks.js`);
for (const file of files) {
  const md = readFileSync(file, "utf8"), tasks = parseTasks(md) ?? [];
  const failed = tasks.filter((task) => {
    const marked = withMark(md, task, "2026-12-23");
    return task.launched ? withMark(withMark(md, task, ""), task, task.launched) !== md
      : parseTasks(marked).filter((t) => t.launched === "2026-12-23").length !== 1 + tasks.filter((t) => t.launched === "2026-12-23").length || withMark(marked, task, "") !== md;
  });
  console.log(`${file} : ${tasks.length} tâches, ${failed.length} échec`);
}
```

Attendu : `0 échec` pour chaque fichier.

**Recette visuelle, à faire par l'utilisateur** (pas d'injection de touches ni de clics ici) :

1. Lancer une correction : la marque est dans le fichier, `/bugfix` crée sa branche avec elle.
2. Rouvrir Start work : « lancée le JJ/MM » s'aligne sur la ligne, un long titre se tronque avant elle.
3. « Effacer la marque », puis « Marquer lancée » : date et bouton changent, `git diff` ne montre que cette ligne.
4. Description longue : elle défile, les boutons restent en place ; après un clic, taper filtre toujours la liste.
5. « Solder » un point numéroté et une puce sans numéro, dans `claude-config` (qui raye) et GECCO (qui retire).

## Convergence 1

Tests seuls, dans `mods/start-work/main.test.js` : le code est déjà conforme, chaque rouge se prouve par mutation.

### Task 9 : Prouver que la marque est écrite avant la fermeture

**Spec :** § 1 (« Quand la marque se pose »), § 2 (`launch` écrit la marque avant de fermer)

**Files :** Modify : `mods/start-work/main.test.js`

- [ ] Après un lancement réussi (`launchSecond`), noter `fake.closed.length` au moment de l'écriture (remplacer `fake.writes.push`
  par une fonction qui le relève puis pousse) et attendre 0.
- [ ] Rouge attendu : par mutation (`await this.markLaunched(item)` sans son `await`, dans `main.js`).
- [ ] Commiter : `✅ Start work : la marque est écrite avant la fermeture`.

### Task 10 : Prouver que « Lancer » est ignoré pendant une marque ou « Solder »

**Spec :** § 4 P2, dernier critère

**Files :** Modify : `mods/start-work/main.test.js`

- [ ] Dans la boucle `for (const id of PANEL_BUTTONS)`, avant la mesure, redessiner puis cliquer chaque `sw-start-*` de
  `fake.clicks`, après avoir vérifié qu'il y en a au moins un. L'assertion existante de la boucle couvre le reste.
- [ ] Rouge attendu : par mutation (`this.busy` retiré de la garde de `start`, dans `main.js`).
- [ ] Commiter : `✅ Start work : Lancer ignoré pendant une écriture`.
