import './style.css';
import * as sounds from './sounds.ts';
import { cards } from './cards.ts';
import { controls, touchLabels } from './controls.ts';
import { MuseumFloor } from './floor.ts';
import { hint } from './hint.ts';
import type { Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { guardName, lootName, nameOf } from './names.ts';
import { GAME, type GameEvent, type Input, type Own, type Settings, type View } from './rules.ts';
import type { Snap } from './snap.ts';
import { tutorial } from './tutorial.ts';
import { You } from './you.ts';
import art from './art.svg';
import { preference } from '../../kit/input/store.ts';
import { effect } from '../../shared/client/audio.ts';
import { mmss } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';

const closeup = preference('night-shift-closeup', false, v => (typeof v === 'boolean' ? v : undefined));

const SAY = 2.2; // seconds a banner about something that happened stays up
const START = 1.2; // seconds "Lights out!" does

function open(ctx: Context<Settings, Input>): Screen<View, Own> {
  const { myId } = ctx;
  const you = new You(myId);
  const floor = new MuseumFloor(ctx, you);
  const input = controls(ctx, floor.canvas);
  const labelTouch = touchLabels(ctx, input);
  const showZoom = (on: boolean) => {
    floor.close = on;
    const button = input.zone('zoom')!;
    button.ariaLabel = on ? 'Show whole museum' : 'Zoom in';
    button.textContent = on ? 'Wide' : 'Zoom';
  };
  const setZoom = (on: boolean) => {
    showZoom(on);
    closeup.set(on);
  };
  if (!ctx.spectating) {
    showZoom(closeup.get());
    ctx.options([
      {
        kind: 'switch',
        label: 'Close-up',
        keys: 'Z',
        title: 'Follow your character around the museum.',
        get: () => floor.close,
        set: setZoom,
      },
    ]);
  }
  const showCards = cards(ctx, floor.room, input);

  let latest: Snap | null = null;
  let banner = { text: '', until: 0 };
  /** The raccoons that were in the guard's light. */
  let spotted = new Set<number>();

  const say = (text: string, now: number, seconds = SAY) => {
    banner = { text, until: now + seconds };
  };

  /** A new raccoon in the light makes the guard jump. */
  function lookOut({ v, own }: Snap) {
    if (own.role !== 'guard' || v.phase !== 'play') return;
    const seen = new Set(own.seen.map(t => t.id));
    if ([...seen].some(id => !spotted.has(id))) effect(sounds.spotted, v.clock);
    spotted = seen;
  }

  function hud(snap: Snap, now: number) {
    const { v, own } = snap;
    const playing = v.phase === 'play';
    ctx.clock(playing ? `${mmss(v.left)} · ${own.delivered} of ${v.target} stolen` : '');
    ctx.broadcast?.({
      phase: v.phase,
      title: `Guard view · ${own.delivered}/${v.target} stolen`,
      rows: ctx.players().map(({ id, name, color }) => ({ id, name, color, stat: roleOf(v, id) })),
    });
    ctx.marks(new Map(ctx.players().map(p => [p.id, mark(v, p.id)])));
    labelTouch(snap);
    showCards(snap);
    ctx.banner(playing && now < banner.until ? banner.text : '');
    ctx.hint(playing ? hint(ctx, input, snap, you.body) : '');
  }

  const happen = happenings(ctx, floor, say);
  return {
    view(v, own) {
      const now = performance.now() / 1000;
      const was = latest;
      const snap = { time: v.time, v, own };
      latest = snap;
      if (was?.v.phase === 'intro' && v.phase === 'play') {
        say('Lights out!', now, START);
        effect(sounds.bell, v.clock);
      }
      floor.show(snap, now);
      you.reconcile(snap);
      for (const e of own.events) happen(e, snap, now);
      lookOut(snap);
      floor.forgetUnseen(snap);
      hud(snap, now);
      if (!was && !ctx.spectating && own.role === 'spectator' && v.phase === 'play')
        ctx.feed('You will play in the next match');
    },
    tick() {
      const { move, a, b, c, aim, zoom } = input.read();
      const { dx, dy } = move;
      floor.aiming = aim;
      if (!latest || latest.v.phase !== 'play' || latest.own.role === 'spectator') return;
      if (zoom.hit) setZoom(!floor.close);
      const guard = latest.own.role === 'guard';
      if (guard && latest.v.guard.stun === 0) {
        const walking = dx || dy ? Math.atan2(dy, dx) : you.heading;
        you.heading = (you.body && floor.aimFrom(you.body)) ?? walking;
      }
      const step = you.step(move, latest);
      ctx.send({ ...step, a: a.on, b: b.on, c: c.on, aim: guard ? you.heading : null });
    },
    frame: (now, dt) => floor.frame(latest, now, dt),
    rejoined: () => you.rejoined(),
  };
}

/** What a TV says of someone. */
function roleOf(v: View, id: number): string {
  const { note } = mark(v, id);
  return note === 'watching' ? 'Watching' : note || 'Raccoon';
}
/** What stands by a name in the list of players. */
function mark(v: View, id: number) {
  if (id === v.guard.id) return { note: 'guard', out: false };
  const thief = v.thieves.find(t => t.id === id);
  if (!thief) return { note: 'watching', out: false };
  const out = thief.status === 'jailed';
  return { note: out ? 'caught' : '', out };
}

type Say = (text: string, now: number) => void;
/** What only raccoons are told of. The guard hears later, or never. */
type Heist = Extract<GameEvent, { e: 'collapse' | 'stole' | 'delivered' | 'pose' | 'hop' }>;

/** Sounds and words for whatever happens. */
function happenings(ctx: Context<Settings, Input>, floor: MuseumFloor, say: Say) {
  const { myId } = ctx;
  const name = (id: number) => nameOf(ctx, id);
  const across = (v: View, p: Vec) => (p.x / maps[v.map].W) * 2 - 1;

  function heist(e: Heist, { v, own }: Snap, now: number) {
    const m = maps[v.map];
    switch (e.e) {
      case 'collapse': {
        const thief = own.seen.find(t => t.id === e.id);
        if (thief) {
          floor.collapse(thief, now);
          effect(sounds.rattle, v.clock, across(v, thief));
        }
        if (e.id === myId) say('Just take the skull!', now);
        break;
      }
      case 'stole':
        effect(sounds.stole, v.clock);
        ctx.feed(`${name(e.id)} ${e.swap ? 'swapped' : 'has'} the ${lootName(v, e.loot)}`);
        if (e.id === myId) floor.puff(m.cases[e.loot], lootName(v, e.loot), '#f5c65a');
        break;
      case 'delivered':
        effect(sounds.delivered, v.clock);
        if (e.helper) ctx.feed(`${name(e.id)} and ${name(e.helper)} got the whole Trashosaurus out!`);
        else ctx.feed(`${name(e.id)} got the ${lootName(v, e.loot)} out`);
        if (e.id === myId || e.helper === myId) say(e.helper ? 'All in one piece! +2' : 'Got away with it!', now);
        break;
      case 'pose':
        if (own.me?.posed) effect(sounds.pose, v.clock, across(v, m.plinths[e.plinth]));
        break;
      case 'hop':
        if (e.decoy) floor.puff(m.plinths[e.plinth], 'Decoy', '#8fe3ff');
        else effect(sounds.hop, v.clock, across(v, m.plinths[e.plinth]) * 0.5);
        break;
    }
  }

  return function happen(e: GameEvent, snap: Snap, now: number) {
    const { v, own } = snap;
    const m = maps[v.map];
    switch (e.e) {
      case 'grab':
        effect(sounds.grab, v.clock, across(v, e));
        break;
      case 'caught':
        effect(sounds.caught, v.clock, across(v, m.cell));
        ctx.feed(`${guardName(ctx, v)} caught ${name(e.id)}${e.posed ? ' posing' : ''}`);
        if (e.id === myId) say('Caught!', now);
        else if (own.role === 'guard') say(`Got ${name(e.id)}!`, now);
        break;
      case 'fooled':
        effect(sounds.fooled, v.clock, across(v, m.plinths[e.plinth]));
        floor.puff(m.plinths[e.plinth], e.decoy ? 'Cardboard!' : 'Real art!', '#ff9a8a');
        ctx.feed(`${guardName(ctx, v)} grabbed ${e.decoy ? 'a decoy' : 'a real statue'}`);
        if (own.role === 'guard') say(e.decoy ? 'Cardboard!' : 'That one is real!', now);
        break;
      case 'lights':
        effect(sounds.lights, v.clock);
        break;
      case 'freed':
        effect(sounds.freed, v.clock, across(v, m.door));
        ctx.feed(`${name(e.by)} freed ${e.ids.length === 1 ? name(e.ids[0]) : e.ids.length + ' raccoons'}`);
        if (e.ids.includes(myId)) say('You are free!', now);
        break;
      case 'bail':
        effect(sounds.freed, v.clock);
        ctx.feed(`${name(e.id)} picked the lock`);
        if (e.id === myId) say('You picked the lock!', now);
        break;
      case 'rattle':
        floor.rattled = now;
        effect(sounds.rattle, v.clock, across(v, m.cell));
        break;
      case 'alarm':
        effect(sounds.alarm, v.clock);
        ctx.feed(`Alarm: ${m.galleries[e.gallery]?.[0] ?? 'somewhere'}`);
        break;
      case 'ledger':
        if (own.role !== 'thief') ctx.feed(`Treasures out of the building: ${e.total}`);
        break;
      case 'manager':
        ctx.feed(e.on ? 'The night manager takes over' : 'The guard is back');
        break;
      default:
        heist(e, snap, now);
    }
  };
}

export const nightShift = GAME.client({ art, tutorial, open });
