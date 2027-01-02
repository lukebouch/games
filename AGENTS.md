# Agents

## Paintball map pictures

Paintball's settings show a picture of each map, from `web/games/paintball/maps/pictures/`. They are drawn from the levels and kept in the repo, so they go stale when the maps change.

After you change how any paintball map looks, run `npm run pictures` in `web/` and commit the pictures it rewrites. It path traces each map on the graphics card, about 15 minutes for all of them; `npm run pictures -- old-town` redraws only the maps named. That includes:

- editing, adding or removing a level in `web/games/paintball/levels/` (a new level also needs its line in `ABOUT` in `web/games/paintball/manifest.ts`)
- changing pieces, colours, surroundings or lighting

Open one or two of the new pictures to check them before you commit.

## Waiting on commands

Agents have spent hours here in `sleep`, often long after what they waited for was done.

- Wait for the thing itself: run the command in the foreground, or start it in the background and carry on until you are told it has finished.
- For something that can't tell you, such as a server coming up, check for exactly that every second: `until curl -fs localhost:3000 >/dev/null; do sleep 1; done`. Give it a limit.
- While you are changing things, run the test files that cover them: `node --test games/splashdown/wave/*.test.ts`. Run the whole of `npm test`, about 3 minutes, before you push.
- `npm run check` and `npm run lint` take seconds. Run them alongside the tests, in the same command. Run `npm test` and `npm run e2e` one after the other, as each already uses several cores.

## Deploys

Deploys happen automatically. Never suggest deploying, list it as a next step, or point out that something isn't deployed. Deploy only when asked to.
