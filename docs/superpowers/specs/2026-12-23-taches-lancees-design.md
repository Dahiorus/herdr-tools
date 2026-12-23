# Tâches lancées et soldées depuis l'onglet Tâches

## 1. Demande initiale

> « **Écrire dans le reste à faire depuis l'onglet Tâches** : marquer une tâche lancée, la rayer. Origine : hors
> périmètre de la spec 2026-11-18-onglet-taches-design.md. »

Source : `docs/reste-a-faire.md`, section Features, point 2.

**But** (déduit, la demande ne le dit pas) : ne pas lancer deux fois la même tâche sans le voir, et faire sortir de la
liste une tâche finie ou écartée sans ouvrir le fichier.

Constats du 2026-12-23, qui pèsent sur la demande :

| Constat | Source |
|---|---|
| `/bugfix` s'arrête si l'arbre git a une modification en attente. | `~/.claude/skills/bugfix/SKILL.md`, étape 2 |
| Un fichier modifié sans commit suit `git switch -c <branche> origin/main`, sauf si le fichier diffère entre la branche courante et `origin/main` : git refuse alors de basculer. | rejoué dans un dépôt jetable |
| GECCO, GeccoAndroid et MtgCollection demandent de **retirer** un point fait ; `claude-config` et ce repo le **rayent**. | en-tête et lignes de chaque fichier |
| `/feature` (étape 5) met déjà le reste à faire à jour à la livraison. | `~/.claude/skills/feature/SKILL.md` |
| `writeTextFile` refuse d'écrire sur un texte périmé, mais n'écrit que sur cette machine. | `AGENTS.md` de Herdr, « Files » |

## Langage

Termes de `docs/domaine.md`, contexte Start work :

- **Tâche lancée** : tâche qui porte une marque. Elle reste du travail ouvert.
- **Marque** : ligne du reste à faire, sous le point, qui donne la date où la tâche a été lancée. Start work la pose quand
  Lancer réussit, ou à la main.
- **Solder une tâche** : dire dans le reste à faire que le point est livré ou écarté, selon la convention du fichier : le
  rayer ou le retirer. La demande dit « rayer », ce qui serait faux dans trois repos sur cinq.
- **Prompt de solder** : première demande donnée à l'agent qui solde une tâche. Ce n'est pas un prompt de lancement :
  solder n'est pas lancer le travail.

## Comportement

### La marque dans le fichier

La marque vit dans le reste à faire (décidé en relecture) : elle est versionnée et se voit de tous une fois commitée.
C'est une ligne de suite, la dernière du point :

```markdown
1. **Duels en concours Campagne** : les tableaux se tirent
   au sort après les qualifications.
   (lancée le 2026-12-23)
```

- Date complète dans le fichier, comme « Mis à jour le ». Une ligne à part : le texte du point ne change pas, et l'effacer
  revient à retirer cette ligne.
- Elle est indentée comme les lignes de suite du point. Sans ligne de suite, elle s'aligne sur son texte : 3 espaces sous
  « 1. », 4 sous « 10. », 2 sous « - ».
- Seule cette forme exacte, seule sur la dernière ligne non vide du point, est une marque. « (lancée le …) » au milieu
  d'une phrase ou dans un bloc de code n'en est pas une.
- Un point a une marque au plus : relancer remplace la date.
- La ligne est retirée de la description affichée et du prompt de lancement.
- Écrire une marque ne change rien d'autre : ni les autres lignes, ni les fins de ligne (LF ou CRLF), ni la date « Mis à
  jour le ». Rien n'est commité.

**Écrire sans rien écraser.** Au moment d'écrire, Start work relit le fichier et y cherche la tâche par sa section et sa
description. Il écrit seulement si le fichier n'a pas bougé depuis cette relecture. Une tâche réécrite ou soldée entre-temps
n'est pas trouvée. Deux points au texte identique dans la même section : le premier est marqué.

**L'arbre écrit** est celui du terminal focalisé, comme pour la lecture. Dans un autre worktree ou une autre branche, la
marque n'apparaît qu'une fois commitée et arrivée là.

**La marque et `/bugfix`.** Aujourd'hui, une marque non commitée arrêterait chaque correction lancée. `/bugfix` change donc
(décidé en relecture) : il accepte un arbre où seul le reste à faire est modifié, et rien que par des marques ; elles
partent avec sa branche. Cinq limites restent :

- si le fichier diffère entre la branche courante et `origin/main` (changé d'un côté ou de l'autre), git refuse la nouvelle
  branche : l'agent le dit et s'arrête ;
- pour tout autre changement de ce fichier, dont un point soldé et pas encore commité, il le liste et demande s'il part
  avec la branche ; un refus l'arrête ;
- les marques en attente de plusieurs tâches partent toutes dans la première branche créée depuis ce dossier ; plusieurs
  bugs corrigés en parallèle les laissent dans le dépôt principal ;
- une marque commitée sur une branche ne se voit plus sur `main` avant la fusion : rien n'y prévient d'un second lancement
  pendant la PR (accepté en relecture, pour garder une marque partagée et versionnée) ;
- tant qu'une marque n'est pas commitée, Reprendre une PR propose son worktree au lieu d'extraire la branche ici.

### Quand la marque se pose

**Seule**, quand Lancer réussit. Lancer ne change pas : l'onglet s'ouvre, la marque s'écrit, le dialogue se ferme. Échec
du lancement : pas de marque. Une tâche déjà lancée se relance sans confirmation, sa ligne prévient déjà.

**À la main** (décidé en relecture), par un bouton du panneau de description : « Marquer lancée » sur une tâche sans
marque, « Effacer la marque » sur une tâche lancée. Il sert à une tâche commencée dans un terminal, ou abandonnée. Le
dialogue reste ouvert, la liste montre le nouvel état et la même tâche reste sélectionnée.

Échec d'écriture : toast « Marque non écrite » avec la raison. Après un Lancer réussi, le dialogue se ferme quand même,
puisque l'agent travaille. Après le bouton, il reste ouvert et la liste ne change pas.

| Raison | Texte du toast |
|---|---|
| terminal sur une autre machine | « Le terminal est sur une autre machine : Start work n'écrit que sur celle-ci. » |
| tâche introuvable à la relecture | « La tâche a changé dans le fichier. » (voir `2026-12-23-taches-rafraichies-design.md`) |
| fichier illisible, ou modifié pendant l'écriture | l'erreur reçue |

### La liste

```
FEATURES 2
  1     Duels en concours Campagne          lancée le 23/12
  4     Recette navigateur
```

La date est à droite du titre, sur les tâches lancées seulement : JJ/MM, et JJ/MM/AAAA si l'année n'est pas l'année en
cours (décidé en relecture). Filtre, ordre et nombres ne changent pas.

### Solder une tâche

Le panneau de description porte aussi un bouton « Solder ». Les deux boutons sont fixes au-dessus du texte, qui défile
seul. « Solder » agit sur la tâche sélectionnée, par un agent sur `/todo done` (décidé en relecture), qui suit la
convention de chaque fichier :

1. il ouvre un onglet Herdr nommé « Solder » suivi du titre coupé à 30 caractères, comme pour Lancer, dans le dossier du
   terminal focalisé ;
2. il y démarre `claude` avec `/todo done`, le numéro ou à défaut le titre, puis où trouver le point ;
3. il ferme le dialogue.

| Tâche | Prompt |
|---|---|
| point 2 de Features | `/todo done 2 (docs/reste-a-faire.md, section Features) : Écrire dans le reste à faire depuis l'onglet Tâches` |
| puce sans numéro, avec ou sans issue citée | `/todo done « Titre » (docs/reste-a-faire.md, section Corrections)` |

- Le titre suit le numéro pour que l'agent vérifie qu'il solde le bon point.
- Un seul bouton pour une tâche livrée ou écartée (décidé en relecture) : la raison se précise à l'agent si besoin.
- Pas de confirmation : la skill laisse le fichier sans commit, le changement se relit avec `git diff`. Si le fichier avait déjà
  des modifications, marques comprises, le point se remet à la main.
- Solder ne pose pas de marque et ne ferme pas l'issue que la tâche cite.
- Rouvert avant la fin de l'agent, Start work liste encore la tâche.
- Échec : toast « Agent non lancé », dialogue ouvert, comme pour Lancer.
- Solder marche sur une machine distante : c'est l'agent qui écrit.

Pas de raccourci clavier pour ces deux boutons : la demande n'en parle pas.

### Ce que je demande à `claude-config`

Par `/notify claude-config`, avec le diff proposé :

- `/todo done` accepte un titre pour un point sans numéro (décidé en relecture) ;
- `/bugfix` accepte un arbre où seules des marques du reste à faire sont en attente, et demande pour tout autre changement
  de ce fichier.

P1 ne se livre qu'après le changement de `/bugfix`, P3 après celui de `/todo`. La marque laissée sous un point rayé est sans
effet : Start work ignore ce point.

## Approches

- **Retenue : la marque dans le fichier, solder par `/todo done`.** Choix de l'utilisateur pour la marque. Start work
  n'écrit que cette ligne ; rayer ou retirer un point reste à `/todo`. Prix : `/bugfix` doit changer, et la marque ne
  s'écrit pas sur une machine distante.
- **Écartée en relecture : la marque dans Herdr, sur ce poste.** Ne touchait pas à git et
  restait visible depuis `main` pendant la PR, mais ne se voyait pas ailleurs.
- **Écartée : la marque sur la ligne du titre.** Elle décalerait le `(#n)` lu juste après le titre, ou couperait une phrase.
- **Écartée : Start work solde lui-même.** Il devrait connaître la convention de chaque fichier.

## 2. Portée de chaque règle

| Endroit | Ce qu'il devient |
|---|---|
| `tasks.js` `closeTask`, `parseTasks` | une tâche porte sa date de lancement ; la ligne de marque sort de la description |
| `tasks.js` | fonctions pures de plus : poser ou effacer une marque dans le texte du fichier, composer le prompt de solder, écrire la date de la liste |
| `tasks.js` `taskList`, `taskName`, `remainingWorkFile`, `repoWithoutJira` | inchangées |
| `launch.js` `fetchTasks` | rend aussi le chemin absolu du fichier, nécessaire pour écrire |
| `launch.js` | une fonction de plus : relire, marquer, écrire ; rend une erreur ou les tâches à jour |
| `main.js` `launch` | tâche lancée avec succès : écrit la marque avant de fermer ; accepte aussi solder, sans marque |
| `main.js` `render` | passe au panneau ses deux actions, ignorées si `busy` (`launch` n'a pas de garde, celle de Lancer est dans `start`) |
| `main.js` `start`, `submit`, `rowClick`, `onKey`, `escape`, `dismiss` | inchangées ; leurs gardes `busy` valent aussi pendant une marque ou « Solder » |
| `rows.js` `listRow` | date à droite du titre, pour une tâche lancée seulement ; PR, issues et tickets inchangés |
| `rows.js` `descriptionPanel` | deux boutons fixes ; seul le texte défile (aujourd'hui, tout le panneau) |
| `rows.js` `idWidth`, `header`, `groupedRows` | inchangées |
| `start.js` `taskTask` | code inchangé ; la description qu'il reçoit n'a plus la marque |
| `start.js`, `github.js`, `actions.js` | inchangés, donc leurs copies dans `pr-panel` et `mission-control-jarvis` aussi |
| `fake.js` | `writeTextFile` note aussi le texte attendu et peut échouer ; recopié dans `mods/pr-panel/fake.js` (`copies.test.js`) |
| `README.md`, § Onglet Tâches | la marque, les deux boutons ; « sans jamais l'écrire » et « Le reste à faire n'est pas modifié » deviennent faux |
| `docs/domaine.md` | termes ci-dessus ; « lu seulement » et l'invariant « Start work ne modifie jamais le reste à faire » deviennent « n'y écrit que la marque » ; « Description du besoin » exclut la marque |
| `2026-11-18-onglet-taches-design.md` | renvoi à cette spec partout où elle dit que le fichier n'est jamais écrit ou modifié (Langage, « Lancer le travail », § 3, critères de P2, hors périmètre) |
| `2026-12-23-taches-corrections-design.md` | même renvoi, là où elle dit que le mod n'écrit rien (§ 3) et met l'écriture hors périmètre (§ 6) |
| skills `/todo` et `/bugfix` (dépôt `claude-config`) | modifiées là-bas, voir ci-dessus |
| `/feature`, `/pr switch` | inchangées ; `/feature` n'a pas de garde d'arbre propre, `/pr switch` propose le worktree de la PR quand l'arbre est modifié |
| `docs/reste-a-faire.md` | point 2 rayé |

## 3. Données existantes

Aucun fichier n'a de marque : les tâches déjà lancées n'en ont pas, le bouton permet de la poser. Rien à migrer. Un fichier
déjà modifié sans commit (GECCO aujourd'hui) garde ses modifications, la marque s'y ajoute.

## 4. Critères d'acceptation

**P1 — Voir les tâches lancées**

- Lancer une tâche avec succès : la ligne « (lancée le <date du jour>) » est la dernière du point, indentée comme ses lignes
  de suite, et tout le reste du fichier est identique octet pour octet. Le dialogue se ferme.
- Rouvrir Start work : « lancée le JJ/MM » sur sa ligne, pas sur les autres ; rien de la marque dans la description.
- Mêmes règles pour : un point d'une ligne, un point suivi d'une ligne vide, le dernier point d'un fichier sans retour à la
  ligne final, un point qui finit par une sous-liste ou par un bloc de code, une puce, un point à deux chiffres, un
  fichier en CRLF.
- Relancer un autre jour : la date est remplacée, une seule marque. Le même jour : fichier inchangé.
- Marque d'une année passée : l'année s'affiche.
- Point 1 de Features lancé : le point 1 de Corrections n'est pas marqué. Même description dans les deux sections : seule la
  tâche lancée l'est.
- « (lancée le 2026-12-23) » dans une phrase, dans un bloc de code ou suivie de texte : pas une marque.
- Une tâche marquée qui cite une issue garde son identifiant `#n` ; relancée, son prompt ne contient pas la marque.
- `tab.new` en échec : fichier inchangé, toast et dialogue ouvert comme aujourd'hui.
- Fichier changé ailleurs depuis l'ouverture, tâche intacte : la marque s'ajoute au fichier actuel.
- Tâche réécrite entre-temps, fichier illisible, écriture refusée, terminal sur une autre machine : toast « Marque non
  écrite » avec la raison, fichier inchangé, dialogue fermé puisque l'agent est lancé.
- Lancer une PR, une issue ou un ticket : aucune écriture.
- Filtre, ordre et nombres : identiques avec et sans marque. Lignes PR, Issues et Jira, et tâche non lancée : rendu
  identique à aujourd'hui.
- Recette : lancer une correction et vérifier que `/bugfix` crée sa branche avec la marque.

Tant que P2 et P3 ne sont pas livrées : aucun bouton dans le panneau.

**P2 — Poser ou effacer la marque à la main**

- Tâche sans marque : bouton « Marquer lancée ». Clic : marque écrite, date affichée, dialogue ouvert, même tâche
  sélectionnée, bouton devenu « Effacer la marque ».
- Tâche lancée : « Effacer la marque » retire la ligne et rend le fichier identique à ce qu'il était avant la marque.
- Avec un filtre actif : la liste reste filtrée et la même tâche reste sélectionnée.
- Chaque échec de la table : toast, dialogue ouvert, liste inchangée.
- Pendant l'écriture ou un lancement : les deux boutons, Lancer, Entrée, Échap, `×` et le clic sur une ligne sont ignorés.

**P3 — Solder une tâche**

- « Solder » sur une tâche numérotée, sur une puce sans numéro et sur une puce qui cite une issue : prompts du tableau, sur
  une ligne.
- Succès : onglet « Solder » + titre coupé à 30 caractères, dans le dossier du terminal focalisé ; le dialogue se ferme,
  Start work n'écrit rien.
- `tab.new` en échec : toast « Agent non lancé », dialogue ouvert, liste inchangée.
- Après `↓`, les deux boutons agissent sur la nouvelle tâche sélectionnée.
- Liste vide, en chargement ou en erreur : pas de panneau, donc pas de bouton.
- Un clic sur un bouton du panneau rend le clavier au filtre.
- Description plus longue que le panneau : les boutons restent visibles quand le texte défile.
- Recette : solder un point numéroté et une puce sans numéro, dans un fichier qui raye et dans un fichier qui retire.

## 5. Filet sur l'existant

`tasks.test.js`, `launch.test.js` et `main.test.js` couvrent la lecture des points, `fetchTasks`, le lancement d'une tâche,
son échec et les gardes `busy`. `rows.test.js` compare des arbres d'éléments. À ajouter avant de modifier `rows.js`, s'ils
manquent : l'arbre d'une ligne de tâche, d'issue et de ticket, et celui de `descriptionPanel`.

## 6. Origine

Hors périmètre de `2026-11-18-onglet-taches-design.md`, § 6, repris au point 2 du reste à faire. Ce n'est pas une
régression.

Hors périmètre ici : écrire la marque sur une machine distante, un raccourci clavier pour les deux boutons, lister les
autres sections, relire le fichier pendant que la fenêtre est ouverte (livré depuis : `2026-12-23-taches-rafraichies-design.md`).

## 7. Dette du code touché

| Fonction | Écart | Décision proposée |
|---|---|---|
| `main.js` (189 lignes) | proche du seuil de 200 | corrigé dans cette PR : la logique va dans `tasks.js` et `launch.js`, et le plan sort une fonction de `main.js` pour rester sous 200 |
| `closeTask` (`tasks.js`), `launch` (`main.js`), `listRow` et `descriptionPanel` (`rows.js`) | aucun au-delà des seuils | — |
