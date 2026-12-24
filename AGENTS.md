# Agents

## Paintball map pictures

Paintball's settings show a picture of each map, from `web/games/paintball/maps/pictures/`. They are drawn from the levels and kept in the repo, so they go stale when the maps change.

After you change how any paintball map looks, run `npm run pictures` in `web/` and commit the pictures it rewrites. It path traces each map on the graphics card, about 15 minutes for all of them; `npm run pictures -- old-town` redraws only the maps named. That includes:

- editing, adding or removing a level in `web/games/paintball/levels/` (a new level also needs its line in `ABOUT` in `web/games/paintball/manifest.ts`)
- changing pieces, colours, surroundings or lighting

Open one or two of the new pictures to check them before you commit.
