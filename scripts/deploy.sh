#!/usr/bin/env bash
# Deploys the latest main, and writes its commit to .git/deployed. Exits 1 if nothing was deployed, 2 if the new version didn't start.
# It builds, then compares the build with what is live. New files for browsers alone go live at once, while the server and
# its games carry on. Anything else, or anything it can't be sure of, replaces the server, with its page.
# With --when-empty, it waits until no rooms are open before replacing the server, however long that takes.
# --drain also waits, pausing new rooms after the build. Neither holds up new files for browsers.
# With .env.edge beside compose.yaml, the page also goes on Cloudflare, just before the server shows it (docs/cloudflare.md).
# --full replaces the server whatever changed. --rollback page or --rollback server goes back to the one before. --status only looks.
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
  # Stopped before it was known to work.
  [ -z "$undo" ] || put_back
  [ -z "$edge_undo" ] || edge_back
  [ -z "$candidate" ] || docker rm "$candidate" >/dev/null 2>&1
  # The image isn't live, so nothing that starts the server again by hand may pick it up.
  [ -z "$unused" ] || docker tag "$unused" "$image" 2>/dev/null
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

# Releases: each version of the page, in releases/<build>-<server>, named after its files and the server they were made with.
# releases/live/<server> says which one that server shows (web/shared/server/site.ts).
root= common= releases= image= candidate= unused= undo= undo_was= now= previous= kept=
edge_key= edge_version= edge_undo=
ID='^[a-f0-9]{12}$'
# One value of some JSON, or nothing.
field() { jq -r --arg k "$2" '.[$k] // empty | tostring' <<<"$1" 2>/dev/null; }
status_of() { docker compose exec -T game wget -T 10 -qO- http://127.0.0.1:3000/status 2>/dev/null; }
# What a container says it was built as.
release_in() { docker cp "$1:/app/dist/release.json" - 2>/dev/null | tar -xOf - 2>/dev/null; }
# Keeps the page a container was built with, from which commit it was. Older ones stay, so that pages already open can still load their parts.
keep_page() {
  local tmp id= f twin last made build server
  made=$(release_in "$1"); build=$(field "$made" build); server=$(field "$made" server)
  if [[ $build =~ $ID && $server =~ $ID ]]; then
    id=$build-$server
    [ -f "$releases/$id/release.json" ] && return 0
  fi
  tmp=$(mktemp -d "$releases/.new.XXXXXX") && docker cp "$1:/app/dist/." "$tmp" >/dev/null || { rm -rf "$tmp"; return 1; }
  if [ -z "$id" ]; then
    # From before there were releases: only its parts are of use.
    id=old-$(tr -dc 'a-f0-9' <"$tmp/build.txt" 2>/dev/null)
    [ -d "$releases/$id" ] && { rm -rf "$tmp"; return 0; }
  fi
  # Most files are the same from one to the next, so they are only on the disk once.
  last=$(ls -td "$releases"/*-*/ 2>/dev/null | head -1)
  if [ -n "$last" ]; then
    for f in "$tmp"/assets/*; do
      twin=$last/assets/${f##*/}
      if [ -f "$twin" ] && cmp -s "$twin" "$f"; then ln -f "$twin" "$f"; fi
    done
  fi
  # Whatever this user's umask, the container's node user reads them.
  [ -z "${2:-}" ] || echo "$2" >"$tmp/commit"
  chmod -R u+w,a+rX "$tmp" && touch "$tmp" && mv "$tmp" "$releases/$id"
}
# Has a server show a page from now on, given both by name, and the page it shows now if that is known. Replaced whole, so the server never reads half of it.
point() {
  local file=$releases/live/$1 was
  was=${3:-$(field "$(cat "$file" 2>/dev/null)" release)}
  [ "$was" != "$2" ] || was=$(field "$(cat "$file" 2>/dev/null)" previous)
  undo=$1 undo_was=$(cat "$file" 2>/dev/null)
  mkdir -p "$releases/live" && jq -nc '$ARGS.named' --arg release "$2" --arg previous "$was" >"$releases/live/.new" &&
    chmod a+r "$releases/live/.new" && mv -f "$releases/live/.new" "$file" || return 1
  # How long ago each was last live, for tidy.
  touch "$releases/$2" 2>/dev/null; [ -z "$was" ] || touch "$releases/$was" 2>/dev/null
  return 0
}
put_back() {
  if [ -n "$undo_was" ]; then
    printf '%s\n' "$undo_was" >"$releases/live/.new" && chmod a+r "$releases/live/.new" && mv -f "$releases/live/.new" "$releases/live/$undo"
  else rm -f "$releases/live/$undo"; fi
  undo=
}
# Waits for the server to say it shows this build, and to send it.
showing() {
  local n
  for n in {1..20}; do
    [ "$(field "$(status_of)" build)" = "$1" ] &&
      docker compose exec -T game wget -T 10 -qO- http://127.0.0.1:3000/ 2>/dev/null | grep -qF "content=\"$1\"" && return 0
    sleep 1
  done
  return 1
}
# Cloudflare's copy of the page, which visitors get when the Worker's route is on (web/edge). It always goes before the server's: a page
# that is ahead of the server only has to wait for it, but one told of a newer build that isn't there yet would reload in vain.
# .git/deployed-edge says what it shows: the build and the Worker's own code, then Cloudflare's id for that version.
PUBLIC=https://games.lukebouch.com/
edge_on() { [ -f "$root/.env.edge" ]; }
in_edge() { local page=$1; shift; docker run --rm --env-file "$root/.env.edge" ${page:+-v "$releases/$page:/page:ro"} games-edge "$@"; }
edge_shown() { cat "$common/deployed-edge" 2>/dev/null; }
# Uploads a page, given its release, without showing it, so that there is little left to wait for later.
edge_upload() {
  local code
  edge_version=
  edge_on || return 0
  [ -f "$releases/$1/release.json" ] || { echo "releases/$1 is gone." >&2; return 1; }
  code=$(git rev-parse HEAD:web/edge) && docker build -q -t games-edge web/edge >/dev/null || return 1
  edge_key="${1%%-*} $code"
  [ -n "$full" ] || [ "$(edge_shown | cut -d' ' -f1,2)" != "$edge_key" ] || return 0
  edge_version=$(in_edge "$1" upload /page | tail -1)
  [[ $edge_version =~ ^[a-f0-9-]{36}$ ]] || { edge_version=; return 1; }
}
# Shows what was uploaded, and waits for visitors to get it.
edge_show() {
  local n got
  [ -n "$edge_version" ] || return 0
  edge_undo=$(edge_shown) edge_undo=${edge_undo:-none}
  in_edge "" activate "$edge_version" || return 1
  for n in {1..60}; do
    got=$(curl -fsS -i --max-time 10 "$PUBLIC" 2>/dev/null)
    if [ -n "$got" ] && ! grep -qi '^x-bonus-room-served: edge' <<<"$got"; then
      echo "Cloudflare has the page, but visitors still get the server's: the Worker's route isn't on."
      break
    fi
    grep -qF "content=\"${edge_key%% *}\"" <<<"$got" && break
    [ "$n" -lt 60 ] || return 1
    sleep 1
  done
  echo "$edge_key $edge_version" >"$common/deployed-edge"
}
# The server didn't follow, so Cloudflare goes back to what it showed.
edge_back() {
  local was=$edge_undo
  edge_undo=
  if [ "$was" != none ] && in_edge "" activate "${was##* }" >&2; then
    echo "$was" >"$common/deployed-edge"
    echo "Cloudflare shows the previous page again." >&2
  else
    # Nobody knows what it shows, so the next deploy puts its page there whatever it is. The way back stays.
    if [ "$was" != none ]; then echo "unknown unknown ${was##* }" >"$common/deployed-edge"; fi
    echo "Warning: couldn't put Cloudflare's page back. If visitors come through the Worker, take its route off (docs/cloudflare.md)." >&2
  fi
}

# Makes a page live on the running server, disturbing nobody. Takes the server's name, the page's build, and the build shown now.
show_page() {
  point "$1" "$2-$1" "$3-$1" || stop "couldn't write releases/live/$1."
  if ! showing "$2"; then
    why="The server didn't take the new page."
    echo "$why Going back to the previous one." >&2
    put_back
    [ -z "$3" ] || showing "$3" || echo "Warning: the server doesn't say it shows the previous one." >&2
    exit 2
  fi
  undo=
}
# Replaces the server with the image tagged as the latest. Given its name and build, it shows that page. Goes back if it doesn't start.
swap() {
  local before=${image%%:*}:before
  [ -z "$old" ] || [ -n "$kept" ] || [ -n "$full" ] || stop "the running server's image is gone, so there would be no going back. To replace it anyway: --full"
  [ -z "${1:-}" ] || point "$1" "$2-$1" || stop "couldn't write releases/live/$1."
  # So there is something to go back to. Not if it is the same one again.
  docker tag "$previous" "$before" 2>/dev/null || before=
  if [ -n "$kept" ] && [ "$old_image" != "$(docker image inspect -f '{{.Id}}' "$image")" ]; then
    docker tag "$now" "$previous" || stop "couldn't keep the old image."
    replaced=1
  fi
  tell swapping
  unused=
  if ! docker compose up -d --no-build ${full:+--force-recreate} --wait --wait-timeout 90 game; then
    docker compose logs --tail 50 game
    why="The new version didn't start."
    [ -z "$undo" ] || put_back
    [ -z "$before" ] || { docker tag "$before" "$previous"; docker rmi "$before" >/dev/null; }
    [ -n "$old" ] || { echo "The new version didn't start, and there was no previous one." >&2; exit 2; }
    echo "The new version didn't start. Going back to the previous one." >&2
    if docker tag "$now" "$image" && docker compose up -d --no-build --wait --wait-timeout 90 game; then
      echo "The previous version is back." >&2
    else
      echo "The previous version didn't start either: THE SERVER IS DOWN." >&2
    fi
    exit 2
  fi
  undo=
  docker tag "$image" "$now"
  [ -z "$before" ] || docker rmi "$before" >/dev/null
  [ -z "${1:-}" ] || showing "$2" || echo "Warning: the new server is healthy, but doesn't say it shows its new page." >&2
}
# Forgets pages that haven't been live for two weeks, unless they are, or are the way back.
tidy() {
  local d keep server
  server=$(docker create "$previous" 2>/dev/null) && { keep=$(field "$(release_in "$server")" server); docker rm "$server" >/dev/null; }
  while IFS= read -r d; do
    [ "${d##*/}" = "$1" ] || [ "${d##*/}" = "$keep" ] || rm -f "$d"
  done < <(find "$releases/live" -type f -mtime +14)
  keep=" $(cat "$releases"/live/* 2>/dev/null | jq -r '.release, .previous' | tr '\n' ' ')"
  while IFS= read -r d; do
    [[ $keep == *" ${d##*/} "* ]] || { mv "$d" "$releases/.new.gone" && rm -rf "$releases/.new.gone"; }
  done < <(find "$releases" -mindepth 1 -maxdepth 1 -type d -name '*-*' -mtime +14)
}
# The page's commit and the server's, for whoever asks. .git/deployed is the last one deployed, whatever it changed.
record() {
  case "$1" in both|page) echo "$2" >"$common/deployed-page" ;; esac
  case "$1" in both|server) echo "$2" >"$common/deployed-server" ;; esac
}
look() {
  local status server file
  status=$(status_of) || { echo "The server isn't answering."; exit 1; }
  server=$(field "$status" server); file=$(cat "$releases/live/$server" 2>/dev/null)
  echo "Deployed: $(cat "$common/deployed" 2>/dev/null || echo unknown)"
  echo "Page:     ${server:+$(field "$status" build) }from $(cat "$common/deployed-page" 2>/dev/null || cat "$common/deployed" 2>/dev/null || echo unknown), before it $(field "$file" previous)"
  echo "Server:   ${server:-from before releases} from $(cat "$common/deployed-server" 2>/dev/null || cat "$common/deployed" 2>/dev/null || echo unknown)"
  if edge_on; then echo "Edge:     $(edge_shown | cut -d' ' -f1 | grep . || echo nothing yet)"; fi
  echo "Open:     $(field "$status" rooms) room(s), $(field "$status" players) player(s)"
}

# Waits until nobody would be cut off, or an admin says not to. Only --drain closes admission between the last count and the swap.
# A room stays open for a minute after its last player leaves, so they can come back.
wait_empty() {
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
}

# What replacing the build with the live version takes, in `what`: nothing, page, server or both. Only what is running counts, never what
# was written down about it. Whatever it can't be sure of takes both, and `because` says why.
compare() {
  local config from
  what=both because=
  [ -z "$full" ] || { because="asked to"; return; }
  [ -n "$old" ] || { because="nothing is running"; return; }
  [[ $new_build =~ $ID && $new_server =~ $ID ]] || { because="the build doesn't say what it is"; return; }
  [[ $live_build =~ $ID && $live_server =~ $ID ]] || { because="the live version doesn't say what it is"; return; }
  from=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$old")
  [ "$from" = "$root" ] || { because="the live version came from $from"; return; }
  # Settings in compose.yaml or .env only reach a container as it is made.
  config=$(docker compose config --hash game | awk '{print $2}')
  [ -n "$config" ] || { because="the container's settings can't be read"; return; }
  if [ "$new_protocol" != "$live_protocol" ]; then because="pages and servers from before can't play together with it"; return; fi
  if [ "$config" != "$(docker inspect -f '{{index .Config.Labels "com.docker.compose.config-hash"}}' "$old")" ]; then
    because="the container's settings changed"
    [ "$new_build" != "$live_build" ] || what=server
  elif [ "$new_server" = "$live_server" ]; then
    if [ "$new_build" = "$live_build" ]; then what=nothing; else what=page; fi
  elif [ "$new_build" = "$live_build" ]; then what=server; fi
}

# Back to the page or the server before. main and .git/deployed stay as they are, so nothing puts the bad one back until there is a new commit.
go_back() {
  local id to was
  started=$(date +%s%3N) report=$root/logs/deploy.json
  [ -n "$old" ] || stop "nothing is running."
  if [ "$1" = page ]; then
    was=$(cat "$releases/live/$live_server" 2>/dev/null)
    [[ $live_server =~ $ID && -n $was ]] || stop "this server has only shown one page. To go back to the server before, with its page: --rollback server"
    id=$(field "$was" previous)
    [ -n "$id" ] || stop "this server has only shown one page. To go back to the server before, with its page: --rollback server"
    [ -f "$releases/$id/index.html" ] || stop "the page before is gone."
    commit=$(cat "$releases/$id/commit" 2>/dev/null) subject="Back to the page before"
    edge_upload "$id" && edge_show || stop "couldn't put the page on Cloudflare."
    show_page "$live_server" "${id%%-*}" "$live_build"
    edge_undo=
    record page "${commit:-unknown}"
  else
    to=$(docker image inspect -f '{{.Id}}' "$previous" 2>/dev/null) || stop "there is no server to go back to."
    [ "$to" != "$old_image" ] || stop "the server before is the one that is running."
    commit=$(cat "$common/deployed-server-previous" 2>/dev/null || echo 0000000) subject="Back to the server before"
    # It shows the page that was last live with it, or else its own.
    if edge_on; then
      candidate=$(docker create "$previous") || stop "can't look at the server before."
      was=$(release_in "$candidate"); docker rm "$candidate" >/dev/null; candidate=
      id=$(field "$(cat "$releases/live/$(field "$was" server)" 2>/dev/null)" release)
      edge_upload "${id:-$(field "$was" build)-$(field "$was" server)}" || stop "couldn't put its page on Cloudflare."
    fi
    [ -z "$when_empty" ] || wait_empty
    edge_show || stop "Cloudflare didn't show its page."
    [ -z "$draining" ] || drain renew >/dev/null
    unused=${kept:+$now}
    docker tag "$previous" "$image" || stop "couldn't choose the old image."
    swap
    edge_undo=
    was=$(cat "$common/deployed-server" 2>/dev/null)
    record server "$commit"; echo "$was" >"$common/deployed-server-previous"
    id=$(field "$(cat "$releases/live/$(field "$(status_of)" server)" 2>/dev/null)" release)
    record page "$(cat "$releases/$id/commit" 2>/dev/null || echo "$commit")"
  fi
  tell live
  echo "Went back to the $1 before. main hasn't changed: fix or revert it there, or the next deploy puts it back."
  exit 0
}

# A function, so bash has read all of it before the pull can change this file.
main() {
  local old old_image= when_empty= draining= full= back= only_look= replaced= made status what because
  local new_build new_server new_protocol live_build live_server live_protocol
  while [ $# -gt 0 ]; do
    case "$1" in
      --when-empty) when_empty=1 ;;
      --drain) when_empty=1; draining=1 ;;
      --full) full=1 ;;
      --status) only_look=1 ;;
      --rollback) shift; back=${1:-}; [[ $back = page || $back = server ]] || stop "usage: scripts/deploy.sh --rollback page|server" ;;
      *) stop "usage: scripts/deploy.sh [--when-empty] [--drain] [--full] | --rollback page|server | --status" ;;
    esac
    shift
  done
  common=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --path-format=absolute --git-common-dir) || stop "can't find the repo."
  root=$(dirname "$common") releases=$(dirname "$common")/releases
  cd "$root" || stop "can't open $root."
  [ -z "$only_look" ] || { look; exit 0; }
  exec 9>"$common/deploy.lock"
  flock -n 9 || stop "another deploy is running."
  trap ended EXIT
  trap 'exit 143' TERM INT HUP
  mkdir -p "$releases/live" && [ -w "$releases" ] && [ -w "$releases/live" ] || stop "can't write to $releases. Make it yours: sudo chown -R $(id -un) $releases"
  chmod a+rx "$releases" "$releases/live" 2>/dev/null
  # Left by one that was killed.
  rm -rf "$releases"/.new.* "$releases/live/.new"

  image=$(docker compose config --images game 2>/dev/null) && [ -n "$image" ] || stop "can't read compose.yaml."
  previous=${image%%:*}:previous now=${image%%:*}:running
  running() {
    old=$(docker compose ps -q game) || stop "can't reach Docker."
    [ -z "$old" ] || old_image=$(docker inspect -f '{{.Image}}' "$old") || stop "can't look at the running server."
    # Docker may throw an image away once the next build takes its name, even while it runs. So it gets one of its own first.
    kept=
    [ -z "$old" ] || { docker tag "$old_image" "$now" 2>/dev/null && kept=1; }
    status=$(status_of); live_build=$(field "$status" build) live_server=$(field "$status" server) live_protocol=$(field "$status" protocol)
  }
  if [ -n "$back" ]; then running; go_back "$back"; fi

  [ "$(git branch --show-current)" = main ] || stop "$root is not on main."
  git fetch origin main || stop "git fetch failed."
  commit=$(git rev-parse FETCH_HEAD) subject=$(git log -1 --format=%s FETCH_HEAD) started=$(date +%s%3N)
  mkdir -p logs 2>/dev/null
  report=$root/logs/deploy.json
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

  running
  if [ -n "$old" ]; then
    local from
    from=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$old")
    [ "$from" = "$root" ] || echo "Warning: the live version came from $from. Anything in it that isn't on main goes offline." >&2
  fi

  # The server writes its logs here, as the container's node user (uid 1000).
  mkdir -p logs && { [ "$(stat -c %u logs)" = 1000 ] || chmod 0777 logs; } ||
    echo "Warning: logs/ can't be made writable, so the server will log only to Docker." >&2

  # Built while the old server keeps running, so players are only cut off for the swap.
  unused=${kept:+$now}
  docker compose --progress plain build game 2>&1 | building || stop "the build failed."
  candidate=$(docker create "$image") || stop "can't look at the build."
  made=$(release_in "$candidate"); new_build=$(field "$made" build) new_server=$(field "$made" server) new_protocol=$(field "$made" protocol)
  # Before anything goes live, and without the new one if it can't be named, as when main goes back to before there were releases.
  if [ -n "$old" ]; then keep_page "$old" "$(cat "$common/deployed-server" 2>/dev/null || cat "$common/deployed" 2>/dev/null)" || echo "Warning: couldn't keep the live page's files. Pages already open may need a reload." >&2; fi
  [ -z "$new_server" ] || keep_page "$candidate" "$commit" || stop "couldn't keep the new page's files."
  docker rm "$candidate" >/dev/null; candidate=

  [ -z "$live_build" ] || touch "$releases/$live_build-$live_server" 2>/dev/null # live until now, for tidy
  running # again, as it may have restarted while this was building
  compare
  case "$what" in
    nothing) echo "Nothing that is live changed." ;;
    page) echo "Only the page changed. The server and its games carry on." ;;
    server) echo "Replacing the server${because:+: $because}. The page stays the same." ;;
    both) echo "Replacing the server and the page together${because:+: $because}." ;;
  esac
  if edge_on; then
    [ -n "$new_server" ] || stop "the build doesn't say what it is, so it can't go on Cloudflare."
    edge_upload "$new_build-$new_server" || stop "couldn't put the page on Cloudflare."
  fi
  if [ "$what" = page ]; then
    edge_show || stop "Cloudflare didn't show the new page."
    show_page "$live_server" "$new_build" "$live_build"
  elif [ "$what" != nothing ]; then
    [ -z "$when_empty" ] || wait_empty
    edge_show || stop "Cloudflare didn't show the new page."
    [ -z "$draining" ] || drain renew >/dev/null
    if [[ $new_build =~ $ID && $new_server =~ $ID ]]; then swap "$new_server" "$new_build"; else swap; fi
    [ -z "$replaced" ] || [ ! -f "$common/deployed-server" ] || cp "$common/deployed-server" "$common/deployed-server-previous"
  else
    edge_show || stop "Cloudflare didn't show the page."
  fi
  edge_undo=

  # For anything that needs to know what's live, such as an automatic deploy.
  # The commit it built, not HEAD, which a pull can move while this runs.
  echo "$commit" >"$common/deployed"
  record "$what" "$commit"
  tidy "$new_server"
  tell live
  echo "Live: $(git log -1 --format='%h %s' "$commit")"
  curl -fsS -o /dev/null --retry 3 --retry-all-errors --max-time 10 "$PUBLIC" ||
    echo "Warning: the container is healthy, but https://games.lukebouch.com isn't answering." >&2
  exit 0
}
main "$@"
