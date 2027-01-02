# The page on Cloudflare

A Worker (`web/edge/`) can stand in front of the game server at `games.lukebouch.com`. It sends the pages and their files from Cloudflare, and passes everything else through the tunnel to the same single Node server, which still runs every room and match.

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

In `web/`, run `npm run build`, then `EDGE_SECRET=dev node shared/server/main.ts`. In `web/edge/`, run `npm ci`, then `npm run dev`, and open http://localhost:8787.

`npm test` in `web/edge/` starts its own server and Worker and plays through them. It isn't part of `npm test` in `web/`, which only covers the Worker's own logic.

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
- If the server is down, pages still open but say that they can't connect.
