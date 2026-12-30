// The browser's side of the end of a match: it keeps their trip as they go, and makes a postcard of it to go with the
// final scores, along with what people did best.
import { mmss } from '../../../kit/format.ts';
import { button, el } from '../../../kit/ui/dom.ts';
import { TICK } from '../../../shared/protocol.ts';
import { TEAM_NAMES } from '../fight/numbers.ts';
import { isGold } from '../gear.ts';
import type { Mine, Show } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import { today as dayNow } from '../skies/today.ts';
import { DAYS } from '../twists/days.ts';
import type { Award } from './awards.ts';
import { postcard } from './postcard.ts';
import { chartOf } from '../chart.ts';
import { newTrip, note, sort, words } from './trip.ts';

/** How often, in seconds, where they are is looked at. */
const OFTEN = 0.25;
const SAYS: Record<Award, (n: number) => [what: string, how: string]> = {
  longest: n => ['Furthest soaking', `${n} m`],
  helped: n => ['Best friend', n === 1 ? 'dried off 1 friend' : `dried off ${n} friends`],
  miles: n => ['Walked furthest', n < 1000 ? `${n} m` : `${(n / 1000).toFixed(1)} km`],
  places: n => ['Saw most of the island', `${n} places`],
  quiet: n => ['Kept lowest', `${mmss(n)} crouching`],
  jumps: n => ['Jumped most', `${n} times`],
  first: n => ['First down', `at ${mmss(n)}`],
};

export const showTrip: Show = ({ world, myId, me, name }) => {
  const trip = newTrip();
  let v: View | null = null;
  let own: Own | null = null;
  let gull: Own['gull'] | null = null;
  let since = 0;
  let finds = 0;
  let gold = 0;
  let by = 0;
  let last: Mine | null = null;
  let made: HTMLElement | null = null;
  /** Once, as the scores come up. */
  function make(v: View): HTMLElement | null {
    const w = world();
    const mine = v.players.find(p => p.id === myId);
    const list = el('ul', 'sd-awards');
    for (const [what, id, n] of v.awards ?? []) {
      const [title, how] = SAYS[what](n);
      const li = el('li', id === myId ? 'me' : '', el('b', '', title), el('span', '', name(id)), el('i', '', how));
      list.append(li);
    }
    if (!w || !mine) return list.childElementCount ? el('div', 'sd-keep', list) : null;
    const won = (v.won ?? []).some(n => n === name(myId) || n === TEAM_NAMES[mine.team]);
    const fate = own?.out ?? null;
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
    const day = v.day ? (DAYS[v.day]?.name ?? null) : null;
    const n = Math.round(Math.abs(v.flight.x0 + v.flight.z0));
    let seed = n * 7919 + myId;
    const rnd = () => {
      seed = (seed * 16807 + 11) % 2147483647;
      return seed / 2147483647;
    };
    const card = postcard(
      w,
      trip,
      words(
        trip,
        {
          won,
          tied: won && v.won!.length > 1,
          fate,
          by: by ? name(by) : null,
          splats: mine.splats,
          finds,
          gold,
          day,
          sky: sort(dayNow(v)!),
          gull,
        },
        rnd,
      ),
      `${name(myId)}`,
      { day, won, n, date: today },
    );
    card.setAttribute('role', 'img');
    card.ariaLabel = 'A postcard of your trip, with the way you went drawn on the island';
    const save = button(
      'ghost',
      () =>
        card.toBlob(b => {
          if (!b) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(b);
          a.download = 'splashdown-postcard.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        }),
      'Save postcard',
    );
    const all = el('div', 'sd-keep', el('figure', '', card, el('div', 'sd-keep-do', save)), list);
    // The controller can get to its button.
    all.dataset.press = '';
    return all;
  }
  return {
    view(next, o) {
      v = next;
      own = o;
      gull = o.gull ?? gull;
      if (o.got && o.got.n > finds) {
        finds = o.got.n;
        if (isGold(o.got.kind)) gold++;
      }
      if (o.out && o.by && o.by !== myId) by = o.by;
    },
    frame(dt) {
      if (v?.phase !== 'play') return;
      since += dt;
      last = me();
      if (since < OFTEN || !last) return;
      since = 0;
      trip.places = chartOf(world()).places;
      note(trip, last, (v.tick - v.since) * TICK);
    },
    keepsake: () => (v?.phase === 'over' ? (made ??= make(v)) : null),
  };
};
