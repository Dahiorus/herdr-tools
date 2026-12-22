#!/usr/bin/env bash
# Mission Control (https://github.com/CiprianSpiridon/herdr-mission-control, MIT) n'est pas versionné ici :
#   patches/mission-control.sh           télécharge la version REV, applique mission-control.patch, installe
#   patches/mission-control.sh check     liste les fichiers installés qui diffèrent de REV + patch
#   patches/mission-control.sh save      régénère le patch depuis les fichiers installés
set -euo pipefail
REV=594284673251bf085d2395b301868147de6e7ca3
cd "$(dirname "$0")/.."
root=$PWD patch=$PWD/patches/mission-control.patch cmd=${1:-install}
case $cmd in install|check|save) ;; *) sed -n '2,5p' "$0" >&2; exit 2;; esac
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# a/ : les fichiers d'origine, rangés comme dans ce dépôt.
git init -q "$tmp/src"
git -C "$tmp/src" fetch -q --depth 1 https://github.com/CiprianSpiridon/herdr-mission-control "$REV"
git -C "$tmp/src" checkout -q FETCH_HEAD
mkdir -p "$tmp/a/mods" "$tmp/a/layouts" "$tmp/b"
for m in jarvis jira github sessions; do
  cp -r "$tmp/src/mission-control-$m/mods/mission-control-$m" "$tmp/a/mods/"
  cp "$tmp/src/LICENSE" "$tmp/a/mods/mission-control-$m/"
done
rm -f "$tmp"/a/mods/*/{gpui-kit.d.ts,jsconfig.json,relay.mjs} # types écrits par Herdr, relais non utilisé
cp -r "$tmp/src/mission-control-jarvis/themes" "$tmp/a/"
cp "$tmp/src/mission-control-jarvis/layouts/mission-control-jarvis.svg" "$tmp/a/layouts/"

if [ "$cmd" = save ]; then
  (cd "$tmp/a" && find . -type f -print0) | (cd "$root" && xargs -0 cp --parents -t "$tmp/b")
  (cd "$tmp" && git diff --no-index --no-prefix --no-color --no-ext-diff a b) > "$tmp/new" || [ $? = 1 ]
  cp "$tmp/new" "$patch"
  echo "patch régénéré : $(grep -c '^diff ' "$patch" || true) fichiers modifiés"
  exit
fi

# b/ : les mêmes, adaptés, avec les règles de Start work dont skills.js a besoin.
cp -r "$tmp/a/." "$tmp/b/"
(cd "$tmp/b" && git apply "$patch")
cp mods/start-work/{start,github,actions}.js "$tmp/b/mods/mission-control-jarvis/"
diff=()
while IFS= read -r f; do cmp -s "$tmp/b/$f" "$f" || diff+=("$f"); done < <(cd "$tmp/b" && find . -type f | sort)
if [ ${#diff[@]} = 0 ]; then echo "Mission Control à jour"; exit; fi
printf '%s\n' "${diff[@]}"
if [ "$cmd" = check ]; then echo "à enregistrer (save) ou à réinstaller" >&2; exit 1; fi

# shortcut: un fichier retiré par l'amont reste installé, à supprimer à la main quand REV change.
old=$(mktemp -d)
for f in "${diff[@]}"; do if [ -e "$f" ]; then cp --parents "$f" "$old"; fi; done
if ! rmdir "$old" 2>/dev/null; then echo "versions actuelles gardées dans $old"; fi # avant de remplacer : le chemin reste connu si la suite échoue
for f in "${diff[@]}"; do mkdir -p "$(dirname "$f")"; cp "$tmp/b/$f" "$f"; done
echo "${#diff[@]} fichiers installés"
