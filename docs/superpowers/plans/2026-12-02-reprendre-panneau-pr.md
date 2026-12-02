# Reprendre la PR courante depuis le Panneau PR — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** une ligne « Travailler » avec un bouton « Reprendre » (`/pr <n> switch`) sur mes PR dans le Panneau PR.

**Architecture:** `sections.js` gagne `workRow`, placée avant `shipRow` dans `statusOf` ; le bouton appelle
`actions.agent(pr.number, "switch")`, déjà branché sur `PrPanel.agent` (`main.js`), qui lance `launchAgent`. Aucun
autre code ne change.

**Tech Stack:** gpui-kit (mod Herdr), tests node contre `mods/pr-panel/fake.js`.

**Spec:** `docs/superpowers/specs/2026-12-02-reprendre-panneau-pr-design.md`

## Découpage en PR

Une seule PR : 5 fichiers hors tests, spec et plan (`sections.js`, `main.js` et `pr.js` pour leurs commentaires,
`README.md`, la spec `2026-12-02-reprendre-pr-design.md`). Une seule story (P1).

## Table de traçabilité

| Exigence (§ spec) | Tâche | Test qui la prouve |
|---|---|---|
| §5 filet : boutons actuels de ma PR (Squash, Merge, Retours) et de la PR d'un autre (Relire, pas de Squash) | 1 | `sections.test.js` : « my PR with pending threads », « someone else's PR, review asked » |
| §4 refus : `tab.new` échoue → toast « Agent non lancé » ; succès → `tab.new` avec `/pr 7 switch` | 1 | `main.test.js` : bloc « agent: switch » |
| §2 R1, §4 : ma PR sans fil en attente → ligne « Travailler » au-dessus de « Livrer », bouton « Reprendre » qui lance `switch` | 2 | `sections.test.js` : « my PR: Reprendre before Squash, launches switch » |
| §4 : ma PR avec fils en attente → Reprendre et Retours, chacun sa demande | 2 | `sections.test.js` : « my PR with pending threads » complété (`pr-switch-7` → `switch`, `pr-comments-7` → `comments`) |
| §4 : PR d'un autre, relecture demandée → Relire, pas Reprendre | 2 | `sections.test.js` : « someone else's PR, review asked » complété (pas de `pr-switch-8`) |
| §4 : PR d'un autre sans relecture demandée → ni ligne ni bouton | 2 | `sections.test.js` : « someone else's PR, no review asked » |
| §4 : deux PR miennes → un bouton chacune, avec son numéro | 2 | `sections.test.js` : « two PRs of mine » |
| §2 portée : `main.js` `agent`, `pr.js` `menuOf` (commentaires seuls), copies inchangées | 2 | `copies.test.js` et `pr.test.js` restent verts |
| — : README, ancienne spec reprendre-pr | 3 | `git grep -nF "Le Panneau PR n'a pas de bouton Reprendre"` vide hors cette spec et ce plan |

Usages vérifiés (étape 1b) : `statusOf` n'est appelé que par `prView` (`sections.js`) ; `actions.agent` est fourni par
`PrPanel.render` (`main.js`) et lu par `askedRow`, `shipRow`, `discussionOfPr` et désormais `workRow` ; `PrPanel.agent`
construit `/pr ${n} ${kind}` pour tout kind, donc `switch` ne demande aucun changement. Le glossaire
(`docs/domaine.md`) a été mis à jour avec la spec.

## Global Constraints

- Libellé de ligne exact : « Travailler » ; libellé du bouton exact : « Reprendre » ; id `pr-switch-<n>`.
- Ligne seulement si `pr.mine`, placée juste avant « Livrer » dans `statusOf`.
- Kind passé à `actions.agent` : `"switch"` (donne `/pr <n> switch`).
- `mods/pr-panel/actions.js`, `start.js`, `github.js` ne changent pas (`copies.test.js`).
- Tests : `for f in mods/pr-panel/*.test.js; do node "$f" || exit 1; done` et `herdr-app check mods/pr-panel`.
- Commits : gitmoji, puis `Co-Authored-By: <modèle de l'implémenteur>` (remplacé par le modèle réel).

## Review Focus

- Ordre des lignes : « Travailler » doit précéder « Livrer » ; le test le vérifie par l'ordre des `id` dans
  `fake.ids` (Task 2).
- `child(null)` lève dans le runtime : `workRow` rend `false` hors de mes PR, filtré par `table` comme `shipRow`
  (couvert par les cas « PR d'un autre »).
- Application native : le rendu réel (style du bouton, alignement de la ligne) ne se voit pas en test ; recette
  visuelle à faire par l'utilisateur.

---

### Task 1 : caractérisation des boutons du panneau et du lancement d'agent

**Files:**
- Create: `mods/pr-panel/sections.test.js`
- Modify: `mods/pr-panel/main.test.js` (ajout en fin de fichier, dans un bloc `{ … }` : ne redéclare pas `cx`,
  `notified`, `notify`, `w`)

**Interfaces:**
- Consumes: `panelBody(panel, t, actions)` de `sections.js` ; `fake`, `reset` de `fake.js` (`fake.ids` : ids dans
  l'ordre du rendu ; `fake.clicks[id]` : handler `on_click` ; `fake.toasts`, `fake.calls`).
- Produces: dans `sections.test.js`, une fabrique `prOf(overrides)` et un `actions` espion (`launched` : liste de
  `[n, kind]`) que la Task 2 réutilise.

- [ ] **Step 1 : écrire `sections.test.js`**

En-tête : `// Run: node mods/pr-panel/sections.test.js — sections.js rendered against fake.js (ids and on_click kept).`
puis `import { fake, reset } from "./fake.js";` et `const { panelBody } = await import("./sections.js");`.

Fabrique d'une PR telle que `currentPrOf` la rend, et rendu :

```javascript
const prOf = (o = {}) => ({
  number: 7, title: "t", url: "https://github.com/o/r/pull/7", status: "Ouverte",
  diff: { additions: 1, deletions: 1, files: 1 }, approvals: "0/2", reviewers: [],
  mine: true, reviewAsked: false, checks: { ci: null, sonar: null, list: [] },
  discussion: { me: "me", threads: [], notes: [], pending: 0 }, body: null, ...o,
});
let launched;
const actions = { busy: () => false, open() {}, menu() {}, refresh() {}, isOpen: () => false, toggle() {},
  agent: (n, kind) => launched.push([n, kind]) };
const render = (...prs) => { reset(() => ({ code: 0, stdout: "", stderr: "" })); launched = []; panelBody({ kind: "prs", prs }, {}, actions); };
const click = (id) => fake.clicks[id]({}, {});
```

Cas (chacun avec `assert` de `node:assert/strict`) :

```javascript
// my PR with pending threads
render(prOf({ discussion: { me: "me", threads: [], notes: [], pending: 2 } }));
for (const id of ["pr-squash-7", "pr-merge-7", "pr-comments-7"]) assert.ok(fake.ids.includes(id), id);
click("pr-squash-7"); click("pr-merge-7"); click("pr-comments-7");
assert.deepEqual(launched, [[7, "squash"], [7, "merge"], [7, "comments"]]);

// someone else's PR, review asked
render(prOf({ number: 8, mine: false, reviewAsked: true }));
assert.ok(fake.ids.includes("pr-review-8"));
assert.ok(!fake.ids.includes("pr-squash-8"));
click("pr-review-8");
assert.deepEqual(launched, [[8, "review"]]);
```

Fin : `console.log("sections.test.js ok");`.

- [ ] **Step 2 : ajouter le bloc « agent: switch » à `main.test.js`**, avant le `console.log` final :

```javascript
{ // agent: switch — the tab, then the toast when tab.new fails
  reset(() => ({ code: 0, stdout: "", stderr: "" }));
  const panel = new PrPanel();
  await panel.agent(7, "switch", { space: "s1", cwd: "/repo" });
  assert.deepEqual(fake.calls[0], ["herdr-app", "do", "tab.new", "--space", "s1", "--folder", "/repo", "--name", "#7", "--argv", '["claude"]', "--task", "/pr 7 switch"]);
  assert.equal(fake.toasts.length, 0);
  reset(() => ({ code: 1, stdout: '{"error":"no such space"}', stderr: "" }));
  await panel.agent(7, "switch", { space: "s1", cwd: "/repo" });
  assert.deepEqual(fake.toasts, [{ title: "Agent non lancé", body: "no such space", level: "error" }]);
}
```

- [ ] **Step 3 : lancer** `node mods/pr-panel/sections.test.js && node mods/pr-panel/main.test.js`.
Attendu : les deux `ok`, verts sur le code actuel (caractérisation). Preuve qu'ils mordent : retirer
temporairement `.child(button(\`pr-merge-…` de `shipRow`, puis la ligne `notify(...)` d'`agent` dans `main.js` :
chacun fait échouer son test ; rétablir.

- [ ] **Step 4 : commit**

```bash
git add mods/pr-panel/sections.test.js mods/pr-panel/main.test.js
git commit -m "✅ Panneau PR : figer les boutons et le lancement d'agent

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : ligne « Travailler » et bouton « Reprendre » (§2 R1, §4)

**Files:**
- Modify: `mods/pr-panel/sections.js` (`workRow` à côté de `shipRow`, `statusOf`)
- Modify: `mods/pr-panel/main.js` (commentaire au-dessus d'`agent` : « Relire / Retours / Reprendre / Squash / Merge »)
- Modify: `mods/pr-panel/pr.js` (commentaire de `menuOf` : « (Relire, Retours, Reprendre, Squash, Merge) »)
- Test: `mods/pr-panel/sections.test.js`

**Interfaces:**
- Consumes: `prOf`, `render`, `click`, `launched` de la Task 1.
- Produces: `workRow(pr, t, actions)` (privée) → `false` ou `["Travailler", élément]`.

- [ ] **Step 1 : tests rouges**, ajoutés à `sections.test.js` avant le `console.log` :

```javascript
// my PR: Reprendre before Squash, launches switch
render(prOf());
assert.ok(fake.ids.includes("pr-switch-7"));
assert.ok(fake.ids.indexOf("pr-switch-7") < fake.ids.indexOf("pr-squash-7"), "Travailler above Livrer");
click("pr-switch-7");
assert.deepEqual(launched, [[7, "switch"]]);

// someone else's PR, no review asked
render(prOf({ number: 9, mine: false }));
assert.ok(!fake.ids.includes("pr-switch-9"));

// two PRs of mine
render(prOf({ number: 1 }), prOf({ number: 2 }));
click("pr-switch-1"); click("pr-switch-2");
assert.deepEqual(launched, [[1, "switch"], [2, "switch"]]);
```

Et compléter les deux cas de la Task 1 :
- « my PR with pending threads » : ajouter `"pr-switch-7"` à la liste d'ids, cliquer `pr-switch-7` en premier ;
  `launched` attendu `[[7, "switch"], [7, "squash"], [7, "merge"], [7, "comments"]]` ;
- « someone else's PR, review asked » : `assert.ok(!fake.ids.includes("pr-switch-8"));`.

- [ ] **Step 2 : lancer** `node mods/pr-panel/sections.test.js`. Attendu : échec sur `pr-switch-…` absent.

- [ ] **Step 3 : implémenter `workRow`** dans `sections.js`, sur le modèle de `shipRow` : `pr.mine &&`
`["Travailler", h_flex().gap(6).items_center().child(button(\`pr-switch-${pr.number}\`, "Reprendre", t, () => actions.agent(pr.number, "switch")))]`,
avec un commentaire d'une ligne (« My PR: an agent tab on /pr switch; the branch is already checked out here. ») ;
dans `statusOf`, insérer `workRow(pr, t, actions)` juste avant `shipRow(pr, t, actions)`. Mettre à jour les deux
commentaires de `main.js` et `pr.js`.

- [ ] **Step 4 : lancer** `for f in mods/pr-panel/*.test.js; do node "$f" || exit 1; done && herdr-app check mods/pr-panel`.
Attendu : tous `ok`, check sans erreur.

- [ ] **Step 5 : commit**

```bash
git add mods/pr-panel/sections.js mods/pr-panel/sections.test.js mods/pr-panel/main.js mods/pr-panel/pr.js
git commit -m "✨ Panneau PR : bouton Reprendre sur mes PR

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 3 : documentation (—)

**Files:**
- Modify: `README.md` (puce du tableau du panneau, l. 82)
- Modify: `docs/superpowers/specs/2026-12-02-reprendre-pr-design.md` (l. 58 et l. 109)

- [ ] **Step 1 : README** — dans la puce du tableau, avant « sur mes PR, « Livrer » porte… », insérer : `sur mes PR,
« Travailler » porte le bouton « Reprendre », qui lance `/pr <n> switch` dans un nouvel onglet ;`.

- [ ] **Step 2 : ancienne spec** — l. 58, remplacer « Le Panneau PR n'a pas de bouton Reprendre : la PR qu'il montre
est celle de la branche déjà extraite. » par « Le Panneau PR a gagné son bouton Reprendre ensuite (spec
`2026-12-02-reprendre-panneau-pr-design.md`). » ; l. 109, dans « Hors périmètre », remplacer « bouton Reprendre dans le Panneau PR (voir
Comportement) ; » par « bouton Reprendre dans le Panneau PR : ajouté ensuite (spec
`2026-12-02-reprendre-panneau-pr-design.md`) ; ».

- [ ] **Step 3 : grep des termes retirés**

```bash
git grep -nF "Le Panneau PR n'a pas de bouton Reprendre" -- . ':!docs/superpowers/specs/2026-12-02-reprendre-panneau-pr-design.md' ':!docs/superpowers/plans/2026-12-02-reprendre-panneau-pr.md'
git grep -nF "bouton Reprendre dans le Panneau PR (voir" -- . ':!docs/superpowers/specs/2026-12-02-reprendre-panneau-pr-design.md' ':!docs/superpowers/plans/2026-12-02-reprendre-panneau-pr.md'
```

Attendu : aucune ligne pour les deux.

- [ ] **Step 4 : commit**

```bash
git add README.md docs/superpowers/specs/2026-12-02-reprendre-pr-design.md
git commit -m "📝 Panneau PR : documenter Reprendre

Co-Authored-By: <modèle de l'implémenteur>"
```

## Recette

Substitut (sous-agent) : la suite de tests et `herdr-app check mods/pr-panel` (Task 2, Step 4).
Recette visuelle **à faire par l'utilisateur** : terminal sur la branche d'une de mes PR → ligne « Travailler » avec
« Reprendre » au-dessus de « Livrer » ; clic → onglet `#<n>` avec `claude` et `/pr <n> switch` ; terminal sur la PR
d'un autre → pas de ligne « Travailler ».
