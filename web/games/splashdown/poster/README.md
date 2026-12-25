# The poster look

Splashdown is drawn as a screen-printed national park poster: a few flat inks to each day, two tones to a thing, far things in fewer and paler inks.
The engine draws nothing like this by itself, and must go on drawing as it does for whoever hands it no look.

- `engine/style.ts` is the only way in. `screen/arena.ts` hands `POSTER` to the `Field`, which then draws no land, water or sky of its own.
- `families.ts`: every painted colour (`#rrggbb`) belongs to one of 19 families of ink (`inkOf`). Models go on being painted in ordinary colours. `OWN` is for colours that no family is right for, such as skin.
- `sheets.ts`: what the inks are on each of the 18 days, and once that day's weather has turned.
- `press.ts`: puts the day's inks in textures and uniforms, and has the shader code everyone shares (`INK`, `PRINT`, `NOISE`). Inks are mixed as seen (sRGB). End a shader with `asLight(c)` and three's `<colorspace_fragment>`.
- `print.ts`: the material of what stands still. Meshes carry the number of a family (`ink`), never a colour, so inks can change with the weather. Add to it with `more`.
- `style.ts`: turns every `lit(...)` material in the game to flat ink, and draws the pale line round people.
- `shade.ts`: crisp shadows near the eye, for `lit` and `print` alike: one map for what stands still, drawn again now and then, and one for all that moves, drawn each frame. Something that stands still throws a shadow if its mesh has `castShadow`. Set `userData.gone` on one that is there but should throw none.
- `finish.ts`: clean edges, then the paper: grain, and the red ink a hair out of line. Low has a cheap smoothing and no paper.
- `sculpt.ts`, `sculpts/`: landmarks that are round though the boxes they are touched as aren't. A model asks for one by name with `sculpt` (`visitors/models/parts.ts`), round the lines that build its boxes.
- `lamps.ts` also lights caves: the nearest lamps under ground throw flat pools on all that faces them (`inkLamplight` in `press.ts`), and `built.ts` hews the rock there into facets.
- `level.ts`: which of two faces lies on top where they are dead level with each other, for all that is built and for the rides. The land and the water give way to whatever is level with them. What a `Rig` draws is told apart by the order it is added in, later over earlier (`LAYERED` in `kit/three/shapes.ts`).
  Depths are measured in reverse, from 1 near by to 0 far off, where the browser can (`reverse` in `engine/shading.ts`), so a shader that sets its own depth has to know both ways round (`USE_REVERSED_DEPTH_BUFFER`). `node scripts/splashdown-flicker.ts <folder>` looks for whatever still flickers, all over the island.
- `ring.ts`: the wall round the ring in Elimination.
- `stage.ts` and the layers it lists (`layer.ts`): `land`, `built`, `far`, `growth`, `water`, `sky`, `lamps`, then `finish`.
- `today.ts`: which day it is and how far its weather has turned.
- `booth.ts`: the look for the bare pages that draw models by themselves.

Everything that moves is still drawn from a `Rig` into `Boxes`. Under this look those are smooth (`kit/three/shapes.ts`): `box` has soft corners, and
`ball`, `pill`, `can` (with a `taper`, 0 for a cone) and `soft` are round. `limb` is a pill. `Rig.smooth` says whether it is so, for a model that is put together
otherwise for this look. Set `edge` on the `Boxes` while adding what should have a pale line round it.
