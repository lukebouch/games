// Birds and bats: wings that fold, and two thin legs.
import type { Rig } from '../../../kit/three/rig.ts';
import { SIDES, TAU, mix, type Pose } from './bones.ts';

export type Wing = {
  /** From the middle, over the hips, and along, to where it is joined on. */
  at: readonly [x: number, y: number, z: number];
  /** How long each half of one is, how broad where it is joined on and at the tip, and their colours. */
  inner: number;
  outer: number;
  broad: number;
  tip: number;
  c: readonly [string, string];
  /** Beats a second, and how much of the time it only glides. */
  beat: number;
  glide: number;
  /** Feathers spread like fingers at the tip, and a stripe along the back edge. */
  fingers?: string;
  edge?: string;
};
/** Both of its wings: folded along its sides, or beating. */
export function wings(r: Rig, p: Pose, w: Wing) {
  const open = p.spread;
  const glides = (w.glide && Math.sin(p.t * 0.9 + p.n * 1.9) < w.glide * 2 - 1) || p.t === 0;
  const turn = p.t * w.beat * TAU + p.n * 2.1;
  const flap = glides ? 0.16 : Math.sin(turn) * 0.62 + 0.1;
  const tip = glides ? 0.1 : Math.sin(turn - 0.9) * 0.55;
  const k = 0.5 + 0.5 * open;
  const a = w.inner * k;
  const b = w.outer * k;
  const thick = 0.05 + 0.05 * (1 - open);
  for (const s of SIDES) {
    r.push()
      .move(s * w.at[0], w.at[1], w.at[2])
      .ry(-s * (1 - open) * 1.5)
      .rz(s * open * flap);
    if (open < 0.4) r.rz(-s * (0.4 - open) * 0.5);
    r.box(
      a * 1.05,
      thick + 0.12 * (1 - open),
      w.broad * (0.45 + 0.55 * open),
      w.c[0],
      (s * a) / 2,
      0,
      w.broad * 0.12 * open,
    );
    if (w.edge && p.far < 2)
      r.box(a * 1.04, thick * 0.8, w.broad * 0.3, w.edge, (s * a) / 2, -0.008, w.broad * 0.5 * open);
    r.move(s * a, 0, 0).rz(s * open * tip);
    r.box(
      b,
      thick * 0.9 + 0.08 * (1 - open),
      mix(w.broad * 0.4, w.tip, open),
      w.c[1],
      (s * b) / 2,
      0,
      w.broad * 0.1 * open,
    );
    if (w.fingers && open > 0.5 && !p.far) {
      for (let i = 0; i < 4; i++)
        r.push()
          .move(s * b, 0, (i - 1.2) * w.tip * 0.26)
          .ry(-s * (i - 1.2) * 0.2)
          .rz(s * 0.16)
          .box(b * 0.5, thick * 0.6, w.tip * 0.15, w.fingers, s * b * 0.24)
          .pop();
    }
    r.pop();
  }
}
/** Two thin legs. */
export type Shanks = {
  /** How far up its hips are, and how far out. */
  hip: number;
  out: number;
  /** How thick they are, how big its feet are, and what colour. */
  shank: number;
  foot: number;
  leg: string;
};
/** Both of them taking steps, `y0` being how high its hips are now, or tucked away in the air. */
export function shanks(r: Rig, p: Pose, { hip, out: x, shank: t, foot, leg: c }: Shanks, y0: number) {
  if (p.off > 0.05 || p.spread > 0.7) {
    if (!p.far) {
      for (const s of SIDES) r.box(t, t, hip * 0.8, c, s * x, y0 - 0.02, hip * 0.5);
    }
    return;
  }
  if (p.far > 1) return;
  const long = hip * (2.2 + p.gait * 0.9) + p.v * 0.03;
  const duty = 0.6 - p.gait * 0.1;
  for (const s of SIDES) {
    const at = (((p.s / long + (s < 0 ? 0 : 0.5)) % 1) + 1) % 1;
    const reach = ((duty * long) / 2) * p.go;
    const u = at < duty ? 0 : (at - duty) / (1 - duty);
    const goes = at < duty ? reach * ((at / duty) * 2 - 1) : mix(reach, -reach, u);
    const z = p.go < 0.02 ? 0 : goes;
    const up = Math.sin(u * Math.PI) * hip * 0.4 * p.go;
    const y = p.floor(s * x, z);
    r.limb(s * x, y0, 0, s * x, y + up + 0.02, z, t, c);
    if (!p.far)
      r.push()
        .move(s * x, y + up, z)
        .rx(up ? 0.6 : 0)
        .up(foot, 0.03, foot * 1.15, c, 0, 0, -foot * 0.35)
        .pop();
  }
}
