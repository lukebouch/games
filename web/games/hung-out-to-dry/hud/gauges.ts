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

/**
 * `span` is how wide, in ems of 16, and `on` how much further the rope goes, to the other edge of a narrow screen,
 * instead of up out of the top. `lost` is what has just gone, and `how` where it went. `turn` tells one change from the
 * next, and `dyes` is which color each piece is, of what has gone too.
 */
type Line = {
  kinds: string;
  dyes: number[];
  span: number;
  on: number;
  lost: string;
  how: 'gone' | 'home';
  turn: number;
};
/** Your line, or that of whoever is watched, in the corner. */
export function lineBox(into: HTMLElement, signal: AbortSignal) {
  // Where the pieces start.
  const FROM = 76;
  const box = mount<Line>(
    into,
    signal,
    m => {
      const n = m.kinds.length;
      const w = m.span * 16;
      const all = w + m.on * 16;
      const rope = (x: number) => {
        const t = x / all;
        return m.on ? 12 + 40 * t * (1 - t) : 13 - 13 * t + 52 * t * (1 - t);
      };
      // More than there is room for are only counted.
      const room = Math.floor((w - FROM - 36) / 7) + 1;
      const place = (i: number, of: number) => {
        const x = FROM + 12 + i * Math.min(27, (w - FROM - 36) / Math.max(1, Math.min(of, room) - 1));
        return { transform: `translate(${x.toFixed(1)}px,${rope(x).toFixed(1)}px)` };
      };
      const piece = (kind: string, i: number) => h(Piece, { kind: +kind, seed: m.dyes[i] });
      return [
        h(
          'svg',
          { viewBox: `0 0 ${w} 76`, style: { width: `${m.span}em` }, 'aria-hidden': 'true' },
          h(Rope, {
            d: `M-120 -4L${Array.from({ length: 17 }, (_, i) => `${(i * all) / 16} ${rope((i * all) / 16).toFixed(1)}`).join('L')}L${all + 120} ${m.on ? -4 : -50}`,
          }),
          // The nearest to the plane is drawn over the next, as it is out there.
          [...m.kinds.slice(0, room)]
            .map((k, i) => h('g', { key: i, style: place(i, n) }, h('g', { class: 'hd-hung' }, piece(k, i))))
            .reverse(),
          [...m.lost.slice(0, room)].map(
            (k, i) =>
              i >= n &&
              h(
                'g',
                { key: `${m.turn} ${i}`, style: place(i, m.lost.length) },
                h('g', { class: `hd-hung ${m.how}`, style: { '--i': i - n } }, piece(k, i)),
              ),
          ),
        ),
        // An empty line says so itself.
        n > 0 &&
          h(
            'b',
            { key: `n${m.turn}`, class: `hd-cloth hd-count${m.turn ? (m.lost ? ' less' : ' more') : ''}` },
            n,
            n >= rules.FULL && h('small', null, 'Full'),
          ),
      ];
    },
    { cls: 'hd-line' },
  );
  box.root.setAttribute('role', 'img');
  let was: { id: number; kinds: string; dyes: number[] } | null = null;
  let turn = 0;
  let lost = '';
  let how: Line['how'] = 'gone';
  return {
    /** `home` is whether what left it was delivered. `mine` is false for someone looking on. */
    show(
      who: { id: number; kinds: string } | null,
      dye: (i: number) => number,
      span: number,
      on: number,
      home: boolean,
      mine: boolean,
    ) {
      if (!who) {
        was = null;
        box.show(null);
        return;
      }
      if (was?.id !== who.id) {
        lost = '';
        turn = 0;
      } else if (was.kinds !== who.kinds) {
        turn++;
        how = home ? 'home' : 'gone';
        lost = who.kinds.length < was.kinds.length ? was.kinds : '';
      }
      const dyes = Array.from(who.kinds, (_, i) => dye(i));
      if (lost) dyes.push(...was!.dyes.slice(dyes.length));
      was = { id: who.id, kinds: who.kinds, dyes };
      if (box.show({ kinds: who.kinds, dyes, span, on, lost, how, turn }))
        box.root.ariaLabel = `${who.kinds.length} on ${mine ? 'your' : 'their'} line${who.kinds.length < rules.FULL ? '' : ', which is full'}`;
    },
  };
}

const PARTS = 5;
const LONG = 17;
/** The windsock and the pins. What is left of the boost flies straight out, and the rest hangs. */
export function gauges(into: HTMLElement, signal: AbortSignal) {
  const root = el('div', 'hd-fuel');
  root.hidden = true;
  into.append(root);
  const sock = mount<{ dry: boolean }>(root, signal, m => {
    const half = (i: number) => 11.5 - i * 1.25;
    let part: ComponentChild = null;
    for (let i = PARTS - 1; i >= 0; i--) {
      const a = half(i);
      const b = half(i + 1);
      const d = `M0 ${-a}L${LONG} ${-b}V${b}L0 ${a}Z`;
      part = h(
        'g',
        { class: 'hd-part', transform: i ? `translate(${LONG} 0)` : 'translate(25 25)' },
        h(
          'g',
          null,
          part,
          i ? h('circle', { r: a - 0.4, class: i % 2 ? 'pale' : 'red' }) : null,
          h('path', { d, class: i % 2 ? 'pale' : 'red' }),
        ),
      );
    }
    return h(
      'svg',
      { viewBox: '0 0 168 136', class: m.dry ? 'dry' : '', 'aria-hidden': 'true' },
      h('path', { class: 'hd-edge', d: 'M13 15V150M152 92V150' }),
      h('path', { class: 'hd-post', d: 'M13 15V150M152 92V150' }),
      h('circle', { class: 'hd-knob', cx: 13, cy: 11, r: 5.5 }),
      h('circle', { class: 'hd-knob', cx: 152, cy: 89, r: 4.5 }),
      h('path', { class: 'hd-thread', d: 'M15 17 25 14M15 33 25 36' }),
      h(Rope, { d: 'M15 88Q84 104 150 95' }),
      part,
    );
  });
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
  // The first holds all the rest, each part turning on the one before.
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
      pins.show({ pins: own.pins, next: Math.round(own.pinIn * 10) / 10 });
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
