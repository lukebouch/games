// The browser's side of getting wet: your own meter and the drops on your screen, and water running off whoever else is
// soaked, so that anyone can see who is nearly out.
import { still } from '../../../kit/canvas/motion.ts';
import type { Show } from '../parts.ts';
import { DRIES, SOAK, SODDEN } from './rules.ts';
import { drenched, dried } from './sounds.ts';

/** How far off drips are drawn, in metres, how long one takes to fall, in seconds, and the most that anyone has. */
const SEEN = 45;
const FALLS = 0.55;
const DRIPS = 7;
const BLUES = ['#8fe2ff', '#4cc3f5', '#c9f3ff'] as const;
/** The same number each time for the same drip, from 0 to 1. */
const chance = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

export const showSoak: Show = ({ field, hud, myId, me, now, tell }) => {
  const wet = new Map<number, number>();
  let mine = 0;
  let shown = -1;
  const veil = document.createElement('div');
  veil.className = 'sd-wet';
  veil.ariaHidden = 'true';
  // Under everything there is to read.
  hud.prepend(veil);
  return {
    view(v) {
      wet.clear();
      for (let i = 0; i < v.soaks.length; i += SOAK) wet.set(v.soaks[i], v.soaks[i + 1] / 100);
      const n = me() && v.phase === 'play' ? (wet.get(myId) ?? 0) : 0;
      // Drying is slow and only ever goes down, so any more than there was is a hit.
      if (n > mine + 0.01) tell(drenched(n), 0, 0.8);
      else if (!n && mine > 0 && mine < DRIES * 30 + 0.02 && me()) tell(dried, 0, 0.6);
      mine = n;
    },
    frame() {
      const n = Math.round(mine * 50) / 50;
      if (n !== shown) {
        shown = n;
        veil.style.setProperty('--wet', `${n}`);
        veil.hidden = !n;
      }
    },
    meters: () => (mine ? [{ label: 'Soaked', n: Math.round(mine * 50) / 50, c: '#38b6f2', low: mine >= SODDEN }] : []),
    draw(_, light, at) {
      const t = now();
      const { rig: r } = field.things;
      const c = field.cam.position;
      const calm = still();
      field.things.light = light;
      for (const [id, n] of wet) {
        const p = id === myId ? undefined : at(id);
        if (!p || Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) > SEEN || !field.inView(p.x, p.y + 1, p.z, 1.5)) continue;
        for (let i = 0; i < Math.ceil(n * DRIPS); i++) {
          const go = t / FALLS + chance(id, i);
          const turn = Math.floor(go);
          const f = calm ? 0.4 : go - turn;
          const a = chance(id + turn, i + 9) * Math.PI * 2;
          const from = 0.5 + chance(id - turn, i + 3);
          const s = 0.045 + 0.035 * chance(i, turn);
          r.reset()
            .move(p.x + Math.cos(a) * 0.34, p.y + from - from * f * f, p.z + Math.sin(a) * 0.34)
            .box(s, s * (1 + f), s, BLUES[i % 3]);
        }
      }
    },
  };
};
