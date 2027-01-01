#!/usr/bin/env bash
# open-issue.sh "<title>" <log file>   One open issue per title: a repeat adds a comment.
# open-issue.sh --close "<title>"      Closes that issue, if it is open, after a check without a problem. The one of
#                                      the site stays open while a shop has an open issue, also when that shop is turned off.
set -euo pipefail
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
close=; [ "$1" != --close ] || { close=1; shift; }
number="$(gh issue list --state open --limit 200 --json number,title --jq ".[] | select(.title == \"$1\") | .number" | head -1)"
if [ -n "$close" ]; then
  if [ "$1" = "The site needs attention" ]; then
    shops="$(gh issue list --state open --limit 200 --json title --jq '.[] | select(.title | test("^Shop [a-z0-9-]+ needs attention$")) | .title')"
    [ -z "$shops" ] || { echo "Still open: $shops"; exit 0; }
  fi
  [ -z "$number" ] || gh issue close "$number" --comment "The check found no problem: $run"
  exit 0
fi
body="$(printf 'Run: %s\n\n```\n%s\n```\n' "$run" "$(tail -c 5000 "$2" | tr -d '`')")" # The log holds text of shops, which must not end the block.
if [ -n "$number" ]; then gh issue comment "$number" --body "$body"; else gh issue create --title "$1" --body "$body"; fi
