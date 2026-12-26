// What each kind of life does as it comes to think, and when something hits it or goes bang near by.
import type { Player } from '../../fight/players.ts';
import { gap, type Place } from '../haunts.ts';
import { YOUNG, type Life } from '../kinds.ts';
import { BOLT, GO } from '../way.ts';
import { pour, roost, soar } from './air.ts';
import { dig, takeCover } from './burrows.ts';
import { climb, spring } from './crags.ts';
import { pass, scatter, stare } from './graze.ts';
import { haul, launch } from './shore.ts';
import { crowd, warn } from './temper.ts';
import { prowl, shed } from './thieves.ts';
import { THINK, type Animal, type Herd, type Threat, type Wild } from './wild.ts';

/** What a herd does now, `t` being whoever is nearest to it. */
type Live = (w: Wild, h: Herd, now: number, t: Threat | null) => void;
/** For whoever keeps together on the ground: somebody too near or near by is seen to before anything else. */
const together =
  (alone: Live): Live =>
  (w, h, now, t) => {
    const { k } = h;
    for (const a of h.all) crowd(w, a, now);
    if (k.life === 'burrow' && dig(w, h, now, t)) return;
    if (t && t.d < k.flee && now >= h.calm) {
      scatter(w, h, t.p.body, k.temper || k.name === 'cow' ? GO : BOLT, { lead: t.a });
      return;
    }
    if (t && t.d < k.wary) {
      stare(w, h, now, t.p.body);
      return;
    }
    h.watched = Math.max(0, h.watched - THINK);
    alone(w, h, now, t);
  };
export const LIVES: Record<Life, Live> = {
  graze: together(pass),
  flock: together(pass),
  perch: together(pass),
  burrow: together(pass),
  thief: together(prowl),
  soar,
  cave: roost,
  crag: climb,
  shore: haul,
};

const flees = (w: Wild, h: Herd, from: Place) => scatter(w, h, from, BOLT);
/** Whatever a kind does about a bang, a twister or an avalanche. */
export const ALARMS: Record<Life, (w: Wild, h: Herd, from: Place, now: number) => void> = {
  graze: flees,
  flock: flees,
  perch: flees,
  soar: flees,
  burrow: takeCover,
  shore: launch,
  thief() {},
  cave: (w, h, _, now) => pour(w, h, now),
  crag(w, h, from, now) {
    h.calm = now + 90;
    for (const a of h.all) {
      if (!w.away(a) && !a.mad) spring(w, a, 2, from);
    }
  },
};

/** How near somebody has to be for the big ones to turn on them, in metres. */
const CROSS = 30;
/** One of them is splatted: the big ones turn on whoever did it, and anything else is off, mostly with all the rest. */
export function sting(w: Wild, a: Animal, by: Player) {
  const { h, k } = a;
  const from = by.body;
  if (a.load) {
    shed(w, a, a.at);
    w.flee(a, from, 14, 0);
    return;
  }
  a.quest = null;
  if (w.away(a) || a.mad) return;
  const cross = !!k.temper && a.look !== YOUNG && gap(from, a.at) < CROSS && warn(w, a, by);
  if (k.rolls) {
    w.flee(a, from, 14, 0);
    return;
  }
  switch (k.life) {
    case 'soar':
      return;
    case 'cave':
      return pour(w, h, w.host.ticks);
    case 'shore':
      return launch(w, h, from);
    case 'burrow':
    case 'thief':
      w.flee(a, from, 14, 0);
      return;
    case 'crag':
      for (const o of h.all) {
        if (o !== a && !w.away(o) && !o.mad) spring(w, o, 3, from);
      }
      if (!cross) spring(w, a, 3, from);
      return;
    default:
      h.calm = 0;
      scatter(w, h, from, BOLT);
  }
}
