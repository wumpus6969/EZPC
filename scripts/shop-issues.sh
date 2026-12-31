#!/usr/bin/env bash
# shop-issues.sh <file>   One GitHub issue for each shop with a problem ("<shop><tab><reason>" per line).
# An issue that is already open is not repeated, and it is closed when the shop works again.
# A shop that is turned off was not read, so its issue stays open: nobody knows that the problem is gone.
set -euo pipefail
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
open="$(gh issue list --state open --limit 200 --json number,title --jq '.[] | select(.title | test("^Shop [a-z0-9-]+ needs attention$")) | "\(.number)\t\(.title | split(" ")[1])"')"
while IFS=$'\t' read -r shop reason; do
  [ -n "$shop" ] || continue
  cut -f2 <<< "$open" | grep -qxF "$shop" || gh issue create --title "Shop $shop needs attention" --body "$(printf '%s\n\nRun: %s\n\nIts old prices disappear 24 hours after they were last read. The other shops are not affected.' "$reason" "$run")"
done < "$1"
while IFS=$'\t' read -r number shop; do
  [ -n "$number" ] || continue
  cut -f1 "$1" | grep -qxF "$shop" && continue
  jq -e --arg id "$shop" 'any(.retailers[]; .id == $id and .enabled)' data/retailers.json > /dev/null || continue
  gh issue close "$number" --comment "The shop was read without a problem: $run"
done <<< "$open"
