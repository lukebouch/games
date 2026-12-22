// Ranger Radio: says what is new on the island, and passes the time when nothing is. Everything it says is worked out from what everybody is sent, so everyone hears the same.
import { ALIVE } from '../../paintball/protocol.ts';
import { aheadOf } from '../../paintball/ring.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { DAYS as SKIES } from '../skies/days.ts';
import { DAYS } from '../twists/days.ts';
import type { Air } from './air.ts';
import { LEFT, chatter, firstOut, hello, moving, rampage, rolls } from './lines.ts';

/** Seconds of quiet before it fills in, and how many more it may be. */
const QUIET = 26, MORE = 26;
/** How many splats are worth a mention. */
const MANY = [4, 7, 11];

export const showRadio = (air: Air): Show => ({ left, news, name }) => {
  let v: View | null = null, rnd = Math.random, chat: string[] = [], wait = QUIET, circle = -1, alive = -1, top = 0;
  return {
    view(next) {
      const was = v;
      v = next;
      if (v.phase !== 'play') return;
      const here = v.players.filter(p => p.f & ALIVE).length, ring = aheadOf(v.ring!, v.left);
      if (!was || was.phase !== 'play') {
        rnd = rolls(Math.round(Math.abs(v.flight.x0 * 37 + v.flight.z0 * 101)) + v.players.length); chat = chatter(rnd);
        const day = v.day ? DAYS[v.day] : null, sky = SKIES[v.sky[0]];
        // Only to those who were there for it.
        if (was) news(`${hello(rnd, sky.hour)} ${sky.says}${day ? ` Today: ${day.name}. ${day.about}.` : ''}`);
        circle = ring?.n ?? 0; alive = here; top = Math.max(0, ...MANY.filter(n => v!.players.some(p => p.splats >= n)));
        return;
      }
      const n = ring?.n ?? 0;
      if (n > circle && ring) news(moving(ring.x, ring.z, !ring.r, rnd), true);
      circle = n;
      if (here < alive) {
        const gone = was.players.find(p => p.f & ALIVE && !v!.players.some(q => q.id === p.id && q.f & ALIVE)), say = Object.keys(LEFT).map(Number).find(n => here <= n && alive > n);
        if (gone && alive === v.players.length) news(firstOut(name(gone.id), rnd));
        else if (say && here > 1) news(LEFT[say][Math.floor(rnd() * LEFT[say].length)]);
      }
      alive = here;
      for (const p of v.players) for (const n of MANY) if (p.splats >= n && n > top) { top = n; news(rampage(name(p.id), p.splats, rnd)); }
    },
    frame(dt) {
      if (v?.phase !== 'play' || left() < 20) return;
      wait -= air.on ? 0 : dt;
      if (wait > 0 || air.quiet < 8 || !chat.length) return;
      if (air.chat(chat[0])) { chat.shift(); wait = QUIET + MORE * rnd(); }
    },
  };
};
