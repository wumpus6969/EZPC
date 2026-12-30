#!/usr/bin/env bash
# open-issue.sh "<title>" <log file>   One open issue per title: a repeat adds a comment.
set -euo pipefail
body="$(printf 'Run: %s/%s/actions/runs/%s\n\n```\n%s\n```\n' "$GITHUB_SERVER_URL" "$GITHUB_REPOSITORY" "$GITHUB_RUN_ID" "$(tail -c 5000 "$2")")"
number="$(gh issue list --state open --limit 200 --json number,title --jq ".[] | select(.title == \"$1\") | .number" | head -1)"
if [ -n "$number" ]; then gh issue comment "$number" --body "$body"; else gh issue create --title "$1" --body "$body"; fi
