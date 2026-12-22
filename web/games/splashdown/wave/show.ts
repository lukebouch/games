// What the browser draws, plays and says of the great wave.
import { DataUtils } from 'three';
import { saving } from '../../../kit/canvas/battery.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Show } from '../parts.ts';
import type { Tide } from '../sea/surface.ts';
import { Look, frame, type Frame } from './look.ts';
import { Sea } from './sea.ts';
import { Lumps } from './spray.ts';
import { DRY, forget, runOf, type Run } from './tide.ts';
import { BACK, EVERY, LASTS, LONG, STEPS, wayOf } from './wave.ts';
import { CELL } from './water.ts';

/** Milliseconds a frame may spend catching up. */
const SPARE = 7;

type On = { tide: Tide; run: Run; sea: Sea; lumps: Lumps; look: Look; far: Look; frames: [Frame, Frame]; fars: [Frame, Frame]; n: number; none: Float32Array };

export const showWave: Show = stage => {
  const { field } = stage;
  let on: On | null = null;
  function begin(tide: Tide) {
    const w = stage.world();
    if (!w) return;
    const run = runOf(w, tide), { bed } = run, sea = new Sea(bed, field.waterAt(bed.sea)), cells = bed.nx * bed.nz;
    sea.u.way.value.set(...wayOf(tide.from));
    on = { tide, run, sea, lumps: new Lumps(), look: new Look(bed.nx, bed.nz), far: new Look(LONG, 1), frames: [frame(cells), frame(cells)], fars: [frame(LONG), frame(LONG)], n: -1, none: new Float32Array(LONG) };
    field.stage.add(...sea.meshes, on.lumps.mesh);
  }
  function end() {
    if (!on) return;
    const w = stage.world();
    if (w) { forget(w, on.tide.id); field.hideWater(on.run.bed.sea, false); }
    on.sea.dispose(); on.lumps.dispose(); on = null;
  }
  /** Takes in every step up to the one after `step`. */
  function take(o: On, step: number) {
    const { bed, surge: { strip } } = o.run;
    if (o.n < 0 || step + 1 - o.n > 12) o.n = Math.max(-1, step - 1);
    while (o.n < step + 1) {
      const s = o.run.after(o.n + 1);
      if (!s) return false;
      o.n++;
      const f = o.frames[o.n & 1], far = o.fars[o.n & 1];
      o.look.dress(s, bed.high, bed.sea, bed.still, f, bed.x0, bed.z0);
      o.far.dress({ n: s.n, level: s.open, vx: s.go, vz: o.none }, strip.bed, bed.sea, null, far);
      // The strip runs along x, whichever way the wave goes.
      turn(o, far);
      o.sea.take(f, far, s.level, o.look.breaks);
    }
    return true;
  }
  /** Speeds and leans along the strip, turned to the way the wave goes. */
  function turn(o: On, f: Frame) {
    const [x, z] = wayOf(o.tide.from);
    for (let i = 0; i < f.lean.length; i += 4) { const a = DataUtils.fromHalfFloat(f.lean[i + 2]), b = DataUtils.fromHalfFloat(f.run[i]); f.lean[i + 2] = DataUtils.toHalfFloat(a * x); f.lean[i + 3] = DataUtils.toHalfFloat(a * z); f.run[i] = DataUtils.toHalfFloat(b * x); f.run[i + 1] = DataUtils.toHalfFloat(b * z); }
  }
  return {
    frame(dt, tick, part) {
      const v = stage.view(), w = v?.wave;
      const tide = w?.length ? { id: w[0], from: w[2], size: w[3], t: 0 } : null;
      if (on && on.tide.id !== tide?.id) end();
      if (tide && !on) begin(tide);
      if (!on || !w) return;
      const t = Math.max(0, tick + part - w[1]);
      if (t * TICK > LASTS) { field.hideWater(on.run.bed.sea, false); for (const m of on.sea.meshes) m.visible = false; return; }
      const step = Math.min(STEPS - 1, Math.floor(t / EVERY));
      on.run.reach(step + 1, SPARE);
      const ready = take(on, step);
      field.hideWater(on.run.bed.sea, ready);
      const s = on.run.after(step);
      let crest = 0;
      if (s) for (let i = 1; i < LONG; i++) if (s.open[i] > s.open[crest]) crest = i;
      on.sea.u.part.value = Math.min(1, t / EVERY - step);
      on.sea.show(field.cam.position, (x, y, z, r) => field.inView(x, y, z, r), (crest + 0.5) * CELL - BACK, field.waterAt(on.run.bed.sea).plain);
      const now = on.run.after(step + 1), { bed } = on.run;
      on.lumps.move(dt, ready ? on.look.breaks : [], field.cam.position, (x, y, z, r) => field.inView(x, y, z, r), (x, z) => {
        const c = Math.floor((z - bed.z0) / CELL) * bed.nx + Math.floor((x - bed.x0) / CELL), l = now?.level[c];
        return l === undefined || l === DRY ? null : l;
      }, still() ? 0.12 : saving() ? 0.4 : 1);
      if (!ready) for (const m of on.sea.meshes) m.visible = false; else on.sea.meshes[on.sea.meshes.length - 1].visible = true;
    },
  };
};
