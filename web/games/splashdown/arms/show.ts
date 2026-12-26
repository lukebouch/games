// The browser's side of what is thrown or set down, and of whoever is a bush.
import { still } from '../../../kit/canvas/motion.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { GRENADE, SENTRY } from '../fight/numbers.ts';
import type { Pocket } from '../screen/given.ts';
import { NAMES, type Thing } from '../gear.ts';
import { itemOf, thingIn } from '../slots.ts';
import type { Show, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { RADAR } from '../rules.ts';
import { Hedge } from './bushes-shown.ts';
import { Flying } from './flying.ts';
import { Props } from './props.ts';
import { PAD, THINGS, isThrown, spotFor } from './rules.ts';
import { Haze } from './smoke.ts';
import { boing } from './sounds.ts';
import { inHand, pad, sprigs, sprinkler } from './things.ts';

/** Each as it is held, made once so that nothing is made each frame. */
const HOLDS = Object.fromEntries(
  THINGS.map(k => [k, (r, c) => inHand(r, k, c)] satisfies [Thing, Pocket['hold']]),
) as Record<Thing, NonNullable<Pocket['hold']>>;
/** What lights a thing that isn't there yet, and what is drawn of a tent. */
const GLOW = [0.5, 0.5, 0.5, 1] as const;
const OUTLINE = '#ffcf3f';
/** How fast up somebody goes who has just been thrown by a pad, in metres a second. */
const THROWN = PAD.up - 2;

export const showArms: Show = s => {
  const { field, world } = s;
  const props = new Props(s);
  const flying = new Flying(s);
  const hedge = new Hedge(s);
  const haze = new Haze();
  let v: View | null = null;
  let kit = { grenades: 0, sentries: 0 };
  /** How fast up you went in the last frame. */
  let rose = 0;
  return {
    view(next, o) {
      const first = !v;
      v = next;
      if (o.kit) kit = o.kit;
      props.view(v, first);
      flying.view(v.tossed, first);
      hedge.view(v.bushes);
    },
    frame(dt, at) {
      props.time += dt;
      props.tick = at;
      const m = s.me();
      // Your own goes off as you do, without waiting for word of it.
      if (m && m.vy > THROWN && rose < THROWN && m.pads) {
        props.sprang = props.time;
        s.tell(boing, 0, 0.9);
      }
      rose = m?.vy ?? 0;
      flying.frame(world(), at, props);
      props.frame();
    },
    draw(now, light, at) {
      if (!v) return;
      const { things, streaks: film } = field;
      const t = still() ? 0 : now;
      things.light = light;
      flying.draw(props.tick);
      props.draw(t);
      hedge.draw(v, t, at);
      if (v.phase === 'play') ghost(s);
      things.light = film.light = haze.in(world());
      props.smoke(t);
      things.light = film.light = light;
    },
    wear(id, r) {
      if (hedge.wears(id)) sprigs(r);
    },
    worn: () => (s.me()?.bush ? ['Bush'] : []),
    things() {
      const m = s.me();
      const all: Pocket[] = [];
      if (!m) return all;
      if (kit.grenades) all.push({ item: GRENADE, name: NAMES.grenades, n: kit.grenades, act: 'Throw' });
      if (kit.sentries) all.push({ item: SENTRY, name: NAMES.sentry, n: kit.sentries, act: 'Place' });
      if (!m.things) return all;
      for (const kind of THINGS) {
        const n = m.things[kind];
        const act = isThrown(kind) ? 'Throw' : 'Place';
        if (n) all.push({ item: itemOf(kind), name: NAMES[kind], n, act, hold: HOLDS[kind] });
      }
      return all;
    },
    used() {
      const kind = settable(s);
      if (kind && s.world() && !spot(s, kind)) s.say('No room for it here', false);
    },
    veils: (...way) => props.veils(...way),
    hides: id => hedge.is(id),
    dots() {
      const m = s.me();
      return m?.radar ? props.foes(m.x, m.z, RADAR) : [];
    },
    blocks: (...way) => props.blocks(...way),
  };
};
/** Where what is in hand would stand, if it is set down. */
function ghost(s: Stage) {
  const kind = settable(s);
  const p = kind && spot(s, kind);
  if (!p) return;
  const { things } = s.field;
  const r = things.rig.reset().move(p.x, p.y, p.z).ry(s.yaw());
  things.light = GLOW;
  if (kind === 'pad') pad(r, s.colour(s.myId));
  else if (kind === 'sprinkler') sprinkler(r, s.colour(s.myId));
  else outline(r);
}
/** The kind that is in hand, if it is one that is set down and they have any left. */
function settable(s: Stage) {
  const kind = thingIn(s.holding());
  return kind && !isThrown(kind) && s.me()?.things?.[kind] ? kind : null;
}
/** Where one would stand if they set it down now, or null if there is no room for it. */
function spot(s: Stage, kind: Thing) {
  const m = s.me();
  const w = s.world();
  return m && w ? spotFor(w, m, s.yaw(), kind) : null;
}
/** Only a tent's feet and its ridge, so as not to hide what it is wanted against. */
function outline(r: Rig) {
  for (const x of [-1.4, 1.4]) {
    r.box(0.06, 0.04, 2.5, OUTLINE, x, 0.04, 0);
    for (const z of [-1.25, 1.25])
      r.limb(x, 0, z, x, 1.05, z, 0.05, OUTLINE).limb(x, 1.05, z, 0, 2.2, z, 0.05, OUTLINE);
  }
  r.box(2.8, 0.04, 0.06, OUTLINE, 0, 0.04, -1.25).box(0.06, 0.06, 2.5, OUTLINE, 0, 2.2, 0);
}
