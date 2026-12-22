# Recette d'un mod

Sans navigateur : `herdr-app do mod.open --name <mod>`, attendre le chargement avec `timeout 6 tail -f /dev/null`
(le `sleep` au premier plan est bloqué), `herdr-app shot`, puis `herdr-app do overlay.close --id <mod>`.

# Modifier un mod ou un layout

- Avant d'affirmer qu'un changement ne modifie pas le rendu d'un mod, comparer l'arbre d'éléments avant et après avec
  un faux gpui-kit qui note chaque appel (`fake.js` ne garde que les ids, les gestionnaires et les polices) : la
  relecture seule a manqué deux écarts de marge.
- Un raccourci, un bloc de layout ou une prop ajouté ou modifié se décrit dans le README, dans le même commit.
