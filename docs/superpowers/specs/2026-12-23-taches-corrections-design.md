# Corrections dans l'onglet Tâches de Start work

## 1. Demande initiale

> « **Deux catégories dans l'onglet Tâches de `start-work` : Features et Corrections** (`mods/start-work`) :
> `parseTasks` (`tasks.js`) ne lit que la section Features, si bien qu'un dépôt dont les points ouverts sont tous dans
> Corrections n'affiche aucune tâche. Lister les deux sections, en deux groupes, et lancer une correction avec
> `/bugfix` au lieu de `/feature` (`taskTask`, `start.js`). Les numéros peuvent se répéter d'une section à l'autre : le
> prompt de lancement doit nommer la section. Revient sur une décision de la spec
> `2026-11-18-onglet-taches-design.md` (« Seule la section Features est listée »), à mettre à jour avec
> `docs/domaine.md`. »

Source : `docs/reste-a-faire.md`, point 1.

**But** : voir et lancer depuis Start work les points ouverts de Features et de Corrections, sans répéter ceux de
Corrections que l'onglet Issues montre déjà.

Constat du 2026-12-23, en lisant les fichiers avec `parseTasks` (puis la même fonction visant Corrections) :

| Repo | Points ouverts de Features | Points ouverts de Corrections |
|---|---|---|
| `claude-config` | 0 : l'onglet dit « Rien d'ouvert » | 10 |
| GECCO | 11 | 3, qui citent chacun une issue ouverte (#327, #335, #346) |
| GeccoAndroid | 10 | 2 |
| MtgCollection | 5 | pas de section Corrections |

## Langage

Termes de `docs/domaine.md`, contexte Start work : **Section** (rubrique `##` du fichier), **Groupe de tâches** (à
l'écran, les tâches des sections de même sorte : titre qui commence par « Feature », ou par « Correction »), **Tâche**
(point ouvert de Features, ou de Corrections sauf si l'onglet Issues liste l'issue qu'il cite), **Correction** (tâche de
la section Corrections), **Prompt de lancement**. La demande dit « catégories » ; le glossaire dit « section » pour le fichier et
« groupe » pour l'écran.

## Comportement

### Les sections lues

Aujourd'hui, seules les sections `##` dont le titre commence par « Feature » donnent des tâches, dans une liste sans
titre de groupe.

Deux sortes de sections en donnent désormais, sans tenir compte de la casse : celles dont le titre commence par
« Feature » (dont « Features globales » de MtgCollection) et celles dont le titre commence par « Correction ». Les autres
(Vérifications non faites, Décisions…) restent ignorées. La lecture des points ne change pas : numéro ou puce, points rayés ou cochés cachés, blocs de code, titres `###`.

### La liste

L'onglet montre deux groupes, avec le même titre que ceux des onglets PR et Issues :

```
FEATURES 2
  1     Duels en concours Campagne
  4     Recette navigateur
CORRECTIONS 1
  1     Compteurs de l'export TXT
```

- Features d'abord, Corrections ensuite, même si le fichier les range autrement. Dans un groupe, l'ordre du fichier.
- Le titre du groupe est toujours « Features » ou « Corrections », même si la section s'appelle « Features globales ».
- Un groupe sans tâche, ou vidé par le filtre, n'a pas de titre. Un groupe seul garde le sien.
- Le nombre de l'en-tête (« Tâches 3 ») compte toutes les tâches des deux groupes, filtre ou non ; celui d'un titre de
  groupe compte les lignes affichées, comme dans PR et Issues.
- `↑`/`↓` passent d'un groupe à l'autre.
- La description à droite, le filtre et `Entrée` (sans effet) ne changent pas.

**Un point de Corrections est caché si l'onglet Issues liste l'issue qu'il cite** (décidé en relecture) : le montrer deux
fois ferait doublon.

- « Citer une issue » garde le sens de l'identifiant de tâche : un `#n` qui ouvre la parenthèse juste après le titre en
  gras (« **Titre** (#327, …) »), que le point ait un numéro ou non. Un `#n` cité ailleurs dans le texte ne cache rien.
- La liste qui compte est celle que l'onglet Issues a chargée, ses deux groupes compris, sans tenir compte du filtre.
- Le point est donc listé si son issue n'y est pas : issue fermée, issue au-delà des 50 chargées, `#n` qui est une PR, ou
  onglet Issues en erreur (`gh`, profils illisibles). Rien ne se perd.
- Un point de Features qui cite une issue reste toujours listé, comme aujourd'hui.

**Tâches attend Issues.** L'onglet Tâches paraît dès que le reste à faire est lu, comme aujourd'hui, mais dit
« Chargement… » jusqu'à ce que la liste des issues arrive ou échoue. L'attente vaut pour tous les repos, même sans
section Corrections, et pour une erreur de lecture du reste à faire : une seule règle, et `gh` est déjà appelé en
parallèle. L'onglet Jira n'attend pas.

### Quand l'onglet Tâches remplace l'onglet Jira

Le profil sans Jira garde sa règle : toujours l'onglet Tâches. L'autre cas, un repo sans source Jira, demande
aujourd'hui une section Features dans le reste à faire.

L'une des deux sections suffit désormais (décidé en relecture) : une section Corrections seule donne l'onglet Tâches. La
source Jira ne s'y saisit plus que dans `.config.json`, comme déjà avec une section Features. C'est la présence de la
section qui compte, pas ses tâches : si tous ses points sont cachés, l'onglet Tâches dit « Rien d'ouvert ».

### Lancer

Aujourd'hui, toute tâche part en `/feature` et la parenthèse ne donne que le chemin et l'identifiant. Deux sections
peuvent avoir un point 1 : le chemin et le numéro ne suffisent plus.

La section décide de la skill, et le prompt de lancement la nomme toujours, avec son titre exact dans le fichier pour
que l'agent la retrouve :

| Tâche | Prompt de lancement |
|---|---|
| point 1 de Features | `/feature <description> (docs/reste-a-faire.md, section Features, point 1)` |
| point 1 de Corrections | `/bugfix <description> (docs/reste-a-faire.md, section Corrections, point 1)` |
| puce de Features citant #42 | `/feature <description> (docs/reste-a-faire.md, section Features, issue #42)` |
| puce de Corrections citant #50, absente d'Issues | `/bugfix <description> (docs/reste-a-faire.md, section Corrections, issue #50)` |
| puce de Corrections sans identifiant | `/bugfix <description> (docs/reste-a-faire.md, section Corrections)` |
| point 2 de « Features globales » | `/feature <description> (docs/RESTE-A-FAIRE.md, section Features globales, point 2)` |

Toute correction part en `/bugfix`, comme demandé, même un reliquat qui n'est pas un bug (« Retirer `locked` du modèle
interne », GeccoAndroid). Le bouton reste « Lancer », le nom de l'onglet Herdr et les échecs ne changent pas, et le
pied reste « Ctrl+Entrée lancer le travail » (« Cmd+Entrée » sur macOS).

## Approches

- **Retenue : les groupes existants.** Deux entrées de plus dans `GROUPS` (`github.js`), qui portent le libellé et la
  skill ; chaque tâche reçoit son `group`. Titres, comptes, défilement et boutons viennent sans code nouveau. Prix :
  le pied et la colonne de tag, écrits pour des lignes qu'on peut ouvrir et qui ont un tag, doivent exclure les tâches.
- **Écartée : un titre de section propre à l'onglet Tâches.** `github.js` ne bougerait pas, mais titres, comptes et
  défilement existeraient en double.
- **Écartée : un onglet Corrections.** La demande veut deux groupes dans l'onglet Tâches.
- **Écartée : afficher Tâches sans attendre, puis retirer les doublons.** Des lignes disparaîtraient sous le curseur.
- **Écartée : demander à `gh` l'état de chaque issue citée.** Un appel de plus, alors que la liste est déjà chargée.

## 2. Portée de chaque règle

| Endroit | Ce qu'il devient |
|---|---|
| `tasks.js` `readHeading`, `closeTask`, `parseTasks` | reconnaissent les deux sections ; un point porte en plus `group`, `section` (titre exact) et `issue` (`#n` cité après le titre, même s'il est numéroté) ; Features avant Corrections ; `null` si aucune des deux sections n'existe |
| `tasks.js` `taskList` | reçoit aussi la liste des issues (`lists.issue`) et retire les points de Corrections dont l'issue y figure ; une liste en erreur ne retire rien |
| `tasks.js` `remainingWorkFile`, `repoWithoutJira`, `taskName` | inchangées ; `repoWithoutJira` suit `parseTasks` |
| `github.js` `GROUPS` | deux groupes de plus, `features` et `corrections`, de kind `task`, avec leur skill |
| `github.js` `groupLayout`, `listIndex` | inchangées, servent maintenant aux tâches |
| `github.js` `metaColor`, `prRows`, `issueRows` | inchangées : elles ne visent que les groupes de PR et d'issues |
| `start.js` `taskTask` | skill du groupe, section dans la parenthèse |
| `start.js` `launchKind`, `startLabel` | code inchangé : le groupe donne `task` et « Lancer », comme aujourd'hui |
| `start.js` `footerText` | sans changement visible pour une tâche ; sans correctif, un groupe lui ferait annoncer « Entrée ouvrir » (vérifié en lançant la fonction) |
| `start.js` `agentTask` (`jira`, `issue`, PR) | inchangé |
| `rows.js` `listRow` | pas de colonne de tag (76 px) sur une tâche, bien qu'elle ait un groupe : elle serait vide et réduirait le titre. De même (recette) : pas de colonne de droite (150 px, auteur ou statut ailleurs) ; colonne du numéro à 48 px au lieu de 90, absente si aucune tâche de la liste n'a de numéro (`idWidth`) |
| `rows.js` `groupedRows`, `groupTitle`, `descriptionPanel`, `header` | inchangées |
| `launch.js` `fetchTasks` | code inchangé (recopie les champs de la tâche) ; commentaire sur la section à corriger |
| `main.js` `load`, `loadThird` | l'onglet Tâches paraît, puis sa liste attend la fin de `loadGh("issue")` ; commentaire à corriger |
| `main.js` `load`, profils illisibles | `lists.issue` est déjà en erreur : rien à attendre, aucun point caché |
| `main.js` `loadGh`, `launch.js` `fetchGh`, `fetchIssues` | inchangées : `fetchGh` rend une erreur au lieu de rejeter, l'attente se termine toujours |
| `main.js` `items`, `render`, `rows.js` `header` | inchangées : une liste `null` donne déjà « Chargement… », sans nombre ni ligne à lancer |
| `filter.js` `matches` | inchangé : le nom de la section n'est pas filtré |
| `mods/pr-panel/{github,start}.js` | recopiés à l'identique (`copies.test.js`) ; aucun effet, le panneau n'a pas de tâche |
| `mods/mission-control-jarvis/{github,start}.js` | hors git, recopiés en relançant `patches/mission-control.sh` (`skills.test.js`) ; aucun effet, il n'appelle `agentTask` que pour un ticket. Le patch ne change pas |
| `README.md`, § Onglet Tâches | les deux groupes, la condition de l'onglet, les deux skills, la section dans le prompt |
| `docs/domaine.md` | Tâche, Numéro de tâche, Section et invariants modifiés ; Correction, Groupe de tâches et Prompt de lancement ajoutés |
| `2026-11-18-onglet-taches-design.md` | mis à jour, avec renvoi à cette spec : Langage (Tâche, et « Seule Features est listée »), choix de l'onglet, « La liste », prompt et « Toujours `/feature` » de « Lancer le travail sur une tâche », table Erreurs (« sans section Features »), lignes `parseTasks` et `agentTask` de la Portée, critères, hors périmètre |
| `docs/reste-a-faire.md` | point 1 rayé |

## 3. Données existantes

Le mod n'écrit rien, il n'y a rien à migrer (depuis `2026-12-23-taches-lancees-design.md`, Start work y écrit la marque d'une tâche lancée). Au prochain affichage, `claude-config` montre ses 10 corrections, GECCO
garde ses 11 tâches, puisque ses 3 points de Corrections citent une issue listée dans Issues, et GeccoAndroid passe de 10 à 12.
MtgCollection garde ses 5 tâches, sous le titre « FEATURES 5 » ; leur prompt nomme la section « Features globales ».
`dsi-docs`, sans aucune des deux sections, garde l'onglet Jira.

## 4. Critères d'acceptation

**P1 — Voir et lancer les corrections** (une seule story, une seule PR)

Liste :

- Features et Corrections ont des tâches : deux groupes titrés, chacun avec son nombre ; l'en-tête donne le total.
- Corrections avant Features dans le fichier : Features s'affiche d'abord.
- Sections « Features », « Corrections », « features à venir » dans cet ordre : un seul groupe Features, avec les tâches
  des deux sections dans l'ordre du fichier, puis Corrections. « ## corrections » en minuscules : reconnue.
- Section Features sans point ouvert, Corrections avec : seul le groupe Corrections, titré.
- Les deux sections sans point ouvert : « Rien d'ouvert ».
- Point de Corrections qui cite une issue listée dans Issues (À corriger ou En cours de correction), en puce ou numéroté :
  caché, et absent du nombre de l'en-tête.
- Même point, issue absente de la liste, ou liste des issues en erreur : listé.
- Point de Corrections avec un `#n` ailleurs dans le texte, issue listée dans Issues : listé.
- Point de Features qui cite une issue listée dans Issues : listé.
- Section Features sans point ouvert et points de Corrections tous cachés : « Rien d'ouvert ».
- Reste à faire lu, issues pas encore arrivées : onglet Tâches présent, « Chargement… », sans nombre ; `Ctrl+Entrée` ne
  lance rien. Issues arrivées avant le reste à faire : la liste s'affiche dès la lecture du fichier.
- Profil sans Jira, reste à faire illisible : l'erreur s'affiche une fois les issues arrivées ou en erreur. Profil avec
  Jira ou repo sans profil : onglet Jira, sans attendre les issues.
- Point de Corrections rayé ou coché `[x]` : non listé. Point de « Vérifications non faites » : non listé.
- Filtre qui ne garde que des corrections : seul le groupe Corrections, dont le titre compte les lignes affichées ;
  l'en-tête garde le total des deux groupes.
- `↓` depuis la dernière tâche du groupe Features
  sélectionne la première correction ; `↑` y revient.
- Une ligne de tâche n'a pas de colonne de tag ; une issue du groupe À corriger garde la sienne, vide.
- Une ligne de tâche n'a pas non plus de colonne d'auteur ou de statut. Sans aucun numéro dans la liste, le titre
  commence au bord gauche ; dès qu'une tâche en a un, tous les titres restent alignés. La liste entière compte, pas
  les lignes filtrées : filtrer ne décale pas les titres.

Lancement :

- Features et Corrections ont chacune un point 1 : le premier donne `/feature … section Features, point 1`, le second
  `/bugfix … section Corrections, point 1`.
- Tâche de Features qui cite une issue, correction qui cite une issue absente d'Issues, correction sans identifiant, et
  section « Features globales » : prompts du tableau ci-dessus.
- Bouton « Lancer » et `Ctrl+Entrée` sur une correction : même prompt.
- Pied sur une tâche des deux groupes : « Ctrl+Entrée lancer le travail », sans « Entrée ouvrir ».
- Un ticket, une issue et une PR se lancent comme avant.

Choix de l'onglet, profil avec Jira ou repo sans profil :

- sans source Jira, section Corrections seule : onglet Tâches, même si tous ses points sont cachés ;
- sans source Jira, aucune des deux sections : onglet Jira ;
- avec une source Jira et une section Corrections : onglet Jira.

Profil sans Jira : toujours l'onglet Tâches ; aucune des deux sections : « Rien d'ouvert ».

## 5. Filet sur l'existant

`tasks.test.js`, `start.test.js`, `github.test.js`, `launch.test.js` et `main.test.js` couvrent la lecture des points, le
prompt, les groupes, `fetchTasks` et le parcours. Les tests qui figent « Corrections non listée », l'ancienne parenthèse
et les champs d'une tâche changent d'attendu.

Sans test aujourd'hui : la colonne de tag de `listRow`. Avant de la toucher, un test fige sa présence sur une issue
groupée sans tag et son absence sur un ticket. L'arbre d'éléments des lignes PR, Issues et Jira se compare aussi avant
et après, avec un faux gpui-kit qui note chaque appel, comme le demande `CLAUDE.md`.

## 6. Origine

Point 1 du reste à faire : revient sur une décision de `2026-11-18-onglet-taches-design.md`. Ce n'est pas une
régression.

Hors périmètre, repris de cette même spec : écrire dans le reste à faire (depuis `2026-12-23-taches-lancees-design.md`, Start work y écrit la marque d'une tâche lancée), lister les autres sections, relire le fichier
pendant que la fenêtre est ouverte.

## 7. Dette du code touché

| Fonction | Écart | Décision proposée |
|---|---|---|
| `footerText` (`start.js`) | quatre conditions `? :` enchaînées | corrigé dans cette PR : retours anticipés, même sortie |
| `taskTask` (`start.js`) | tout sur une ligne, que la section allonge | corrigé dans cette PR : le texte sur une ligne sort dans une fonction |
| `readHeading`, `closeTask`, `parseTasks` (`tasks.js`), `listRow` (`rows.js`) | aucun au-delà des seuils | — |

`main.js` fait 201 lignes, une de plus que le seuil, et l'attente en ajoute. Décision proposée : corrigé dans cette PR. Le
plan sort une fonction de `main.js` vers un module existant pour finir sous 200 lignes, sans changer le comportement.
