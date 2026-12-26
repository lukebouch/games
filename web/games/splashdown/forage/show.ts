// The browser's side of what grows wild: the plants, clouds of spores, and what eating something looks and sounds like,
// on others and through your own eyes.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Meter } from '../screen/hud.ts';
import type { Outfit } from '../screen/models.ts';
import { ALIVE, GROUNDED } from '../fight/messages.ts';
import type { World } from '../../../engine/world.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { cloudAt, clouds, type Prop } from '../arms/rules.ts';
import { haze, smoke } from '../arms/things.ts';
import type { Show, Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { DAYS } from '../skies/days.ts';
import { DOWNWIND, today } from '../skies/today.ts';
import { landOf } from '../wildlife/land.ts';
import { met } from './ball.ts';
import { Bed } from './bed.ts';
import { BOW, Bits, HONEY, ICE, SCORCH, SKID } from './bits.ts';
import { grown, type Grown } from './place.ts';
import { SPORES } from './models.ts';
import {
  ATE,
  EFFECTS,
  FROG,
  FROST,
  GLOW,
  HEAD,
  HICCUP,
  HONK,
  HOP,
  HOT,
  ITCH,
  LIGHT,
  LUNGS,
  NAMELESS,
  PUFF,
  PUFFBALL,
  RAINBOW,
  REEK,
  SEASONS,
  SLIP,
  STUCK,
  lasting,
  plantOf,
  type Effect,
  type Id,
} from './plants.ts';
import * as S from './sounds.ts';
import { HIC, icy } from './step.ts';
import { altered, bee, hue, type Worn } from './worn.ts';
import './style.css';

/** How far off what comes off people is bothered with, in metres, and off the plants themselves. */
const SEEN = 70;
const STIRS = 17;
/** Seconds after a bite that it starts to work, and how many before its end that there is word of it. */
const BITE = 0.5;
const WARN = 2.5;
/** Seconds each piece of the bees is, and ticks between two honks. */
const HUM = 1;
const HONKS = 230;
/** Metres to a step. */
const STEP = 0.72;
/** How each sounds as it starts to work, and as it is over. */
const STARTS: Record<Effect, S.Heard> = {
  [HOT]: S.kettle,
  [GLOW]: S.glimmer,
  [LIGHT]: S.lift,
  [REEK]: S.pong,
  [STUCK]: S.squelch,
  [LUNGS]: S.gulp,
  [HOP]: S.boing,
  [SLIP]: S.whoops,
  [FROST]: S.freeze,
  [FROG]: S.ribbit,
  [HONK]: S.honk,
  [ITCH]: S.scratch,
  [HEAD]: S.swelling,
  [HICCUP]: S.hiccup,
  [RAINBOW]: S.lift,
};
const ENDS: Partial<Record<Effect, S.Heard>> = {
  [HOT]: S.quench,
  [HEAD]: S.raspberry,
  [LUNGS]: S.raspberry,
  [FROST]: S.crack,
};
/** How crisp each is to bite, 0 to 1, and what crumbs of it look like. */
const BITES: Record<Id, readonly [crisp: number, c: string]> = {
  pepper: [0.8, '#f03a1e'],
  lantern: [0.1, '#24a59c'],
  clock: [0.2, '#ffffff'],
  garlic: [0.7, '#7cc255'],
  honey: [0.05, '#ffb52e'],
  grape: [0.5, '#7a5cff'],
  puffball: [0, SPORES],
  bean: [1, '#d98a3a'],
  jack: [0, '#a8642c'],
  ice: [1, '#bfeeff'],
  frogbit: [0.6, '#6fc93f'],
  goosegrass: [0.7, '#5fae44'],
  rosehip: [0.8, '#f0304a'],
  nameless: [0.4, '#ff7ac0'],
};

/**
 * Someone with something at work in them, as drawn here. `ate` is the tick they began, `gone` how far they have come
 * since the last step, and `due` is when the next of whatever comes off them is.
 */
type Eater = Worn & {
  ate: number;
  plant: number;
  began: number;
  warned: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  placed: boolean;
  ground: boolean;
  gone: number;
  foot: 1 | -1;
  due: number;
  again: number;
  hum: number;
  hics: number;
  from: Outfit | null;
  wears: Outfit | null;
};
/**
 * What someone who glows is lit by, the light of lamps in red, green and blue and that of the day, and how far it goes
 * towards that.
 */
const GLOWS: [number, number, number, number] = [0, 0, 0, 0];
const GREENISH = [0.42, 0.95, 0.8, 0.45] as const;
const LIT: Light = [0.8, 0.8, 0.8, 0];

export const showForage: Show = s => {
  const { field, myId, tell, burst } = s;
  const bed = new Bed(field);
  const bits = new Bits();
  const people = new Map<number, Eater>();
  const gone = new Set<number>();
  let v: View | null = null;
  let sown: number[] | null = null;
  let plants: Grown[] = [];
  let ripe: Grown[] = [];
  let food: Grown[] = [];
  let balls: Grown[] = [];
  let near: Grown[] = [];
  let from: World | null = null;
  let time = 0;
  let step = 0;
  let tick = 0;
  let looked = 0;
  let crowd = 0;
  let eats = -1;
  let was: { ate: number[] | null; puffs: number[] | null; foraged: number[] | null } = {
    ate: null,
    puffs: null,
    foraged: null,
  };
  let puffs: { prop: Prop; popped: boolean; sneeze: number }[] = [];
  let lit: { w: World | null; light: Light } | null = null;
  const wind: [number, number] = [2, 0.7];
  const later: { at: number; go(): void }[] = [];
  const glare = new Float32Array(4);
  /** Over the picture and under everything that is written on it: the dark made light, and the edges of their sight. */
  const air = document.createElement('div');
  const eyes = document.createElement('div');
  let shown = 0;
  let bright = 1;
  air.className = 'forage-air';
  eyes.className = 'forage-eyes';
  air.ariaHidden = eyes.ariaHidden = 'true';
  eyes.append(document.createElement('i'), document.createElement('i'));
  s.hud.prepend(air, eyes);

  const heard = (q: Eater, sound: S.Heard, loud: number) => {
    if (q.id === myId) tell(sound, 0, loud * 0.8);
    else if (q.placed) s.sound(sound, q.x, q.y + 1.2, q.z, loud, { follow: () => ({ x: q.x, y: q.y + 1.2, z: q.z }) });
  };
  const off = (wide: number) => (Math.random() - 0.5) * 2 * wide;
  const far = (x: number, y: number, z: number) => {
    const c = field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  };
  const shine = (on: boolean) => {
    field.things.light = on ? LIT : day;
  };
  let day: Light = LIT;
  /** Whether you look out of your own eyes, rather than at yourself from behind. */
  const inside = () => {
    const m = s.me();
    const c = field.cam.position;
    return !!m && Math.hypot(c.x - m.x, c.z - m.z) < 0.5 && c.y - m.y < 2.1;
  };

  function begin(id: number, k: Effect, at: number, plant: number, quiet: boolean) {
    const q: Eater = {
      id,
      k,
      ate: at,
      plant,
      on: 0,
      t: 0,
      air: false,
      jolt: 0,
      shine,
      began: quiet ? time - 9 : time + BITE,
      warned: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      placed: false,
      ground: true,
      gone: 0,
      foot: 1,
      due: 0,
      again: 1.5,
      hum: 0,
      hics: -1,
      from: null,
      wears: null,
    };
    people.set(id, q);
    if (quiet) return;
    const [crisp, c] = BITES[plantOf(plant).id as Id];
    // Where they are isn't known until they are next drawn.
    later.push(
      {
        at: time + 0.02,
        go() {
          heard(q, S.crunch(crisp), 0.9);
          if (q.placed) burst([q.x, q.y + 1.5, q.z], [0, 0.6, 0], c, 9, 0.5, false);
        },
      },
      {
        at: q.began,
        go() {
          if (people.get(id) === q) {
            heard(q, STARTS[k], 1);
            poof(q, 14);
          }
        },
      },
    );
  }
  function over(q: Eater) {
    const p = v!.players.find(p => p.id === q.id);
    if (!p || !(p.f & ALIVE) || v!.phase !== 'play') return;
    heard(q, ENDS[q.k] ?? S.settle, 0.7);
    poof(q, 8);
  }
  /** A little of whatever it is flies off them all at once. */
  function poof(q: Eater, n: number) {
    if (!q.placed || far(q.x, q.y, q.z) > SEEN) return;
    const sort = {
      [HOT]: 'steam',
      [GLOW]: 'spore',
      [LIGHT]: 'seed',
      [REEK]: 'whiff',
      [STUCK]: 'drip',
      [LUNGS]: 'bubble',
      [HOP]: 'dust',
      [SLIP]: 'slime',
      [FROST]: 'frost',
      [FROG]: 'slime',
      [HONK]: 'feather',
      [ITCH]: 'spot',
      [HEAD]: 'spot',
      [HICCUP]: 'bubble',
      [RAINBOW]: 'dot',
    } as const;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const d = 0.3 + 0.12 * (i % 3);
      bits.add(
        sort[q.k],
        q.x + Math.cos(a) * d,
        q.y + 0.6 + (i % 5) * 0.28,
        q.z + Math.sin(a) * d,
        Math.cos(a) * 1.3,
        0.8 + (i % 3) * 0.4,
        Math.sin(a) * 1.3,
      );
    }
  }
  /** What comes off them as they go, and what they leave behind. */
  function trail(q: Eater, dt: number, w: World | null) {
    const { k } = q;
    const v2 = q.vx * q.vx + q.vz * q.vz;
    const pace = Math.sqrt(v2);
    const mine = q.id === myId && inside();
    const quiet = still();
    const yaw = Math.atan2(-q.vx, -q.vz);
    const c = Math.cos(yaw);
    const n = Math.sin(yaw);
    q.gone += pace * dt;
    q.due -= dt * (quiet ? 0.25 : 1);
    q.again -= dt;
    const due = (each: number) => {
      if (q.due > 0) return false;
      q.due = each * (0.7 + 0.6 * Math.random());
      return true;
    };
    const stepped = q.ground && q.gone > STEP;
    if (stepped) {
      q.gone = 0;
      q.foot = q.foot === 1 ? -1 : 1;
    }
    const fx = q.x + c * 0.15 * q.foot;
    const fz = q.z - n * 0.15 * q.foot;
    const up = q.y + 0.9;
    switch (k) {
      case HOT:
        if (stepped) {
          bits.mark(SCORCH, fx, q.y, fz, yaw);
          heard(q, S.sizzle, 0.4);
        }
        if (due(0.05)) {
          bits.add('flame', q.x + off(0.2), q.y + 0.1, q.z + off(0.2), off(0.4), 0.4, off(0.4));
          if (Math.random() < 0.3 && !mine)
            bits.add('steam', q.x + off(0.25), q.y + 1.8, q.z + off(0.25), off(0.4), 0.6, off(0.4));
        }
        break;
      case GLOW:
        if (due(0.13))
          bits.add('spore', q.x + off(0.5), q.y + 0.3 + Math.random() * 1.5, q.z + off(0.5), off(0.25), 0.1, off(0.25));
        break;
      case LIGHT:
        if (due(mine ? 0.35 : 0.5)) {
          const a = Math.random() * 6.28;
          const d = mine ? 1.6 + Math.random() * 2 : 0.6;
          bits.add(
            'seed',
            q.x + Math.cos(a) * d - wind[0] * 0.5,
            q.y + 1.4 + Math.random() * 1.2,
            q.z + Math.sin(a) * d - wind[1] * 0.5,
            q.vx * 0.5 + wind[0],
            0.2,
            q.vz * 0.5 + wind[1],
            mine ? 0.7 : 1,
          );
        }
        break;
      case REEK:
        if (due(0.12))
          bits.add(
            'whiff',
            q.x + off(0.35),
            q.y + 0.5 + Math.random() * 1.2,
            q.z + off(0.35),
            off(0.3),
            0.3,
            off(0.3),
            mine ? 0.6 : 1,
          );
        break;
      case STUCK:
        if (stepped) {
          bits.mark(HONEY, fx, q.y, fz, yaw);
          heard(q, S.squelch, 0.35);
          for (let i = 0; i < 2; i++) bits.add('drip', fx, q.y + 0.1, fz, off(0.7), 1.6, off(0.7));
        }
        if (due(0.4)) bits.add('drip', q.x + off(0.3), up, q.z + off(0.3));
        if ((q.hum -= dt) <= 0) {
          q.hum = HUM / 2;
          heard(q, S.bees, 0.55);
        }
        break;
      case LUNGS:
        if (due(q.y < -0.5 || (w && icyTop(w, q) > q.y + 1.2) ? 0.12 : 1.1) && !mine)
          bits.add('bubble', q.x + off(0.15), q.y + 1.5, q.z + off(0.15), off(0.4), 0.4, off(0.4));
        break;
      case SLIP:
        if ((q.ground && q.gone > 0.5) || stepped) {
          q.gone = 0;
          bits.mark(SKID, q.x, q.y, q.z, yaw);
        }
        if (pace > 3 && due(0.07))
          bits.add(
            'slime',
            q.x + off(0.2),
            q.y + 0.08,
            q.z + off(0.2),
            -q.vx * 0.15 + off(0.8),
            1.4,
            -q.vz * 0.15 + off(0.8),
          );
        if (pace > 7.4 && q.again < 0) {
          q.again = 5;
          heard(q, S.whoops, 0.6);
        }
        break;
      case FROST: {
        const y = w ? icy(w, { x: q.x, z: q.z, tide: s.me()?.tide }, q.y + 0.4) : null;
        if (q.ground && y !== null && Math.abs(y - q.y) < 0.16) {
          if (q.gone > 0.42 || q.again < 0) {
            for (const side of [0, 1, -1])
              bits.mark(
                ICE,
                q.x + q.vx * 0.13 + c * side * 0.62 + off(0.12),
                y + 0.004 * side,
                q.z + q.vz * 0.13 - n * side * 0.62 + off(0.12),
                yaw + off(0.5),
              );
            if (q.gone > 0.42) heard(q, S.freeze, 0.3);
            q.gone = 0;
            q.again = 1.3;
          }
        }
        if (due(0.12))
          bits.add('frost', q.x + off(0.4), q.y + 0.4 + Math.random() * 1.4, q.z + off(0.4), off(0.3), 0, off(0.3));
        break;
      }
      case ITCH:
        if (q.again < 0) {
          q.again = pace < 1 ? 0.7 : 2.2;
          heard(q, S.scratch, 0.5);
          for (let i = 0; i < 4; i++)
            bits.add('spot', q.x + off(0.35), up + off(0.6), q.z + off(0.35), off(1), 0.6, off(1));
        }
        break;
      case HONK: {
        const n = Math.floor((tick + q.id * 71) / HONKS);
        if (n !== q.hics) {
          if (q.hics >= 0) honk(q);
          q.hics = n;
        }
        break;
      }
      case HICCUP: {
        const t = lasting(HICCUP) - (tick - q.ate);
        const n = Math.floor((t + (HIC >> 1)) / HIC);
        if (n !== q.hics) {
          if (q.hics >= 0) {
            heard(q, S.hiccup, 1);
            q.jolt = 1;
            const a = q.id === myId ? s.yaw() : yaw;
            for (let i = 0; i < 5; i++)
              bits.add(
                'bubble',
                q.x - Math.sin(a) * 0.7,
                q.y + 1.5,
                q.z - Math.cos(a) * 0.7,
                off(0.9) - Math.sin(a),
                0.6,
                off(0.9) - Math.cos(a),
              );
          }
          q.hics = n;
        }
        break;
      }
      case RAINBOW:
        if (q.gone > 0.48 || (!q.ground && pace > 2 && due(0.07))) {
          q.gone = 0;
          bits.mark(BOW, q.x - n * -0.35, q.y - 0.05, q.z - c * -0.35, yaw);
          q.hics++;
          if (q.hics % 3 === 0) heard(q, S.dab(q.hics / 3), 0.5);
        }
        break;
    }
  }
  const icyTop = (w: World, q: Spot) => icy(w, { x: q.x, z: q.z, tide: s.me()?.tide }, 1e3) ?? -Infinity;
  function honk(q: Eater) {
    heard(q, S.honk, 0.9);
    q.jolt = 1;
    if (far(q.x, q.y, q.z) < SEEN) {
      for (let i = 0; i < 2; i++)
        bits.add('feather', q.x + off(0.3), q.y + 1.1, q.z + off(0.3), off(1.2), 1.2, off(1.2));
    }
  }
  /** Off the ground, or back on it. */
  function leapt(q: Eater) {
    if (q.k === HOP) {
      heard(q, S.boing, 0.55);
      for (let i = 0; i < 4; i++) bits.add('dust', q.x + off(0.2), q.y + 0.05, q.z + off(0.2), off(1.6), 0.4, off(1.6));
    } else if (q.k === FROG && q.vx * q.vx + q.vz * q.vz > 9) heard(q, S.ribbit, 0.8);
    else if (q.k === HONK) honk(q);
  }
  /** What goes on round the plants near by, now and then. */
  function stirs(dt: number) {
    const t = s.now();
    const quiet = still() ? 0.2 : 1;
    for (const g of near) {
      const id = plantOf(g.kind).id as Id;
      const by = (each: number) => Math.random() < (dt / each) * quiet;
      if (id === 'lantern' && by(0.55))
        bits.add('spore', g.x + off(0.35), g.y + 0.5, g.z + off(0.35), off(0.15), 0.14, off(0.15), 0.8);
      else if (id === 'clock' && by(1.9)) bits.add('seed', g.x, g.y + 1, g.z, wind[0] * 0.4, 0.5, wind[1] * 0.4, 0.8);
      else if (id === 'grape' && by(1.6)) bits.add('bubble', g.x + off(0.2), g.y + 1, g.z + off(0.2), 0, 0.3, 0, 0.6);
      else if (id === 'ice' && by(0.9))
        bits.add('glint', g.x + off(0.3), g.y + 0.3 + Math.random() * 0.3, g.z + off(0.3));
      else if (id === 'nameless' && by(0.5))
        bits.add('mote', g.x + off(0.35), g.y + 0.6, g.z + off(0.35), off(0.2), 0.15, off(0.2));
      else if (id === 'pepper' && by(1.3)) bits.add('steam', g.x + off(0.3), g.y + 0.6, g.z + off(0.3), 0, 0.3, 0, 0.5);
      else if (id === 'honey') {
        const r = field.things.rig;
        const x = g.x + Math.sin(g.yaw) * 0.35;
        const z = g.z + Math.cos(g.yaw) * 0.35;
        if (field.inView(x, g.y + 1.6, z, 1.2)) {
          for (let i = 0; i < 4; i++) {
            const a = t * (1.5 + i * 0.35) + i * 1.7;
            const d = 0.32 + 0.14 * Math.sin(t * 1.3 + i * 2);
            bee(
              r
                .reset()
                .move(x + Math.cos(a) * d, g.y + 1.6 + 0.35 * Math.sin(t * 1.9 + i * 2.6), z + Math.sin(a) * d)
                .ry(-a),
              t + i,
            );
          }
        }
      } else if (id === 'bean') {
        // One of them has got out, and can't make up its mind which way to go.
        const u = t * 1.7 + g.n;
        const h = Math.floor(u);
        const f = u - h;
        const spot = (i: number, o: number) => 0.42 * Math.sin(i * 2.4 + o);
        const at = (o: number) => spot(h, o) + (spot(h + 1, o) - spot(h, o)) * f;
        const x = g.x + at(0);
        const z = g.z + at(1.6);
        if (field.inView(x, g.y + 0.2, z, 0.3))
          field.things.rig
            .reset()
            .move(x, g.y + 0.06 + f * (1 - f) * 1.5, z)
            .ry(h)
            .rx(f * 6.28)
            .box(0.13, 0.09, 0.09, '#d98a3a')
            .box(0.05, 0.095, 0.095, '#c9702a');
      }
    }
    // Its owners are to be heard from a little way off.
    if ((crowd -= dt) <= 0) {
      crowd = HUM / 2;
      const g = near.find(g => plantOf(g.kind).id === 'honey');
      if (g) s.sound(S.bees, g.x, g.y + 1.6, g.z, 0.5);
    }
  }
  /** What it is like from the inside. */
  function through(dt: number) {
    const m = s.me();
    const a = m?.ate;
    const q = a && people.get(myId);
    const first = inside();
    const on = q && a && v?.phase === 'play' ? Math.min(1, q.on) : 0;
    const root = eyes.dataset;
    if (on > 0 && a) root.k = String(a.k);
    if (Math.abs(on - shown) > 0.01 || (on !== shown && (!on || on === 1))) {
      shown = on;
      eyes.style.opacity = String(Math.round(on * 100) / 100);
      eyes.style.visibility = on ? 'visible' : 'hidden';
    }
    eyes.classList.toggle('out', !first);
    if (q) eyes.classList.toggle('jolt', q.jolt > 0.5 && !still());
    // The darker it is where they are, the more there is to be made of it.
    let to = 1;
    if (on > 0 && a!.k === GLOW) {
      const c = field.cam.position;
      const h = world()?.heavens;
      field.light(c.x, c.y, c.z, glare);
      const l = glare[3] * (h?.moon ? 0.35 : h ? Math.min(1, (h.light[0] + h.light[1] / 2) / 3.8) : 1) + glare[1] * 0.6;
      to = 1.05 + 2.3 * on * Math.max(0, 1 - l) ** 1.4;
    }
    const k = bright + (to - bright) * (1 - Math.exp(-dt * 4));
    if (Math.abs(k - bright) > 0.004 || (to === 1 && bright !== 1)) {
      bright = Math.abs(k - to) < 0.01 ? to : k;
      air.style.backdropFilter = bright > 1.01 ? `brightness(${bright.toFixed(2)}) saturate(.85)` : '';
      air.style.visibility = bright > 1.01 ? 'visible' : 'hidden';
    }
  }
  const { world } = s;
  return {
    is: 'plant',
    view(next, own) {
      const fresh = !v;
      v = next;
      eats = own.eats ?? -1;
      const w = world();
      if (w && (sown !== v.forage || from !== w)) {
        // The island as it is with the day's visitors on it is another world, though nothing grows elsewhere for it.
        sown = v.forage;
        from = w;
        plants = grown(landOf(w), sown);
        ripe = plants.filter(g => g.ripe);
        food = ripe.filter(g => g.kind !== PUFFBALL);
        balls = ripe.filter(g => g.kind === PUFFBALL);
        bed.sow(plants);
        gone.clear();
        was.foraged = null;
        near = [];
      }
      if (was.foraged !== v.foraged) {
        const told = was.foraged !== null;
        was.foraged = v.foraged;
        for (const n of v.foraged) {
          if (!gone.has(n)) {
            gone.add(n);
            bed.pick(n);
            if (told) {
              const g = plants.find(g => g.n === n);
              if (g && g.kind !== PUFFBALL)
                burst([g.x, g.y + 0.5, g.z], [0, 1, 0], BITES[plantOf(g.kind).id as Id][1], 6, 0.4, false);
            }
          }
        }
      }
      if (was.ate !== v.ate) {
        was.ate = v.ate;
        const l = v.ate;
        const seen = new Set<number>();
        for (let i = 0; i < l.length; i += ATE) {
          seen.add(l[i]);
          if (people.get(l[i])?.ate !== l[i + 2]) begin(l[i], l[i + 1] as Effect, l[i + 2], l[i + 3], fresh);
        }
        for (const [id, q] of people) {
          if (!seen.has(id)) {
            over(q);
            people.delete(id);
          }
        }
      }
      if (was.puffs !== v.puffs) {
        was.puffs = v.puffs;
        const had = puffs;
        puffs = [];
        for (let i = 0; i < v.puffs.length; i += PUFF) {
          const n = v.puffs[i];
          const at = v.puffs[i + 1];
          const old = had.find(p => p.prop.id === n);
          const g = plants.find(g => g.n === n);
          if (old) puffs.push(old);
          else if (g)
            puffs.push({
              prop: { id: n, kind: 'smoke', by: 0, at, x: g.x, y: g.y - 0.3, z: g.z, yaw: 0, n: 0 },
              popped: fresh,
              sneeze: 0.8,
            });
        }
      }
    },
    frame(dt, at) {
      time += dt;
      step = dt;
      tick = at;
      for (let i = later.length - 1; i >= 0; i--) {
        if (time >= later[i].at) later.splice(i, 1)[0].go();
      }
      if (!v) return;
      const c = field.cam.position;
      if ((looked -= dt) <= 0) {
        looked = 0.4;
        near = plants.filter(g => g.ripe && !gone.has(g.n) && Math.hypot(g.x - c.x, g.y - c.y, g.z - c.z) < STIRS);
        const k = 1.7 * today(v)!.wind;
        wind[0] = DOWNWIND[0] * k;
        wind[1] = DOWNWIND[1] * k;
      }
      const d = DAYS[v.sky[0]] ?? DAYS[0];
      bed.update(dt, c, Math.tan((field.cam.fov * Math.PI) / 360) / 0.754, SEASONS.indexOf(d.season), !!d.white);
      for (const p of puffs) {
        const { prop: q } = p;
        if (tick < q.at) continue;
        if (!p.popped) {
          p.popped = true;
          s.sound(S.poof, q.x, q.y + 0.6, q.z, 1.3);
          burst([q.x, q.y + 0.6, q.z], [0, 1, 0], SPORES, 26, 1.4, false);
        }
        p.sneeze -= dt;
      }
      through(dt);
    },
    draw(_now, light, at) {
      if (!v) return;
      const { things, streaks: film, cam } = field;
      const w = world();
      const dt = step;
      step = 0;
      day = light;
      for (const q of people.values()) {
        const p = at(q.id);
        const told = v.players.find(p => p.id === q.id);
        const m = q.id === myId ? s.me() : null;
        const since = time - q.began;
        const left = (m?.ate ? m.ate.t : lasting(q.k) - (tick - q.ate)) * TICK;
        q.t = s.now() + q.id * 1.37;
        q.on = since <= 0 ? 0 : Math.max(0, Math.min(1, since / 0.45, left / 0.5));
        q.jolt *= Math.exp(-dt * 4);
        if (!p || !told || !(told.f & ALIVE)) {
          q.placed = false;
          continue;
        }
        if (dt > 0) {
          const e = q.placed ? 1 - Math.exp(-dt * 16) : 1;
          const to = (d: number) => (q.placed ? Math.max(-30, Math.min(30, d / dt)) : 0);
          q.vx += (to(p.x - q.x) - q.vx) * e;
          q.vy += (to(p.y - q.y) - q.vy) * e;
          q.vz += (to(p.z - q.z) - q.vz) * e;
        }
        q.x = p.x;
        q.y = p.y;
        q.z = p.z;
        q.placed = true;
        const ground = m ? m.ground : !!(told.f & GROUNDED);
        if (q.ground && !ground && q.vy > -1) leapt(q);
        q.ground = ground;
        q.air = !ground;
        if (left < WARN && !q.warned) {
          q.warned = true;
          if (m) tell(q.k === FROST ? S.crack : S.settle, 0, 0.55);
        }
        if (dt > 0 && since > 0 && far(q.x, q.y, q.z) < SEEN) trail(q, dt, w);
        // What goes round their head goes round yours.
        if (m && q.k === STUCK && inside()) {
          for (let i = 0; i < 3; i++) {
            const a = q.t * (1.3 + i * 0.4) + i * 2.1;
            const d = 0.95 + 0.2 * Math.sin(q.t + i);
            bee(
              things.rig
                .reset()
                .move(
                  cam.position.x + Math.cos(a) * d,
                  cam.position.y + 0.16 + 0.24 * Math.sin(q.t * 2.1 + i * 2),
                  cam.position.z + Math.sin(a) * d,
                )
                .ry(-a),
              q.t + i,
            );
          }
        }
      }
      if (dt > 0) stirs(dt);
      bits.draw(field, dt, light, wind);
      if (puffs.length) {
        if (lit?.w !== w) lit = { w, light: haze(w) };
        things.light = film.light = lit!.light;
        const high = Math.tan((cam.fov * Math.PI) / 360);
        const e = cam.position;
        for (const p of puffs) {
          if (tick < p.prop.at) continue;
          const c = cloudAt(p.prop, tick);
          if (c.k > 0.03 && field.inView(c.x, c.y, c.z, 6))
            smoke(
              things.rig.reset().move(c.x, c.y, c.z),
              film.rig.reset().move(c.x, c.y, c.z),
              SPORES,
              c.k,
              s.now(),
              e.x - c.x,
              e.y - c.y,
              e.z - c.z,
              cam.rotation.y,
              cam.rotation.x,
              high * cam.aspect,
              high,
            );
          // Nobody can stand in it for long and keep it to themselves.
          if (p.sneeze > 0 || c.k < 0.5) continue;
          p.sneeze = 1.3 + Math.random() * 1.9;
          const inIt = v.players.filter(o => {
            const a = o.f & ALIVE ? at(o.id) : undefined;
            return a && Math.hypot(a.x - c.x, a.z - c.z) < 2.2 && Math.abs(a.y + 1 - c.y) < 2.4;
          });
          const o = inIt[Math.floor(Math.random() * inIt.length)];
          const a = o && at(o.id);
          if (a) {
            if (o.id === myId) tell(S.sneeze, 0, 0.7);
            else s.sound(S.sneeze, a.x, a.y + 1.5, a.z, 1);
          }
        }
        things.light = film.light = light;
      }
    },
    alter(id, o) {
      const q = people.get(id);
      if (!q || !o || q.on <= 0) return null;
      if (q.from !== o) {
        q.from = o;
        q.wears = altered(o, q);
      }
      // They are lit from inside, whatever the light they stand in.
      if (q.k === GLOW) {
        const l = field.things.light;
        for (let i = 0; i < 4; i++) GLOWS[i] = l[i] + (GREENISH[i] - l[i]) * q.on;
        field.things.light = GLOWS;
      }
      day = field.things.light;
      return q.wears;
    },
    ask() {
      // Only the server says what is in reach, and that a press would be for it.
      const g = eats < 0 || !s.me() || gone.has(eats) ? undefined : food.find(g => g.n === eats);
      return g
        ? `${forDevice({ keys: 'Press G', pad: 'Press Left', touch: 'Tap Take' })} to eat ${g.kind === NAMELESS ? 'the berry' : `the ${plantOf(g.kind).name}`}`
        : null;
    },
    meters(): Meter[] {
      const a = s.me()?.ate;
      return a
        ? [
            {
              label: EFFECTS[a.k].label,
              n: Math.ceil((a.t / a.of) * 50) / 50,
              c: a.k === RAINBOW && !still() ? hue(time * 2) : EFFECTS[a.k].c,
              low: a.t * TICK < WARN + 0.5,
            },
          ]
        : [];
    },
    blocks: (ox, oy, oz, dx, dy, dz) => met(balls, gone, ox, oy, oz, dx, dy, dz)?.f ?? null,
    soft: at =>
      balls.some(g => Math.abs(g.x - at[0]) < 0.6 && Math.abs(g.y + 0.3 - at[1]) < 0.6 && Math.abs(g.z - at[2]) < 0.6),
    veils: (...way) => puffs.some(p => tick >= p.prop.at && clouds(p.prop, tick, ...way)),
  };
};
