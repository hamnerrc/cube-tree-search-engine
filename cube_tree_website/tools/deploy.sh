#!/bin/bash
# Puts the committed site on the live address:  bash cube_tree_website/tools/deploy.sh "What changed"
# Only cube_tree_website/ goes to main (Pages serves it); the rest of the branch stays here. The version of every
# script and stylesheet (?v=) becomes this commit's, so that no browser or offline cache keeps an old one.
# DRY=1: everything but the push.
set -e
cd "$(git rev-parse --show-toplevel)"
SITE=cube_tree_website; LIVE=https://hamnerrc.github.io/cube-tree-search-engine
[ -n "$1" ] || { echo "say what changed"; exit 1; }
[ -z "$(git status --porcelain -- $SITE)" ] || { echo "commit $SITE first"; git status --short -- $SITE; exit 1; }
git fetch -q origin main
git merge-base --is-ancestor origin/main HEAD || { echo "main has commits this branch does not: merge origin/main first"; exit 1; }
V=$(( $(git log -1 --format=%ct) / 60 )); T=$(mktemp -d); trap 'git worktree remove --force "$T/w" 2>/dev/null; rm -rf "$T"' EXIT
git worktree add -q --detach "$T/w" origin/main
( cd "$T/w"
  git rm -rq --cached $SITE; rm -rf $SITE
  git -C "$OLDPWD" archive HEAD $SITE | tar x
  rm -f $SITE/data/algs/dev.json   # the developer's own figures
  grep -lE '\.(js|css|json|wasm|bin)\?v=[0-9]+' $SITE/*.html $SITE/js/*.js | while read -r f; do perl -pi -e "s/(\.(?:js|css|json|wasm|bin)\?v=)\d+/\${1}$V/g" "$f"; done
  for f in $SITE/*.html; do grep -oE '(src|href)="[^":]+\.(js|css)\?v=[0-9]+"' "$f" | sed -E 's/.*="([^?]+)\?.*/\1/' | while read -r x; do [ -f "$SITE/$x" ] || { echo "missing: $x"; exit 1; }; done; done
  node $SITE/tools/release.js $SITE   # what the version consists of, for sw.js
  git add -A $SITE
  git diff --cached --quiet && { echo "nothing new"; exit 0; }
  git commit -q -m "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
  git show --stat --format='%h %s' HEAD | tail -1
  git diff --name-only origin/main HEAD | grep -v "^$SITE/" && { echo "something outside the site"; exit 1; }
  [ -n "$DRY" ] || git push -q origin HEAD:main )
[ -n "$DRY" ] && { echo "dry run, version $V"; exit 0; }
git fetch -q origin main
# the branch counts what is live as merged, and keeps its own files
git merge -q -s ours --no-edit origin/main
echo "pushed, version $V; waiting for the live site"
for i in $(seq 40); do curl -s "$LIVE/solver.html?t=$RANDOM" | grep -q "?v=$V" && { echo "live after about $((i * 6)) s"; exit 0; }; sleep 6; done
echo "not live yet: see the Actions page"; exit 1
