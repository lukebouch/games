import './music.ts';
import { effect, serverTime, type Kit } from '../../shared/client/audio.ts';
import { clamp } from '../../kit/math.ts';
import { HOUSES } from './houses/index.ts';
import { need, spec } from './items.ts';
import type { World } from './physics.ts';
import type { Event, View } from './rules.ts';

let stride = 0, side = 1, squeakWait = 0;
export function steps(world: World, me: number, dt: number) {
  const m = world.movers.find(p => p.id === me);
  squeakWait -= dt;
  if (!m || m.cab || m.wet || m.flat || Math.abs(m.vz) > .2) { stride = 0; return; }
  const speed = Math.hypot(m.vx, m.vy);
  const item = m.hold && world.items.find(i => i.id === m.hold);
  const strain = item && (item.stuck || world.movers.filter(p => p.hold === m.hold).length < need(item, world.movers.length));
  if (speed < .25 && !(strain && (m.dx || m.dy))) { stride = 0; return; }
  stride += dt * clamp(speed * 1.2, strain ? 3 : 1.8, 5);
  if (stride < 1) return;
  stride %= 1;
  const clock = serverTime();
  if (clock === null) return;
  side *= -1;
  const squeak = squeakWait <= 0 && Math.random() < (strain ? .32 : .065);
  if (squeak) squeakWait = strain ? .65 : 1.45;
  effect(({ t, out, n, hiss, noise, crunch, tone }) => {
    hiss(crunch, t, .075, .085, out, ['bandpass', side > 0 ? 650 : 520, 210]);
    hiss(noise, t + .021, .062, .036, out, ['bandpass', 2200, 990]);
    if (squeak) {
      const f = n(side > 0 ? 8 : 7);
      tone({ wave: 'sine', from: f, to: f * 1.55, t, len: .045, vol: .055, out, hold: true });
      tone({ wave: 'triangle', from: f * 1.55, to: f, t: t + .04, len: .095, vol: .052, out });
    }
  }, clock, side * .1);
}

const last = new Map<string, number>();
export function hear(e: Event, v: View, me: number) {
  const house = HOUSES[v.house], x = 'x' in e ? e.x : v.world.truck.x + 6;
  const item = 'item' in e && v.world.items.find(i => i.id === e.item);
  const kind = item ? spec(item) : undefined;
  const mine = 'id' in e && e.id === me;
  const bump = e.e === 'fall' || e.e === 'thud';
  const group = bump ? kind?.name === 'piano' ? 'piano' : 'impact' : e.e;
  const gap = bump ? .105 : e.e === 'grab' || e.e === 'drop' ? .065 : 0;
  const age = v.clock - (last.get(group) ?? -Infinity);
  if (!mine && age >= 0 && age < gap) return;
  if (gap) last.set(group, v.clock);
  effect(k => {
    const { t, out, n, tone, hiss } = k;
    const gain = mine || !('item' in e) ? 1 : .62;
    const pitch = (wave: string, from: number, to: number, len: number, vol: number, delay = 0, hold = false) =>
      tone({ wave, from, to, len, vol: vol * gain, t: t + delay, out, hold });
    const tap = (from: number, to: number, len: number, vol: number, delay = 0, card = false) =>
      hiss(card ? k.crunch : k.noise, t + delay, len, vol * gain, out, ['bandpass', from, to]);
    function ring(notes: number[], spacing: number, len: number, vol: number) {
      notes.forEach((a, i) => pitch('sine', n(a), n(a), len, vol, i * spacing));
    }
    function shards() {
      tap(6500, 1400, .42, .42);
      ring([10, 13, 9, 12, 11, 8, 10], .031, .31, .14);
    }
    function water() {
      tap(550, 4100, .38, .38); tap(3200, 800, .38, .18, .13);
      for (let i = 0; i < 4; i++) pitch('sine', n(i), n(i + 5), .09, .13, .06 * i);
    }
    function horn(delay: number) {
      for (const a of [3, 5]) for (const d of [0, .18]) pitch('sawtooth', n(a) * .94, n(a), d ? .32 : .12, .115, delay + d, true);
      k.duck();
    }
    const mass = kind?.mass ?? 1, low = n(2) / Math.sqrt(mass);
    switch (e.e) {
      case 'grab':
        tap(1200, 450, .09, .48); tap(600, 2400, .06, .22, .035, true);
        pitch('triangle', n(4), n(1), .07, .22); break;
      case 'drop':
        pitch('triangle', low * 2, low * .6, .1 + mass * .012, .31);
        tap(780, 240, .14, .29, 0, true); break;
      case 'thud': case 'fall': {
        const force = clamp(e.speed / 7, .18, 1);
        pitch('triangle', low * 2, low * .55, .2, .5 * force);
        switch (kind?.name) {
          case 'piano': {
            const start = Math.floor(Math.random() * 4);
            for (let i = 0; i < 2 + Math.floor(force * 2); i++) {
              const f = i % 2 ? k.step(start + i * 2 + 1) * 2 : n(start + i + 2);
              pitch('triangle', f, f, .72, .23 * force, i * .019);
              pitch('sine', f * 2, f * 2, .23, .12 * force, i * .019);
            }
            break;
          }
          case 'clock':
            for (const h of [1, 2.73, 4.1]) pitch('sine', n(2) * h, n(2) * h, 1.9, .38 / h); break;
          case 'fishbowl': water(); if (item && !item.hp) shards(); break;
          case 'tv': case 'mirror': case 'lamp':
            if (force > .42) shards(); else ring([9, 11], .02, .22, .13); break;
          case 'vase': case 'plant': case 'gnome':
            tap(2100, 600, .14, .39, 0, true); ring([7, 5, 8, 6], .049, .13, .18 * force); break;
          case 'bath': case 'fridge':
            if (kind.name === 'bath') water();
            for (const h of [1, 1.61, 2.4]) pitch('triangle', n(3) * h, n(3) * h, .58, .23 * force / h);
            break;
          case 'sofa': case 'mattress': case 'rug': tap(500, 190, .36, .54 * force); break;
          default:
            tap(1700, 340, .19, .52 * force, 0, true);
            pitch('triangle', n(4), n(2), .09, .25 * force, .044);
        }
        break;
      }
      case 'throw': tap(370, 4200, .3, .44); tap(2600, 340, .19, .23, .09); break;
      case 'heave': grunt(k, e.id, e.n, gain); break;
      case 'stuck':
        for (let i = 0; i < 6; i++) pitch('p12', n(2) * (1 + i / 6), n(3) * (1 + i / 6), .084, .115, i * .054);
        tap(1900, 360, .41, .23, 0, true); break;
      case 'free': pitch('sine', n(1), n(8), .14, .43); break;
      case 'flat':
        tap(890, 160, .19, .7, 0, true); pitch('p25', n(4), n(0) / 2, .17, .2);
        pitch('sine', n(10), n(3), .5, .2, .12, true); break;
      case 'crack': case 'break': {
        const panel = house.panels[e.panel]?.kind;
        if (panel === 'window') shards();
        else if (panel === 'rail') { tap(2900, 630, .095, .8, 0, true); tap(1300, 300, .11, .58, .058, true); }
        else {
          tap(3900, 900, .14, .62, 0, true);
          if (e.e === 'break') { tap(1600, 160, .65, .69, .05); pitch('triangle', n(2), n(0) / 2, .32, .55); }
        }
        break;
      }
      case 'splash': water(); tap(4000, 550, .75, .48); break;
      case 'price':
        tap(3200, 600, .042, .66, 0, true); tap(4900, 1500, .06, .4, .054);
        if (e.amount > 0) ring([6, 9], .076, .33, .24);
        else { pitch('p25', n(5), n(4), .1, .14); pitch('p25', n(3), n(0), .24, .15, .1); }
        break;
      case 'keys': ring([11, 13, 10, 12, 14, 12], .046, .35, .17); tap(6200, 3900, .3, .14); break;
      case 'drive':
        for (let i = 0; i < 3; i++) tap(290, 100, .23, .56, i * .12, true);
        horn(.36); break;
      case 'eject': pitch('triangle', n(5), n(0), .28, .36); tap(1200, 300, .13, .57, .19); break;
      case 'away':
        horn(0); pitch('sawtooth', n(0) / 3, n(1), 1.5, .21, .32);
        tap(270, 1700, 1.8, .5, .3, true); break;
      case 'pet':
        if (house.pet === 'cat') {
          pitch('triangle', n(4), n(8), .15, .25, 0, true); pitch('triangle', n(8), n(4), .39, .24, .14);
        } else if (house.pet === 'dog') {
          for (const d of [0, .21]) { tap(890, 300, .18, .43, d); pitch('sawtooth', n(4), n(0), .15, .19, d); }
        } else { pitch('p12', n(2), n(5), .09, .2, 0, true); pitch('p12', n(5), n(3), .25, .21, .08, true); }
        break;
      case 'neighbour':
        for (const d of [0, .24]) { tap(2100, 6800, .032, .52, d); tap(7500, 4400, .16, .27, d + .02); }
        break;
    }
  }, v.clock, clamp(x * 2 / house.w - 1, -1, 1));
}

// A falling buzz through two vowel resonances. Each extra pair of hands lengthens the effort.
function grunt(k: Kit, id: number, hands: number, gain: number) {
  const voice = Math.abs(id) % 5, f = k.n(voice + 1) / 2, len = .15 + .045 * hands;
  for (const hz of [610, 1120]) {
    const vowel = k.out.context.createBiquadFilter();
    vowel.type = 'bandpass'; vowel.Q.value = 3;
    vowel.frequency.setValueAtTime(hz + voice * 45, k.t);
    vowel.frequency.exponentialRampToValueAtTime(hz * .66, k.t + len);
    vowel.connect(k.out);
    k.tone({ wave: 'sawtooth', from: f * 1.5, to: f, len, vol: gain * (.28 + .06 * hands), t: k.t, out: vowel, hold: true });
  }
  k.hiss(k.noise, k.t + len * .65, .16, .19 * gain, k.out, ['bandpass', 1100, 400]);
}
