#!/usr/bin/env bash
# Stops a release that isn't the current tip of main, or that CI hasn't passed. Needs GH_TOKEN.
set -euo pipefail

if [ "$GITHUB_REF" != "refs/heads/main" ]; then
	echo "::error::Production is only deployed from main, not $GITHUB_REF."
	exit 1
fi

tip=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
if [ "$tip" != "$GITHUB_SHA" ]; then
	echo "::error::main is now at $tip, and this run is for $GITHUB_SHA. Start a new run."
	exit 1
fi

passed=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?head_sha=$GITHUB_SHA&branch=main&event=push&status=success" --jq .total_count)
if [ "$passed" -lt 1 ]; then
	echo "::error::CI hasn't passed on $GITHUB_SHA. Wait for it to finish, then start a new run."
	exit 1
fi
echo "$GITHUB_SHA is the tip of main, and CI passed on it."
