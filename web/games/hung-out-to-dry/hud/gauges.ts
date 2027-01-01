// What is yours, drawn as it is out there: your line with what hangs on it, a windsock that goes limp as the boost runs
// out, and your clothespins.
import * as rules from '../rules.ts';
import { Piece, Pin, Rope } from './ink.ts';
import { plural } from '../../../kit/format.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import { el } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { h, type ComponentChild } from '../../../kit/ui/parts.ts';

type Line = {
  kinds: string;
  /** Which color each piece is, of what has gone too. */
  dyes: number[];
  /**
   * How wide it is, in ems of 16, and how much further the rope goes, to the other edge of a narrow screen, instead of up
   * out of the top.
   */
  span: number;
  on: number;
  /** What has just gone, and where. */
  lost: string;
  how: 'gone' | 'home';
  /** Tells one change from the next. */
  turn: number;
};
/** What to show of whoever's line it is. */
type Told = {
  /** Which color piece `i` is. */
  dye: (i: number) => number;
  span: number;
  on: number;
  /** What left it was delivered. */
  home: boolean;
  /** It is your own, and not that of somebody you watch. */
  mine: boolean;
};
const EM = 16;
/** Where the pieces start, how much is kept free at the other end, and the least and most from one to the next. */
const FROM = 76;
const END = 36;
const TIGHT = 7;
const LOOSE = 27;

function lineOf({ kinds, dyes, span, on, lost, how, turn }: Line) {
  const n = kinds.length;
  const width = span * EM;
  const all = width + on * EM;
  const rope = (x: number) => {
    const t = x / all;
    return on ? 12 + 40 * t * (1 - t) : 13 - 13 * t + 52 * t * (1 - t);
  };
  const between = width - FROM - END;
  // More than there is room for are only counted.
  const room = Math.floor(between / TIGHT) + 1;
  const place = (i: number, of: number) => {
    const x = FROM + 12 + i * Math.min(LOOSE, between / Math.max(1, Math.min(of, room) - 1));
    return { transform: `translate(${x.toFixed(1)}px,${rope(x).toFixed(1)}px)` };
  };
  const piece = (kind: string, i: number) => h(Piece, { kind: +kind, seed: dyes[i] });
  const along = Array.from({ length: 17 }, (_, i) => `${(i * all) / 16} ${rope((i * all) / 16).toFixed(1)}`);
  return h(
    'svg',
    { viewBox: `0 0 ${width} 76`, style: { width: `${span}em` }, 'aria-hidden': 'true' },
    h(Rope, { d: `M-120 -4L${along.join('L')}L${all + 120} ${on ? -4 : -50}` }),
    // The nearest to the plane is drawn over the next, as it is out there.
    [...kinds.slice(0, room)]
      .map((k, i) => h('g', { key: i, style: place(i, n) }, h('g', { class: 'hd-hung' }, piece(k, i))))
      .reverse(),
    [...lost.slice(0, room)].map(
      (k, i) =>
        i >= n &&
        h(
          'g',
          { key: `${turn} ${i}`, style: place(i, lost.length) },
          h('g', { class: `hd-hung ${how}`, style: { '--i': i - n } }, piece(k, i)),
        ),
    ),
  );
}
/** How many are on it. An empty line says so itself. */
function count({ kinds, lost, turn }: Line) {
  const n = kinds.length;
  const changed = lost ? ' less' : ' more';
  return (
    n > 0 &&
    h(
      'b',
      { key: `n${turn}`, class: `hd-cloth hd-count${turn ? changed : ''}` },
      n,
      n >= rules.FULL && h('small', null, 'Full'),
    )
  );
}
/** Your line, or that of whoever is watched, in the corner. */
export function lineBox(into: HTMLElement, signal: AbortSignal) {
  const box = mount<Line>(into, signal, line => [lineOf(line), count(line)], { cls: 'hd-line' });
  box.root.setAttribute('role', 'img');
  let was: { id: number; kinds: string; dyes: number[] } | null = null;
  let turn = 0;
  let lost = '';
  let how: Line['how'] = 'gone';
  return {
    show(who: { id: number; kinds: string } | null, { dye, span, on, home, mine }: Told) {
      if (!who) {
        was = null;
        box.show(null);
        return;
      }
      const { id, kinds } = who;
      if (was?.id !== id) {
        lost = '';
        turn = 0;
      } else if (was.kinds !== kinds) {
        turn++;
        how = home ? 'home' : 'gone';
        lost = kinds.length < was.kinds.length ? was.kinds : '';
      }
      const dyes = Array.from(kinds, (_, i) => dye(i));
      if (lost) dyes.push(...was!.dyes.slice(dyes.length));
      was = { id, kinds, dyes };
      if (!box.show({ kinds, dyes, span, on, lost, how, turn })) return;
      const full = kinds.length < rules.FULL ? '' : ', which is full';
      box.root.ariaLabel = `${kinds.length} on ${mine ? 'your' : 'their'} line${full}`;
    },
  };
}

/** The windsock is this many parts, each so long. */
const PARTS = 5;
const LONG = 17;
/** The windsock's cloth. The first part holds all the rest, each turning on the one before. */
function cloth() {
  const half = (i: number) => 11.5 - i * 1.25;
  let part: ComponentChild = null;
  for (let i = PARTS - 1; i >= 0; i--) {
    const near = half(i);
    const far = half(i + 1);
    const color = i % 2 ? 'pale' : 'red';
    part = h(
      'g',
      { class: 'hd-part', transform: i ? `translate(${LONG} 0)` : 'translate(25 25)' },
      h(
        'g',
        null,
        part,
        i ? h('circle', { r: near - 0.4, class: color }) : null,
        h('path', { d: `M0 ${-near}L${LONG} ${-far}V${far}L0 ${near}Z`, class: color }),
      ),
    );
  }
  return part;
}
/** The windsock and the pins. What is left of the boost flies straight out, and the rest hangs. */
export function gauges(into: HTMLElement, signal: AbortSignal, racing: boolean) {
  const root = el('div', 'hd-fuel');
  root.hidden = true;
  into.append(root);
  const sock = mount<{ dry: boolean }>(root, signal, m =>
    h(
      'svg',
      { viewBox: '0 0 168 136', class: m.dry ? 'dry' : '', 'aria-hidden': 'true' },
      h('path', { class: 'hd-edge', d: 'M13 15V150M152 92V150' }),
      h('path', { class: 'hd-post', d: 'M13 15V150M152 92V150' }),
      h('circle', { class: 'hd-knob', cx: 13, cy: 11, r: 5.5 }),
      h('circle', { class: 'hd-knob', cx: 152, cy: 89, r: 4.5 }),
      h('path', { class: 'hd-thread', d: 'M15 17 25 14M15 33 25 36' }),
      h(Rope, { d: 'M15 88Q84 104 150 95' }),
      cloth(),
    ),
  );
  sock.show({ dry: false });
  sock.root.setAttribute('role', 'meter');
  sock.root.ariaLabel = 'Boost';
  sock.root.ariaValueMin = '0';
  sock.root.ariaValueMax = '100';
  const pins = mount<{ pins: number; next: number }>(root, signal, m =>
    h(
      'svg',
      { viewBox: '0 0 168 136', role: 'img', 'aria-label': plural(m.pins, 'clothespin') },
      Array.from({ length: rules.PINS }, (_, i) =>
        h(
          'g',
          { key: i, transform: `translate(${58 + i * 24} ${[96.6, 98.4, 98.6, 97.5][i % 4]})` },
          h(Pin, { f: i < m.pins ? 1 : i === m.pins ? m.next : 0 }),
        ),
      ),
    ),
  );
  const parts = [...sock.root.querySelectorAll<SVGGElement>('.hd-part>g')];
  let drawnAt = -1;
  let flying = 0;
  return {
    /** `now` is for the flutter while boosting. */
    show(
      me: { fuel: number; dry: boolean } | null,
      own: { pins: number; pinIn: number },
      boosting: boolean,
      now: number,
    ) {
      if (root.hidden === !!me) root.hidden = !me;
      if (!me) return;
      if (!racing) pins.show({ pins: own.pins, next: Math.round(own.pinIn * 10) / 10 });
      sock.show({ dry: me.dry });
      flying = boosting && !still() ? 1 : flying * 0.9 > 0.05 ? flying * 0.9 : 0;
      const at = Math.round(me.fuel * 100);
      if (at === drawnAt && !flying) return;
      if (at !== drawnAt) sock.root.ariaValueNow = String(at);
      drawnAt = at;
      let was = 0;
      parts.forEach((g, i) => {
        const a =
          clamp((i + 1.15 - me.fuel * PARTS) / 1.5, 0, 1) * 82 +
          i * 1.6 +
          Math.sin(now * 22 - i * 1.3) * (2 + i * 1.5) * flying;
        g.style.transform = `rotate(${(a - was).toFixed(1)}deg)`;
        was = a;
      });
    },
  };
}
