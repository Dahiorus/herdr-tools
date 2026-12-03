# Créer la PR depuis le Panneau PR — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dans l'état « Pas de PR pour `<branche>` » du Panneau PR, un bouton « Créer la PR » (`/pr push`) et
« ↻ Réessayer » ; sur une branche dont la PR est fusionnée, « PR #<n> de `<branche>` fusionnée » sans bouton.

**Architecture:** `load.js` ajoute au cas `nopr` un champ `merged` (numéro ou `null`) lu par une nouvelle fonction
`mergedOf`, sauf sur `main`. `main.js` partage le lancement d'agent et son toast entre `agent` et le nouveau `push`.
`sections.js` dessine le cas `nopr` avec le bouton, le lien et le texte de `noPrMessage`.

**Tech Stack:** gpui-kit (mod Herdr), tests node contre `mods/pr-panel/fake.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-pousser-branche-panneau-pr-design.md`

## Découpage en PR

Une seule PR : 4 fichiers hors tests, spec et plan (`load.js`, `main.js`, `sections.js`, `README.md` ;
`docs/domaine.md` déjà commité avec la spec). Une seule story (P1).

## Table de traçabilité

| Exigence (§ spec) | Tâche | Test qui la prouve |
|---|---|---|
| §5 filet : aucun état sans PR n'a de bouton `pr-push` | 1 | `sections.test.js` : « states without a PR: no pr-push » |
| §5 filet : seul `error` a `pr-retry` (avant la feature) | 2 | `sections.test.js` : « only error has pr-retry » |
| §7 `agent` : lancement et toast partagés, comportement inchangé | 4 | `main.test.js` : bloc « agent: switch » existant, inchangé |
| R3 : branche sans PR courante, PR fusionnée du repo → `merged: <n>` | 3 | `load.test.js` : « merged PR of the repo » |
| R3 : PR fusionnée d'un fork seule → `merged: null` | 3 | `load.test.js` : « merged PR of a fork only » |
| R3, §4 combiné : fork puis repo → `merged` = numéro du repo | 3 | `load.test.js` : « fork then repo merged PR » |
| R3 : recherche en échec (code non nul, rejet) → `merged: null` | 3 | `load.test.js` : « merged search fails », « merged search rejects » |
| R3 : `main` → pas de recherche, `merged: null` | 3 | `load.test.js` : « main: no merged search » |
| §4 combiné : PR ouverte + fusionnée → vue de PR, pas de recherche | 3 | `load.test.js` : « open PR: no merged search » |
| R3 : commande `--repo <repo> --head <branche> --state merged --json number,isCrossRepository`, sans `--limit` | 3 | `load.test.js` : « merged PR of the repo » (ligne de commande comparée) |
| R1 : onglet nommé d'après la branche, `/pr push`, espace et dossier de la cible | 4 | `main.test.js` : « push: tab named after the branch » |
| R1, §4 refus : `tab.new` échoue → toast « Agent non lancé » avec la cause | 4 | `main.test.js` : « push: toast on failure » |
| R1, §4 : clic sur `pr-push` dans le panneau rendu → onglet `fix/x` avec `/pr push` dans l'espace et le dossier de la cible suivie (deux clics → deux onglets) | 5 | `main.test.js` : « click Créer la PR: the followed target » |
| R1, §4 : `nopr` sans `merged` → bouton `pr-push` qui appelle `actions.push` | 5 | `sections.test.js` : « nopr: Créer la PR and Réessayer » |
| §4 combiné : deux clics → deux lancements | 5 | `sections.test.js` : « nopr: two clicks, two launches » |
| R2, §4 : `pr-retry` dans `nopr` (deux variantes), clic → `actions.refresh` | 5 | `sections.test.js` : « nopr: Créer la PR and Réessayer », « nopr merged: Réessayer, no button » |
| R2 : pendant le chargement, « Chargement… » à la place de `pr-retry` dans `nopr` (deux variantes), bouton gardé sans `merged` | review I1 | `sections.test.js` : « nopr while loading » |
| R3 : recherche en code non nul avec une réponse JSON valide → `merged: null` | review M3 | `load.test.js` : « merged search fails » (troisième cas) |
| R3, §4 : `merged` → pas de `pr-push`, texte « PR #12 de feat/x fusionnée » | 5 | `sections.test.js` : « nopr merged: Réessayer, no button », « noPrMessage » |
| §4 : texte « Pas de PR pour feat/x » sans `merged` | 5 | `sections.test.js` : « noPrMessage » |
| §4 : états sans bouton (noterminal, none, nobranch, error, vue de PR) | 1, 5 | « states without a PR: no pr-push » reste vert après la tâche 5 (`nopr` en est retiré à la tâche 5) |
| — : README « Autres états », glossaire | 6 | `git grep -nF "Pousser la branche" -- . ':!docs/superpowers'` vide ; `git grep -nF "Créer la PR" -- README.md` trouvé |

Usages vérifiés (étape 1b) :
- `nopr` : produit par `load.js:78`, lu par `sections.js:155`, figé par `load.test.js:63` et `:103` (les deux
  attendent désormais `merged: null` : tâche 3, qui les nomme) ; aucun autre lecteur (`git grep -n nopr`).
- `PrPanel.agent` : appelé par `render` (`main.js:50` pour le menu ⋯, `:61` pour `actions.agent`) et
  `main.test.js:26,30` ; sa signature `agent(n, kind, target = this.target)` ne change pas.
- `actions` (objet de `render`) : lu seulement par `sections.js` (`refresh`, `agent`, `busy`, `open`, `menu`,
  `isOpen`, `toggle`) ; `push` s'y ajoute. Le faux `actions` de `sections.test.js` gagne `push` et compte `refresh`.
- `refresh` (const de `panelBody`, `sections.js:150`) : lue seulement par le cas `error`, devient une fonction
  appelée par `error` et `nopr` (tâche 2).
- `launchAgent` (`actions.js`, copie) : inchangé.

## Global Constraints

- Libellés exacts : bouton « Créer la PR » (id `pr-push`) ; lien « ↻ Réessayer » (id `pr-retry`, existant) ;
  textes « Pas de PR pour <branche> » et « PR #<n> de <branche> fusionnée ».
- Demande de l'agent : `/pr push` ; nom de l'onglet : la branche de la cible (`target.branch`).
- `main` s'écrit en dur (comme la skill `/pr`) : pas de recherche de PR fusionnée sur `main`.
- `mods/pr-panel/actions.js`, `start.js`, `github.js`, `profile.js` ne changent pas (`copies.test.js`).
- Tests : `for f in mods/pr-panel/*.test.js; do node "$f" || exit 1; done` et `herdr-app check mods/pr-panel`.
- Commits : gitmoji, puis `Co-Authored-By: <modèle de l'implémenteur>` (remplacé par le modèle réel).

## Review Focus

- `child(null)` lève dans le runtime : le bouton masqué passe par `.when(...)`, jamais `.child(null)` (couvert par
  « nopr merged » sous le faux, qui lève aussi).
- `fake.js` enregistre un `id` dès l'appel `.id()` : un élément construit mais pas attaché compte quand même. D'où
  la tâche 2, qui ne construit `pr-retry` que là où il est attaché.
- Réponse de `gh` non JSON sur la recherche fusionnée : `JSON.parse` lève ; `mergedOf` doit rendre `null`, pas
  rejeter (test « merged search fails » avec `stdout: "pas du json"` et code 0).
- Application native : rendu réel (place du bouton à côté du lien, largeur) invisible en test ; recette en tâche 7
  (captures par `herdr-app shot`, clic fait par l'utilisateur).

---

### Task 1 : caractérisation, aucun état sans PR n'a de bouton

**Files:**
- Test: `mods/pr-panel/sections.test.js`

**Interfaces:** aucune.

- [ ] **Step 1 : écrire le test**, ajouté avant `console.log` (noms de premier niveau existants : `prOf`,
  `launched`, `actions`, `render`, `click` ; ne pas les redéclarer)

```javascript
// states without a PR: no pr-push
const renderPanel = (panel) => { reset(() => ({ code: 0, stdout: "", stderr: "" })); launched = []; panelBody(panel, {}, actions); };
for (const panel of [{ kind: "noterminal" }, { kind: "none" }, { kind: "nobranch" }, { kind: "nopr", branch: "feat/x" }, { kind: "error", message: "boom" }, { kind: "prs", prs: [prOf()] }]) {
  renderPanel(panel);
  assert.ok(!fake.ids.includes("pr-push"), panel.kind);
}
```

- [ ] **Step 2 : rouge attendu : par mutation** (ajouter `.child(div().id("pr-push"))` au cas `"nopr"` de
  `panelBody`) : le test échoue sur `nopr`, puis défaire la mutation par l'édition inverse ; vert sur le code actuel.
- [ ] **Step 3 : lancer tous les tests** (commande des Global Constraints) : verts.
- [ ] **Step 4 : commit** `✅ Panneau PR : figer l'absence de bouton hors vue de PR`

### Task 2 : refacto, « ↻ Réessayer » construit seulement là où il s'affiche

**Files:**
- Modify: `mods/pr-panel/sections.js:147-159` (`panelBody`)
- Test: `mods/pr-panel/sections.test.js`

**Interfaces:**
- Produces: `const retry = (t, actions) => element` dans `sections.js` (non exporté), même contenu que l'actuelle
  const `refresh` (`loading(t)` si `actions.busy?.()`, sinon le lien `pr-retry`). Le cas `error` l'appelle.

- [ ] **Step 1 : écrire le test** (réutilise `renderPanel` de la tâche 1)

```javascript
// only error has pr-retry
for (const panel of [{ kind: "noterminal" }, { kind: "none" }, { kind: "nobranch" }, { kind: "nopr", branch: "feat/x" }]) {
  renderPanel(panel);
  assert.ok(!fake.ids.includes("pr-retry"), panel.kind);
}
renderPanel({ kind: "error", message: "boom" });
assert.ok(fake.ids.includes("pr-retry"));
```

- [ ] **Step 2 : le lancer** : rouge attendu, `noterminal` échoue (la const est construite pour tout panneau non
  nul).
- [ ] **Step 3 : implémenter** `retry(t, actions)` et l'appeler dans le seul cas `error`.
- [ ] **Step 4 : lancer tous les tests** : verts.
- [ ] **Step 5 : commit** `♻️ Panneau PR : Réessayer construit seulement dans l'état qui l'affiche`

### Lot parallélisable : tâches 3 et 4

Fichiers : tâche 3 → `mods/pr-panel/load.js`, `mods/pr-panel/load.test.js` ; tâche 4 → `mods/pr-panel/main.js`,
`mods/pr-panel/main.test.js`. Aucun fichier commun, aucune dépendance.

### Task 3 : `nopr` porte la PR fusionnée de la branche

**Files:**
- Modify: `mods/pr-panel/load.js:65-83` (`load`), nouvelle fonction `mergedOf`
- Test: `mods/pr-panel/load.test.js` (cas existants l. 63 et 103 modifiés, cas ajoutés)

**Interfaces:**
- Produces: `async function mergedOf(gh, repo, branch) -> number | null` dans `load.js` (non exportée) : `null` sur
  `main`, sur code non nul, rejet ou JSON illisible ; sinon le numéro de la première PR de la réponse dont
  `isCrossRepository` est faux, ou `null`. Ne rejette jamais.
- Produces: `loadPanel` rend `{ kind: "nopr", branch, merged }` (`merged : number | null`) ; les autres formes sont
  inchangées.

- [ ] **Step 1 : modifier et écrire les tests.** Les deux cas existants (l. 63, 103) attendent
  `{ kind: "nopr", branch: "feat/x", merged: null }` et reçoivent `"--state merged": ok([])` (sans elle, le faux
  `run` répond `[pr(7)]` à toute `pr list`). Ajouter :

```javascript
const MERGED = "--state merged";
// merged PR of the repo
{
  const f = fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.deepEqual(await load(f), { kind: "nopr", branch: "feat/x", merged: 12 });
  assert.deepEqual(f.calls.at(-1).args.slice(-10), ["pr", "list", "--repo", "acme/app", "--head", "feat/x", "--state", "merged", "--json", "number,isCrossRepository"]);
}
// merged PR of a fork only
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 5, isCrossRepository: true }]) })), { kind: "nopr", branch: "feat/x", merged: null });
// fork then repo merged PR
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 5, isCrossRepository: true }, { number: 12, isCrossRepository: false }]) })), { kind: "nopr", branch: "feat/x", merged: 12 });
// merged search fails
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: { code: 1, stdout: "", stderr: "boom" } })), { kind: "nopr", branch: "feat/x", merged: null });
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: { code: 0, stdout: "pas du json", stderr: "" } })), { kind: "nopr", branch: "feat/x", merged: null });
// merged search rejects
assert.deepEqual(await load(fake({ [MAIN]: ok([]), [MERGED]: () => { throw new Error("injoignable"); } })), { kind: "nopr", branch: "feat/x", merged: null });
// main: no merged search
{
  const f = fake({ [MAIN]: ok([]), [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.deepEqual(await load(f, { branch: "main" }), { kind: "nopr", branch: "main", merged: null });
  assert.ok(!f.calls.some((c) => c.args.includes("merged")));
}
// open PR: no merged search
{
  const f = fake({ [MERGED]: ok([{ number: 12, isCrossRepository: false }]) });
  assert.equal((await load(f)).kind, "pr");
  assert.ok(!f.calls.some((c) => c.args.includes("merged")));
}
```

  `ghCommand(null, args)` rend `["gh", args]` (`profile.js:21`) ; le `slice(-10)` ne regarde que la fin des
  arguments pour ne pas dépendre du préfixe de compte.
- [ ] **Step 2 : les lancer** : rouge attendu, les deux cas existants et « merged PR of the repo » échouent
  (`merged` absent).
- [ ] **Step 3 : implémenter** `mergedOf` et l'appeler dans `load` à la place du `return { kind: "nopr", branch }`.
- [ ] **Step 4 : lancer tous les tests** : verts.
- [ ] **Step 5 : commit** `✨ Panneau PR : repérer la PR fusionnée d'une branche sans PR`

### Task 4 : `push`, lancement partagé avec `agent`

**Files:**
- Modify: `mods/pr-panel/main.js:37-41` (`agent`), `:58-63` (objet `actions` de `render`)
- Test: `mods/pr-panel/main.test.js`

**Interfaces:**
- Produces: `async launch(name, task, target)` sur `PrPanel` : `launchAgent(name, target.space, target.cwd, task)`,
  puis le toast `{ title: "Agent non lancé", body: <erreur>, level: "error" }` si erreur. `agent(n, kind, target =
  this.target)` l'appelle avec `` `#${n}` `` et `` `/pr ${n} ${kind}` ``.
- Produces: `async push(target = this.target)` : `launch(target.branch, "/pr push", target)`.
- Produces: `actions.push: () => this.push()` dans `render` (lu par la tâche 5).

- [ ] **Step 1 : écrire les tests**, dans un bloc `{ … }` après le bloc « agent: switch » (aucun nom de premier niveau
  ajouté)

```javascript
{ // push: tab named after the branch, then the toast when tab.new fails
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  const panel = new PrPanel();
  await panel.push({ space: "s1", cwd: "/repo", branch: "feat/x" });
  assert.deepEqual(fake.calls[0], ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "feat/x", "--argv", '["claude"]', "--task", "/pr push"]);
  assert.equal(fake.toasts.length, 0);
  reset(() => ({ code: 1, stdout: '{"error":"no such space"}', stderr: "" }));
  await panel.push({ space: "s1", cwd: "/repo", branch: "feat/x" });
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "no such space", level: "error" }]);
}
```

- [ ] **Step 2 : les lancer** : rouge attendu, `panel.push is not a function`.
- [ ] **Step 3 : implémenter** `launch`, `push`, `actions.push` ; `agent` passe par `launch`.
- [ ] **Step 4 : lancer tous les tests** : verts (le bloc « agent: switch » inchangé prouve `agent`).
- [ ] **Step 5 : commit** `✨ Panneau PR : lancer /pr push dans un onglet nommé d'après la branche`

### Task 5 : l'état « Pas de PR » dessine bouton, lien et texte

**Files:**
- Modify: `mods/pr-panel/sections.js` (`panelBody`, cas `"nopr"` ; nouvel export `noPrMessage`)
- Test: `mods/pr-panel/sections.test.js`, `mods/pr-panel/main.test.js`

**Interfaces:**
- Consumes: `retry(t, actions)` (tâche 2), `actions.push()` (tâche 4), `panel.merged` (tâche 3).
- Produces: `export const noPrMessage = (panel) -> string` : `` `PR #${panel.merged} de ${panel.branch} fusionnée` ``
  si `panel.merged`, sinon `` `Pas de PR pour ${panel.branch}` ``.

- [ ] **Step 1 : écrire les tests.** Le faux `actions` gagne `push: () => launched.push("push")` et
  `refresh: () => launched.push("refresh")` (il est déclaré avec `refresh() {}` : le remplacer). L'import passe à
  `const { panelBody, noPrMessage } = await import("./sections.js");`. Dans la boucle de la tâche 1, l'état
  `nopr` est retiré (il a désormais le bouton) ; dans celle de la tâche 2, aussi. Ajouter :

```javascript
// nopr: Créer la PR and Réessayer
renderPanel({ kind: "nopr", branch: "feat/x", merged: null });
assert.ok(fake.ids.includes("pr-push"));
click("pr-push"); click("pr-retry");
assert.deepEqual(launched, ["push", "refresh"]);
// nopr: two clicks, two launches
renderPanel({ kind: "nopr", branch: "feat/x", merged: null });
click("pr-push"); click("pr-push");
assert.deepEqual(launched, ["push", "push"]);
// nopr merged: Réessayer, no button
renderPanel({ kind: "nopr", branch: "feat/x", merged: 12 });
assert.ok(!fake.ids.includes("pr-push"));
click("pr-retry");
assert.deepEqual(launched, ["refresh"]);
// noPrMessage
assert.equal(noPrMessage({ kind: "nopr", branch: "feat/x", merged: null }), "Pas de PR pour feat/x");
assert.equal(noPrMessage({ kind: "nopr", branch: "feat/x", merged: 12 }), "PR #12 de feat/x fusionnée");
```

  Dans `mods/pr-panel/main.test.js`, juste après le premier scénario (là où `w` suit `fix/x`, avant le bloc
  « agent: switch ») : `reset` remet `focused` à `null`, donc `render` garde la cible suivie et ne recharge pas.

```javascript
{ // click Créer la PR: the followed target
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  w.panel = { kind: "nopr", branch: "fix/x", merged: null };
  w.render(cx);
  fake.clicks["pr-push"]({}, cx); fake.clicks["pr-push"]({}, cx);
  await new Promise((r) => setImmediate(r));
  const tab = ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "fix/x", "--argv", '["claude"]', "--task", "/pr push"];
  assert.deepEqual(fake.calls, [tab, tab]);
}
```

- [ ] **Step 2 : les lancer** : rouge attendu, `pr-push` absent (première assertion qui échoue ; `noPrMessage`
  déstructuré d'un export absent vaut `undefined` sans lever à l'import).
- [ ] **Step 3 : implémenter** : cas `"nopr"` → `message(noPrMessage(panel), t)`, puis une ligne `h_flex` avec le
  bouton `button("pr-push", "Créer la PR", t, () => actions.push())` seulement si `!panel.merged` (par `.when`), et
  `retry(t, actions)`.
- [ ] **Step 4 : lancer tous les tests et `herdr-app check mods/pr-panel`** : verts, check sans erreur.
- [ ] **Step 5 : commit** `✨ Panneau PR : bouton Créer la PR quand la branche n'a pas de PR`

### Task 6 : documentation

**Files:**
- Modify: `README.md` (paragraphe « Autres états » du Panneau PR)

- [ ] **Step 1 :** « Pas de PR pour `<branche>` » devient : « Pas de PR pour `<branche>` » avec le bouton « Créer la
  PR », qui lance `/pr push` dans un nouvel onglet nommé d'après la branche, et « ↻ Réessayer » ; « PR #<n> de
  `<branche>` fusionnée » (sans bouton, avec « ↻ Réessayer ») quand la branche, hors `main`, a une PR fusionnée.
- [ ] **Step 2 : vérifier**

```bash
git grep -nF "Pousser la branche" -- . ':!docs/superpowers'   # vide
git grep -nF "pousser la branche" -- . ':!docs/superpowers'   # seulement la colonne « À ne pas dire » de docs/domaine.md
git grep -nF "Créer la PR" -- README.md docs/domaine.md       # trouvé dans les deux
```

- [ ] **Step 3 : commit** `📝 README : bouton Créer la PR du Panneau PR`

### Task 7 : recette

Substitut sans navigateur (`CLAUDE.md` du dépôt) : `herdr-app do mod.open --name pr-panel`, attendre avec
`timeout 6 tail -f /dev/null`, `herdr-app shot`, puis `herdr-app do overlay.close --id pr-panel`. Pas d'injection de
touches ni de clic sous Wayland : le clic est fait par l'utilisateur. Résultat dans `recette.md` du dossier de suivi.

| Scénario | Mise en place | Attendu (spec §4) | Qui |
|---|---|---|---|
| (a) branche sans PR | terminal focalisé sur une branche locale sans PR | « Pas de PR pour <branche> », bouton « Créer la PR » à côté de « ↻ Réessayer » | capture |
| (b) branche dont la PR est fusionnée | terminal sur une branche dont la PR est fusionnée (ex. `feat/reprendre-panneau-pr` si elle existe encore en local) | « PR #<n> de <branche> fusionnée », sans bouton, avec « ↻ Réessayer » | capture |
| (c) `main` | terminal sur `main` | bouton « Créer la PR » présent | capture |
| (d) clic | scénario (a), clic sur « Créer la PR » | nouvel onglet nommé d'après la branche, `claude` avec `/pr push` | à faire par l'utilisateur |
