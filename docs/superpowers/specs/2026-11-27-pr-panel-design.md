# Panneau PR : la PR courante, à droite

Date : 2026-11-27 · Contexte : **Panneau PR** (`docs/domaine.md`), noyau partagé avec Start work.

## 1. Demande initiale

> voici le harnais commun à tous les projets vidal : https://github.com/softwarevidal/harnais […] il y a des panels
> intéressants à récupérer, comme le panel pr-inbox par exemple

> une vue rapide dans un panel à droite de la pr courante avec des informations comme les approves, si je dois
> review, comments, la description

> oui, B en ajoutant la CI, Sonar

B : un nouveau mod perso qui reprend les morceaux existants (start-work, `pr-inbox` et `pr-agents` du harnais), plutôt
qu'installer `pr-agents` (A) ou une vue dans le dialogue start-work (C).

Approches écartées :
- A, `pr-agents` du harnais : pas de description, de fils ni de « relecture demandée », et il embarque la
  surveillance (agents, force-push, merge armé).
- C, une vue dans le dialogue start-work : un dialogue qu'on ouvre, pas un panneau à côté du terminal.

## 2. Portée de chaque règle

### R1. Le panneau suit la PR courante du terminal focalisé

`focused()` → pane focalisé de `panes()` (son `cwd` et sa `branch`, tenus à jour par Herdr) → `origin` GitHub → PR
courante. Plusieurs PR ouvertes pour la branche (vers deux bases) : toutes, l'une sous l'autre, chacune avec ses
sections. Les PR venant d'un fork ne sont pas cherchées. Le focus passe sur un pane qui n'est pas un terminal
(Files, Changes, un autre mod) : le panneau garde la dernière PR affichée. La branche vient de Herdr, pas de `git branch` : un `git switch` dans le même terminal change `branch`, ce
qui redessine le panneau sans attendre. `git` et `gh` tournent sur la machine de l'espace du terminal (`on`), comme
Start work. Chaque état a son affichage (voir §4) ; premier chargement et changement de terminal ou de branche :
« Chargement… » ; ↻, le rafraîchissement des 120 s et un simple changement de dossier dans le même terminal, la même branche et la même machine gardent l'affichage jusqu'à la réponse (amendement du 2026-11-30, point P5 de la review). Identité GitHub introuvable (fils et `gh api user` en échec) : message d'erreur « Compte GitHub introuvable : … » avec « ↻ Réessayer », car sans elle « mes PR » serait faux (point M1).

| Endroit | Ce qu'il devient |
|---|---|
| `mods/my-tabs/` (nouveau : clone de `tabs`, plus `pr.svg`) | Barre d'onglets : bouton PR après Changes, et commande `pr` (`ctrl-shift-g`) qui fait ce que fait le clic ; `enabled` y ajoute `pr-panel` pour que le souvenir par space le restaure |
| `mods/pr-panel/` (nouveau : `mod.json`, `main.js`, `sections.js`, `pr.js`, `load.js`, `actions.js`, les copies `profile.js`, `github.js`, `start.js`, `actions.js` de start-work, et les tests `pr.test.js`, `load.test.js`, `copies.test.js`) | Le panneau ; `mod.json` en `"place": "none"` : c'est `my-main` qui le pose |
| `originRepo` (`mods/start-work/launch.js:47`) | Sa regex sort dans `githubRepo(url)` (module pur), qu'il appelle : comportement inchangé |
| `ghCommand`, `GH_AS` (`mods/start-work/run.js:7-8`) | Déplacés dans `mods/start-work/profile.js`, réexportés par `run.js` : appelants (`launch.js:82,103,124`) inchangés |
| `profileAccount` (`profile.js:9`) | Réutilisé tel quel |
| Layout `main` (livré par Herdr) | Inchangé : un layout livré est en lecture seule (seuls clics et look y changent), Herdr n'y pose pas le mod (`layout.show pr-panel` : « no node ») |
| Layout `my-main` (nouveau, `layouts/my-main.json`, suivi par git) | Clone de `main` (`layout.clone`), devenu le layout affiché : un bloc `pr-panel` (mod `pr-panel`) en troisième enfant de la pile `panel-body`, après Files et Changes ; le bloc `tabs` utilise le mod `my-tabs`. Ne reçoit plus les mises à jour de `main` |
| `.gitignore` | Suit `layouts/my-main.json` et `mods/my-tabs/` |
| `keys.json` | section `layout:my-main` (le bloc n'existe que dans ce layout) : `ctrl-shift-g` (libre ; celle du mod de PR du harnais) → `my-tabs.pr` : ouvre l'onglet PR de la colonne de Files et Changes, ou la ferme s'il est ouvert. Le souvenir par space vient de `syncPanel` |

Compte du profil : un `~/.claude/profiles.json` illisible n'est pas ignoré (le panneau ne bascule pas en silence sur le
compte actif de `gh`) : état d'erreur « ~/.claude/profiles.json illisible : <cause> » et ↻, comme Start work.

Herdr refuse qu'un mod importe hors de son dossier (« resolves outside the application directory », liens
symboliques compris). Décision de l'utilisateur (2026-11-30) : `profile.js`, `github.js` et `start.js` de start-work
sont copiés tels quels dans `mods/pr-panel/`, et `mods/pr-panel/copies.test.js` échoue dès qu'une copie diffère de
son original (on recopie alors). `launchAgent` et `openUrl` (qui importent `herdr`) sortent de `launch.js` vers
`mods/start-work/actions.js` (avec `tabError` et `firstLine` de `start.js`), copié lui aussi dans `mods/pr-panel/`. Les déplacements vers
`profile.js` restent : ils rendent ces fichiers purs, donc copiables et testés sous node.

### R2. Contenu affiché

| Section | Source | Règle |
|---|---|---|
| En-tête | `gh pr list --json number,title,url,isDraft,…` | titre en 15 px (clic : Ouvrir), puis `#n`, Statut de PR en tag coloré, `+add` vert, `−del` rouge, `n fichiers` (amendement du 2026-11-30 : rendu repris de l'onglet PR de pr-agents) |
| Approbations | `reviews` | Une par relecteur, sur son dernier avis décisif. Sur mes PR, le libellé de Start work (`myPrMeta` : « n/2 », « Prête pour la QA », « Changements demandés ») ; sur la PR d'un autre, toujours « n/2 ». Ligne « Relecture » du tableau (voir CI) : un tag de ce libellé (vert à 2, rouge si un relecteur demande des changements, gris sinon), puis un tag par relecteur « login ✓ » (vert) ou « login ✗ » (rouge) ; un relecteur qui n'a fait que commenter, ou dont le dernier avis a été écarté (`DISMISSED`), n'y figure pas |
| Ma relecture demandée | `gh pr list --head <branche> --search review-requested:@me` | Seulement sur la PR d'un autre, demande à moi ou à une de mes équipes (même recherche que Start work). Ligne « Pour toi » du tableau : « Relecture demandée » et le bouton Relire |
| CI | `statusCheckRollup` hors Sonar | Relecture, Checks, Sonar et la relecture demandée forment un tableau à libellés (libellé à gauche, valeur à droite, un filet entre les lignes), repris de l'onglet PR de pr-agents (amendements du 2026-11-30 : la colonne prenait trop de place, puis demande de s'inspirer de pr-agents). Ligne « Checks » : un point de la couleur du pire état (plein vert réussi, plein rouge en échec, contour qui pulse en cours) et « n en échec · n en cours · n ✓ » ; un clic déplie tous les checks hors Sonar, échecs puis en cours puis réussis, chacun avec son point et « · échec » s'il a échoué, cliquable seulement si son URL est en `https://`. Le pli est propre à chaque PR et se perd au rechargement du mod |
| Analyse Sonar | checks dont le nom contient « sonar » | Ligne « Sonar » : le point du pire de ces checks et « réussi », « en échec » ou « en cours », cliquable comme un check ; absente sans check Sonar |
| Fils et commentaires | GraphQL `reviewThreads` + commentaires de la conversation + texte des avis | Les fils résolus ne sont pas montrés (amendement du 2026-11-30). Sur mes PR, fils en attente de ma réponse d'abord (`isPending`) ; sur la PR d'un autre, l'ordre de GitHub. Puis les commentaires hors fil. Chaque fil est une carte encadrée comme le tableau d'état (amendement du 2026-11-30 : les fils ne se distinguaient pas) : un bandeau `fichier:ligne`, avec sur mes PR un tag « à toi » quand le fil attend ma réponse, puis un message par ligne, séparés par un filet : l'auteur en gras, puis son texte réduit à la première ligne non vide, coupée à 200 caractères avec « … » ; les réponses sont en retrait. Les commentaires hors fil forment une dernière carte « Hors fil », de même. Mes propres commentaires hors fil ne sont pas listés. Les commentaires des bots (Sonar, Jenkins, Copilot…) sont montrés en gris. Titre « Fils et commentaires » partout, suivi sur mes PR du compte des fils en attente (« 2 en attente ») |
| Description | `body` | Markdown en 13 px, comme le reste du panneau ; vide : « Pas de description ». Dans la description et les commentaires, tous les shortcodes de `gh api emojis` (`:heavy_check_mark:`, `:x:`, gitmoji compris) deviennent leur emoji ; ceux propres à GitHub (`:octocat:`) et les inconnus restent tels quels (amendements du 2026-11-30 : la vue Markdown ne les connaît pas, puis 23 shortcodes laissaient des gitmoji bruts) |

État d'un check : `SUCCESS`, `NEUTRAL`, `SKIPPED` → réussi ; `FAILURE`, `ERROR`, `CANCELLED`, `TIMED_OUT`,
`ACTION_REQUIRED`, `STARTUP_FAILURE` → en échec ; le reste → en cours (table de `pr-agents`).

| Endroit | Ce qu'il devient |
|---|---|
| `isPending`, `prStatus`, `APPROVALS_FOR_QA` (`mods/start-work/github.js`) | Réutilisés tels quels, lus dans la copie `mods/pr-panel/github.js` |
| `lastVerdicts` (`github.js:75`, privé) | Exporté et rendu par relecteur (login → état) ; `myPrMeta` construit dessus, comportement inchangé (tests de `github.test.js` verts) |
| `THREADS_QUERY` (`github.js:36`) | Inchangé : il cherche mes PR sans le texte des commentaires. Le panneau a sa requête, dans `mods/pr-panel/pr.js` |
| Onglet PR de start-work | Inchangé |

### R3. Lancer le travail depuis le panneau

| Bouton | Quand | Effet |
|---|---|---|
| Relire | Ma relecture demandée | `/pr <n> review` dans un nouvel onglet de l'espace (`launchAgent`) |
| Retours | Une de mes PR avec au moins un fil en attente | `/pr <n> comments`, idem |

`launchAgent` (`mods/start-work/actions.js`) est réutilisé tel quel, par la copie gardée `mods/pr-panel/actions.js`. Il est importé depuis `main.js`, qui tourne dans Herdr.

### R4. Rafraîchissement

Au changement de `focused().cwd` ou `focused().terminal`, au clic sur ↻, et toutes les 120 s tant que
`window()?.visible`. Une réponse arrivée pour un ancien terminal est ignorée.

### Ce qui n'est pas repris du harnais

La surveillance de `pr-agents` (agents, squash, merge armé), Jenkins par `jk`, les déploiements dockersw, la vue
tous repos et les toasts de `pr-inbox`, le plugin `harnais@harnais` côté Claude.

## 3. Données existantes

Aucune donnée écrite. `mods/start-work/.config.json` et `~/.claude/profiles.json` sont lus comme avant, sans
changement de format.

## 4. Critères d'acceptation

Une seule story : la demande ne se découpe pas (les boutons ne servent à rien sans le panneau).

### P1. Voir la PR courante et lancer le travail dessus

Nominaux :
- Une de mes PR prête, 1 approbation d'alice, CI 1 en échec et 2 réussis, Sonar réussi, un fil d'alice en attente et
  une description : le panneau montre « Prête », « 1/2 » avec alice ✓, la ligne Checks « 1 en échec · 2 ✓ » (dépliée : le check en échec en tête), la ligne Sonar « réussi », le
  fil d'alice en tête, le bouton Retours, la description en markdown.
- La PR de bob qui me demande une relecture : « Relecture demandée » et le bouton Relire ; pas de bouton Retours ; « 1/2 »
  même avec 2 approbations ou une demande de changements (visible dans la liste des relecteurs) ; ses fils
  résolus masqués.
- La branche a deux PR ouvertes : les deux, l'une sous l'autre.
- Focus sur le panneau Files : le panneau PR garde la PR affichée.
- Un commentaire hors fil de `sonarqubecloud[bot]` : affiché en gris.
- Clic sur le titre ou sur un check : ouvert dans le navigateur.
- Changer de terminal focalisé vers un autre repo : le panneau montre la PR de ce repo.
- `git switch` vers une autre branche dans le même terminal : le panneau montre la PR de la nouvelle branche.
- Repo Vidal (`softwarevidal/…`) : `gh` tourne avec le compte du profil vidal, même si `GH_TOKEN` est celui de
  Dahiorus.

Refus et états vides :
- Aucun terminal n'a encore eu le focus (focus sur un mod, onglet sans terminal) : « Pas de terminal », sans appel ; une PR déjà affichée reste.
- Terminal hors repo git, ou `origin` hors GitHub : « Pas de repo GitHub ».
- HEAD détaché (rebase en cours) : « Pas de branche », sans appel `gh`.
- Branche sans PR ouverte (une PR fermée existe pour elle) : « Pas de PR pour `<branche>` ».
- `gh` en échec : sa première ligne d'erreur et ↻.
- PR sans check : ni ligne Checks ni ligne Sonar. Sans relecteur : « 0/2 ». Corps vide : « Pas de description ».

Combinés :
- Ma PR sans fil en attente mais avec un commentaire hors fil d'un autre : le commentaire s'affiche, pas de bouton
  Retours.
- La requête des fils échoue mais pas la PR : tout le reste s'affiche, la section des fils dit « Fils non récupérés ».
- Deux checks Sonar, l'un réussi, l'autre en échec : une ligne Sonar en échec ; aucun des deux dans la CI.
- La réponse d'un ancien terminal arrive après le changement de focus : elle ne remplace pas l'affichage du nouveau.
- Sur une de mes PR, même si la recherche `review-requested:@me` la trouvait : pas de « demandée », pas de Relire.

- `ctrl-shift-g` ou le bouton PR ouvre l'onglet PR de la colonne de Files et Changes ; le rouvre ou le ferme ; fermé, aucune place.
- Après un redémarrage de Herdr, le panneau est toujours là, ouvert ou fermé comme avant.

## 5. Filet sur l'existant

| Fichier modifié | Couverture actuelle | À écrire avant de le modifier |
|---|---|---|
| `mods/start-work/run.js` (`ghCommand`) | aucun test direct | dans `profile.test.js` : `ghCommand(undefined, ["pr"])` → `["gh", ["pr"]]` ; `ghCommand("bob", ["pr"])` → `["sh", ["-c", GH_AS, "sh", "bob", "pr"]]` |
| `mods/start-work/github.js` (`lastVerdicts`, `myPrMeta`) | `github.test.js` couvre `myPrMeta` | rien : ses tests existants restent la caractérisation |
| `mods/start-work/launch.js` (`originRepo`) | aucun test de la regex | dans `profile.test.js`, sur `githubRepo` une fois extrait : `git@github.com:o/r.git`, `https://github.com/o/r`, `https://github.com/o/r.git` → `o/r` ; `https://gitlab.com/o/r` → `null`. Écrits d'abord contre une copie de la regex lue dans `launch.js`, verts sur `main` |

## 6. Origine

- Panneau PR : demande nouvelle, inspirée de `pr-inbox` et `pr-agents` (`softwarevidal/harnais`,
  `docs/specs/2026-11-16-herdr-pr-inbox-design.md`, `2026-11-20-herdr-pr-watch-design.md`).
- Hors périmètre (§2) : choix de cette spec, à noter au reste à faire s'il en existe un (le repo n'en a pas).

## 7. Dette du code touché

| Méthode | Écart | Décision |
|---|---|---|
| `originRepo` (`launch.js:47`) | lit `r.stdout` avant de tester `r.code` ; regex non testée | Corrigé dans cette PR : extraction `githubRepo`, testée (§5) |
| `ghCommand` (`run.js:8`) | pas de test | Corrigé dans cette PR : test (§5) |
