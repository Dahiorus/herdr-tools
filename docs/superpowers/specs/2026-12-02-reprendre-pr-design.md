# Reprendre une PR depuis Start work

## 1. Demande initiale

> j'aimerais une évolution de start-work notammement dans l'onglet PR où je ne peux pas ouvrir de session claude sur
> une PR (soit en créant un worktree dédié, soit en switch de manière classique vers une branche), il me faudrait un
> bouton pour le faire au moins sur mes PR

## Langage

Termes de `docs/domaine.md` (contexte Start work). Nouveau terme :

- **Reprendre une PR** : lancer le travail sur une de mes PR du groupe Mes PR pour continuer à y travailler. L'agent
  part sur `/pr <n> switch`. Cette action extrait la branche de la PR dans le dossier du terminal focalisé si l'arbre
  est propre ; sinon elle propose le worktree de la PR, sans jamais stasher. Dans le code : kind `switch`, bouton
  « Reprendre ». À ne pas dire : *ouvrir* (réservé au navigateur), *checkout*, *basculer*.

« Lancer le travail » couvre désormais aussi ce cas.

## Comportement

Le groupe Mes PR (`mine`) gagne l'action qu'il n'avait pas. Les autres groupes ne changent pas.

| Groupe | Ctrl+Entrée (Cmd+Entrée sur macOS) ou bouton | Agent | Pied de page |
|---|---|---|---|
| À relire | « Relire » | `/pr <n> review` | `Entrée ouvrir · Ctrl+Entrée relire` |
| Retours sur mes PR | « Retours » | `/pr <n> comments` | `Entrée ouvrir · Ctrl+Entrée traiter les retours` |
| Mes PR | **« Reprendre »** (avant : aucun) | **`/pr <n> switch`** | **`Entrée ouvrir · Ctrl+Entrée reprendre la PR`** (avant : `Entrée ouvrir`) |
| Mes PR, détection des retours en échec (`mineAll`) | « Retours » | `/pr <n> comments` | `Entrée ouvrir · Ctrl+Entrée traiter les retours` |

Le lancement est celui des autres groupes (`launchAgent`). Un onglet `#<n>` s'ouvre dans l'espace du terminal
focalisé, dans le dossier de ce terminal, avec `claude` et la demande `/pr <n> switch`, puis le dialogue se ferme.
Si `tab.new` échoue, un toast « Agent non lancé » s'affiche et le dialogue reste ouvert. Entrée ouvre toujours la PR
dans le navigateur.

La skill `/pr switch` décide du reste, et Start work n'en sait rien :

- arbre propre : la branche est extraite dans le dossier ;
- arbre pas propre : la skill liste les fichiers en cause et propose le worktree de la PR ; sur un refus, elle
  s'arrête ;
- branche déjà extraite dans un autre worktree : la session y entre ;
- PR brouillon ou PR d'un fork : la skill les gère (`gh pr checkout`) ;
- branche déjà extraite dans le dossier du terminal focalisé, propre ou non : la session y reste et ne fait rien
  (décidé en relecture). La skill `/pr switch` ne le fait pas aujourd'hui : elle propose alors « le worktree de la
  PR », qui est ce même dossier. La correction de la skill part à la session `claude-config` par `/notify`, avec le
  diff proposé ; elle n'est pas dans cette PR.

Décisions prises en relecture :

- **Un seul bouton**, « Reprendre », et `/pr switch` choisit entre branche et worktree. Deux boutons demanderaient
  une action `/pr worktree` et une ligne plus large.
- **Le dossier partagé change de branche**, comme un switch classique : un autre agent ou un shell dans ce dossier,
  ou le worktree d'une autre PR où se trouve le terminal focalisé, passe sur la branche de la PR reprise. On
  forcera le worktree si le cas gêne.
- **Seul le groupe Mes PR** reçoit Reprendre. Retours sur mes PR et `mineAll` gardent « Retours », qui travaille déjà
  sur la branche de la PR ; une ligne garde un seul bouton.

Le Panneau PR a gagné son bouton Reprendre ensuite (spec `2026-12-02-reprendre-panneau-pr-design.md`).

## 2. Portée

| Endroit | Ce qu'il devient |
|---|---|
| `mods/start-work/github.js`, `GROUPS`, groupe `mine` | gagne `kind: "switch"`, `button: "Reprendre"`, `hint: "reprendre la PR"` |
| `mods/start-work/start.js`, `agentTask` | le kind `switch` donne `/pr <n> switch`, comme `review` et `comments` (sinon il tomberait sur `/bugfix <url>`) |
| `start.js`, `launchKind`, `startLabel`, `footerText` | code inchangé : ces fonctions lisent `kind`, `button` et `hint` dans `GROUPS`, si bien que Mes PR obtient son bouton, son raccourci et son pied de page sans changement de code |
| `mods/start-work/main.js`, `start` et `launch` | inchangé : `launchKind` n'est plus vide sur Mes PR, et le lancement suit le même chemin que Relire ou Retours. Seul le commentaire d'en-tête (ligne 3) cite Reprendre |
| `mods/start-work/rows.js`, `startButton` | inchangé ; le commentaire « Mes PR: no label » devient faux, il est retiré |
| `github.js`, `metaColor`, `prRows`, `groupLayout` | inchangés : le groupe, son libellé et son rang ne bougent pas |
| `mods/pr-panel/github.js`, `mods/pr-panel/start.js` | recopiés de start-work (`copies.test.js`). Le panneau ne lit pas `GROUPS` (il n'importe de ces copies que `tabError`, `firstLine` et les règles de statut et de fils), et ses boutons appellent `/pr` directement : aucun changement visible |
| `mods/start-work/start.test.js` | les assertions qui figent « Mes PR sans action » (`launchKind` et `startLabel` vides, pied de page `Entrée ouvrir`) deviennent fausses et passent au nouveau comportement |
| `mods/start-work/main.test.js`, cas « Mes PR without feedback » | devient faux : Ctrl+Entrée et le bouton lancent `/pr 7 switch` |
| Skill `/pr`, action `switch` (`~/.claude/skills/pr/SKILL.md`, hors dépôt) | branche déjà extraite dans le dossier courant : rester, ne rien faire. Diff envoyé à la session `claude-config` par `/notify`, appliqué dans sa propre PR |
| `README.md`, ligne 30 (« Mes PR n'a pas de bouton ») | devient : une de mes PR du groupe Mes PR démarre `/pr <n> switch` (bouton « Reprendre ») ; « Retours » sur toutes mes PR si la détection a échoué |
| `docs/domaine.md` | ajoute « Reprendre une PR » ; « Lancer le travail » cite le cas et `/pr <n> switch` ; la responsabilité du contexte Start work cite « reprendre une PR » |

## 3. Données existantes

Aucune : rien n'est enregistré, la liste se relit de GitHub à chaque ouverture.

## 4. Critères d'acceptation

**P1 — Reprendre une de mes PR** (story unique)

1. Sélectionnée ou survolée, une PR du groupe Mes PR montre le bouton « Reprendre ».
2. Ctrl+Entrée (Cmd+Entrée sur macOS) ou un clic sur le bouton lance `/pr <n> switch` dans un onglet `#<n>`, puis
   ferme le dialogue.
3. Le pied de page d'une PR de Mes PR sélectionnée affiche `Entrée ouvrir · Ctrl+Entrée reprendre la PR`
   (`Cmd+Entrée` sur macOS).
4. Entrée ouvre toujours la PR dans le navigateur, sans lancer d'agent.
5. Refus : si `tab.new` échoue, le toast « Agent non lancé » s'affiche avec l'erreur et le dialogue reste ouvert.
6. Cas combinés : une PR de Mes PR qui est aussi dans À relire reste dans Mes PR et lance `/pr <n> switch` ;
   une PR de Retours sur mes PR lance toujours `/pr <n> comments` ; avec la détection des retours en échec
   (`mineAll`), toutes mes PR lancent `/pr <n> comments`, pas `switch`.
7. Pendant un lancement en cours (`busy`), un second Ctrl+Entrée ne lance rien, comme pour les autres groupes.

## 5. Filet sur l'existant

Le comportement actuel est couvert : `start.test.js` couvre `launchKind`, `startLabel` et `footerText` pour chaque
groupe, et `main.test.js` couvre le lancement sur À relire et Retours, l'échec de `tab.new` et Mes PR sans action.
Il n'y a pas de caractérisation à ajouter.

## 6. Origine

- Demande nouvelle. La décision d'enlever toute action à Mes PR avait été prise en relecture de
  `2026-11-20-retours-mes-pr-design.md` (§ Ligne et actions) ; cette spec la remplace pour ce groupe.
- Défaut ancien de `/pr switch` découvert en revue métier (branche déjà extraite dans le dossier courant) : demandé
  à la session `claude-config`, pas encore dans la skill le 2026-12-02.
- Hors périmètre : bouton Reprendre dans le Panneau PR : ajouté ensuite (spec `2026-12-02-reprendre-panneau-pr-design.md`) ; Reprendre sur À relire (PR des autres).

## 7. Dette du code touché

- `agentTask` (`start.js`) : une seule expression, trois niveaux de ternaire. Le kind `switch` rejoint la condition
  de `review` et `comments` sans ajouter de niveau. Aucun écart.
- `GROUPS` : une donnée, pas de méthode. Aucun écart.
