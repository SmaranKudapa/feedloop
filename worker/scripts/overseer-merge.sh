#!/usr/bin/env bash
# The `merge` job of worker.yml: acts on verdict.json from overseer-guard.ts.   usage: overseer-merge.sh <verdict.json>
# Labels and the comment's first line are what the worker reads (worker/src/overseers/paths.ts).
set -euo pipefail
v="$1"
[ -s "$v" ] || { echo "no verdict, nothing to merge"; exit 0; }
branch=$(jq -r .branch "$v"); sha=$(jq -r .sha "$v"); verdict=$(jq -r .verdict "$v")
[[ "$branch" =~ ^overseer/[0-9a-f]{8}-[0-9]+$ && "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo "bad verdict"; exit 1; }
pr=$(gh api "repos/$GH_REPO/pulls?state=open&base=main&head=${GH_REPO%%/*}:$branch" --jq '.[0] // empty')
[ -n "$pr" ] || { echo "no open pull request for $branch"; exit 0; }
n=$(jq -r .number <<< "$pr")
[ "$(jq -r .head.sha <<< "$pr")" = "$sha" ] || { echo "#$n changed after it was checked: not merging"; exit 0; }
say() { { echo '<!-- merge-overseer -->'; cat; } | jq -Rs '{body: .}' | gh api "repos/$GH_REPO/issues/$n/comments" --input - > /dev/null; }

if [ "$verdict" = merge ]; then
  jq --arg t "$(jq -r .title <<< "$pr") (#$n)" --arg n "$n" --argjson pr "$pr" -n '{merge_method: "squash", sha: $pr.head.sha, commit_title: $t, commit_message: (($pr.body // "" | split("\n---")[0]) + "\n\nOverseer-Merge: #" + $n)}' \
    | gh api -X PUT "repos/$GH_REPO/pulls/$n/merge" --input - --jq .sha
  jq -r '"Merged by the Merge overseer. " + .reason + "\n\n**Checked:** " + (.checked | join("; ")) + ".\n\nIt is watched for two days and taken out again if it breaks something."' "$v" | say || true
  gh api -X DELETE "repos/$GH_REPO/git/refs/heads/$branch" || true
elif [ "$verdict" = refuse ]; then
  jq -r .reason "$v" | say
  gh api "repos/$GH_REPO/issues/$n/labels" -f 'labels[]=overseer-refused' > /dev/null
  gh api -X PATCH "repos/$GH_REPO/pulls/$n" -f state=closed > /dev/null
  echo "refused #$n"
fi
