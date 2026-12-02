# Reprendre la PR courante depuis le Panneau PR

Date : 2026-12-02 · Contexte : **Panneau PR** (`docs/domaine.md`), noyau partagé avec Start work.

## 1. Demande initiale

> ajoute un bouton similaire à "reprendre" du start-work onglet PR pour pr-panel pour la PR courante

Le « Reprendre » de Start work (spec `2026-12-02-reprendre-pr-design.md`) : sur une de mes PR du groupe Mes PR, le
bouton lance un agent `/pr <n> switch` dans un nouvel onglet `#<n>` de l'espace du terminal focalisé.

Cette spec revient sur une décision de celle-là, qui disait : « Le Panneau PR n'a pas de bouton Reprendre : la PR
qu'il montre est celle de la branche déjà extraite. » Le bouton garde pourtant une utilité dans le panneau : ouvrir
une session Claude sur la PR courante, dans le dossier du terminal, sans rien taper. La phrase et la ligne « Hors
périmètre » de l'ancienne spec sont amendées pour renvoyer ici.

## Langage

Termes de `docs/domaine.md`. **Reprendre une PR** est un terme de Start work, repris dans le contexte Panneau PR avec
le même agent (`/pr <n> switch`) et le même libellé (« Reprendre »). Dans le panneau, il porte sur la PR courante quand
c'est une de mes PR : le panneau n'a pas de groupes, donc pas de condition « du groupe Mes PR ». La branche de la PR
courante est toujours déjà extraite dans le dossier du terminal suivi : l'agent y reste (voir §2, skill `/pr`).

## 2. Portée

### R1. Un bouton « Reprendre » sur mes PR

Sur une PR courante qui est une de mes PR (`pr.mine`), un bouton « Reprendre » lance
`/pr <n> switch` par `actions.agent(pr.number, "switch")`, comme Squash, Merge, Retours et Relire. Un onglet `#<n>`
s'ouvre dans l'espace du terminal suivi, dans son dossier, avec `claude` et la demande. Si `tab.new` échoue, le toast
« Agent non lancé » s'affiche (comportement de `agent` dans `main.js`, inchangé).

Sur la PR d'un autre : pas de bouton (comme Start work, où Reprendre ne vaut que pour mes PR ; « Relire » couvre la
PR d'un autre). Sur une de mes PR avec des fils en attente : le bouton est là aussi, à côté de « Retours » qui fait
autre chose (`/pr <n> comments`). Plusieurs PR pour la branche (une par base) : chaque vue a son bouton, avec son
numéro.

Emplacement (décision du 2026-12-02) : une ligne « Travailler » du tableau d'état, juste au-dessus de « Livrer », qui
porte le bouton « Reprendre », dans le même style que Squash et Merge. Elle n'existe que sur mes PR.

| Endroit | Ce qu'il devient |
|---|---|
| `mods/pr-panel/sections.js` | gagne la ligne « Travailler » (fonction `workRow`, avant `shipRow` dans `statusOf`) avec le bouton, id `pr-switch-<n>`, seulement si `pr.mine` |
| `mods/pr-panel/main.js`, `agent(n, kind)` | inchangé : il construit déjà `/pr ${n} ${kind}`. Seul son commentaire (« Relire / Retours / Squash / Merge ») cite Reprendre |
| `mods/pr-panel/pr.js`, `menuOf` | inchangé ; son commentaire, qui liste les boutons déjà présents, cite Reprendre |
| `mods/pr-panel/actions.js`, `start.js`, `github.js` (copies de start-work) | inchangés : le panneau ne lit pas `GROUPS`, il passe le kind directement. `copies.test.js` reste vert |
| `mods/start-work/` | inchangé |
| Skill `/pr`, action `switch` (`~/.claude/skills/pr/SKILL.md`, hors dépôt) | Le cas « branche déjà extraite dans le dossier courant : rester, ne rien faire » n'y est pas encore (lu le 2026-12-02 : seuls les cas « autre worktree », « arbre propre » et « arbre pas propre » existent). La spec reprendre-pr l'a demandé à la session `claude-config` ; voir la décision ci-dessous |
| `README.md`, description du panneau (puce du tableau, l. 82) | cite « Reprendre », qui lance `/pr <n> switch` dans un nouvel onglet, sur mes PR |
| `docs/domaine.md`, contexte Panneau PR | la responsabilité cite « reprendre une PR » (et rattrape Squash, Merge et le menu ⋯ qu'elle ne cite pas) ; une ligne « Reprendre une PR » dit son sens dans le panneau |
| `docs/superpowers/specs/2026-12-02-reprendre-pr-design.md` | la phrase « Le Panneau PR n'a pas de bouton Reprendre » et l'entrée « Hors périmètre » correspondante renvoient à cette spec |

Correction de `/pr switch` (décision du 2026-12-02) : le bouton se livre sans l'attendre. Tant que la skill n'est pas
corrigée, sur un arbre pas propre, la session pose une question inutile (ouvrir la PR dans son worktree, qui est le
dossier courant) ; sur un arbre propre, `gh pr checkout` est sans effet et `git pull --ff-only` met la branche à jour.
La session `claude-config` est relancée par `/notify` sur cette correction.

## 3. Données existantes

Aucune donnée stockée : le bouton ne lit que la PR déjà chargée.

## 4. Critères d'acceptation

### Story P1 : reprendre la PR courante (seule story)

- Une de mes PR, sans fil en attente : la ligne « Travailler » est visible juste au-dessus de « Livrer », avec le bouton « Reprendre » ; un clic lance `/pr <n> switch` dans un
  onglet `#<n>` de l'espace du terminal suivi, dans son dossier.
- Une de mes PR avec des fils en attente : « Reprendre » et « Retours » sont visibles tous les deux ; chacun lance sa
  demande (`switch`, `comments`).
- La PR d'un autre, relecture demandée : « Relire » est visible, « Reprendre » ne l'est pas.
- La PR d'un autre, sans relecture demandée : ni ligne « Travailler » ni bouton « Reprendre ».
- Deux PR pour la branche, les deux miennes : chaque vue a son bouton, qui lance `/pr <son n°> switch`.
- Refus : `tab.new` échoue → toast « Agent non lancé » avec la cause (comportement existant d'`agent`).

## 5. Filet sur l'existant

`sections.js` n'a aucun test de rendu. Avant de le modifier : un test de caractérisation (nouveau
`mods/pr-panel/sections.test.js`, rendu de `panelBody` contre `fake.js`, qui garde les `id` et les `on_click`) fige les
boutons d'aujourd'hui : sur ma PR avec fils en attente, `pr-squash-<n>`, `pr-merge-<n>`, `pr-comments-<n>` et leur
kind ; sur la PR d'un autre avec relecture demandée, `pr-review-<n>` et aucun `pr-squash-<n>`.

## 6. Origine

- Demande de l'utilisateur, revient sur la décision « Hors périmètre : bouton Reprendre dans le Panneau PR » de la
  spec `2026-12-02-reprendre-pr-design.md`.
- Défaut ancien de `/pr switch` (branche déjà extraite dans le dossier courant) : déjà relevé par cette spec, hors
  dépôt, suivi par la session `claude-config`.

## 7. Dette du code touché

- `statusOf` (`sections.js:88`) et la fonction qui recevra le bouton : courtes, sans dépendance ; seul écart, aucun
  test de rendu, réglé par le §5 (*corrigé dans cette PR*).
