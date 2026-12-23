# Recette d'un mod

Sans navigateur : `herdr-app do mod.open --name <mod>`, attendre le chargement avec `timeout 6 tail -f /dev/null`
(le `sleep` au premier plan est bloqué), `herdr-app shot`, puis relancer le même `mod.open` (bascule : le second appel
ferme ; `overlay.close`, avec ou sans `--id`, peut répondre ok sans rien fermer) et vérifier par `herdr-app status`.

- `mod.open` prend le terminal focalisé, parfois celui où l'utilisateur écrit : `herdr-app do space.select --id <id>`
  d'abord, puis vérifier le dépôt sur la capture (le dossier donné par `herdr-app ls` peut être faux).
- Le WARN « stranded script tasks (… cx.timer.after) » de `herdr-app check` vient de la minuterie de focus de 600 ms
  lancée dans `init` (`mods/start-work/main.js`) : ce n'est pas une régression.

# Modifier un mod ou un layout

- Avant d'affirmer qu'un changement ne modifie pas le rendu d'un mod, comparer l'arbre d'éléments avant et après avec
  un faux gpui-kit qui note chaque appel (`fake.js` ne garde que les ids, les gestionnaires et les polices) : la
  relecture seule a manqué deux écarts de marge.
- Un raccourci, un bloc de layout ou une prop ajouté ou modifié se décrit dans le README, dans le même commit.
- Un test qui doit prouver un redessin passe un faux `cx.notify` qui note l'état à chaque appel : lire l'état de la
  vue après coup, ou constater un appel à `exec`, ne prouve pas que l'écran est redessiné.
- Un nouveau type d'élément dans une liste, ou une colonne vide retirée d'une ligne : relire toutes les largeurs fixes
  de la ligne pour ce type, pas seulement la colonne citée par la spec.
