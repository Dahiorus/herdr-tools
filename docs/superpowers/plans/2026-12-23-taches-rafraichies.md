# Tâches rafraîchies pendant que Start work est ouvert — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** l'onglet Tâches de Start work suit le reste à faire, à 5 secondes près, tant que la fenêtre est ouverte.

**Architecture :** `loadThird` (`jiraTab.js`) démarre une minuterie après le premier affichage de l'onglet Tâches. À chaque
tour, `refreshTasks` refait la lecture de l'ouverture (`fetchTasks`) et ne touche à l'écran que si la liste a changé.
`showTasks`, commune avec la marque posée à la main, met la liste à jour et garde la sélection grâce à `taskRank`
(`tasks.js`, pure).

**Tech Stack :** mod Herdr en JavaScript (gpui-kit) ; tests `node <fichier>.test.js` avec `node:assert/strict`, Node 24.

**Spec :** `docs/superpowers/specs/2026-12-23-taches-rafraichies-design.md`

## Global Constraints

- Période : 5000 ms. Toast : « La tâche a changé dans le fichier. »
- Rafraîchir n'écrit rien et ne change pas le troisième onglet. `launch`, `fetchTasks`, `sameTask`, `taskList` et
  `parseTasks` ne changent pas.
- `mods/start-work/fake.js` a une copie exacte dans `mods/pr-panel/` : la recopier dans le même commit
  (`copies.test.js`). Aucun autre fichier copié ne change.
- Ne jamais garder un `cx` : chaque minuterie et chaque `cx.spawn` reçoit le sien.
- Grille `~/.claude/grille-qualite.md` ; vocabulaire de `docs/domaine.md` (« rafraîchir », jamais « relire »).
  Commentaires en anglais, sauf dans `tasks.js` (français).
- Les tests s'ajoutent à la fin du fichier cité, avant son dernier `console.log`. Ils réutilisent les noms de premier
  niveau de ce fichier et ceux des tâches précédentes : ne pas les redéclarer.
- `docs/reste-a-faire.md` porte une modification de l'utilisateur, non commitée : ne jamais l'ajouter à un commit de tâche.
- Chaque commit se termine par `Co-Authored-By: <modèle de l'implémenteur>`.

Toute la suite, citée plus bas « suite complète » (attendu : aucune ligne `ÉCHEC`) :

```bash
for f in mods/*/*.test.js; do node "$f" >/dev/null 2>&1 || echo "ÉCHEC $f"; done
```

## Review Focus

Entrées que la spec implique sans en faire un critère ; chacune a son test dans la tâche citée.

1. Le fichier reste illisible pendant plusieurs tours : un seul redessin, pas un toutes les 5 secondes (Task 3).
2. Un second fichier `todo.md` apparaît puis disparaît : la recherche est refaite, pas seulement la lecture (Task 3).
3. La tâche au même texte a changé de numéro, et une autre a pris son ancien numéro : le texte l'emporte (Task 2).
4. Une tâche sans numéro qui cite une issue est réécrite : elle compte comme disparue, l'issue ne sert pas de numéro (Task 2).
5. Une marque posée à la main pendant un survol : le survol est oublié là aussi (Task 2).

## Découpage en PR

Fichiers hors tests, spec et plan : `mods/start-work/{jiraTab,main,tasks,launch,fake}.js`, `mods/pr-panel/fake.js`,
`README.md`, `docs/domaine.md`, `docs/reste-a-faire.md`, soit 9 : **une seule PR**, une seule story (P1). Aucune tâche
parallélisable : elles partagent leurs fichiers.

## Taille des fichiers

`main.js` est à 199 lignes, pour un seuil de 200 : `showMarked` en sort dès la Task 1, vers `jiraTab.js`, et rien ne s'y
ajoute. Mesuré sur un prototype de ce plan : `main.js` 199 → 193, `jiraTab.js` 92 → 117, `tasks.js` 124 → 131.

## Table de traçabilité

Spec : § Comportement et critères P1 (§ 4). « T2 », « T3 » : tests de la tâche, repérés par leur commentaire.

| Exigence | Tâche | Test qui la prouve |
|---|---|---|
| § 7 : `showMarked` sort de `main.js` | 1 | tests existants de `sw-mark`, inchangés |
| § 5 : filet déjà en place | — | tests existants de `loadThird` et de `sw-mark` |
| Point ajouté au-dessus : même tâche sélectionnée | 2, 3 | T2 « same text », T3 « a point added above » |
| Un redessin qui montre la nouvelle liste, survol oublié | 2, 3 | T2 « mark set by hand », T3 « a point added above » |
| Fichier inchangé : aucun redessin | 3 | T3 « unchanged file » |
| Marque posée ou effacée ailleurs ; même rang : pas de défilement | 2, 3 | T2 « mark set by hand », T3 « a mark set, then cleared elsewhere » |
| Tâche non sélectionnée soldée | 3 | T3 « another task settled » |
| Tâche réécrite : numéro suivi ; autre section, non ; sans numéro, disparue | 2, 3 | T2 « rewritten », « other section », « without a number » ; T3 « selected task rewritten » |
| Tâche sélectionnée soldée : sa remplaçante, ou la nouvelle dernière | 3 | T3 « the one in its place », « the new last » |
| Filtre gardé | 3 | T3 « filter kept » |
| Onglet PR affiché : le nombre suit, la sélection et le survol restent | 3 | T3 « PR tab shown » |
| Toast « La tâche a changé dans le fichier. » | 2 | `launch.test.js` (`refused`), `main.test.js` (lancement et marque refusés) |
| Soldée ailleurs puis lancée : l'agent s'ouvre, le toast le dit | 2 | test existant de `launchSecond`, texte mis à jour |
| Lancement ou marque en cours : aucune lecture, puis reprise | 3 | T3 « hidden window, then a launch or a mark » |
| Lecture commencée avant une marque, finie pendant ou après | 3 | T3 « started before a mark » (les deux cas) |
| Lecture de plus de 5 s : pas de seconde en parallèle | 3 | T3 « slower than 5 seconds » |
| Fenêtre cachée, puis visible | 3 | T3 « hidden window » |
| Fichier absent ou en double, puis rétabli ; première tâche sélectionnée | 3 | T3 « unreadable », « two files » |
| Fichier créé après une ouverture en erreur | 3 | T3 « no file when it opened » |
| Plus de section : « Rien d'ouvert », onglet Tâches | 3 | T3 « no section left » |
| Correction dont l'issue est listée : cachée | 3 | T3 « stays hidden » |
| Lecture sur la machine du terminal | 3 | T3 « read on the terminal's machine » |
| Onglet Jira : aucune minuterie | 3 | T3 « Jira tab » |
| Aucune écriture | 3 | T3 « a point added above » (`fake.writes`) |
| Recette | 4 | à faire par l'utilisateur |
| — (doc : README, glossaire, renvois) | 4 | grep des termes retirés |

Usages vérifiés dans tout le dépôt (`git grep`) :

| Symbole | Usages | Ce qu'ils deviennent |
|---|---|---|
| `showMarked` | `main.js` (`toggleMark`), `docs/domaine.md` | remplacé par `showTasks` (Task 1) ; glossaire en Task 4 |
| `sameTask`, `taskList` importés par `main.js` | `showMarked` seul | imports retirés de `main.js` (Task 1) |
| `loadThird` | `main.js` (deux appels, un seul par ouverture), `main.test.js` (deux appels directs) | signature inchangée ; les appels directs reçoivent un `timer` (Task 3) |
| « Rouvre Start work » | `launch.js`, `launch.test.js` (2), `main.test.js` (2), spec taches-lancees | Tasks 2 et 4 ; les anciens plans ne changent pas |
| `cx.timer.every` | `pr-panel/main.js` | inchangé ; son faux `cx` note maintenant la minuterie, et sa fenêtre est visible |
| `hovered` | `main.js`, `rows.js` | inchangés |

### Task 1 : sortir la mise à jour de la liste de `main.js`

Spec : § 2 (`showMarked`), § 7. Refacto, sans changement de comportement.

**Files :**
- Modify : `mods/start-work/main.js` (imports, `toggleMark`, `showMarked`), `mods/start-work/jiraTab.js`

**Interfaces :**
- Produces : `showTasks(view, found, item)`, exportée par `jiraTab.js`. `view` : la vue de Start work ; `found` :
  `{tasks}` ou `{error}` ; `item` : la tâche à garder sélectionnée.

- [ ] **Step 1 : déplacer le corps de `showMarked` dans `showTasks`**, `this` devenant `view` ; `toggleMark` appelle
  `showTasks(this, found, item)`. Retirer `showMarked`, et `sameTask` et `taskList` des imports de `main.js`.
- [ ] **Step 2 : lancer la suite complète.** Attendu : aucun `ÉCHEC`, aucun test modifié, `main.js` à 193 lignes.
- [ ] **Step 3 : prouver que les tests couvrent le code déplacé.** Rouge attendu : par mutation (retirer l'appel à
  `showTasks` dans `toggleMark`) : `main.test.js` échoue. Défaire par l'édition inverse.
- [ ] **Step 4 : commit**

```bash
git add mods/start-work/main.js mods/start-work/jiraTab.js
git commit -m "♻️ Start work : la mise à jour des tâches sort de main.js

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : garder la bonne tâche sélectionnée

Spec : § « Quand la tâche sélectionnée est réécrite », § « Le toast « Marque non écrite » », § 2 (`toggleMark`).

**Files :**
- Modify : `mods/start-work/tasks.js`, `mods/start-work/jiraTab.js` (`showTasks`), `mods/start-work/launch.js:156`
- Test : `mods/start-work/tasks.test.js`, `mods/start-work/main.test.js`, `mods/start-work/launch.test.js`

**Interfaces :**
- Consumes : `showTasks(view, found, item)` (Task 1).
- Produces : `taskRank(list, task)`, exportée par `tasks.js` : le rang de `task` dans `list`, ou `-1`.
  `showTasks` accepte `item` nul : la sélection ne bouge pas.

- [ ] **Step 1 : écrire les tests.** Dans `mods/start-work/tasks.test.js`, avec `taskRank` ajouté à l'import de `tasks.js` :

```javascript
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
```

Dans `mods/start-work/main.test.js` :

```javascript
{ // mark set by hand, same rank: hover forgotten, no scroll
  const { w, cx, key } = await taskTab(); key("down"); w.hovered = "t5";
  const scrolls = fake.scrolls.length;
  click(w, cx, "sw-mark"); await cx.settle();
  assert.deepEqual([w.items()[w.at].title, w.hovered, fake.scrolls.length], ["Autre", null, scrolls]);
}
```

Dans `launch.test.js` (2 fois) et `main.test.js` (2 fois), l'attendu « La tâche a changé dans le fichier. Rouvre Start
work. » devient « La tâche a changé dans le fichier. ».

- [ ] **Step 2 : constater le rouge.** `tasks.test.js` : échec à l'import (`taskRank` absent). `launch.test.js` et
  `main.test.js` : l'ancien texte du toast ; ce premier échec masque « mark set by hand », dont le rouge se constate
  une fois le texte changé dans `launch.js`.
- [ ] **Step 3 : écrire `taskRank(list, task)`** dans `tasks.js`, après `sameTask`, commentaire en français : le rang de
  `sameTask` ; à défaut, et seulement si `task.id` commence par un chiffre (`#7` est une issue, pas un numéro), celui de
  la même section et du même `id`.
- [ ] **Step 4 : adapter `showTasks`** : sur l'onglet Tâches seulement (`view.tab === "task"`), elle remet `view.hovered` à
  `null` : la PR, l'issue ou le ticket survolé garde son bouton. Elle cherche avec `taskRank` dans `view.items()`, et
  n'appelle `view.select(at)` (qui fait défiler) que si le rang trouvé diffère de `view.at`.
- [ ] **Step 5 : changer le texte du toast** dans `markTask` (`launch.js`).
- [ ] **Step 6 : lancer la suite complète.** Attendu : aucun `ÉCHEC`.
- [ ] **Step 7 : commit**

```bash
git add mods/start-work
git commit -m "✨ Start work : une tâche réécrite reste sélectionnée

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 3 : rafraîchir les tâches toutes les 5 secondes

**Modèle :** Opus — lectures concurrentes d'un lancement ou d'une marque, sur un état partagé par les trois onglets.

Spec : § Comportement (entier), § 4.

**Files :**
- Modify : `mods/start-work/jiraTab.js`, `mods/start-work/fake.js`, `mods/pr-panel/fake.js` (copie)
- Test : `mods/start-work/main.test.js`

**Interfaces :**
- Consumes : `showTasks(view, found, item)` (Tasks 1 et 2) ; `fetchTasks(repo, on)`, qui rend `{tasks}` ou `{error}` et
  ne rejette jamais ; `window()?.visible` de `herdr`.
- Produces : `refreshTasks(view, on, cx)`, interne à `jiraTab.js`. Dans `fake.js` : `cx.timers`, liste de
  `[ms, handler]` remplie par `cx.timer.every`, et `fake.visible` (`true` par défaut et après `reset`), rendu par
  `window().visible`.

- [ ] **Step 1 : étendre `fake.js`** comme ci-dessus, puis le recopier :

```bash
cp mods/start-work/fake.js mods/pr-panel/fake.js
```

- [ ] **Step 2 : écrire les tests** dans `mods/start-work/main.test.js`. Les deux appels directs à `loadThird` qui
  passent `{ notify: … }` pour `cx` reçoivent aussi `timer: { every() {} }`.

```javascript
// The tasks follow the file while the window is open: a refresh every 5 seconds.
const refresh = (cx) => { const [[ms, handler]] = cx.timers; assert.equal(ms, 5000); handler(cx); };
// Refreshes after the file became `md`: what each redraw saw (titles, or the error).
async function refreshed({ w, cx }, md) {
  fake.files[REMAINING] = md;
  const drawn = []; cx.notify = () => drawn.push(w.lists.task.error ?? titles(w));
  refresh(cx); await cx.settle();
  return drawn;
}
const selected = (w, cx) => { w.render(cx); return w.items()[w.at]?.title; };
const NEW_FIRST = FEATURES.replace("1. **Duels", "9. **Neuf** : n.\n1. **Duels");
const DUELS = "Duels en concours Campagne";
{ // a point added above: listed, drawn once, the same task stays selected; hover forgotten; nothing written
  const r = await taskTab(); r.key("down"); r.w.hovered = "t5";
  assert.deepEqual(await refreshed(r, NEW_FIRST), [["Neuf", DUELS, "Autre"]]);
  assert.deepEqual([selected(r.w, r.cx), r.w.hovered, fake.writes], ["Autre", null, []]);
  assert.deepEqual(await refreshed(r, NEW_FIRST), []); // unchanged file: no redraw
}
{ // a mark set, then cleared elsewhere; same rank: no scroll
  const r = await taskTab(); r.key("down"); const scrolls = fake.scrolls.length;
  await refreshed(r, secondMarked); assert.deepEqual([selected(r.w, r.cx), r.w.items()[1].launched], ["Autre", TODAY]);
  await refreshed(r, FEATURES); assert.equal(r.w.items()[1].launched, "");
  assert.equal(fake.scrolls.length, scrolls);
}
for (const [md, list, title, why] of [
  [FEATURES.replace("1. **Duels", "1. ~~**Duels"), ["Autre"], "Autre", "another task settled"],
  [NEW_FIRST.replace(" : x.", " : précisé."), ["Neuf", DUELS, "Autre"], "Autre", "selected task rewritten, a point added above"],
  [FEATURES.replace("2. **Autre** : x.", "3. **Suivant** : s."), [DUELS, "Suivant"], "Suivant", "selected task gone: the one in its place"],
  [FEATURES.replace("2. **Autre** : x.\n", ""), [DUELS], DUELS, "last task gone: the new last"],
]) {
  const r = await taskTab(); r.key("down");
  assert.deepEqual(await refreshed(r, md), [list], why);
  assert.equal(selected(r.w, r.cx), title, why);
}
{ // filter kept: only a matching new point shows
  const r = await taskTab(); r.w.filter = "autre";
  await refreshed(r, `${NEW_FIRST}3. **Autre neuf** : n.\n`);
  assert.deepEqual([r.w.filter, r.w.items().map((i) => i.title)], ["autre", ["Autre", "Autre neuf"]]);
}
{ // PR tab shown: the count follows, the selected and hovered PR stay
  const r = await taskTab(); Object.assign(r.w, { tab: "pr", at: 1, hovered: "#6" }); r.w.lists.pr = [toReview, { ...toReview, id: "#6" }];
  assert.equal((await refreshed(r, NEW_FIRST))[0].length, 3);
  assert.deepEqual([r.w.at, r.w.hovered], [1, "#6"]);
}
{ // unreadable, no section left, then back: the error, « Rien d'ouvert », the list from its first task
  const r = await taskTab(); r.key("down");
  assert.deepEqual(await refreshed(r, null), ["Reste à faire illisible : docs/reste-a-faire.md absent"]);
  r.w.render(r.cx);
  assert.deepEqual(await refreshed(r, null), []); // same error: no redraw
  assert.deepEqual(await refreshed(r, "# Idées"), [[]]); assert.equal(r.w.third, "task");
  await refreshed(r, FEATURES); assert.equal(selected(r.w, r.cx), DUELS);
}
{ // two files once open, then one again: the search is done again, not only the read
  const r = await taskTab();
  fake.respond = respondLoad("docs/reste-a-faire.md\0docs/todo.md\0");
  assert.ok((await refreshed(r, FEATURES))[0].startsWith("Plusieurs reste à faire"));
  fake.respond = respondLoad("docs/reste-a-faire.md\0");
  assert.deepEqual(await refreshed(r, FEATURES), [[DUELS, "Autre"]]);
}
{ // no file when it opened, created since
  const r = await loaded({ [PROFILES]: NO_JIRA }, "src/a.js\0");
  assert.ok(r.w.lists.task.error); fake.respond = respondLoad("docs/reste-a-faire.md\0");
  assert.deepEqual(await refreshed(r, FEATURES), [[DUELS, "Autre"]]);
}
{ // a new point whose issue the Issues tab lists stays hidden
  const r = await taskTab(); r.w.lists.issue = [{ id: "#12" }];
  assert.deepEqual(await refreshed(r, `${FEATURES}## Corrections\n- **Compteurs** (#12) : c.\n- **Export** : e.\n`), [[DUELS, "Autre", "Export"]]);
}
{ // read on the terminal's machine
  const { loadThird } = await import("./jiraTab.js");
  reset(respondLoad("docs/reste-a-faire.md\0"), { [REMAINING]: FEATURES });
  const cx = makeCx(), view = { repo: "o/r", tab: "pr", lists: { issue: [] }, busy: null };
  await loadThird(view, true, null, { cwd: "/repo", on: "vps" }, cx);
  refresh(cx); await cx.settle();
  assert.deepEqual(fake.reads, [[REMAINING, { on: "vps" }], [REMAINING, { on: "vps" }]]);
}
{ const { cx } = await loaded({ [PROFILES]: WITH_JIRA, [CONFIG]: SRC }); assert.deepEqual(cx.timers, []); } // Jira tab: no timer
{ // hidden window, then a launch or a mark running: nothing read; then it resumes
  const { w, cx } = await taskTab();
  const reads = async () => { const n = fake.calls.length; refresh(cx); await cx.settle(); return fake.calls.length > n; };
  fake.visible = false; assert.equal(await reads(), false);
  fake.visible = true; w.busy = "t4"; assert.equal(await reads(), false);
  w.busy = null; assert.equal(await reads(), true);
}
// A refresh held on its file list, while `during` happens; `release` lets it end.
async function held(during) {
  const r = await taskTab(); let release; const gate = new Promise((done) => { release = done; });
  const listings = () => fake.calls.filter((c) => c[1] === "ls-files").length;
  const before = listings();
  fake.respond = async (c, a) => { if (isFileList(c, a)) await gate; return respondLoad("docs/reste-a-faire.md\0")(c, a); };
  refresh(r.cx); await tick();
  await during(r); release(); await r.cx.settle();
  return { ...r, listings: listings() - before };
}
{ // slower than 5 seconds: no second read beside it
  assert.equal((await held(async ({ cx }) => { refresh(cx); await tick(); })).listings, 1);
}
{ // started before a mark and ended after it, or while it is written: dropped, the mark stays
  const { w } = await held(async ({ w, cx }) => { click(w, cx, "sw-mark"); await tick(); assert.equal(w.busy, null); fake.files[REMAINING] = NEW_FIRST; }); // what that read brings back: no mark
  assert.deepEqual(w.lists.task.map((i) => i.launched), [TODAY, ""]);
  const during = await held(async ({ w }) => { fake.files[REMAINING] = NEW_FIRST; w.busy = "t4"; });
  assert.deepEqual(titles(during.w), [DUELS, "Autre"]);
}
```

- [ ] **Step 3 : constater le rouge.** `main.test.js` échoue au premier `refresh` : `cx.timers` est vide.
- [ ] **Step 4 : écrire `refreshTasks(view, on, cx)`** dans `jiraTab.js`, et démarrer
  `cx.timer.every(REFRESH_MS, …)` (`REFRESH_MS = 5000`) dans la branche Tâches de `loadThird`, juste après la première
  affectation de `view.lists.task`. L'ordre des gardes n'est pas déterminé par les signatures :

```javascript
// Reads the remaining work again, one read at a time. Dropped if a launch or a mark is running, or changed the list meanwhile.
function refreshTasks(view, on, cx) {
  if (view.busy || view.refreshing || !window()?.visible) return;
  view.refreshing = true;
  const before = view.lists.task;
  cx.spawn(async (cx) => {
    const found = await fetchTasks(view.repo, on);
    view.refreshing = false;
    if (view.busy || view.lists.task !== before) return;
    if (JSON.stringify(taskList(found, view.lists.issue)) === JSON.stringify(before)) return;
    showTasks(view, found, view.tab === "task" ? view.items()[view.at] : null);
    cx.notify();
  });
}
```

- [ ] **Step 5 : lancer la suite complète.** Attendu : aucun `ÉCHEC`.
- [ ] **Step 6 : prouver les gardes.** Les tests « Jira tab », « hidden window », « slower than 5 seconds » et « started
  before a mark » affirment surtout une absence. Rouge attendu : par mutation ; retirer tour à tour chaque élément
  ci-dessous fait échouer `main.test.js`, puis se défait par l'édition inverse :
  `view.busy` (première garde), `view.refreshing` (première garde), `!window()?.visible`, `view.refreshing = false`,
  `view.busy` (seconde garde), `view.lists.task !== before`, la comparaison `JSON.stringify`, et la condition
  `view.tab === "task"` du survol dans `showTasks`. Pour « Jira tab » :
  démarrer aussi la minuterie dans la branche Jira.
- [ ] **Step 7 : commit**

```bash
git add mods/start-work mods/pr-panel/fake.js
git commit -m "✨ Start work : tâches rafraîchies pendant que la fenêtre est ouverte

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 4 : documentation et vérification dans Herdr

Spec : — (doc), § 2 (`README.md`, `docs/domaine.md`, spec taches-lancees), § 4 (recette).

**Files :**
- Modify : `README.md` (§ Onglet Tâches), `docs/domaine.md` (« Rafraîchir les tâches »),
  `docs/superpowers/specs/2026-12-23-taches-lancees-design.md` (ligne 95 et § 6)

- [ ] **Step 1 : README**, à la fin du paragraphe « Sans fichier, avec plusieurs fichiers… », ajouter :

```markdown
Tant que la fenêtre est ouverte, la liste suit le fichier, toutes les 5 secondes : la tâche sélectionnée le reste, même
réécrite si elle garde son numéro ; soldée, elle laisse la sélection à celle qui prend sa place. Le rafraîchissement
s'arrête pendant un lancement ou une marque, et quand la fenêtre de Herdr est cachée.
```

- [ ] **Step 2 : glossaire.** La colonne « Dans le code » de « Rafraîchir les tâches » devient
  `refreshTasks`, `showTasks` (`mods/start-work/jiraTab.js`).
- [ ] **Step 3 : spec taches-lancees.** Ligne 95, le toast devient « La tâche a changé dans le fichier. », avec un renvoi
  à `2026-12-23-taches-rafraichies-design.md`. Au § 6, « relire le fichier pendant que la fenêtre est ouverte » reçoit
  « (livré depuis : `2026-12-23-taches-rafraichies-design.md`) ».
- [ ] **Step 4 : grep des termes retirés.** Attendu : aucune ligne.

```bash
git grep -nE "Rouvre Start work|showMarked" -- . ':!docs/superpowers'
git grep -nF "Rouvre Start work" -- docs/superpowers/specs/2026-12-23-taches-lancees-design.md
```

- [ ] **Step 5 : charger le mod dans Herdr** (substitut de la recette ; attendu : l'onglet s'ouvre sans message d'erreur) :

```bash
herdr-app check mods/start-work
herdr-app do mod.open --name start-work
timeout 12 tail -f /dev/null
herdr-app shot "$(mktemp -d)/start-work.png"
herdr-app do overlay.close --id start-work
```

- [ ] **Step 6 : commit**

```bash
git add README.md docs/domaine.md docs/superpowers/specs/2026-12-23-taches-lancees-design.md
git commit -m "📝 Start work : tâches rafraîchies

Co-Authored-By: <modèle de l'implémenteur>"
```

**Recette, à faire par l'utilisateur.** Start work ouvert sur l'onglet Tâches de ce repo, la deuxième tâche
sélectionnée : ajouter un point au-dessus dans `docs/reste-a-faire.md`, puis le rayer. À chaque fois, la liste et le
nombre de l'onglet suivent en 5 secondes au plus, et la même tâche reste sélectionnée.

`docs/reste-a-faire.md` (point 5 à rayer, hors périmètre à ajouter) se met à jour à l'étape 5 de `/feature`, pas dans une tâche.
