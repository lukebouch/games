#!/usr/bin/env bash
# Deploys the latest main, and writes its commit to .git/deployed. Exits 1 if nothing was deployed, 2 if the new version didn't start.
# With --when-empty, it builds, then waits until no rooms are open before swapping, however long that takes.
# --drain also waits, pausing new rooms after the build.
set -uo pipefail

stop() { why="$*"; echo "Not deployed: $*" >&2; exit 1; }

# What it is doing, for every open page to show as it happens (web/shared/server/deploy.ts), in logs/deploy.json, which the
# server can read. Only once it has the lock, so that a deploy turned away doesn't speak over the one that is running.
# Written whole each time, so the server never reads half of it. Takes the phase, then jq's --arg or --argjson for the rest.
report= phase= commit= subject= started= why=
tell() {
  [ -n "$report" ] || return 0
  phase=$1; shift
  { jq -nc '$ARGS.named' --arg phase "$phase" --arg commit "${commit:0:7}" --arg subject "$subject" \
      --argjson started "$started" --argjson at "$(date +%s%3N)" "$@" >"$report.new" && mv -f "$report.new" "$report"; } 2>/dev/null ||
    echo "Warning: couldn't write $report." >&2
}
drain_id=
drain() {
  docker compose exec -T game wget -T 10 -qO- --header 'Content-Type: text/plain' \
    --post-data="$1 $drain_id" http://127.0.0.1:3000/drain
}
# However it ends, even when stopped.
ended() {
  if [ -n "$drain_id" ]; then
    drain cancel >/dev/null 2>&1 || echo "Couldn't cancel drain. It expires automatically within two minutes." >&2
  fi
  [ -z "$phase" ] || [ "$phase" = live ] || tell failed --arg error "${why:-The deploy stopped partway.}"
}
# The build's own output, passed on, saying which step it is on. How far along it is, is the stage with the most steps.
building() {
  local line said= most=0 past=0
  while IFS= read -r line; do
    printf '%s\n' "$line"
    [[ $line =~ ^#[0-9]+\ \[([^]/]+)\ ([0-9]+)/([0-9]+)\]\ (.+)$ ]] || continue
    [ "${BASH_REMATCH[4]}" = "$said" ] && continue
    said=${BASH_REMATCH[4]}
    # The step it names is under way, so the ones before it are done.
    if [ "${BASH_REMATCH[3]}" -gt "$most" ]; then most=${BASH_REMATCH[3]}; past=0; fi
    [ "${BASH_REMATCH[3]}" = "$most" ] && [ $((BASH_REMATCH[2] - 1)) -gt "$past" ] && past=$((BASH_REMATCH[2] - 1))
    tell building --arg step "${said:0:120}" --argjson done "$past" --argjson of "$most"
  done
}

# A function, so bash has read all of it before the pull can change this file.
main() {
  local root old common when_empty= draining= arg
  for arg in "$@"; do
    case "$arg" in
      --when-empty) when_empty=1 ;;
      --drain) when_empty=1; draining=1 ;;
      *) stop "usage: scripts/deploy.sh [--when-empty] [--drain]" ;;
    esac
  done
  common=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --path-format=absolute --git-common-dir) || stop "can't find the repo."
  root=$(dirname "$common")
  cd "$root" || stop "can't open $root."
  exec 9>"$common/deploy.lock"
  flock -n 9 || stop "another deploy is running."

  [ "$(git branch --show-current)" = main ] || stop "$root is not on main."
  git fetch origin main || stop "git fetch failed."
  commit=$(git rev-parse FETCH_HEAD) subject=$(git log -1 --format=%s FETCH_HEAD) started=$(date +%s%3N)
  mkdir -p logs 2>/dev/null
  report=$root/logs/deploy.json
  trap ended EXIT
  trap 'exit 143' TERM INT HUP
  tell building
  git merge-base --is-ancestor HEAD "$commit" || stop "local main has commits that aren't pushed."

  # Left stashed: putting them back could conflict. This script stays, or it could stash itself.
  local paths=(. ':(exclude)scripts/deploy.sh') dirty
  dirty=$(git status --porcelain -- "${paths[@]}") || stop "git status failed."
  if [ -n "$dirty" ]; then
    git stash push -q -u -m "Before deploy $(date '+%F %T')" -- "${paths[@]}" || stop "couldn't stash the uncommitted changes."
    echo "Stashed uncommitted changes. To get them back: git -C $root stash apply --index $(git rev-parse stash@{0})"
    echo "$dirty"
    [ -z "$(git status --porcelain -- "${paths[@]}")" ] || stop "there are still uncommitted changes after stashing."
  fi
  git merge --ff-only "$commit" || stop "couldn't update main."

  # Kept under a tag, so there is something to go back to.
  old=$(docker compose ps -q game) || stop "can't reach Docker."
  if [ -n "$old" ]; then
    docker tag "$(docker inspect -f '{{.Image}}' "$old")" games-game:previous || stop "couldn't keep the old image."
    local from
    from=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$old")
    [ "$from" = "$root" ] || echo "Warning: the live version came from $from. Anything in it that isn't on main goes offline." >&2
  fi

  # The server writes its logs here, as the container's node user (uid 1000).
  mkdir -p logs && { [ "$(stat -c %u logs)" = 1000 ] || chmod 0777 logs; } ||
    echo "Warning: logs/ can't be made writable, so the server will log only to Docker." >&2

  # Built while the old server keeps running, so players are only cut off for the swap.
  docker compose --progress plain build game 2>&1 | building || stop "the build failed."
  # Only --drain closes admission between the last count and the swap.
  # A room stays open for a minute after its last player leaves, so they can come back.
  if [ -n "$when_empty" ]; then
    local rooms status said=
    while true; do
      if [ -n "$draining" ]; then
        drain_id="${commit:0:7}-$started"
        status=$(drain renew) || stop "couldn't drain the running server. Does it support --drain?"
        rooms=$(jq -er 'select(.draining == true) | .rooms | select(type == "number" and . >= 0 and . == floor)' <<<"$status") ||
          stop "server didn't confirm draining."
      else
        [ -n "$(docker compose ps -q --status running game)" ] || break
        status=$(docker compose exec -T game wget -qO- http://127.0.0.1:3000/status 2>/dev/null)
        rooms=$(grep -o '"rooms":[0-9]*' <<<"$status" | cut -d: -f2)
      fi
      if [[ $status == *'"forceId":"'${commit:0:7}-$started'"'* ]]; then
        echo "Admin requested an immediate swap."
        break
      fi
      [ "$rooms" = 0 ] && break
      if [ -n "$rooms" ]; then tell waiting --argjson rooms "$rooms"; else tell waiting; fi
      [ "$rooms" = "$said" ] || { echo "Waiting to swap: ${rooms:-?} room(s) open."; said=$rooms; }
      sleep 5
    done
  fi
  tell swapping
  if ! docker compose up -d --no-build --wait --wait-timeout 90 game; then
    docker compose logs --tail 50 game
    why="The new version didn't start."
    [ -n "$old" ] || { echo "The new version didn't start, and there was no previous one." >&2; exit 2; }
    echo "The new version didn't start. Going back to the previous one." >&2
    if docker tag games-game:previous games-game:latest && docker compose up -d --no-build --wait --wait-timeout 90 game; then
      echo "The previous version is back." >&2
    else
      echo "The previous version didn't start either: THE SERVER IS DOWN." >&2
    fi
    exit 2
  fi

  # For anything that needs to know what's live, such as an automatic deploy.
  # The commit it built, not HEAD, which a pull can move while this runs.
  echo "$commit" >"$common/deployed"
  tell live
  echo "Live: $(git log -1 --format='%h %s' "$commit")"
  curl -fsS -o /dev/null --retry 3 --retry-all-errors --max-time 10 https://games.lukebouch.com/ ||
    echo "Warning: the container is healthy, but https://games.lukebouch.com isn't answering." >&2
  exit 0
}
main "$@"
