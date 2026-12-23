# Tâches rafraîchies pendant que Start work est ouvert

## 1. Demande initiale

> « **Relire le reste à faire pendant que Start work est ouvert** : la liste date de l'ouverture. Origine : hors
> périmètre de la spec 2026-12-23-taches-lancees-design.md. Pertinence : rare, gêne, correctif lourd — fichier modifié
> fenêtre ouverte : liste périmée, mais rien n'est écrasé. »

Source : `docs/reste-a-faire.md`, section Features, point 5.

**But** (déduit) : que l'onglet Tâches montre le travail réellement ouvert quand un agent, un éditeur ou un `git switch`
change le fichier. Une liste périmée laisse aussi lancer un agent sur une tâche déjà soldée : aujourd'hui, Start work ne
lit à nouveau le fichier qu'après avoir ouvert l'agent, pour écrire la marque.

Constats du 2026-12-23 :

| Constat | Source |
|---|---|
| La liste n'est lue qu'à l'ouverture, puis après une marque posée ou effacée à la main. | `loadThird` (`jiraTab.js`), `showMarked` (`main.js`) |
| `watchFolder` ne surveille que cette machine et refuse les très gros dossiers ; `readTextFile` lit aussi une machine distante. | `AGENTS.md` de Herdr, « Files » |
| Les minuteries d'un mod continuent quand la fenêtre de Herdr est cachée ; `window()?.visible` permet de les suspendre. | `AGENTS.md` de Herdr ; déjà fait par `pr-panel/main.js` |
| Trouver le fichier (deux commandes git) prend 9 à 17 ms sur 12 repos de ce poste. Sur une machine distante : non mesuré. | mesuré |

## Langage

**Rafraîchir les tâches** (`docs/domaine.md`) : remettre l'onglet Tâches d'accord avec le reste à faire tel qu'il est
maintenant, fenêtre ouverte. « Relire », le mot de la demande, est réservé aux PR.

## Comportement

Quand le troisième onglet est Tâches, Start work rafraîchit les tâches toutes les 5 secondes, quel que soit l'onglet
affiché, pour que le nombre dans l'en-tête reste juste. Le premier rafraîchissement suit le premier affichage de l'onglet,
liste ou erreur.

- **Même lecture qu'à l'ouverture** : même recherche du fichier, sur la machine du terminal, mêmes tâches cachées. Un
  fichier créé ou déplacé est suivi dès que git le connaît (`git add`, `git mv`) ; celui d'une autre branche, après
  `git switch`.
- **Rien ne bouge si rien n'a changé** : pas de redessin.
- **L'onglet affiché et le filtre sont gardés.** La même tâche reste sélectionnée, même si son rang change. La liste ne
  défile que si ce rang change.
- **Le survol d'une tâche est oublié** quand la liste change : il est retenu par numéro de ligne et désignerait une autre
  tâche. Celui d'une PR, d'une issue ou d'un ticket est gardé (décidé en relecture du plan).
- **Suspendu** pendant un lancement ou une marque, et quand la fenêtre de Herdr est cachée.
- **Une lecture à la fois.** Une lecture commencée avant un lancement ou une marque est jetée si elle finit pendant, ou
  après une marque écrite : elle montrerait l'état d'avant. Après un lancement raté ou une marque refusée, rien n'a été
  écrit : elle est appliquée.
- **Rafraîchir n'écrit rien** et ne change pas le troisième onglet : Jira reste Jira, Tâches reste Tâches.

### Quand la tâche sélectionnée est réécrite

Une tâche réécrite qui garde sa section et son numéro reste sélectionnée (décidé en relecture). Start work cherche d'abord la
même section et le même texte, puis, à défaut, la même section et le même numéro. Une tâche réécrite sans numéro compte
comme disparue.

La marque, elle, ne s'écrit toujours que sur une tâche au texte inchangé.

### Quand la tâche sélectionnée n'est plus là

Celle qui prend sa place est sélectionnée (décidé en relecture) ; si c'était la dernière, la nouvelle dernière. Limite
acceptée : un `Ctrl+Entrée` ou un « Solder » au même instant vise cette voisine.

### Quand le fichier devient illisible

L'onglet reste Tâches et montre le message d'erreur qu'un repo sans Jira montre à l'ouverture (décidé en relecture). La liste
revient au premier rafraîchissement qui réussit, première tâche sélectionnée.

### Lancer une tâche soldée ailleurs

Lancer ne change pas (décidé en relecture) : pas de lecture avant d'ouvrir l'agent. Limite acceptée : pendant 5 secondes
environ, une tâche soldée ailleurs peut encore être lancée ; le toast « Marque non écrite » le dit alors, sauf sur une machine
distante, où il dit seulement que Start work n'y écrit pas.

### Le toast « Marque non écrite »

« La tâche a changé dans le fichier. Rouvre Start work. » devient « La tâche a changé dans le fichier. » : la liste se met à
jour seule, rouvrir ne sert plus.

## Approches

- **Retenue : une minuterie de 5 secondes** qui refait la lecture de l'ouverture. Un seul chemin, machine distante comprise.
  Prix : jusqu'à 5 secondes de retard, et trois petites opérations à chaque tour.
- **Écartée : `watchFolder`.** Immédiat, mais il faudrait quand même une minuterie pour les machines distantes et les
  dossiers refusés.
- **Écartée : un bouton `↻`, ou rafraîchir en revenant sur l'onglet.** Il faut déjà savoir que la liste est périmée.

## 2. Portée de chaque règle

| Endroit | Ce qu'il devient |
|---|---|
| `jiraTab.js` `loadThird` | après la première liste ou erreur de l'onglet Tâches, démarre la minuterie ; branche Jira inchangée |
| `jiraTab.js` | une fonction de plus, `refreshTasks` : lit le fichier, compare, met la liste à jour |
| `main.js` `showMarked` | la mise à jour qui garde la sélection devient commune à la marque et au rafraîchissement ; elle sort de `main.js` |
| `main.js` `toggleMark` | appelle la mise à jour commune ; inchangée, sauf le survol d'une tâche oublié et le défilement seulement si le rang change |
| `main.js` `launch`, `submit`, `rowClick`, `onKey`, `escape`, `dismiss` | inchangées ; `busy` suspend le rafraîchissement |
| `main.js` `render` | inchangée : borne déjà la sélection à la liste |
| `launch.js` `fetchTasks` | inchangée, appelée à chaque tour |
| `launch.js` `markTask` | seul le texte du toast change ; `launch.test.js` et `main.test.js` le citent |
| `tasks.js` `sameTask`, `taskList`, `parseTasks` | inchangées |
| `tasks.js` | une fonction pure de plus : le rang de la tâche à garder sélectionnée dans la nouvelle liste |
| `rows.js`, `start.js`, `github.js`, `actions.js`, `profile.js` | inchangés, donc leurs copies aussi |
| `fake.js` | garde les minuteries posées pour les déclencher, et peut dire la fenêtre visible ou cachée ; recopié dans `mods/pr-panel/fake.js` (`copies.test.js`) |
| `main.test.js` | ses deux appels directs à `loadThird` reçoivent un `cx` avec `timer` |
| `README.md`, § Onglet Tâches | dit que la liste suit le fichier toutes les 5 secondes |
| `docs/domaine.md` | terme « Rafraîchir les tâches », avec son nom dans le code |
| `2026-12-23-taches-lancees-design.md` | renvoi à cette spec pour le texte du toast et le hors périmètre |
| `docs/reste-a-faire.md` | point 5 rayé |

## 3. Données existantes

Aucune : rien n'est écrit, aucun format ne change.

## 4. Critères d'acceptation

**P1 — La liste suit le fichier** (seule story)

- Point ajouté au-dessus de la tâche sélectionnée : il apparaît, la même tâche reste sélectionnée.
- Marque posée ou effacée ailleurs : la date et le bouton du panneau suivent, la tâche reste sélectionnée.
- Tâche non sélectionnée soldée : elle disparaît, le nombre baisse, la sélection ne change pas.
- Tâche numérotée sélectionnée puis réécrite, avec un point ajouté au-dessus : elle reste sélectionnée. Même numéro dans
  l'autre section : la sélection n'y passe pas. Sans numéro : comme une tâche disparue.
- Tâche sélectionnée soldée : celle qui prend sa place est sélectionnée ; dernière de la liste, la nouvelle dernière
  est sélectionnée.
- Filtre actif et point ajouté : le filtre est gardé, le point n'apparaît que s'il correspond.
- Onglet PR affiché : le nombre de l'onglet Tâches change, la sélection et le survol dans les PR ne bougent pas.
- Fichier inchangé : aucun redessin.
- Liste changée : un redessin qui montre la nouvelle liste ; sur l'onglet Tâches, survol oublié.
- Liste changée sans changer le rang de la tâche sélectionnée : pas de défilement.
- Marque refusée parce que la tâche a changé : le toast dit « La tâche a changé dans le fichier. »
- Tâche soldée ailleurs, puis lancée avant le tour suivant : l'agent s'ouvre, et le toast
  « Marque non écrite » dit que la tâche a changé.
- Lancement ou marque en cours : aucune lecture ; reprise au tour suivant.
- Lecture commencée avant une marque et finie pendant ou après : la marque reste affichée.
- Lecture plus longue que 5 secondes : pas de seconde lecture en parallèle.
- Fenêtre cachée : aucune lecture ; de nouveau visible, reprise au tour suivant.
- Fichier absent, illisible ou en double, puis rétabli : le message d'erreur dans l'onglet Tâches, puis la liste, première
  tâche sélectionnée.
- Fichier créé et ajouté à git après une ouverture en erreur (profil sans Jira) : la liste apparaît.
- Plus de section Features ni Corrections : « Rien d'ouvert », l'onglet reste Tâches.
- Point de Corrections ajouté dont l'onglet Issues liste l'issue : il reste caché.
- Terminal sur une autre machine : la lecture se fait sur la machine du terminal.
- Onglet Jira : aucune minuterie.
- Aucun rafraîchissement n'écrit dans le fichier.
- Recette : fenêtre ouverte, ajouter puis rayer un point dans le fichier ; la liste suit en 5 secondes au plus.

## 5. Filet sur l'existant

`main.test.js` couvre déjà `loadThird` (attente des issues, erreurs, redessins) et la marque à la main : sélection gardée,
avec filtre, avec un point ajouté au-dessus, depuis un autre onglet. Rien à ajouter avant de modifier.

## 6. Origine

Hors périmètre de `2026-12-23-taches-lancees-design.md`, § 6, repris au point 5 du reste à faire. Ce n'est pas une
régression.

Hors périmètre ici :

- rafraîchir les PR, les issues et les tickets, qui coûtent des appels réseau. Une correction dont l'issue a été fermée
  depuis l'ouverture reste donc cachée ;
- passer de Jira à Tâches, ou l'inverse, fenêtre ouverte.

## 7. Dette du code touché

| Fonction | Écart | Décision proposée |
|---|---|---|
| `main.js` (199 lignes) | au seuil de 200 | corrigé dans cette PR : `showMarked` en sort, rien ne s'y ajoute |
| `loadThird`, `markTask` | aucun | — |
