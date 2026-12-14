#!/bin/sh
# Runs the repo's per-map tests on a level that is not in the repo's lists (it stands in Pirate Cove's place; see hook.mjs).
#   sh /tmp/gold-rush-gulch/tools/tests.sh [level.json] [test files...]
# With no test files: the quick per-map ones. Add games/paintball/robot.test.ts and flags.test.ts for the robots (minutes).
# Read only the lines that name the level (or "Pirate Cove", whose place it takes): the other maps are the repo's own.
REPO=${REPO:-/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64}
LEVEL=${1:-/tmp/gold-rush-gulch/skeleton.json}; [ $# -gt 0 ] && shift
[ $# -eq 0 ] && set -- games/paintball/base.test.ts games/paintball/behind.test.ts games/paintball/spawns.test.ts games/paintball/night.test.ts games/paintball/ring.test.ts games/paintball/tunnels.test.ts
cd "$REPO" && LEVEL="$LEVEL" node --import /tmp/gold-rush-gulch/tools/hook.mjs --test "$@"
