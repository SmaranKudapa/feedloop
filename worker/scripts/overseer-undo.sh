#!/usr/bin/env bash
# The `undo` job of worker.yml: takes one of the overseers' merges out of main again.
#   overseer-undo.sh <sha>   the worker found that this merge broke something
#   overseer-undo.sh ""      the run crashed: take the newest overseer merge back, unless a run already worked with it
set -euo pipefail
sha="${1:-}"
overseers() { git log -1 --format=%H --grep='^Overseer-Merge: #[0-9]' "$@"; }
if [ -z "$sha" ]; then
  sha=$(overseers --since='3 days ago' "${GITHUB_SHA:-HEAD}")
  [ -n "$sha" ] || { echo "no overseer merge in this run: the crash has another cause"; exit 0; }
  [ -z "$(git log -1 --format=%H --grep="This reverts commit $sha")" ] || { echo "$sha is already undone: the crash has another cause"; exit 0; }
  for ok in $(gh api "repos/$GH_REPO/actions/workflows/worker.yml/runs?status=success&branch=main&per_page=30" --jq '.workflow_runs[].head_sha'); do
    if git merge-base --is-ancestor "$sha" "$ok" 2> /dev/null; then echo "a run already worked with $sha: the crash has another cause"; exit 0; fi
  done
  why="The first run after it crashed."
else
  [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "bad commit"; exit 1; }
  [ "$(overseers "$sha")" = "$sha" ] || echo "note: $sha was merged by the owner"
  why="Something broke after it."
fi
n=$(git log -1 --format=%s "$sha" | sed -nE 's/.*\(#([0-9]+)\)$/\1/p')
[ -n "$n" ] || { echo "$sha has no pull request number"; exit 1; }
say() { { echo '<!-- merge-overseer -->'; echo "$1"; } | jq -Rs '{body: .}' | gh api "repos/$GH_REPO/issues/$n/comments" --input - > /dev/null; }
label() { gh api "repos/$GH_REPO/issues/$n/labels" -f "labels[]=$1" > /dev/null; }
failed() { git revert --abort 2> /dev/null || true; label overseer-undo-failed; echo "can't undo #$n: $1"; exit 0; }

if [ -z "$(git log -1 --format=%H --grep="This reverts commit $sha")" ]; then
  git config user.name "Feedloop overseer"; git config user.email "overseer@users.noreply.github.com"
  title=$(git log -1 --format=%s "$sha" | sed -E 's/ \(#[0-9]+\)$//')
  git revert --no-commit "$sha" || failed "newer changes build on it"
  git commit -q -m "Undone: $title" -m "$why" -m "This reverts commit $sha."
  (cd worker && npm ci --ignore-scripts > /dev/null && npx tsc --noEmit) || failed "the code doesn't fit together without it"
  for i in 1 2 3 4; do
    git push -q origin HEAD:main && break
    [ "$i" = 4 ] && failed "main keeps moving"
    git pull -q --rebase origin main; sleep $((i * 2))
  done
fi
say "$why Taken out of main again."
label overseer-undone
echo "undone: #$n"
