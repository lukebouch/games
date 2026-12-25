// What is written and drawn over the game. It only says what it is told, and keeps nothing about the match.
import * as rules from '../rules.ts';
import { board, result } from './board.ts';
import { gauges, lineBox } from './gauges.ts';
import { LEARNING, RULE, flown } from './lesson.ts';
import { signs, type Seen } from './signs.ts';
import type { Steer } from '../flying/steer.ts';
import type { Room } from './tags.ts';
import type { PerspectiveCamera } from 'three';
import { replaying } from '../../../shared/client/replay.ts';
import type { Context } from '../../../kit/game.ts';
import { device, forDevice } from '../../../kit/input/device.ts';
import { el, replay, show, text } from '../../../kit/ui/dom.ts';
import { mount } from '../../../kit/ui/mount.ts';
import { Button, Countdown, Intro, h, type ComponentChild } from '../../../kit/ui/parts.ts';

/** This frame, and what the server says is yours. */
type Now = Seen & { own: rules.Own };
/** What to keep clear of. */
const PANELS =
  '.hd-line,.hd-board .hd-cloth,.hd-rows em,.hd-fuel,.hd-keys p:not(.off),.hd-more,.hd-pad,.stick,.hd-word.on:not(.quiet),.hd-back,.hd-ask,#hint,#bar,#tools button';
type Keys = {
  on: ReturnType<typeof device>;
  mouse: boolean;
  steer: boolean;
  boost: boolean;
  fire: boolean;
  roll: boolean;
};

/**
 * `cam` is what draws it, `eye` where that is, and `steer` how it is flown, which is only there once all of this is.
 * `worn` is how piece `i` of a line is dyed.
 */
export function panels(
  ctx: Context<rules.Settings, rules.Input>,
  canvas: HTMLCanvasElement,
  cam: PerspectiveCamera,
  eye: { x: number; y: number; z: number },
  steer: () => Steer,
  who: (id: number) => string,
  worn: (id: number, i: number, kind: number) => number,
) {
  const { myId, signal, spectating } = ctx;
  const hud = el('div', 'hd-hud');
  const learning = flown.get() < LEARNING;
  ctx.stage.append(hud);
  const under = el('div', 'hd-tags');
  hud.append(under);
  const pointOut = signs(under, ctx, cam, eye, who, learning);
  const line = lineBox(hud, signal);
  const standing = board(hud, ctx, who);
  const left = gauges(hud, signal);
  const final = result(ctx, who);
  const word = el('div', 'hd-word');
  const back = el('div', 'hd-back', 'Back in ', el('i', 'hd-ring'));
  const wait = back.lastElementChild as HTMLElement;
  word.role = 'status';
  back.hidden = true;
  hud.append(word, back);
  const cross = el('div', 'hd-cross');
  const middle = el('div', 'hd-middle');
  const ask = el('div', 'hd-ask', 'Click to steer with the mouse');
  cross.hidden = middle.hidden = ask.hidden = true;
  hud.append(middle, cross, ask);
  const keys = mount<Keys>(
    hud,
    signal,
    k => {
      const pad = k.on === 'pad';
      const key = (name: string) => h('kbd', null, name);
      const cap = (of: 'boost' | 'fire') =>
        pad
          ? key(steer().name(of, 'pad'))
          : k.mouse
            ? key(of === 'fire' ? 'Click' : 'Right click')
            : key(of === 'fire' ? 'Space' : 'Shift');
      // One that has been used fades, and the rest stay where they are.
      const line = (of: 'steer' | 'roll' | 'boost' | 'fire', what: string, ...caps: ComponentChild[]) =>
        h('p', { key: of, class: k[of] ? of : `${of} off` }, caps, what);
      return [
        line('steer', 'Steer', pad ? key('Left stick') : k.mouse ? key('Mouse') : ['W', 'A', 'S', 'D'].map(key)),
        line('roll', 'Roll', pad ? key('LB') : ['Q', 'E'].map(key)),
        line('boost', 'Boost', cap('boost')),
        line('fire', 'Fire', cap('fire')),
      ];
    },
    { cls: 'hd-keys' },
  );
  keys.root.hidden = true;
  const intro = mount<{ left: number; team: number }>(
    ctx.stage,
    signal,
    ({ left, team }) => [
      learning || spectating || team >= 0
        ? Intro({
            over: team >= 0 ? `You are on the ${rules.TEAM_NAMES[team]} team` : undefined,
            name: learning || spectating ? RULE.name : '',
            tip: learning && !spectating ? RULE.tip : '',
          })
        : null,
      Countdown({ left, from: 3 }),
    ],
    { cls: 'hd-intro' },
  );
  // A phone held sideways has no room for the bar, so this brings it out (style.css).
  let open = false;
  const more = mount<{ open: boolean }>(ctx.stage, signal, m =>
    h(Button, {
      cls: 'hd-more',
      label: 'Menu',
      pressed: m.open,
      act: () => {
        open = !open;
        more.show({ open });
      },
      children: h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: 'M4 7h16M4 12h16M4 17h16' })),
    }),
  );
  more.show({ open });
  // It goes again when anything else is touched, and when it has led to the settings or the whole screen.
  const away = (by: 'pointerdown' | 'click', at: (e: Element) => boolean) =>
    addEventListener(
      by,
      e => {
        if (open && e.target instanceof Element && at(e.target)) more.show({ open: (open = false) });
      },
      { signal, capture: by === 'pointerdown' },
    );
  away('pointerdown', e => !e.closest('#bar,.hd-more,dialog'));
  away('click', e => !!e.closest('#openoptions,#full'));
  // With a controller the bar is always there, until a finger is put down, which might be on one of its buttons. It
  // stays for that.
  addEventListener(
    'pointerdown',
    e => {
      if (
        !open &&
        e.pointerType === 'touch' &&
        e.target instanceof Element &&
        e.target.closest('#bar button:not(#mic)')
      )
        more.show({ open: (open = true) });
    },
    { signal, capture: true },
  );

  let wordTill = 0;
  let gained = 0;
  let gainTill = 0;
  let home = false;
  /**
   * One thing at a time, over the middle: 'good' is yours, 'bad' is a loss, 'quiet' is only read aloud, and the rest is
   * only worth knowing.
   */
  function say(words: string, tone: 'good' | 'bad' | 'quiet' | '' = '') {
    if (replaying()) return;
    word.className = `hd-word ${tone}`;
    word.textContent = words;
    replay(word, 'on');
    looked = 0;
    wordTill = performance.now() + (tone ? 1900 : 2600);
  }

  // ---- every frame ----
  const room: Room = { w: 0, ht: 0, notch: 0, panels: [] };
  const done = { steer: 0, boost: false, fire: false, roll: false };
  /** How many rows of the board there is room for. */
  const fits = (w: number, ht: number) =>
    spectating ? (ht < 480 || w < 560 ? 4 : rules.MOST) : ht < 480 ? 2 : w < 560 ? 3 : 4;
  // Known from the start, or one would slide off the board as it is first seen.
  let looked = 0;
  let span = 21;
  let on = 0;
  let rows = fits(innerWidth, innerHeight);
  let last = 0;
  let flownFor = 0;
  let fuelWas = 1;
  let brought = false;
  /** Where everything else is, looked at now and then, as asking makes the page lay itself out. */
  function look(now: number, w: number, ht: number) {
    if (w !== room.w || ht !== room.ht) {
      room.w = w;
      room.ht = ht;
      looked = 0;
      const em = parseFloat(getComputedStyle(hud).fontSize) || 16;
      room.notch = parseFloat(getComputedStyle(under).paddingLeft) || 0;
      on = w < 620 ? 12 : 0;
      span = on ? w / em - on : 21;
      rows = fits(w, ht);
    }
    if (now < looked) return;
    looked = now + 500;
    const o = hud.getBoundingClientRect();
    room.panels = [...document.querySelectorAll(PANELS)]
      .map(e => e.getBoundingClientRect())
      .filter(r => r.width)
      .map(r => ({ l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top }));
  }
  function frame(w: number, ht: number, seen: Now) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    const { snap, me, own } = seen;
    const going = snap.phase === 'play';
    last = now;
    look(now, w, ht);
    pointOut(room, dt, now, seen, brought);

    const up = !spectating && snap.phase !== 'over' ? me : null;
    const boosting = !!up && up.fuel < fuelWas;
    left.show(up, own, boosting, now / 1000);
    if (up) {
      // The same on the buttons under a thumb.
      const s = steer();
      s.mark('boost', Math.round(up.fuel * 50) / 50, up.dry);
      s.mark('fire', own.pins + Math.round(own.pinIn * 10) / 10, !own.pins);
      s.mark('roll', Math.round((1 - up.roll / 1.5) * 25) / 25, up.roll > 0);
      if (going) {
        flownFor += dt;
        if (Math.abs(up.w) > 0.3 || Math.abs(up.pitch) > 0.2) done.steer += dt;
        done.boost ||= up.fuel < 0.88;
        done.fire ||= own.pins < rules.PINS;
        done.roll ||= up.roll > 0;
      }
      fuelWas = up.fuel;
    }
    const teach = learning && !!up && flownFor < 60 && device() !== 'touch';
    const k: Keys = {
      on: device(),
      mouse: steer().prefs.mouse,
      steer: done.steer < 1.2,
      boost: !done.boost,
      fire: !done.fire,
      roll: !done.roll,
    };
    keys.show(teach && (k.steer || k.boost || k.fire || k.roll) ? k : null);
    const out = !spectating && snap.phase === 'play' && !me && own.out > 0;
    if ((show(back, out), out)) {
      text(wait, String(Math.ceil(own.out)));
      wait.style.setProperty('--f', (own.out / rules.OUT).toFixed(2));
    }
    if (now > wordTill) word.classList.remove('on');
    cross.hidden = middle.hidden = !steer().pointing() || (!me && snap.phase === 'play');
    ask.hidden = !steer().toTake();
    canvas.style.cursor = cross.hidden ? '' : 'none';
    const point = steer().at();
    if (!cross.hidden)
      cross.style.transform = `translate(${(w / 2 + point.x).toFixed(1)}px,${(ht / 2 + point.y).toFixed(1)}px)`;
  }
  let counted = spectating;
  const opened = performance.now();
  /**
   * Whenever a view comes. `watching` is who someone looking on is shown, in words too, and `auto` whether that is
   * chosen for them.
   */
  function view(v: rules.View, watching: { id: number; what: string; auto: boolean }) {
    if (!counted && v.phase === 'play') {
      counted = true;
      flown.set(Math.min(99, flown.get() + 1));
    }
    const id = spectating ? watching.id : myId;
    const theirs = v.phase === 'over' ? undefined : v.players.find(p => p.id === id);
    standing.show(v, rows, performance.now() < gainTill ? gained : 0);
    line.show(
      theirs ?? null,
      i => worn(id, i, +theirs!.kinds[i]),
      span,
      on,
      home || v.events.some(e => e.e === 'bank' && e.id === id),
      !spectating,
    );
    home = false;
    if (spectating) {
      // How to change it is said for a while, and how to change it back for as long as that is so.
      const how = !watching.auto
        ? forDevice({
            keys: '. Space goes back to choosing for you.',
            pad: '. A goes back to choosing for you.',
            touch: '. Tap for the next.',
          })
        : performance.now() - opened < 30_000
          ? forDevice({ keys: '. Left and right change who you watch.', touch: '. Tap to change.' })
          : '';
      ctx.hint(v.phase === 'over' ? '' : watching.what + how);
    }
    ctx.broadcast?.({
      phase: v.phase,
      title: watching.what,
      focus: watching.id,
      teams: v.teams,
      rows: v.players.map(p => ({
        id: p.id,
        name: who(p.id),
        color: G.colorOf(p),
        stat: p.score + ' points · ' + p.kinds.length + ' in tow',
      })),
    });
    ctx.marks(new Map(v.players.map(p => [p.id, { note: String(p.score) }])));
    intro.show(
      v.phase === 'ready' ? { left: Math.ceil(v.left), team: v.players.find(p => p.id === myId)?.team ?? -1 } : null,
    );
    final.show(v);
  }
  /** You delivered this many, which your score shows. */
  function gain(n: number) {
    brought = home = true;
    if (replaying()) return;
    gained = n;
    gainTill = performance.now() + 1900;
    say(`You delivered ${n}`, 'quiet');
  }
  return { view, frame, say, gain };
}
