# Harbour Town handoff

This is a draft checkpoint requested by the user. Resume only when asked. Read [the design and build reviews](harbour-town.md) and the repository’s [map picture instructions](../AGENTS.md) first.

## What the user wants

Keep the identity of the two old towns and their lighthouse. The original felt flat, with too few hiding places and discoveries. Make the town inviting to explore and the music equally memorable. Play, inspect, criticise and revise each round until you can honestly give it 9/10. The plan reached 9/10. The finished experience still needs a final score. **Delegate supporting Paintball code changes to an Opus 5.5 subagent**, as the user requested. The level layout is in [harbour-town.json](../games/paintball/levels/harbour-town.json).

## Where to start a playthrough

Choose Paintball → Settings → Harbour Town. In world coordinates negative z is the red bank. Repeat the walks on the blue bank with the sign of z reversed.

* From either boat shed run straight through the wide doors and the house opposite. The planter at z ±78 screens the other team. Check that the turn past it feels natural. Keep the original eight spawns per shed and their minimum two-metre spacing.
* Go west to the orchard at x −76, z ±69. Take the high footbridge onto the roof, turn east at z ±43 and cross to x −62. Drop to the striped auction at x −50. Check how much cover the stalls give against a player on the roof.
* On the east bank, take the outside stairs from x 63.2, z ±78 to the terrace. Find the well at x 76, z ±84 and follow the passage to the cellar. Try the roof walk from x 54 to 77 at z ±43 and the ferry office below it.
* Take the western bridge to x −62, z 0. Cross to the green-roofed pump house and look behind it for the ladder at x −46, z 3. Follow the storeroom tunnel to the lighthouse and check the staggered cargo from both ends. Both dry islands must stay clear of water. If their footprints change, update ISLANDS in the [harbour pieces](../games/paintball/pieces/harbour.ts) as well. There are seven golden ducks, including the original one below the lighthouse.
* At night check the auction lamps, ticket booth, ladder exits and long sightlines on both banks. Test the hill, both flag runs and solo starts with bots. The roof gaps are in each house’s local coordinates. Moving a staircase can put its open hatch across a bridge exit even when navigation still passes.

## Verification and unfinished work

The original and revised maps were played in short local matches. Day and night renders exposed a missing-floor bug in dry tunnels beneath water. The terrain bake and the island water cuts together restored the storeroom and passage in the follow-up views. The Paintball suite and browser tests passed during iteration. After the last adjustments the level judge and direct physics walks passed. Rerun the full checks on the final head before marking ready.

1. Run `npm ci` if needed, `npm run check`, `npm run lint`, `npm test`, `npm run build` and `npx playwright test e2e/paintball.spec.ts --workers=1`. For a quick check use `node --test games/paintball/harbour*.test.ts games/paintball/water.test.ts games/paintball/level.test.ts`.
2. Listen through a full adaptive match. From the repo root run `node music/paintball/preview.mjs first-boat-in`, then open the generated player in `music/paintball/out/`. The score and mix were reviewed through source and measurements only. Check the quiet entrance, whistle against gameplay cues, E-minor middle, loop after 115.2 seconds and separate ending. See [music instructions](../music/paintball/README.md) for rebuilding the four layers and ending.
3. Check frame time and load time in an actual match, especially on a phone. The detailed waterfront adds geometry. The short browser run shared resources with path tracing and tests, so it is unsuitable for performance conclusions. Check whether the outer yards and garden paths still need more cover before adding more objects.
4. Write the next critique in the design notes. After any visual change run `npm run pictures -- harbour-town`, open the new WebP, and commit it with the map. Regenerate any other visibly affected maps as well. Keep the draft open until the user asks otherwise.
