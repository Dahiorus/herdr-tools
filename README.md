# herdr-tools

Ma configuration de [Herdr](https://herdr.dev) et mes mods. La configuration de Claude Code vit à part, dans
[claude-config](https://github.com/Dahiorus/claude-config).

Le dépôt vit directement dans `~/.config/herdr-app`. Le `.gitignore` ne suit que mes fichiers : l'état de la
fenêtre, les mods et layouts fournis par Herdr et les types générés restent hors du dépôt. Un nouveau mod s'ajoute
au `.gitignore` par une ligne `!/mods/<nom>/`.

| Fichier | Rôle |
|---|---|
| `keys.json` | mes raccourcis |
| `settings.json` | mes réglages |
| `mods/start-work/` | PR, issues et tickets Jira (ou tâches du reste à faire) du repo courant (`ctrl-shift-i`) |
| `mods/pr-panel/` | la PR de la branche du terminal focalisé, en onglet de la colonne de Files et Changes (`ctrl-shift-g`) |
| `mods/my-tabs/` | clone de `tabs` : la barre d'onglets avec le bouton PR |
| `layouts/my-main.json` | clone de `main` qui pose le panneau PR dans la pile de Files et Changes, et le bloc `pr-agents` à droite (`ctrl-shift-r` l'affiche ou le masque ; raccourci global : dans un layout sans ce bloc, Herdr le refuse avec une erreur ; mod installé à part, hors du dépôt) |
| `layouts/mission-control-jarvis.json` | le layout Jarvis : HUD, Jira, Issues, PR et Sessions en onglets à droite |
| `mods/mission-control-{jarvis,jira,github,sessions}/`, `themes/mission-control-jarvis*.json` | les mods et thèmes de Mission Control (tiers, MIT), adaptés à mes skills |
| `mods/jarvis-stack-tabs/` | les onglets nommés de la colonne Jarvis |

## Start work

`ctrl-shift-i` ouvre une fenêtre sur le repo GitHub du terminal focalisé, avec trois onglets : PR, Issues, puis Jira ou Tâches (voir plus bas).
Un clic à côté ne la ferme pas : le bouton `×` en haut à droite ou `Échap` la ferment (ou `ctrl-shift-i` à nouveau).
`Tab` change d'onglet, la saisie filtre, `↑`/`↓` puis `Entrée` ouvre l'élément dans le navigateur, `Échap` ferme.
Chaque PR affiche son statut à droite, en tag coloré : Prête en vert, Brouillon en gris.
L'onglet PR ne montre que trois groupes : À relire, Retours sur mes PR, puis Mes PR. Une de mes PR passe dans Retours sur mes PR quand un de ses fils de relecture est en attente (non résolu, pas ouvert par un bot, dernier commentaire pas de moi, ou mon fil seul) ; les commentaires hors fil ne comptent pas. Si la détection échoue à l'ouverture, un toast « Retours non détectés » s'affiche et toutes mes PR restent dans Mes PR, comme avant. Mes PR affichent leurs approbations (`1/2`, `Prête pour la QA`, `Changements demandés`).

L'onglet Issues range ses issues en deux groupes : À corriger, puis En cours de correction. Une issue est en cours de correction quand une PR ouverte la ferme (« Fixes #n » dans la PR, ou lien « Development » de GitHub) ; elle porte alors le tag `PR #n` (vert si la PR est prête, gris si brouillon, `PR #n +1` s'il y en a plusieurs). Si la détection échoue à l'ouverture, un toast « PR de correction non détectées » s'affiche et les issues restent sans groupe, toutes avec leur bouton « Lancer ». Limites : les 100 PR ouvertes les plus récentes seulement, les PR d'un autre repo ne sont pas vues, et une PR qui vise une autre branche que celle par défaut ne compte que si GitHub la lie par « Development ».

Tant que la fenêtre est ouverte, les PR, les issues et les tickets se rafraîchissent toutes les 2 minutes ; l'élément sélectionné le reste, et s'il disparaît, celui qui prend sa place est sélectionné. Le rafraîchissement s'arrête pendant un lancement, une marque ou une confirmation, et quand la fenêtre de Herdr est cachée. Si GitHub ou Jira ne répond pas, la liste reste et un toast le dit une fois (« PR non rafraîchies », « Issues non rafraîchies », « Tickets non rafraîchis »). Si seule la détection des retours ou des PR de correction échoue, une liste qui a ses groupes reste telle quelle, avec ce même toast ; sinon la nouvelle liste s'affiche sans groupes, sans toast. Le rafraîchissement ne relit pas `.config.json` : après y avoir changé une source Jira à la main, rouvrir Start work.

`Ctrl+Entrée` (`Cmd+Entrée` sur macOS) ou le bouton « Lancer » (ligne survolée ou sélectionnée) lance le travail dans
un nouvel onglet Herdr du repo. Une PR à relire démarre `/pr <n> review` (bouton « Relire »), une de mes PR du groupe Retours sur mes PR `/pr <n> comments` (bouton « Retours ») ; une de mes PR du groupe Mes PR démarre `/pr <n> switch` (bouton « Reprendre ») ; « Retours » sur toutes mes PR si la liste affichée est sans groupes, faute de détection. Une issue à corriger démarre `/bugfix <url>` ; une issue en cours de correction n'a pas de bouton. Un ticket Jira m'est d'abord attribué et passe
« En cours », puis l'agent démarre `/bugfix` (type Bug ou Bogue) ou `/feature`. Les Epic, les Initiative et les tickets
déjà avancés sont refusés. Si le ticket est attribué à un autre, une confirmation s'affiche : `Entrée` le prend,
`Échap` annule sans fermer ; Lancer, le changement d'onglet (`Tab`, clic sur un onglet) et le clic sur une ligne sont ignorés pendant ce temps.
Pendant la prise en charge (« Prise en charge… » sur la ligne), `Entrée`, `Échap` et le clic sur une ligne sont ignorés jusqu'à l'agent ou
au message d'erreur.

Prérequis : `herdr-app` dans le PATH (pour lancer l'agent), [`gh`](https://cli.github.com) connecté au compte qui voit le repo, et
[`acli`](https://developer.atlassian.com/cloud/acli/) connecté à Jira (`acli jira auth login`) pour l'onglet Jira.
Le compte `gh` est celui du profil `/profile` dont les `owners` contiennent le propriétaire du repo
(`~/.claude/profiles.json`), sinon le compte actif. Il doit être connecté (`gh auth login`) sur la machine du
terminal.

La source Jira se donne une fois par repo, dans l'onglet Jira : une clé de projet (`ABC`), un filtre (`filter=12345`
ou l'URL du filtre) ou du JQL. Elle est gardée dans `mods/start-work/.config.json`, hors du dépôt. Un board n'est pas
accepté tel quel : prendre le filtre du board.
Pour la changer ensuite, éditer ou supprimer l'entrée du repo dans ce fichier :
`{"jira": {"owner/repo": "ABC"}}`. `node mods/start-work/jira.test.js`, `node mods/start-work/tasks.test.js`, `node mods/start-work/profile.test.js`, `node mods/start-work/github.test.js`, `node mods/start-work/filter.test.js`, `node mods/start-work/start.test.js`, `node mods/start-work/rows.test.js`, `node mods/start-work/launch.test.js`, `node mods/start-work/refresh.test.js` et `node mods/start-work/main.test.js` vérifient la source, .config.json, la lecture du reste à faire et sa marque, le choix du compte, le statut des PR, les groupes de PR et les approbations, le filtre, les règles de lancement, la colonne de tag et les titres de groupe, les appels `acli` et `herdr-app`, le rafraîchissement des PR, des issues et des tickets, et le parcours du dialogue (Lancer, confirmation, prise en charge, échecs).

Pour une clé de projet, l'onglet ne liste que les tickets lançables : au statut « À faire », ou « En cours » et
attribués à moi, dans le sprint actif, et sans bloqueur non terminé (lien Jira « is blocked by »). Un filtre ou du JQL
est pris tel quel.

### Onglet Tâches

Le troisième onglet s'appelle « Tâches » et remplace Jira dans deux cas : le profil `/profile` du propriétaire a
`atlassian@claude-plugins-official` à `false` dans `enabledPlugins` (profil sans Jira), ou le repo n'a pas de source Jira
et son reste à faire a une section Features ou Corrections (une seule suffit). Il lit le fichier `reste-a-faire.md` ou
`todo.md` du repo (le dossier `docs/` est prioritaire) sur la machine du terminal, sans appeler `acli`.

Les tâches forment deux groupes, Features puis Corrections, tirés des sections `##` dont le titre commence par « Feature »
ou « Correction » ; les tâches rayées (`~~`) ou cochées (`[x]`) sont cachées. Un point de Corrections est aussi caché quand
l'onglet Issues liste l'issue citée juste après son titre (« **Titre** (#42) »), car il se suit là. L'onglet Tâches dit
donc « Chargement… » tant que les issues n'ont pas répondu. La description de la tâche sélectionnée s'affiche à droite.
Sans fichier, avec plusieurs fichiers ou un fichier illisible, l'onglet affiche le message d'erreur correspondant (profil
sans Jira ; sinon l'onglet Jira reste).
Tant que la fenêtre est ouverte, la liste suit le fichier, toutes les 5 secondes : la tâche sélectionnée le reste, même
réécrite si elle garde son numéro ; soldée, elle laisse la sélection à celle qui prend sa place. Le rafraîchissement
s'arrête pendant un lancement ou une marque, et quand la fenêtre de Herdr est cachée.

`Ctrl+Entrée` (`Cmd+Entrée` sur macOS) ou « Lancer » ouvre un nouvel onglet Herdr nommé d'après le titre de la tâche
(30 caractères au plus). Il y démarre `/feature` pour une tâche de Features, `/bugfix` pour une correction, avec
`<description> (<chemin>, section <titre>, point N)` : `<titre>` est le titre de la section dans le fichier et `N` le
numéro du point (« 9. »). Sans numéro, une tâche qui cite une issue donne `issue #n` à la place de `point N` ; sans
identifiant, la parenthèse s'arrête à la section. `Entrée` n'ouvre rien sur une tâche
(pas de page) et le pied de fenêtre ne l'annonce pas.

Un repo du second cas qui veut l'onglet Jira reçoit sa source en éditant `mods/start-work/.config.json`
(`{"jira": {"owner/repo": "ABC"}}`) : la saisie de la source n'est plus proposée.

Une tâche lancée reçoit une marque dans le reste à faire : `(lancée le AAAA-MM-JJ)`, sur la dernière ligne du point.
La liste montre alors « lancée le JJ/MM » à droite du titre. Start work n'écrit rien d'autre dans ce fichier, ne commite pas, et
n'écrit que sur cette machine : sinon, ou si la tâche a changé entre-temps, un toast « Marque non écrite » dit pourquoi.
Au-dessus de la description, « Marquer lancée » ou « Effacer la marque » pose ou efface la marque à la main, et « Solder »
démarre un agent sur `/todo done`, qui raye ou retire le point selon le fichier.

Écrire un mod : sa logique testable va dans un module sans import `gpui-kit` ni `herdr`, avec son `*.test.js` à côté. Les appels extérieurs et le parcours de `main.js` se testent en important d'abord `fake.js`, qui remplace `herdr`, `gpui-kit` et `gpui-base` sous node et note chaque `exec`, toast et fermeture (`launch.test.js`, `main.test.js`). Pour comparer un rendu, `tree.js` remplace `gpui-kit` et `gpui-base` et garde chaque appel au kit (`rows.test.js`). Cela vaut aussi pour les tables de branchement (champs `gh`, couleurs de statut, libellés) et pour le filtre de liste : `main.js` ne garde que l'affichage, ce qu'il décide ou choisit n'y reste pas, sinon aucun test ne le voit. Une garde « ignoré pendant X » (lancement, confirmation) commence par lister tous les chemins qui ferment ou quittent le dialogue (touche, clic sur une ligne ou un onglet, bouton `×`, second raccourci Herdr), et chacun reçoit son test dans `main.test.js`. `fake.js` ne propage pas les clics : appeler le gestionnaire de la racine ne prouve pas que ceux des enfants y arrivent, il faut aussi vérifier qu'aucun enfant (onglet, ligne, `×`) n'arrête le sien. `fake.js` refuse ce que le vrai runtime refuse : `.child(null)` et `.child(undefined)` lèvent une erreur (un bouton sans libellé avait passé les tests et `herdr-app check`, qui ne rend aucune donnée). Un champ optionnel affiché passe par `?? ""`, et chaque écart trouvé au runtime se reporte dans `fake.js` avec son test. Un fichier d'état qu'il écrit dans son dossier porte un nom caché (`.config.json`) : Herdr ignore les fichiers cachés, sinon chaque écriture recharge le mod et le ramène à son premier onglet. Un test de tri ou de filtre échoue sans le code qu'il couvre : son jeu de données n'est pas déjà dans l'ordre voulu et n'a pas de valeur neutre (`null`, vide) qui laisse le filtre sans effet ; on le vérifie en retirant le tri ou le filtre. Une règle limitée à un onglet ou à un groupe (couleur, action) a aussi un test sur un cas hors de sa portée : même texte, autre onglet, résultat inchangé. Le `console.log("<nom> ok")` d'un `*.test.js` est sa dernière ligne, après toutes les assertions.

La doc des mods (API, overlays, `exec`, `fetch`) est dans `~/.config/herdr-app/AGENTS.md`, fourni par Herdr.

## Panneau PR

`ctrl-shift-g` ou le bouton PR de la barre d'onglets ouvre l'onglet PR de la colonne de droite (celle de Files et Changes), sur la PR de la branche du terminal focalisé ; le même geste le ferme quand il est ouvert. Herdr garde l'onglet par space, y compris après un redémarrage. Fermée, la colonne ne prend aucune place.

Herdr livre `main` en lecture seule et n'y laisse pas poser de mod : le panneau vit dans `layouts/my-main.json`, un clone de `main` (`layout.clone`) dont la pile `panel-body` reçoit un bloc `pr-panel` après Files et Changes. Le bouton PR vient de `mods/my-tabs/`, un clone de `tabs` : il ne reçoit plus les mises à jour de `tabs` (à reporter à la main), pas plus que `my-main` celles de `main`. `ctrl-shift-g` lance la commande `my-tabs.pr`, qui fait ce que fait le clic. `mod.json` du panneau est en `"place": "none"`.

Le panneau suit le terminal focalisé (son dossier et sa branche, lus dans Herdr) ; si le focus passe sur Files, Changes ou un autre mod, il garde la dernière PR. Plusieurs PR ouvertes pour la branche : toutes, l'une sous l'autre. Les PR de fork ne sont pas cherchées. Sections, avec leurs libellés :

- l'en-tête : titre (clic : ouvre la PR), `↻` pour rafraîchir, puis `#n`, le statut en tag coloré, `+ajouts` en vert, `−suppressions` en rouge et `n fichiers` ;
- un tableau à libellés, dans le style de l'onglet PR de pr-agents : « Relecture » (tag « n/2 » ou libellé de Start work, un tag par relecteur `login ✓` ou `login ✗`), « Checks » (point d'état et résumé ; un clic déplie tous les checks hors Sonar, échecs en tête, chacun cliquable), « Sonar » (point d'état, « réussi », « en échec » ou « en cours », cliquable) et « Pour toi » (« Relecture demandée », bouton « Relire ») seulement sur la PR d'un autre qui me la demande, qui lance `/pr <n> review` dans un nouvel onglet ; sur mes PR, « Travailler » porte le bouton « Reprendre », qui lance `/pr <n> switch` dans un nouvel onglet ; sur mes PR, « Livrer » porte les boutons « Squash » et « Merge », qui lancent `/pr <n> squash` et `/pr <n> merge` dans un nouvel onglet ; `⋯`, à côté de `↻`, ouvre un menu des autres actions `/pr`, chacune dans un nouvel onglet : sur mes PR, « Relire ma PR », « Relire et traiter les retours », « Rebase », « Recette », « Lancer les tests », « Réécrire la description » ; sur celle d'un autre, « Relire » et « Lancer les tests » ;
- « Fils et commentaires » : une carte par fil non résolu (bandeau `fichier:ligne`, « à toi » sur mes PR quand il attend ma réponse, un message par ligne, auteur en gras), puis une carte « Hors fil », bots en gris ; sur mes PR, « n en attente » et le bouton « Retours » (`/pr <n> comments`) quand un fil attend ma réponse ; « Fils non récupérés » si le chargement a échoué ;
- « Description » (Markdown en 13 px, ou « Pas de description »). Les shortcodes GitHub (`:heavy_check_mark:`, gitmoji compris) y deviennent des emoji, comme dans les commentaires.

Dans le layout `mission-control-jarvis`, le bloc reçoit `"props": { "look": "jarvis" }` : mêmes sections et mêmes boutons, en cartes du HUD (titres en Orbitron, boutons à contour), aux couleurs du thème. `ctrl-shift-g` y affiche l'onglet PR (section `layout:mission-control-jarvis` de `keys.json`), sans le refermer. Sans cette prop, le rendu ne change pas.

Autres états : « Pas de terminal » (aucun terminal n'a encore eu le focus), « Chargement… » (pas sur un simple changement de dossier : la PR affichée reste jusqu'à la réponse), « Pas de repo GitHub », « Pas de branche », « Pas de PR pour `<branche>` » (avec le bouton « Créer la PR », qui lance `/pr push` dans un nouvel onglet nommé d'après la branche, et « ↻ Réessayer »), « PR #<n> de `<branche>` fusionnée » (sans bouton, avec « ↻ Réessayer ») quand la branche, hors `main`, a une PR fusionnée, et un message d'erreur avec « ↻ Réessayer » (dont « Compte GitHub introuvable : … » quand ni GraphQL ni `gh api user` ne disent qui tu es). Le rafraîchissement se fait au changement de terminal, de dossier ou de branche, sur `↻`, et toutes les 120 s tant que la fenêtre est visible. Le panneau n'écrit rien sur GitHub.

Le compte `gh` est choisi comme pour Start work : celui du profil `/profile` dont les `owners` contiennent le propriétaire du repo, sinon le compte actif. `git` et `gh` tournent sur la machine de l'espace du terminal.

Herdr refuse qu'un mod importe hors de son dossier. `mods/pr-panel/` contient donc des copies de `profile.js`, `github.js`, `start.js` et `actions.js` de `mods/start-work/`, pas une dépendance. `node mods/pr-panel/copies.test.js` échoue dès qu'une copie diffère de son original : après un changement dans start-work, recopier le fichier (`cp mods/start-work/<fichier> mods/pr-panel/`). `actions.js` porte les appels à `herdr` (lancer l'agent, ouvrir une URL). Les autres tests : `node mods/pr-panel/pr.test.js` et `node mods/pr-panel/load.test.js`.

## Layout Jarvis

`patches/mission-control.sh` installe ses mods, puis `herdr-app do layout.switch --name mission-control-jarvis` l'affiche. Il vient de [herdr-mission-control](https://github.com/CiprianSpiridon/herdr-mission-control) (commit `5942846`, licence MIT dans `patches/mission-control.LICENSE`, police Orbitron sous OFL). Seuls le HUD, Jira, GitHub et Sessions sont repris ; l'onglet PR est `pr-panel`.

Mes adaptations de code portent le commentaire « Adapté localement » (`grep -rni "adapté localement" mods`) ; le layout et le `place` des `mod.json` changent aussi, sans commentaire :

- HUD : le ▶ d'un ticket le passe « En cours » puis lance `/bugfix` ou `/feature` selon son type, avec les règles de Start work ; le ▶ d'une PR propose les actions de `/pr`. Pas de worktree créé, l'agent s'ouvre sur le dépôt lié. Les PR viennent de tous les comptes `gh` liés. Le dépôt d'une session est celui du terminal affiché, pas le dossier de départ de l'espace ;
- onglet Jira : Claude reçoit `/bugfix` ou `/feature` selon le type du ticket, une epic est refusée, et le statut du ticket ne change pas ;
- onglet Issues : Claude reçoit toujours `/bugfix` ; le paramètre `after` des liens de pagination de GitHub est accepté ;
- dans ces deux onglets, les autres agents gardent la consigne d'origine. Avec le mapping `acli` ci-dessous, ils lisent dans l'onglet Jira le type du ticket à la place de sa description ;
- Sessions : les sous-agents de Claude ne sont pas listés.

Le code de Mission Control n'est pas dans ce dépôt. `patches/mission-control.sh` le télécharge à une version fixe, applique mes adaptations (`patches/mission-control.patch`) et installe les quatre mods, les thèmes et l'aperçu du layout. Il recopie aussi `start.js`, `github.js` et `actions.js` depuis `mods/start-work/`, dont `skills.js` a besoin : le relancer quand l'un d'eux change.

- Modifier un fichier de Mission Control : le changer dans `mods/`, puis `patches/mission-control.sh save` et commiter le patch. Git ne voit pas ces fichiers : `patches/mission-control.sh check` liste ceux qui diffèrent du patch.
- Passer à une nouvelle version : changer `REV` dans le script et le relancer. Si le patch ne s'applique plus, rien n'est installé ; le reporter à la main, puis `save`.
- Réinstaller remplace les fichiers modifiés : lancer `check` avant, et `save` pour garder un changement. Les versions remplacées vont dans un dossier de `/tmp`, dont le script affiche le chemin.
- Désinstaller : passer sur un autre layout, puis `rm -r mods/mission-control-* themes/mission-control-jarvis*.json layouts/mission-control-jarvis.svg`. Annuler le commit ne suffit pas, git ne suit pas ces fichiers.
- Tests, une fois les mods installés : `node mods/mission-control-jarvis/skills.test.js` (règles et copies) et `node mods/mission-control-jarvis/adaptations.test.js` (lecture par `acli`, comptes `gh`, consignes des onglets Jira et Issues, pagination des issues, sous-agents dans Sessions).

Les dépôts, comptes et projets liés sont dans `mission-control/config.json`, hors du dépôt : à refaire sur chaque machine depuis les réglages des onglets Jira et Issues. Une connexion Jira par `acli` (`"kind": "cli"`) doit associer `"body": "fields.issuetype.name"` dans `mapping.fields` : l'onglet Jira y lit le type du ticket. Sans ce mapping, ou avec une connexion par API, il lit la description à la place : il refuse de lancer Claude, sauf si elle tient en une ligne de 30 caractères ou moins, prise alors pour le type. Le HUD lit le type dans les deux cas.

## Sur une autre machine

`~/.config/herdr-app` existe dès que Herdr a été lancé une fois. On y récupère le dépôt sans cloner par-dessus :

```bash
cd ~/.config/herdr-app
git init -b main && git remote add origin https://github.com/Dahiorus/herdr-tools.git
git fetch origin && git checkout -f main
herdr-app do layout.switch --name my-main
```

Le layout affiché n'est pas suivi par le dépôt : sans ce `layout.switch` (ou `ctrl-shift-l` jusqu'à `my-main`), Herdr reste sur `main`, sans bouton PR ni `ctrl-shift-g`. Il le garde ensuite.
