# The page on Cloudflare

A Worker (`web/edge/`) can stand in front of the game server at `games.lukebouch.com`. It sends the pages and their files from Cloudflare, and passes everything else through the tunnel to the same single Node server, which still runs every room and match. A Durable Object behind the same Worker can keep the directory of servers and rooms: see [The coordinator](#the-coordinator), which is turned on separately, after the rollout below.

| Request | Who answers |
| --- | --- |
| `/`, `/tv`, `/privacy`, `/steam-deck.sh`, `/assets/*` | Cloudflare |
| `/assets/*` that Cloudflare doesn't have, such as parts of an older page | Node, from `releases/` |
| WebSockets at `/ws` and `/`, and `/quick`, `/deploy`, `/admin`, `/journals/*` | Node |
| Anything else, including `/status` and `/drain` | 404 from the Worker |

- The Worker reaches Node at a second tunnel hostname, `games-origin.lukebouch.com`. Node answers there only if the request carries `EDGE_SECRET`, and only then believes the visitor's address the Worker gives. Without a secret set, that hostname answers nobody.
- Node still serves the whole site by itself. Development, `npm start`, the LAN and Caddy work as before, and it is what visitors get when the Worker's route is off.
- Nothing in this repo adds or removes that route. It is the only switch, and it is in the dashboard.

## Try it on your computer

In `web/`, run `npm run build`, then:

```sh
EDGE_SECRET=dev COORDINATOR_KEY=dev COORDINATOR_URL=http://localhost:8787/coordinator node shared/server/main.ts
```

In `web/edge/`, run `npm ci`, then `npm run dev`, and open http://localhost:8787. The server finds the coordinator within 10 seconds. Leave out the two `COORDINATOR_` variables to run without it.

`npm test` in `web/edge/` starts its own server and Worker and plays through them. It isn't part of `npm test` in `web/`, which covers the logic of the Worker and the coordinator, and real servers against both without Wrangler.

## Rollout

Each step is safe to stop after. Visitors notice nothing until step 5.

1. **Server.** Make a secret with `openssl rand -hex 32` and add `EDGE_SECRET=…` to `.env` in the main checkout. Merge, then deploy with `scripts/deploy.sh --drain`. This replaces the server once.
2. **Origin.** In the Cloudflare dashboard, add `games-origin.lukebouch.com` to the existing tunnel, with the same service as `games.lukebouch.com`. Leave the HTTP Host Header setting empty. Leave the `games` hostname as it is, because it is the way back. Then `curl -i https://games-origin.lukebouch.com/` should give a 404 that says `Not found`.
3. **Staging.** With `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` set, or after `npx wrangler login`, in `web/edge/`:
   ```sh
   npm ci
   node publish.ts create ../dist staging   # after npm run build in web/
   npx wrangler secret put EDGE_SECRET --env staging
   ```
   Go through [Checks](#checks) at the `workers.dev` address it prints. Then `npx wrangler delete --env staging`, as it is a second public way in.
4. **Production Worker, without visitors.** The same without `staging`, and with `--env ""` for the secret. Then make `.env.edge` in the main checkout, without quotes around the values, and `chmod 600` it:
   ```
   CLOUDFLARE_API_TOKEN=…
   CLOUDFLARE_ACCOUNT_ID=…
   ```
   The token needs only Account > Workers Scripts > Edit. Run `scripts/deploy.sh`. It should put the live page on Cloudflare and say that the route isn't on. `--status` shows the build under `Edge`.
5. **Switch.** In the dashboard, add the route `games.lukebouch.com/*` to the Worker `bonus-room`. Set its failure mode to **Fail open**, so that visitors go to Node if the free plan's 100,000 requests a day run out. Never use `*.lukebouch.com/*`: it would cover the origin too. Then go through the checks again.

Open connections stay on the old path until they reconnect.

## Checks

With `S` as the address to check:

```sh
curl -si $S/ | grep -i 'x-bonus-room-served\|cache-control\|name="build"'   # edge, no-cache
for p in tv privacy steam-deck.sh quick; do curl -so /dev/null -w "$p %{http_code}\n" $S/$p; done   # 200
for p in status drain admin.html release.json; do curl -so /dev/null -w "$p %{http_code}\n" $S/$p; done   # 404
curl -si $S/assets/gone-1.js | grep -i 'HTTP\|cache-control'   # 404, no-store
curl -siN --max-time 12 $S/deploy   # data at once, then a beat every 5 seconds
```

- Play a match on two devices on different networks. In `logs/`, their `who` should differ. If everyone has the same one, the visitor's address isn't getting through: take the route off.
- Sign in at `/admin`, reload, follow a live room and download a journal.
- Open `/tv`, and send a room to it.
- While a match runs, publish a page-only change. Note whether the match's connection drops. Cloudflare doesn't say whether a new version of a Worker cuts WebSockets that pass through it. If it does, players come back into their seats by themselves, but the page is no longer changed without disturbing anyone.

## The coordinator

One Durable Object for everyone (`web/edge/coordinator.ts`, named `global`, on its own SQLite) knows which servers there are and which of them has each room code. There is one server, called `main`, so it changes nothing for visitors yet. It is what a second server will need.

- **Servers** report every 10 seconds, through the Worker at `/coordinator`, with `COORDINATOR_KEY`: how full they are, whether they are draining, and every code they hold. The first report of a new process registers it, and takes over from the process before.
- **Rooms.** Node still applies every limit and decides who gets in. Then it claims the code, whether typed, random or an admin's, and only opens the room if nobody has it. It releases the code when the room closes, or when the thread it ran on breaks. A code used again gets a new claim, so a late release can't free it. Quick Play rooms have no code, and only count towards how full a server is.
- **Connections.** The page opens `/ws?room=ABC`. The name and the token are only sent once connected. The Worker asks the coordinator which server has that room and says so to Node, which refuses a connection meant for another server or for a newer process. After that, the coordinator sees nothing of what is played.
- **Restarts.** A server that stops says which rooms it keeps, and their codes stay taken until the next one opens them. A server that is silent for 35 seconds is sent nobody. After 5 minutes its codes are free.

**If the coordinator can't be reached,** rooms carry on and new ones still open. Node tells it about them once it is back, and the Worker sends everyone to `ORIGIN`. That is safe only with one server. Before there are two, new rooms have to be refused instead.

### Turn it on

Do this once the page's route is on and has settled. Nothing changes until step 3. The coordinator can't be tried on staging, because the server reports only to `games.lukebouch.com`.

1. **Worker.** Do this before the next `scripts/deploy.sh`. Until it is done, a deploy with `.env.edge` stops before anything goes live, because only `wrangler deploy` can create a Durable Object. In `web/edge/` on the merged commit, with `RELEASE` as the one that is live, `<page>-<server>` as `scripts/deploy.sh --status` names them:
   ```sh
   npm ci
   node publish.ts create ../../releases/$RELEASE
   ```
   Then run `scripts/deploy.sh --drain`, which replaces the server once. If the Worker was first created from a commit that has the coordinator, only the deploy is needed.
2. **Secret for the Worker.** Make one with `openssl rand -hex 32`, not the same as `EDGE_SECRET`, and run `npx wrangler secret put COORDINATOR_KEY --env ""`. The Worker answers at `/coordinator` from now on, but only with this key.
3. **Server.** Add `COORDINATOR_KEY=…` to `.env` in the main checkout and deploy with `--drain`. This replaces the server again. To replace it only once, do step 2 and add the key before the deploy in step 1.

Then check:

```sh
docker compose exec game wget -qO- http://127.0.0.1:3000/status   # "coordinator":"up"
curl -s https://games.lukebouch.com/coordinator/status -H "authorization: Bearer $COORDINATOR_KEY" -d '{"server":"main"}'
```

The second should show `main` as `live`, with as many `codes` as there are open rooms, apart from Quick Play. Open a room, reload in it, watch it from another device before and after it opens, and make one in `/admin`.

`coordinator.up`, `.away`, `.replaced` and `.conflict` in `logs/` say how it goes:

| State | Meaning |
| --- | --- |
| `up` | It reports and claims codes. |
| `away` | The coordinator doesn't answer. The server opens rooms by itself, and tries again every 10 seconds. |
| `replaced` | A newer process reports as `main`. This one opens no new rooms, and takes over again once the other has been silent for 35 seconds. |

Never give the key to a second server or a development machine. It would take the place of the real server, which visitors through the Worker then couldn't connect to.

### Turn it off

- **Just the coordinator:** remove `COORDINATOR_KEY` from `.env` and deploy. For the moment before that, or at once, `npx wrangler secret delete COORDINATOR_KEY --env ""`. Node then keeps its own codes, as before. Either way no room closes, other than by the server being replaced as in any deploy.
- **The whole Worker:** take its route off, as under [Going back](#going-back). The server then reaches itself at `/coordinator`, gets a 404, and carries on as `away`.
- Turning it on again needs no clearing up. The first report replaces whatever the coordinator still had.
- **An older Worker:** Cloudflare doesn't roll back to a version from before the Durable Object was created. After step 1, deploy once so that `.git/deployed-edge` names a version from after it. To run older Worker code, turn the coordinator off instead. Don't take the class out of `wrangler.jsonc` without a `deleted_classes` migration.

## Deploying

With `.env.edge` there, `scripts/deploy.sh` also publishes the page, from a container of its own (`web/edge/Dockerfile`):

1. After the build, it uploads the page without showing it.
2. After any wait for rooms to close, it shows it on Cloudflare and waits until the public address sends that build.
3. Then the server shows the page, or is replaced.

Cloudflare always goes first. If the server announced a build that Cloudflare didn't have yet, open pages would reload, get the old page and not try again. The other way round, a page only waits for the server, or offers Reload for the moments that `PROTOCOL` differs.

- If Cloudflare doesn't take the page, nothing goes live and the script exits 1. If the server doesn't follow, Cloudflare goes back to what it showed.
- `--rollback page` and `--rollback server` take Cloudflare along.
- `.git/deployed-edge` says what Cloudflare shows. If someone changed that in the dashboard, use `--full`, which also replaces the server, or delete the file and deploy.

## Going back

- **Take the Worker out:** delete the route in the dashboard. Visitors get everything from Node again, through the tunnel hostname that never changed. Nothing needs deploying. Then rename `.env.edge`, so that deploys leave Cloudflare alone.
- **Only the page is bad:** `scripts/deploy.sh --rollback page`, or `--rollback server`.
- **Cloudflare's API is down and a deploy can't wait:** take the route off, rename `.env.edge`, and deploy.
- **Change the secret:** take the route off, change it in `.env` and deploy, run `npx wrangler secret put EDGE_SECRET --env ""` in `web/edge/`, and put the route back.

## Limits

- Files are free. Pages, `/quick` (each open front page asks every 15 seconds) and each connection count towards the Worker's requests: 100,000 a day on the free plan.
- One file may be 25 MiB at most, and a page 20,000 files on the free plan. Today's largest is 6 MB, of 380. `publish.ts` refuses a larger file.
- With the coordinator, each connection, room opened and room closed is one request to it, and reports are 8,640 a day. Reports also count towards the Worker's requests. The free plan has 100,000 a day, with 100,000 rows written. Past that it stops answering until midnight UTC, and the server carries on as `away`.
- Before a second server: refuse new rooms while the coordinator is away, give each server its own key and origin in the Worker, and find a way for Quick Play, TVs, the admin page, journals and spectators waiting for a room to work across servers. Each of these still knows only its own server.
- If the server is down, pages still open but say that they can't connect.
