# Reste à faire

Mis à jour le 2026-12-23.

## Features

1. ~~**Deux catégories dans l'onglet Tâches de `start-work` : Features et Corrections**~~ : livré par la branche feat/taches-corrections.
2. ~~**Écrire dans le reste à faire depuis l'onglet Tâches**~~ : livré par la branche feat/taches-lancees.
3. ~~**Marquer une tâche sur une machine distante**~~ : marqué fait le 2026-12-23.
4. ~~**Raccourci clavier pour « Marquer lancée » et « Solder »**~~ : marqué fait le 2026-12-23.
5. ~~**Relire le reste à faire pendant que Start work est ouvert**~~ : livré par la branche feat/taches-rafraichies.
6. **Lister les autres sections du reste à faire** : seules Features et Corrections donnent des tâches. Origine : hors périmètre de la spec 2026-12-23-taches-lancees-design.md. Pertinence : rare, gêne, correctif lourd — un point d'une autre section n'apparaît pas dans l'onglet.
7. ~~**Rafraîchir les PR, les issues et les tickets pendant que Start work est ouvert**~~ : livré par la branche feat/pr-issues-tickets-rafraichis.
8. ~~**Passer de Jira à Tâches, ou l'inverse, pendant que Start work est ouvert**~~ : marqué fait le 2026-12-23.

## Corrections

1. **Ticket pris par un collègue depuis l'ouverture** (#29) : au lancement, Start work vérifie seulement si le ticket est à moi ; le nom de l'attributaire vient de la liste affichée. Un ticket libre à l'ouverture puis pris par un autre peut m'être réattribué sans confirmation. Origine : défaut ancien, hors périmètre de la spec 2026-12-23-pr-issues-tickets-rafraichis-design.md. Pertinence : rare, cassé, correctif petit — ticket pris par un autre depuis le dernier rafraîchissement (2 minutes en général ; plus si Jira ne répond pas, ou au retour d'une fenêtre de Herdr cachée, jusqu'au tour suivant).
