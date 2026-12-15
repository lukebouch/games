# kit/three

Pieces for games drawn in 3D, taken out of Paintball, which Paintball, Night Shift, JailBreak, Crumple Zone, Hung Out to Dry and Iron Tide share. x is east, y up and z south; a yaw of 0 looks north, along -z.

Only `boxes.ts`, `build.ts` and `display.ts` import three.js. A game must only load those, and whatever imports them, from the half of its client that `later` fetches, or everyone would download three.js with the lobby.

```ts
// rig.ts: turned boxes in space, for the scene and for drawings alike
new Rig(put)   reset()  push()  pop()  move(x, y, z)  scale(k)  rx(r)  ry(r)  rz(r)
  box(w, h, d, c, x?, y?, z?)   // by its middle
  up(w, h, d, c, x?, y?, z?)    // by the middle of its bottom
  limb(ax, ay, az, bx, by, bz, thick, c)
// sketch.ts: a Rig painted flat on a 2D canvas, for tutorials
new Sketch(g, w, h)   rig   look(x, y, z, tx, ty, tz, fov?)   eye(x, y, z, yaw, pitch, fov?)   flat(...)   at(x, y, z)   paint()
// boxes.ts (three.js): many boxes in one draw call, filled every frame
new Boxes(max, material)   rig   begin()   end()   light   shade   dispose()
// build.ts (three.js): boxes merged into one geometry that never moves, with a colour at every corner
new Build()   rig   geometry()
// color.ts
rgb(c): linear [r, g, b]   srgb(n)
// camera.ts: the camera over your shoulder or facing you, kept out of walls
Solid = { cast(o..., d..., max): { dist } | null; overlaps(x0, y0, z0, x1, y1, z1) }
VIEWS  FIRST  BEHIND  FACING  INSIDE
roomFor(solid, eye, view, most?)   place(solid, eye, view, back, out)
// sound.ts: sounds from where they happen, dulled by distance and by what the game says is in the way
spatialAudio(cam)   follow()   local(side, loud?)   source(clear, at, loud, motion?)   // a route for effect() in shared/client/audio.ts, or undefined if too far to hear
acoustics(clear, ear, at, loud)   nearPass(ear, from..., to)
// display.ts (three.js): the renderer on a canvas, fitted to it, that knows when the graphics card takes it away
new Display(params, { lost?, restored? })   gl   canvas   lost   fit(w, h, ratio, cam?): changed   dispose()
// quality.ts: lighting and resolution chosen from frame times
LIGHTING   new Quality({ start?, most? })   frame(dt, setting, saver, density)   level   ratio
// climb.ts: the eye carried smoothly over steps the feet take at once
new Climb()
// later.ts: a screen whose 3D half loads once the game is open
later(ctx, part, it => screen, { loading, name, cls })
```

- `Solid` is the game's own walls. Paintball's is its World (`behind.ts`), Night Shift's its floor plan (`space.ts`).
- Each frame: `q.frame(dt, setting, saving(), devicePixelRatio || 1)`, then `display.fit(w, h, q.ratio, cam)`. Iron Tide and Hung Out to Dry hand `fit` a ratio of their own: a budget of pixels, or `Pace`.
- `Boxes.light` is four numbers for every box added while it is set, which a material may read as the attribute `light`. Paintball's lit materials do; three's own ignore it.
- `later` shows a card of class `cls` while the part loads, and says what to do if it doesn't, or there is no WebGL.
