# Pousser la branche depuis le Panneau PR

Date : 2026-12-02 · Contexte : **Panneau PR** (`docs/domaine.md`).

## 1. Demande initiale

> j'aimerais un bouton pour l'action /pr push dans pr-panel lorsque l'on n'a pas encore de pr pour une branche

Aujourd'hui, quand la branche courante n'a pas de PR courante, le panneau n'affiche que « Pas de PR pour
`<branche>` ». Pour créer la PR, il faut taper `/pr push` dans une session Claude.

## Langage

Termes de `docs/domaine.md`. Nouveau terme du contexte Panneau PR : **Créer la PR**, lancer le travail sur la branche
courante quand elle n'a pas de PR courante ni de PR fusionnée, par un agent sur `/pr push` dans le dossier du terminal
suivi. Le terme porte le libellé du bouton, comme « Reprendre » et « Reprendre une PR ». L'agent pousse les commits et
crée la PR ; depuis `main`, il crée d'abord sa branche, et depuis `main` sans commit en avance ni modification en
cours, il dit qu'il n'y a rien à pousser (règles de `~/.claude/skills/pr/push.md`, étape 0, hors dépôt, inchangées).
À ne pas dire : « ouvrir une PR » (ouvrir est réservé au navigateur), « publier », « pousser la branche » (le terme
proposé d'abord, remplacé pour suivre le bouton).

**PR fusionnée** : PR de la branche courante, du repo (pas d'un fork), à l'état `MERGED` sur GitHub.

L'invariant « le panneau ne modifie rien sur GitHub » tient : c'est l'agent qui pousse, comme pour Squash et Merge.

## 2. Portée

### R1. Un bouton « Créer la PR » quand la branche n'a pas de PR

Dans l'état « Pas de PR pour `<branche>` » (`panel.kind === "nopr"`), sous le message, un bouton « Créer la PR » (id
`pr-push`, même style que Reprendre, Squash et Merge) lance un agent sur `/pr push` : un onglet nommé d'après la
branche (`feat/x`) s'ouvre dans l'espace du terminal suivi, dans son dossier, avec `claude` et la demande. Si `tab.new`
échoue, le toast « Agent non lancé » avec la cause s'affiche, comme pour les autres boutons.

Sur `main` aussi (décision du 2026-12-02) : `/pr push` y crée lui-même une branche avec les commits en avance, puis
remet `main` au niveau du distant ; sans commit en avance ni modification en cours, il répond « rien à pousser » ; avec
des modifications en cours, il les liste et demande avant de les commiter. Le panneau suit ensuite la nouvelle branche.

### R2. Rafraîchir depuis l'état « Pas de PR »

Sous le message, à côté du bouton, le lien « ↻ Réessayer » de l'état d'erreur (id `pr-retry`, même comportement :
`actions.refresh`, remplacé par « Chargement… » pendant le chargement). Aujourd'hui cet état n'a aucun moyen de
rafraîchir : une PR créée par l'agent n'y apparaît qu'au rechargement suivant (jusqu'à 2 min) ou à un changement de
terminal.

### R3. Pas de bouton sur une branche dont la PR est fusionnée

Décision du 2026-12-02 : après un squash, les commits de la branche n'existent plus tels quels dans `main`, et un clic
sans nouveau commit créerait une PR qui reprend un travail déjà fusionné. Quand la branche n'a pas de PR courante,
`loadPanel` cherche une PR fusionnée de la branche (`gh pr list --repo <repo> --head <branche> --state merged --json
number,isCrossRepository`, sans `--limit` : les PR de fork sont écartées ensuite, comme pour la PR courante, et la
première qui reste compte). S'il y en a une, le panneau affiche « PR #<n> de `<branche>` fusionnée », sans bouton
« Créer la PR » (le lien « ↻ Réessayer » reste). Une branche dont la PR est seulement fermée (sans fusion) garde le
bouton. Une branche fusionnée qui a reçu de nouveaux commits n'a pas de bouton non plus : `/pr push` se tape alors à
la main.

Sur `main`, pas de recherche (décision du 2026-12-02) : dans un repo qui fusionne `main` vers une branche de
déploiement, `main` a des PR fusionnées, et le bouton doit y rester (R1) ; la skill y dit elle-même « rien à
pousser ». `main` s'écrit en dur, comme dans la skill `/pr`.

Recherche en échec (code non nul, `gh` injoignable ; décision du 2026-12-02) : le panneau fait comme s'il n'y avait
pas de PR fusionnée et montre le bouton ; la skill reste le garde-fou.

### Endroits touchés

| Endroit | Ce qu'il devient |
|---|---|
| `mods/pr-panel/load.js`, `load` | sans PR ouverte : une requête de plus (R3) ; rend `{ kind: "nopr", branch, merged }`, `merged` le numéro de la PR fusionnée ou `null` |
| `mods/pr-panel/sections.js`, `panelBody`, cas `"nopr"` | sans `merged` : le message, le bouton `pr-push` qui appelle `actions.push()` et le lien `pr-retry` ; avec `merged` : « PR #<n> de `<branche>` fusionnée » et le lien `pr-retry` |
| `mods/pr-panel/sections.js`, autres cas (`noterminal`, `none`, `nobranch`, `error`, PR) | inchangés : pas de bouton `pr-push` ; `error` garde son lien `pr-retry` |
| `mods/pr-panel/main.js`, `render` (objet `actions`) | gagne `push`, qui lance l'agent sur la branche de la cible courante |
| `mods/pr-panel/main.js`, `agent(n, kind, target)` | même comportement ; le lancement et le toast d'échec sont partagés avec `push` pour ne pas recopier le toast |
| `mods/pr-panel/actions.js` (copie de start-work), `launchAgent` | inchangé, appelé avec le nom de la branche et `/pr push` ; `copies.test.js` reste vert |
| `mods/pr-panel/load.test.js`, cas `nopr` (l. 63 et 103) | attendent désormais `merged: null`, avec une réponse vide à la requête des PR fusionnées |
| `mods/start-work/` | inchangé |
| Skill `/pr push` (hors dépôt) | inchangée : elle porte déjà les règles (main, rien à pousser, modifications en cours) |
| `README.md`, « Autres états » du Panneau PR | « Pas de PR pour `<branche>` » cite le bouton, ce qu'il lance, « ↻ Réessayer », et l'état « PR #<n> de `<branche>` fusionnée » |
| `docs/domaine.md`, contexte Panneau PR | responsabilité « sans PR courante, créer la PR » ; terme « Créer la PR » (remplace « Pousser la branche » ajouté par l'analyse `ddd`) ; terme « PR fusionnée » |

Hors périmètre : un bouton « Draft » (`/pr push draft`), que la demande ne cite pas.

## 3. Données existantes

Aucune donnée stockée : le bouton ne lit que la cible déjà suivie (espace, dossier, branche) et GitHub.

## 4. Critères d'acceptation

### Story P1 : créer la PR de la branche courante (seule story)

- Branche `feat/x` sans PR ouverte ni fusionnée : « Pas de PR pour feat/x », le bouton « Créer la PR » et
  « ↻ Réessayer » ; un clic sur le bouton ouvre un onglet `feat/x` dans l'espace du terminal suivi, dans son dossier,
  avec la demande `/pr push`.
- `main` sans PR courante : même chose, onglet `main`, sans recherche de PR fusionnée (même si `main` en a une).
- Refus : `tab.new` échoue → toast « Agent non lancé » avec la cause.
- Branche dont la PR #12 est fusionnée : « PR #12 de feat/x fusionnée » et « ↻ Réessayer », pas de bouton.
- Branche dont la seule PR fusionnée vient d'un fork : le bouton est là.
- Une PR fusionnée d'un fork et une du repo pour la même branche : pas de bouton, « PR #<n du repo> de feat/x fusionnée ».
- Recherche des PR fusionnées en échec : le bouton est là.
- « ↻ Réessayer » relance le chargement, sur les deux variantes de l'état `nopr`.
- États sans bouton : « Pas de terminal », « Pas de repo GitHub », « Pas de branche », erreur de chargement, et une
  branche qui a une PR courante (la vue de PR, avec ses propres boutons).
- Cas combiné : deux clics successifs → deux onglets (le panneau ne bloque pas) ; le second agent trouve la PR du
  premier et ne fait que la mettre à jour ; GitHub refuse une seconde PR pour la même branche.
- Cas combiné : une PR ouverte et une PR fusionnée pour la même branche → la vue de PR, sans requête des PR fusionnées.

## 5. Filet sur l'existant

`sections.test.js` fige déjà les boutons de la vue de PR ; `main.test.js` fige `agent` (onglet `#<n>`, demande
`/pr <n> switch`, toast) ; `load.test.js` fige le cas `nopr` et l'écart des forks. Avant de partager le lancement
entre `agent` et `push`, ces tests restent tels quels et doivent rester verts. Aucun test ne couvre le rendu des états
sans PR : la première tâche fige qu'aucun d'eux n'a de bouton `pr-push` et que seul `error` a `pr-retry`
(`noterminal`, `none`, `nobranch`, `nopr`, `error`).

## 6. Origine

- Demande de l'utilisateur, nouvelle fonction.
- Absence de rafraîchissement dans l'état `nopr` (R2) : *défaut ancien* découvert par l'analyse `ddd`.
- Bouton masqué après fusion (R3) : décision de l'utilisateur en relecture de la spec.

## 7. Dette du code touché

- `panelBody` (`sections.js:147`) : 13 lignes, un `switch` court ; aucun écart.
- `agent` (`main.js:38`) : 4 lignes ; le partage du lancement avec `push` évite de dupliquer le toast (*corrigé dans
  cette PR*).
- `load` (`load.js:65`) : 18 lignes, à 22 avec R3 ; la requête des PR fusionnées va dans sa propre fonction
  (`mergedOf`), comme `fetchExtras` et `loginOf`, pour ne pas dépasser la grille (*corrigé dans cette PR*).
