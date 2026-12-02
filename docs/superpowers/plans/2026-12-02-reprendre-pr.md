# Reprendre une PR — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** le groupe Mes PR de l'onglet PR de Start work reçoit le bouton « Reprendre » (et Ctrl+Entrée), qui lance un
agent sur `/pr <n> switch`.

**Architecture :** une donnée et une règle. Le groupe `mine` de `GROUPS` (`github.js`) gagne `kind`, `button` et
`hint`. `agentTask` (`start.js`) traduit le kind `switch` en `/pr <n> switch`. Le reste (`launchKind`, `startLabel`,
`footerText`, `main.js`) lit déjà `GROUPS`. Les fichiers recopiés dans `mods/pr-panel/` suivent.

**Tech stack :** mod Herdr en JavaScript (gpui-kit) ; tests `node <fichier>.test.js` avec `node:assert/strict` et le
faux gpui-kit `fake.js`.

**Spec :** `docs/superpowers/specs/2026-12-02-reprendre-pr-design.md`

## Découpage en PR

Fichiers touchés hors tests, spec et plan : `mods/start-work/github.js`, `mods/start-work/start.js`,
`mods/start-work/main.js` (commentaire), `mods/start-work/rows.js` (commentaire), `mods/pr-panel/github.js`,
`mods/pr-panel/start.js`, `README.md` : 7, sous le seuil de ~15. **Une seule PR**, story P1 unique.

## Table de traçabilité

| Exigence | Tâche | Test qui la prouve |
|---|---|---|
| §4.1 bouton « Reprendre » sur Mes PR | 1 | `start.test.js` : `startLabel("pr", prItem("mine")) === "Reprendre"` ; `main.test.js` « Mes PR: Reprendre » : bouton visible (`fake.hidden === 0`) |
| §4.2 Ctrl+Entrée ou bouton → `/pr <n> switch`, onglet `#<n>`, dialogue fermé | 1 | `start.test.js` : `launchKind` → `"switch"`, `agentTask("switch", …)` → `/pr 42 switch` ; `main.test.js` « Mes PR: Reprendre » (Ctrl+Entrée) et « Mes PR: the button » (clic) |
| §4.3 pied de page `Entrée ouvrir · Ctrl+Entrée reprendre la PR` (Cmd sur macOS) | 1 | `start.test.js` : `footerText` sur `mine`, linux et macos |
| §4.4 Entrée ouvre toujours le navigateur | 1 | `main.test.js` « Mes PR: Reprendre » : `enter()` → `xdg-open` seul |
| §4.5 échec de `tab.new` → toast « Agent non lancé », dialogue ouvert | 1 | `main.test.js` « Mes PR: tab.new fails » |
| §4.6 cas combinés : PR à relire et mienne → Mes PR ; `feedback` et `mineAll` → `comments` | 1 | `github.test.js:32-34` (inchangé : #7 dans les deux listes → `mine`) ; `start.test.js:96-97` (inchangés) ; `main.test.js` « My PR with feedback » (inchangé) |
| §4.7 `busy` : un second Ctrl+Entrée ne lance rien | 1 | `main.test.js` « Mes PR: Reprendre » : second `enter(true)` avant `settle` → un seul `tab.new` |
| §2 copies `mods/pr-panel/` identiques | 1 | `mods/pr-panel/copies.test.js` (inchangé) |
| §2 `README.md:30` | 2 | grep (tâche 2) |
| §2 `docs/domaine.md` | — | déjà sur la branche (9bb1367) |
| §2 skill `/pr switch`, branche déjà extraite dans le dossier courant | hors PR | diff envoyé à `claude-config` ; commité là-bas (d379293, branche `fix/pr-switch-arbre-courant`), pas encore mergé |
| — mise à jour de la doc | 2 | `git grep -nF "Mes PR n'a pas de bouton"` vide |

Usages vérifiés à l'étape 1b, et ce qu'ils deviennent :

| Usage | Devient | Test qui fige ce qui ne change pas |
|---|---|---|
| `main.js:108-109` `start` (lit `launchKind`) | inchangé : lance désormais aussi sur `mine` | `main.test.js` cas `toReview`, `feedback` |
| `main.js:135` `launch` (appelle `agentTask`) | inchangé | idem |
| `main.js:154` `row` (lit `startLabel`) | inchangé | `main.test.js` « The row's button » |
| `github.js:91` `rank`, `github.js:134` `titleBefore` | inchangés : id, label et ordre de `mine` identiques | `github.test.js:39-40, 86-88` |
| `start.js:28-32` `groupOf`, `launchKind`, `startLabel`, `groupFooter` | code inchangé, lisent les nouveaux champs | `start.test.js:95-108` |
| `mods/pr-panel/` (ne lit pas `GROUPS`) | inchangé à l'écran | `mods/pr-panel/*.test.js` |
| `start.test.js:98, 103, 108` | **cassés par la tâche 1**, réécrits au nouveau comportement | — |
| `main.test.js:93-` « Mes PR without feedback » | **cassé par la tâche 1**, remplacé | — |

## Contraintes globales

- Libellé du bouton : `Reprendre`. Indice : `reprendre la PR`. Kind : `switch`. Demande de l'agent :
  `/pr <n> switch` (`n` sans `#`).
- Les autres groupes ne changent pas (`toReview` → `review`, `feedback` et `mineAll` → `comments`).
- `mods/pr-panel/github.js` et `mods/pr-panel/start.js` restent des copies octet pour octet de ceux de start-work
  (`copies.test.js`).
- Pas de caractérisation à ajouter (spec §5) ; pas de dette à corriger (spec §7).
- Commits : gitmoji et sujet en français, terminés par `Co-Authored-By: <modèle de l'implémenteur>`.
- Vérification du projet : `for t in mods/*/*.test.js; do node "$t" || exit 1; done` puis
  `herdr-app check mods/start-work` et `herdr-app check mods/pr-panel`.

## Review Focus

- Clic sur le bouton d'une ligne non sélectionnée de Mes PR : il lance celle-ci, pas la sélectionnée (déjà vrai pour
  Relire, `onStart` reçoit sa ligne ; le test « Mes PR: the button » clique `sw-start-#7`).
- Filtre qui ne laisse que des PR de Mes PR : le pied de page suit le groupe de la ligne sélectionnée (couvert par
  `footerText` avec `group`).
- PR brouillon de Mes PR : même bouton (le tag ne joue pas ; `mine` du test a `tag: "Prête"`, la règle ne lit que
  `group`).
- Recette visuelle : « Reprendre » tient dans la colonne de 80 px (`rows.js:13`), à faire par l'utilisateur.
- Aucun autre cas non couvert trouvé.

---

### Task 1 : Reprendre sur Mes PR

**Files :**
- Modify : `mods/start-work/github.js:29` (`GROUPS`, entrée `mine`)
- Modify : `mods/start-work/start.js:34-36` (`agentTask`)
- Modify : `mods/start-work/main.js:3` (commentaire d'en-tête), `mods/start-work/rows.js:17` (commentaire)
- Copy : `mods/start-work/github.js` → `mods/pr-panel/github.js`, `mods/start-work/start.js` → `mods/pr-panel/start.js`
- Test : `mods/start-work/start.test.js:98, 103, 108` ; `mods/start-work/main.test.js` (cas « Mes PR without feedback »)

**Interfaces :**
- Produit : `GROUPS[mine] = { id: "mine", label: "Mes PR", kind: "switch", button: "Reprendre", hint: "reprendre la PR" }` ;
  `agentTask("switch", item)` → `` `/pr ${item.id.replace("#", "")} switch` ``.

- [ ] **Step 1 : réécrire les assertions de `start.test.js`**

`mods/start-work/start.test.js` : remplacer les lignes 98, 103 et 108, et ajouter les cas `switch` à la suite de la
ligne 94 :

```javascript
assert.equal(agentTask("switch", prItem("mine")), "/pr 42 switch");
assert.equal(launchKind("pr", prItem("mine")), "switch");
assert.equal(startLabel("pr", prItem("mine")), "Reprendre");
assert.equal(footerText("pr", "linux", null, false, "mine"), "Entrée ouvrir · Ctrl+Entrée reprendre la PR");
assert.equal(footerText("pr", "macos", null, false, "mine"), "Entrée ouvrir · Cmd+Entrée reprendre la PR");
```

- [ ] **Step 2 : remplacer le cas « Mes PR without feedback » de `main.test.js`**

`mods/start-work/main.test.js` : le bloc qui commence par `// Mes PR without feedback: no button…` est remplacé par
trois blocs (noms de premier niveau : aucun nouveau, tout est dans des blocs `{}`).

```javascript
// Mes PR: Reprendre — visible button, Ctrl+Enter starts /pr 7 switch once (busy), Enter only opens.
{
  const { w, cx, enter } = dialog("pr", mine);
  w.render(cx);
  assert.equal(fake.hidden, 0);
  enter(true);
  enter(true); // busy: ignored
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#7", "/pr 7 switch")]);
  assert.deepEqual(fake.closed, ["ov"]);
}
{
  const { cx, enter } = dialog("pr", mine);
  enter();
  await cx.settle();
  assert.deepEqual(fake.calls, [["xdg-open", "https://github.com/o/r/pull/7"]]);
}
// Mes PR: the button does the same as Ctrl+Enter.
{
  const { w, cx } = dialog("pr", mine);
  w.render(cx);
  fake.clicks["sw-start-#7"]({}, cx);
  await cx.settle();
  assert.deepEqual(fake.calls, [TAB_NEW("#7", "/pr 7 switch")]);
}
// Mes PR: tab.new fails → toast, dialog stays.
{
  const { cx, enter } = dialog("pr", mine, () => ({ code: 1, stdout: '{"error":"unknown space"}', stderr: "" }));
  enter(true);
  await cx.settle();
  assert.equal(fake.toasts[0].title, "Agent non lancé");
  assert.deepEqual(fake.closed, []);
}
```

- [ ] **Step 3 : voir le rouge**

Run : `node mods/start-work/start.test.js; node mods/start-work/main.test.js`
Attendu : `start.test.js` échoue sur `agentTask("switch", …)` (`/bugfix https://github.com/o/r/pull/42` au lieu de
`/pr 42 switch`) ; `main.test.js` échoue sur `fake.hidden` (1 au lieu de 0). Les deux sorties vont dans le rapport.

- [ ] **Step 4 : implémenter**

- `github.js:29` : `{ id: "mine", label: "Mes PR", kind: "switch", button: "Reprendre", hint: "reprendre la PR" }`.
- `start.js` `agentTask` : la branche `kind === "review" || kind === "comments"` couvre aussi `"switch"` (par exemple
  `["review", "comments", "switch"].includes(kind)`), sans niveau de ternaire en plus.
- `main.js:3` : le commentaire d'en-tête cite Reprendre (« on a PR: Relire, Retours on my PRs with pending threads,
  Reprendre on my other PRs »).
- `rows.js:17` : retirer le commentaire `// Mes PR: no label, the button stays invisible`.
- `cp mods/start-work/github.js mods/pr-panel/github.js && cp mods/start-work/start.js mods/pr-panel/start.js`.

- [ ] **Step 5 : vert**

Run : la vérification du projet (contraintes globales).
Attendu : chaque `*.test.js` affiche son `ok`, `copies.test.js ok`, et les deux `check passed`.

- [ ] **Step 6 : commit**

```bash
git add mods/start-work/github.js mods/start-work/start.js mods/start-work/main.js mods/start-work/rows.js \
  mods/start-work/start.test.js mods/start-work/main.test.js mods/pr-panel/github.js mods/pr-panel/start.js
git commit -m "✨ Start work : Reprendre une de mes PR

Co-Authored-By: <modèle de l'implémenteur>"
```

### Task 2 : README

**Files :**
- Modify : `README.md:30`

- [ ] **Step 1 : réécrire la phrase**

Dans `README.md:30`, remplacer `Mes PR n'a pas de bouton (sauf si la détection a échoué : « Retours » sur toutes mes
PR)` par `une de mes PR du groupe Mes PR démarre `/pr <n> switch` (bouton « Reprendre ») ; « Retours » sur toutes mes
PR si la détection a échoué` (texte de la Portée, spec §2).

- [ ] **Step 2 : grep du terme retiré**

Run : `git grep -nF "Mes PR n'a pas de bouton" -- . ':!docs/superpowers'`
Attendu : aucune ligne.

- [ ] **Step 3 : commit**

```bash
git add README.md
git commit -m "📝 Start work : README, Reprendre sur Mes PR

Co-Authored-By: <modèle de l'implémenteur>"
```
