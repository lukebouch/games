# Paintball lighting handoff

Completed December 13, 2026. The results below cover the lighting upgrade and the seven redesigned maps together at `ab28acd`.

## What changed

- Commit `9bda87c` adds adaptive lighting in [quality.ts](../../web/kit/three/quality.ts), the rendering effects in [scene.ts](../../web/games/paintball/scene.ts) and a per-device Lighting selector in [arena.ts](../../web/games/paintball/arena.ts).
- Commit `ab28acd` adds map-specific sunlight, landscape colours, architectural details and all seven regenerated [map pictures](../../web/games/paintball/maps/pictures/). Old Town and Lakeside Camp were visually checked. The duplicate render from the temporary copy was stopped.

## Player settings

Auto starts at Medium. After four consecutive one-second windows at 57 FPS or higher, it can increase quality. Below 50 FPS it drops lighting effects first. Below 40 FPS at Low it can reduce resolution. It restores resolution before increasing lighting quality and waits longer after a failed upgrade.

Players can also select Low, Medium or High. Battery saver temporarily forces Low and restores the saved choice when switched off. Reduced motion stops cloud drift.

All levels reuse the existing baked lighting and shadow map for stronger corner shading, softer player contact shadows, colour grading and drifting cloud shade. Medium adds local sun and lamp glow and softer shadow edges. High adds daylight shafts and wider shadow filtering for distant obstructions.

## Performance

The table shows median milliseconds per frame in Chromium on an Apple M4 using Metal at 1280 × 720. The previous renderer used the same redesigned maps and camera views as the new one.

| Daytime view | Previous renderer | Low | Medium | High |
| --- | ---: | ---: | ---: | ---: |
| Old Town | 0.81 | 0.89 | 0.88 | 1.07 |
| Lakeside Camp | 1.19 | 1.28 | 1.29 | 1.54 |

Each setting ran for 16 measured batches of 48 frames after warm-up. The order rotated between batches. Each batch ended with a GPU readback. The harness checked the selected tier and resolution. Both cameras faced the sun with no players in view. These results cover scene rendering only. Live multiplayer frame rates, phone battery use and sustained performance on mobile devices remain unmeasured.

## Verification

- Type checking and lint passed with `npm run check` and `npm run lint`.
- All 426 tests passed with `node --test web/games/paintball/*.test.ts`.
- All three browser tests passed with `npx playwright test web/e2e/paintball.spec.ts --workers=1`, including preference storage and battery saver.
- WebGL checks covered daylight, night, the scope and thermal vision.

For future tuning, measure frame times during a full match on a lower-powered phone and check how often Auto switches tiers as the device warms up.
