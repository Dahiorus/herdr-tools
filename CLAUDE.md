# Recette d'un mod

Sans navigateur : `herdr-app do mod.open --name <mod>`, attendre le chargement avec `timeout 6 tail -f /dev/null`
(le `sleep` au premier plan est bloqué), `herdr-app shot`, puis `herdr-app do overlay.close --id <mod>`.
