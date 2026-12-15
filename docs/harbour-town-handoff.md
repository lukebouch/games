# Harbour Town handoff

The map review reached 9/10. The PR remains a draft. Read [the design and build reviews](harbour-town.md) and the repository’s [map picture instructions](../AGENTS.md) first.

## What the user wants

Keep the identity of the two old towns and their lighthouse. The original felt flat, with too few hiding places and discoveries. Make the town inviting to explore and the music equally memorable. Play, inspect, criticise and revise each round until you can honestly give it 9/10. The design notes include the initial playthrough and the review of each iteration. **Delegate supporting Paintball code changes to an Opus 5.5 subagent**, as the user requested. The level layout is in [harbour-town.json](../games/paintball/levels/harbour-town.json).

## Where to start a playthrough

Choose Paintball → Settings → Harbour Town. In world coordinates negative z is the red bank. Repeat the walks on the blue bank with the sign of z reversed.

* From either boat shed run straight through the wide doors and the house opposite. The planter at z ±78 screens the other team. Check that the turn past it feels natural. Keep the original eight spawns per shed and their minimum two-metre spacing.
* Go west to the orchard at x −76, z ±69. Take the high footbridge onto the roof, turn east at z ±43 and cross to x −62. Drop to the striped auction at x −50. Check how much cover the stalls give against a player on the roof.
* On the east bank, take the outside stairs from x 63.2, z ±78 to the terrace. Find the well at x 76, z ±84 and follow the passage to the cellar. Try the roof walk from x 54 to 77 at z ±43 and the ferry office below it.
* Take the western bridge to x −62, z 0. Cross to the green-roofed pump house and look behind it for the ladder at x −46, z 3. Follow the storeroom tunnel to the lighthouse and check the staggered cargo from both ends. Both dry islands must stay clear of water. If their footprints change, update ISLANDS in the [harbour pieces](../games/paintball/pieces/harbour.ts) as well. There are seven golden ducks, including the original one below the lighthouse.
* At night check the auction lamps, ticket booth, ladder exits and long sightlines on both banks. Test the hill, both flag runs and solo starts with bots. The roof gaps are in each house’s local coordinates. Moving a staircase can put its open hatch across a bridge exit even when navigation still passes.

## Latest review

Four free-for-all starts now face along the roof walks at x −81.5 and 52.5, z ±43, y 6. Holding forward from each one should carry you to x −62 or 77 without a jump. The outer roads now reach an orange packing yard west of town and a passenger stop east of town. Look back from the towers for the routes into town.

The wide tunnel crates looked good in isolation but failed the walk down both sides of the centre line. Keep the narrower stacked crates and barrels against the walls. The new lamps at x ±14, z ±48 leave space between the cargo and the palms. Check both navigation and night lighting if you move them.

The adaptive mix was heard from start to finish, including the loop and ending. A browser recording confirmed the guitar comes in at spawn. Run `node music/paintball/preview.mjs first-boat-in` to regenerate the listening copy. See the [music instructions](../music/paintball/README.md) to rebuild the stems.

## If you take this further

* A human team session and a physical phone are the most useful next checks. Look for an advantage from either bank, especially at the flag, and see if new players find the garden route. The full-match results in the design notes are simulations. Desktop frame timings cannot predict phone performance.
* Run `npm run check`, `npm run lint`, `npm test`, `npm run build` and `npx playwright test e2e/paintball.spec.ts --workers=1`. For a quicker pass use `node --test games/paintball/harbour*.test.ts games/paintball/{water,level,night,tunnels}.test.ts`.
* After visual changes run `npm run pictures -- harbour-town`, inspect the new WebP and commit it alongside the level. Regenerate any other affected maps too.
