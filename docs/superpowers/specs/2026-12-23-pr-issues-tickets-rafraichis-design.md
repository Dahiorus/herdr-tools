# PR, issues et tickets rafraîchis pendant que Start work est ouvert

## 1. Demande initiale

> « **Rafraîchir les PR, les issues et les tickets pendant que Start work est ouvert** : seules les tâches suivent.
> Origine : hors périmètre de la spec 2026-12-23-taches-rafraichies-design.md. Pertinence : rare, gêne, correctif lourd —
> une correction dont l'issue est fermée fenêtre ouverte reste cachée ; rouvrir Start work la montre. »

Source : `docs/reste-a-faire.md`, section Features, point 7.

**But** (déduit) : que les onglets PR, Issues et Jira, et leurs nombres, montrent le travail ouvert maintenant, sans avoir à
rouvrir la fenêtre. Un point de Corrections caché parce que l'onglet Issues liste son issue devient une tâche quand elle est
fermée.

Constats du 2026-12-23 :

| Constat | Source |
|---|---|
| L'onglet Tâches recalcule déjà sa liste toutes les 5 secondes à partir des issues affichées : des issues à jour suffisent à faire apparaître le point caché. | `refreshTasks` (`jiraTab.js`) |
| Un tour GitHub prend environ 1 s (5 commandes `gh`). | mesuré sur 3 repos |
| Un tour Jira prend 9 s pour POSO (4 commandes `acli`), 2 s pour MM (2 commandes). | mesuré |
| La requête des fils de relecture coûte **101 points** du quota GraphQL de GitHub (5000 par heure et par compte, partagés avec les agents et le panneau PR). Toutes les 60 s, elle le viderait seule. | `rateLimit.cost` |
| Ce coût vient des 50 PR demandées d'office : 2 points pour 1 PR, 6 pour 3, 20 pour 10. | `rateLimit.cost` |
| Le panneau PR se rafraîchit déjà toutes les 2 minutes, fenêtre de Herdr visible. | `mods/pr-panel/main.js` |

## Langage

**Rafraîchir les PR, les issues ou les tickets** (`docs/domaine.md`) : remettre l'onglet d'accord avec GitHub ou Jira tels
qu'ils sont maintenant, fenêtre ouverte, sans rien y écrire. « Relire » est réservé aux PR à relire.

## Comportement

Une fois les premières listes affichées, Start work rafraîchit les PR, les issues et, si le troisième onglet est Jira, les
tickets. Les trois suivent quel que soit l'onglet affiché : les nombres de l'en-tête restent justes, et l'onglet Tâches
dépend des issues.

**Un tour toutes les 2 minutes** (décidé en relecture), comme le panneau PR. Avec 5 PR à moi, un tour coûte environ 14 points de
quota, soit 420 par heure sur 5000.

- **Mêmes listes qu'à l'ouverture** : mêmes commandes, même compte `gh`, même machine, mêmes groupes.
- **Rien ne bouge si rien n'a changé** : pas de redessin, pas de « Chargement… » entre deux tours.
- **Chaque liste s'affiche dès qu'elle répond**, sans attendre Jira.
- **L'onglet affiché, le filtre et le survol sont gardés.** L'élément sélectionné (par son numéro ou sa clé) le reste, même
  s'il change de rang ou de groupe ; son bouton est alors celui du nouveau groupe. La liste ne défile que si son rang change.
- **Élément sélectionné disparu** : celui qui prend sa place est sélectionné ; si c'était le dernier, le nouveau dernier.
  Même limite acceptée que pour les tâches : un `Ctrl+Entrée` au même instant vise ce voisin.
- **Suspendu** pendant un lancement, une marque, une confirmation (« ce ticket est à un autre »), et quand la fenêtre de
  Herdr est cachée. Le tour suivant reprend.
- **Un tour à la fois.** Une lecture qui finit pendant un lancement, une marque ou une confirmation est jetée, comme celle dont la
  liste a été rechargée entre-temps.
- **Rafraîchir n'écrit rien** et ne change pas le troisième onglet.

### Quand un rafraîchissement échoue

**La liste affichée reste, avec un toast au premier échec** (décidé en relecture) : « PR non rafraîchies », « Issues non
rafraîchies » ou « Tickets non rafraîchis », avec l'erreur en corps. Il ne revient pas tant que cette liste n'a pas répondu à
nouveau. Une session `acli` expirée se voit donc, sans un toast par tour.

**Quand seule la détection des retours ou des PR de correction échoue** (décidé en relecture) :

- la liste affichée a ses groupes (au moins une PR dans Retours sur mes PR ou Mes PR, détection réussie ; au moins une issue
  dans un groupe) : elle reste entière, et c'est un échec de la liste, avec son toast ;
- sinon (liste sans groupes, vide, sans PR à moi, ou en erreur) : la nouvelle liste s'affiche sans groupes, comme à l'ouverture,
  et ce n'est pas un échec.

Dans les deux cas, le toast de l'ouverture (« Retours non détectés », « PR de correction non détectées ») ne se répète pas.

Un onglet ouvert en erreur montre sa liste au premier rafraîchissement qui réussit. D'ici là il garde son erreur, sans toast :
l'onglet la montre déjà.

### Ce qui ne se rafraîchit pas

- Pas de terminal focalisé, remote `origin` absent ou hors GitHub : aucun rafraîchissement, comme aujourd'hui. Rouvrir Start
  work.
- Onglet Jira sans source, ou pendant sa saisie : les tickets suivent une fois la source enregistrée.
- `.config.json` illisible : le corriger, puis rouvrir Start work. De même, une source changée à la main dans ce fichier est
  prise à la réouverture.
- `profiles.json` illisible : les PR, les issues et les tickets ne suivent pas ; les tâches suivent comme aujourd'hui (décidé en
  relecture).

### La requête des fils demande le nombre réel de mes PR

Elle part après la liste de mes PR et en demande autant qu'il y en a (50 au plus, comme aujourd'hui) ; sans PR à moi, elle ne part
pas. Même résultat, 2 points par PR au lieu de 101 à chaque fois. Prix : à l'ouverture, l'onglet PR attend les deux
commandes l'une après l'autre, 0,8 s de plus (mesuré : 0,9 s → 1,7 s), seulement quand j'ai des PR ouvertes. Les 100 derniers fils par PR ne
changent pas.

## Approches

- **Retenue : une minuterie** qui refait les lectures de l'ouverture, avec la requête des fils allégée. Prix : un retard d'un
  tour en général.
- **Écartée : les issues seules.** Le cas cité serait réglé pour 2 commandes par tour, mais la demande nomme aussi les PR et
  les tickets.
- **Écartée : garder la requête des fils telle quelle, à un rythme lent.** Un tour toutes les 2 minutes coûterait plus de 3000
  points par heure.
- **Écartée : un bouton `↻`, ou rafraîchir au changement d'onglet.** Il faut déjà savoir que la liste est périmée.

## 2. Portée de chaque règle

| Endroit | Ce qu'il devient |
|---|---|
| nouveau `refresh.js` | le tour de rafraîchissement : gardes, lectures, comparaison, liste gardée ou remplacée, toast du premier échec, sélection par identifiant |
| `main.js` `load` | démarre la minuterie après les premières listes ; rien si le repo ou `profiles.json` manque |
| `main.js` `loadGh` | inchangée dans son effet ; sort de `main.js` vers `refresh.js` (§ 7) |
| `main.js` `submit`, `start`, `launch`, `escape`, `row`, `onKey` | inchangées ; `busy` et `confirming` suspendent le tour |
| `main.js` `render` | inchangée : borne déjà la sélection à la liste |
| `jiraTab.js` `loadJira` | retient la source une fois les tickets lus, pour que le tour rafraîchisse les tickets sans repasser par « Chargement… » ; affichage inchangé |
| `jiraTab.js` `saveJira`, `startTicket`, `takeOver` | inchangées ; leur `loadJira` remplace la liste, donc une lecture en cours est jetée |
| `jiraTab.js` `loadThird`, `refreshTasks`, `showTasks` | inchangées ; `refreshTasks` lit déjà `lists.issue` à chaque tour |
| `launch.js` `fetchGh`, `fetchPrs`, `fetchIssues` | la lecture sort dans `readGh`, sans toast, qui rend l'échec de la détection avec la liste sans groupes ; `fetchPrs` et `fetchIssues` deviennent `readPrs` et `readIssues` ; `fetchGh`, appelée à l'ouverture, garde ses résultats et ses toasts |
| `launch.js` `readPrs`, `fetchFeedback` | la requête des fils suit la liste de mes PR et reçoit leur nombre |
| `launch.js` `fetchTickets`, `ghError` | inchangées |
| `github.js` `THREADS_QUERY` | prend le nombre de PR en variable ; recopié dans `mods/pr-panel/` (`copies.test.js`) et `mods/mission-control-jarvis/` (hors git, `patches/mission-control.sh`), où rien ne l'utilise |
| `mods/pr-panel/pr.js` `PR_THREADS_QUERY` | inchangée : autre requête, une seule PR |
| `rows.js`, `start.js`, `tasks.js`, `filter.js`, `profile.js`, `actions.js` | inchangés |
| `launch.test.js` | la commande attendue pour les fils gagne le nombre de PR ; le cas « liste de mes PR vide » n'envoie plus la requête |
| `main.test.js` | « onglet Jira : aucune minuterie » devient faux : la seule minuterie est celle de ce tour |
| `README.md`, § Start work | dit que les trois listes suivent, à quel rythme, et ce qui se passe en cas d'échec |
| `docs/domaine.md` | terme « Rafraîchir les PR, les issues ou les tickets », avec son nom dans le code |
| `docs/reste-a-faire.md` | point 7 rayé ; « Ticket pris par un collègue » (§ 6) ajouté aux Corrections |

## 3. Données existantes

Aucune : rien n'est écrit, aucun format ne change.

## 4. Critères d'acceptation

**P1 — Les PR, les issues et les tickets suivent** (seule story)

Listes :

- PR, issue ou ticket apparu : il s'affiche, le nombre de l'onglet augmente, le même élément reste sélectionné.
- PR qui reçoit un fil en attente alors qu'elle est sélectionnée : elle passe dans Retours sur mes PR, reste sélectionnée, son
  bouton devient « Retours ».
- Issue sélectionnée pour laquelle une PR de correction vient d'être ouverte : elle passe dans En cours de correction, reste sélectionnée, sans bouton.
- Élément sélectionné disparu : celui qui prend sa place est sélectionné ; dernier de la liste, le nouveau dernier.
- Élément disparu avec un filtre actif : le filtre est gardé, la sélection reste dans la liste filtrée.
- Jira encore en lecture : les PR et les issues à jour sont déjà affichées.
- Élément survolé qui change de rang : son bouton reste affiché.
- Changement dans un onglet non affiché : son nombre change, la sélection de l'onglet affiché ne bouge pas.
- Rien n'a changé : aucun redessin. Rang de l'élément sélectionné inchangé : aucun défilement.
- Dernier élément fermé : « Rien d'ouvert » ; un élément arrive : il s'affiche.

Tâches :

- Issue fermée, citée par un point de Corrections : ce point apparaît dans l'onglet Tâches au plus 5 secondes après le tour.
- Issue rouverte : le point est de nouveau caché.
- Lecture des issues en échec : les points cachés le restent.

Suspension :

- Lancement, marque ou confirmation en cours : aucune lecture ; reprise au tour suivant.
- Lecture commencée avant un lancement ou une confirmation, et finie pendant : jetée.
- Liste des tickets rechargée pendant une lecture : la lecture est jetée.
- Tour plus long que l'intervalle : pas de second tour en parallèle.
- Fenêtre cachée : aucune lecture ; de nouveau visible, reprise au tour suivant.

Échecs :

- Liste affichée puis lecture en échec : la liste reste, un toast au nom de la liste.
- Deux échecs de suite : un seul toast. Échec, réussite, échec : deux toasts, même si la réussite n'a rien changé.
- PR et issues en échec au même tour : un toast chacune.
- Fils de relecture en échec, une PR dans Retours sur mes PR ou Mes PR : la liste reste, toast « PR non rafraîchies ».
- Fils de relecture en échec, liste ouverte sans groupes, vide, sans PR à moi ou en erreur : la nouvelle liste s'affiche sans
  groupes, aucun toast.
- Les deux mêmes cas pour les PR de correction et les issues, avec « Issues non rafraîchies ».
- Détection rétablie : les groupes reviennent.
- GitHub en échec et Jira qui répond : les tickets suivent, les PR et les issues restent. Et l'inverse.
- Onglet ouvert en erreur, puis lecture réussie : la liste s'affiche, premier élément sélectionné.
- Onglet ouvert en erreur, puis nouvel échec : l'erreur de l'ouverture reste, sans toast.

Sans rafraîchissement :

- Pas de repo GitHub : aucune minuterie de ce tour. `profiles.json` illisible : de même, la minuterie des tâches reste.
- Onglet Jira sans source : aucune commande `acli` ; source enregistrée, les tickets suivent au tour suivant.
- Troisième onglet Tâches : aucune commande `acli`.

Requête des fils :

- 3 PR à moi : la requête en demande 3. Aucune : elle ne part pas, et aucun toast.
- Détection en échec à l'ouverture : toast et groupe unique, comme aujourd'hui.

Transverse :

- Terminal sur une autre machine : les lectures se font sur la machine du terminal.
- Aucun rafraîchissement n'écrit sur GitHub ni dans Jira.
- Recette : fenêtre ouverte sur un repo de test, ouvrir puis fermer une issue ; l'onglet Issues suit en un tour au plus.

## 5. Filet sur l'existant

`launch.test.js` couvre `fetchGh` (groupes, trois messages d'erreur, toasts de détection, compte du profil) et `fetchTickets` ;
`main.test.js` couvre le chargement, la confirmation et le rechargement des tickets après un échec. Rien à ajouter avant de
modifier.

## 6. Origine

Hors périmètre de `2026-12-23-taches-rafraichies-design.md`, § 6, repris au point 7 du reste à faire. Ce n'est pas une
régression.

Hors périmètre ici :

- **Ticket pris par un collègue depuis l'ouverture** : *défaut ancien*, trouvé pendant l'analyse. Au lancement, Start work
  vérifie seulement si le ticket est à moi ; le nom de l'attributaire vient de la liste affichée (`assess`, `decide`). Un ticket
  libre à l'ouverture, puis pris par un autre, peut donc m'être réattribué sans confirmation. Rafraîchir réduit la fenêtre à
  un tour en général (plus si Jira ne répond pas ou si la fenêtre de Herdr était cachée), sans la
  fermer. À ajouter aux Corrections du reste à faire.
- Passer de Jira à Tâches, ou l'inverse, fenêtre ouverte (point 8 du reste à faire, déjà clos).

## 7. Dette du code touché

| Fonction | Écart | Décision proposée |
|---|---|---|
| `main.js` (193 lignes) | près du seuil de 200 | corrigé dans cette PR : `loadGh` en sort, la minuterie tient en une ligne |
| `load`, `loadJira`, `fetchPrs`, `fetchIssues`, `fetchFeedback` | aucun | — |
