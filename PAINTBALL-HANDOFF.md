# Paintball lighting handoff

Paused at the user's request on December 12, 2026. Leave work paused until the user asks to resume.

## Goal and current state

The user chose adaptive quality for the 3D lighting upgrade. Keep gameplay mechanics unchanged. Prioritize smooth play and battery life on phones while adding richer lighting when a device has headroom.

Commit `9bda87c` on `t3/paintball-visual-improvements` contains the implementation and tests. See `games/paintball/lighting.ts` for the controller, `scene.ts` for rendering, and `arena.ts` and `style.css` for the menu.

- Auto starts at Medium. After four smooth one-second windows at 57 FPS or higher, it can increase quality. Below 50 FPS it drops effects first. Below 40 FPS at Low it can reduce resolution. It restores resolution first and waits longer before retrying expensive effects.
- The Lighting selector saves Auto, Low, Medium or High locally. Battery saver temporarily forces Low. Reduced motion stops cloud drift.
- The renderer reuses baked light and the cached sun shadow map. It adds soft player contact shadows, deeper corner shading, map-specific colour grading and moving cloud shade. Medium adds local sun and lamp glow and softer shadows. High adds daylight shafts and more filtering for distant shadows. Glow is local to light sources to avoid a full-screen bloom pass.

## Verification so far

Type checking, lint, 426 Paintball tests and three Playwright Paintball tests passed during development. I inspected WebGL views of Old Town and Lakeside Camp and checked day, night, scope and thermal rendering. I tuned the sun halo and shadow grain, then corrected lamp point sizing and checked Old Town again. Rerun the full checks on the final combined worktree after the concurrent edits settle. No physical phone or before/after GPU benchmark results yet.

## Resume checklist

1. Check `git status` and recent commits first. A separate map redesign was editing the same worktree, including `scene.ts`, palettes, level files, props and pictures. Its renderer was PID 27041 at pause. Leave that process and its edits alone. The lighting commit deliberately excluded those edits.
2. My isolated `npm run pictures` job was suspended with SIGSTOP in `/tmp/paintball-light.tdhArJmd`. Its Node process was 33462, with process groups 33444 and 33464 for npm and Chromium. Verify process identity, directory and stopped state before sending SIGCONT to either group. IDs can be reused and temporary directories can disappear. Only Old Town had finished in this copy. I inspected it. The copy predates the last lamp shader adjustment and may have stale map inputs.
3. Compare the current map sources and the other render's results before copying or committing anything. The GPU picture path uses a separate path tracer. Follow `AGENTS.md` for the final lighting and map state. If the suspended copy is stale, retire only our verified job and run `npm run pictures` against the current sources once the other render has finished. Inspect one or two fresh images and commit the regenerated pictures without sweeping in unrelated edits.
4. When the GPU is free, run the pending comparison on the M4 Mac. The temporary harness is `/tmp/paintball-light.tdhArJmd-test/performance.mjs`, run with `node performance.mjs` from that directory. It uses a pre-lighting copy of the renderer and the new renderer with matching maps. Check those inputs first. Measure Old Town and Lakeside Camp at 1280 × 720 for baseline, Low, Medium and High. It measures batched render time with a GPU readback, not live multiplayer FPS. Report limitations. The earlier Node timings measured map preparation only.
5. Run `npm run check`, `npm run lint`, `node --test games/paintball/*.test.ts` and `npx playwright test e2e/paintball.spec.ts --workers=1`. Review the final diff and report the results. Keep the temporary copies until their renders and benchmark are accounted for.
