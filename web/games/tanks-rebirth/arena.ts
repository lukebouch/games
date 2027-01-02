import * as G from './rules.ts';
import { RebirthAudio, musicTrackFor } from './audio.ts';
import { ArenaScene } from './scene.ts';
import { nth, plural } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, aim, button, stick } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';
import { placeOf, ranked } from '../../kit/match/standings.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Intro, Scores, h } from '../../kit/ui/parts.ts';

const HINT = {
  keys: 'Move: WASD/arrows · Aim: mouse · Fire: Left Click · Mine: Space / Right Click · POV: V',
  pad: 'Move: left stick · Aim: right stick · Fire: RT · Mine: A · POV: Y',
  touch: 'Left thumb drives. Tap Fire to shoot, Mine to drop a mine.',
};

type HudData = {
  mode: number;
  mission: number;
  total: number;
  title: string;
  lives: number;
  enemiesLeft: number;
  shellsLeft: number;
  minesLeft: number;
  alive: boolean;
  spectating: boolean;
  pov: boolean;
};

type BannerData = {
  over: string;
  name: string;
  tip: string;
};

type Standing = {
  id: number;
  name: string;
  color: number;
  kills: number;
  wins: number;
  place: number;
};

export function arena(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const { myId, signal, spectating } = ctx;

  const wrap = el('div', 'tr-wrap');
  const cv = el('canvas', 'tr-canvas') as HTMLCanvasElement;
  cv.setAttribute('aria-label', 'Tanks Rebirth 3D tabletop battlefield');
  wrap.append(cv);
  ctx.stage.append(wrap);

  const world = new ArenaScene(cv);
  const audio = new RebirthAudio(signal);

  ctx.options([
    {
      kind: 'switch',
      label: 'First-Person POV',
      keys: 'V',
      get: () => world.pov,
      set: v => { world.pov = v; },
    },
  ]);

  const noCtx = (ev: Event) => ev.preventDefault();
  cv.addEventListener('contextmenu', noCtx, { signal });

  const input = actions(ctx, {
    move: stick({ touch: { label: 'Move' } }),
    aim: aim(),
    fire: button({ keys: ['KeyF', 'Enter'], mouse: 0, pad: ['RT', 'RB'], touch: { label: 'Fire', text: 'Fire' } }),
    mine: button({ keys: ['Space', 'KeyE'], mouse: 2, pad: ['A', 'X'], touch: { label: 'Mine', text: 'Mine' } }),
    pov: button({ keys: ['KeyV'], pad: ['Y'], run: () => { world.pov = !world.pov; } }),
  }, { surface: cv });

  const hud = mount<HudData>(ctx.stage, signal, d => h('div', { class: 'tr-hud-bar' },
    h('div', { class: 'tr-pill tr-title' }, d.title),
    d.mode === 0
      ? h('div', { class: 'tr-pill' }, `Enemies: ${d.enemiesLeft}`)
      : h('div', { class: 'tr-pill' }, `First to ${d.total}`),
    d.mode === 0
      ? h('div', { class: 'tr-pill' }, d.lives >= 99 ? 'Lives: ∞' : `Lives: ${d.lives}`)
      : null,
    !d.spectating && d.alive
      ? h('div', { class: 'tr-pill tr-ammo' }, `Shells: ${d.shellsLeft}/5 · Mines: ${d.minesLeft}/2${d.pov ? ' · POV' : ''}`)
      : !d.spectating ? h('div', { class: 'tr-pill tr-out' }, 'Destroyed') : null,
  ), { cls: 'tr-hud' });

  const banner = mount<BannerData>(ctx.stage, signal, b => Intro({ over: b.over, name: b.name, tip: b.tip }), { cls: 'tr-banner' });

  const card = mount<{ title: string; mode: number; rows: Standing[] }>(ctx.stage, signal, d => Card({
    title: d.title,
    children: Scores({
      rows: d.rows,
      id: r => r.id,
      me: r => r.id === myId,
      color: r => r.color,
      columns: d.mode === 1
        ? [{ cell: r => nth(r.place) }, { name: true, cell: r => r.name }, { head: 'Wins', cell: r => r.wins }, { head: 'Kills', cell: r => r.kills }]
        : [{ cell: r => nth(r.place) }, { name: true, cell: r => r.name }, { head: 'Destroyed', cell: r => r.kills }],
    }),
  }), { cls: 'tr-results' });

  let snap: G.View | null = null;
  let seq = 0;
  let hudTall = 0;
  let lastAim: number | null = null;
  let lastAimWorld: [number, number] | null = null;

  const who = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : ctx.players().find(p => p.id === id)?.name ?? 'Someone');
  const pan = (x: number) => (x / G.W) * 2 - 1;

  function happen(e: G.Event) {
    world.onEvent(e);
    if (e.e === 'shoot') audio.playShoot(e.kind, pan(e.x));
    else if (e.e === 'bounce') audio.playSfx('bullet_ricochet', 0.4, pan(e.x));
    else if (e.e === 'clink') audio.playSfx('bullet_destroy', 0.4, pan(e.x));
    else if (e.e === 'mine') audio.playSfx('mine_place', 0.45, pan(e.x));
    else if (e.e === 'trip') audio.playSfx('mine_trip', 0.5, pan(e.x));
    else if (e.e === 'explode') audio.playSfx('mine_explode', 0.55, pan(e.x));
    else if (e.e === 'armor') audio.playSfx(Math.random() < 0.5 ? 'armor_ding_1' : 'armor_ding_2', 0.5, pan(e.x));
    else if (e.e === 'kill') audio.playSfx(e.enemy ? 'tnk_destroy_enemy' : 'tnk_destroy', 0.55, pan(e.x));
    else if (e.e === 'clear') audio.playSfx('mission_complete', 0.45);
    else if (e.e === 'fail') audio.playSfx(snap && snap.lives <= 0 ? 'gameover_playerdeath' : 'tank_player_death', 0.45);
    else if (e.e === 'life') audio.playSfx('life_get', 0.5);
  }

  function view(m: G.View, _own: G.Own) {
    const prevPhase = snap?.phase;
    snap = m;
    for (const e of m.events) happen(e);

    if (prevPhase !== 'intro' && m.phase === 'intro') audio.playSfx('mission_starting', 0.42);
    if (prevPhase !== 'over' && m.phase === 'over') audio.playSfx('endresults', 0.42);

    // Update dynamic TankMusicSystem based on highest alive enemy tier
    if (m.phase === 'play' && m.mode === 0) {
      audio.updateMusic(musicTrackFor(m.enemies));
    } else if (m.phase === 'play' && m.mode === 1) {
      audio.updateMusic('pink2');
    } else {
      audio.updateMusic(null);
    }

    const playing = m.phase === 'play';
    const me = m.players.find(p => p.id === myId);

    ctx.clock('');
    ctx.hint(spectating || !playing ? '' : forDevice(HINT));
    ctx.marks(new Map(m.players.map(p => [
      p.id,
      { note: m.mode === 1 ? plural(p.wins, 'win') : plural(p.kills, 'kill') },
    ])));

    ctx.broadcast?.({
      phase: m.phase,
      title: m.title,
      field: { w: G.W, d: G.H },
      rows: [
        ...m.players.map(p => ({
          id: p.id,
          name: who(p.id),
          stat: m.mode === 1 ? `${plural(p.wins, 'win')} · ${plural(p.kills, 'kill')}` : plural(p.kills, 'kill'),
          color: p.color,
          out: !p.alive,
          x: p.alive ? p.x - G.W / 2 : undefined,
          z: p.alive ? p.y - G.H / 2 : undefined,
        })),
        ...m.enemies.filter(e => e.alive).map(e => ({
          id: e.id,
          name: `${G.TIERS[e.tier].name} Tank`,
          stat: e.armor > 0 ? `Armor ${e.armor}` : 'Enemy',
          color: G.TIERS[e.tier].color,
          x: e.x - G.W / 2,
          z: e.y - G.H / 2,
        })),
      ],
    });

    hud.show(m.phase === 'over' ? null : {
      mode: m.mode,
      mission: m.mission,
      total: m.total,
      title: m.title,
      lives: m.lives,
      enemiesLeft: m.enemiesLeft,
      shellsLeft: Math.max(0, 5 - (me?.shells ?? 0)),
      minesLeft: Math.max(0, 2 - (me?.mines ?? 0)),
      alive: !!me?.alive,
      spectating,
      pov: world.pov,
    });

    if (m.phase === 'intro') {
      banner.show({
        over: m.mode === 0 ? `Mission ${m.mission} of ${m.total}` : `Round ${m.mission}`,
        name: m.title,
        tip: m.mode === 0
          ? `${plural(m.enemiesLeft, 'enemy tank')} · ${m.lives >= 99 ? 'Infinite lives' : plural(m.lives, 'life', 'lives')}`
          : 'Last tank standing wins the round!',
      });
    } else if (m.phase === 'clear') {
      banner.show({
        over: m.mode === 0 ? 'Mission Cleared!' : 'Round Complete!',
        name: m.mode === 0 ? (m.mission >= m.total ? 'Victory!' : 'Next Mission…') : (m.players.find(p => p.alive) ? `${who(m.players.find(p => p.alive)!.id)} wins!` : 'Draw!'),
        tip: '',
      });
    } else if (m.phase === 'retry') {
      banner.show({
        over: 'Mission Failed',
        name: m.lives > 0 ? 'Try Again!' : 'Out of Lives',
        tip: m.lives > 0 ? `${plural(m.lives, 'life', 'lives')} remaining` : '',
      });
    } else {
      banner.show(null);
    }

    if (m.phase === 'over') {
      const sorted = m.mode === 1
        ? ranked(m.players, p => p.wins, p => p.kills)
        : ranked(m.players, p => p.kills);
      card.show({
        title: m.mode === 0 ? (m.won ? 'Campaign Complete!' : 'Game Over') : 'Match Results',
        mode: m.mode,
        rows: sorted.map(p => ({
          id: p.id,
          name: who(p.id),
          color: p.color,
          kills: p.kills,
          wins: p.wins,
          place: m.mode === 1
            ? placeOf(m.players, p, q => q.wins, q => q.kills)
            : placeOf(m.players, p, q => q.kills),
        })),
      });
    } else {
      card.show(null);
    }

    input.show(playing);
  }

  function tick() {
    const r = input.read();
    if (!snap || snap.phase !== 'play' || spectating) return;

    const me = snap.players.find(p => p.id === myId);
    let aimVal: number | null = lastAim;
    lastAimWorld = null;

    if (r.aim.way) {
      aimVal = Math.atan2(r.aim.way.y, r.aim.way.x);
    } else if (r.aim.cursor && me) {
      const pt = world.screenToBoard(r.aim.cursor.x, r.aim.cursor.y, cv.clientWidth, cv.clientHeight);
      if (pt) {
        lastAimWorld = pt;
        aimVal = Math.atan2(pt[1] - me.y, pt[0] - me.x);
      }
    } else if (Math.hypot(r.move.x, r.move.y) > 0.2 && aimVal === null) {
      aimVal = Math.atan2(r.move.y, r.move.x);
    }
    lastAim = aimVal;

    const fire = r.fire.hit || r.aim.released;
    const mine = r.mine.hit;

    ctx.send({
      seq: ++seq,
      dx: Math.round(r.move.x * 16) / 16,
      dy: Math.round(r.move.y * 16) / 16,
      aim: aimVal !== null ? Math.round(aimVal * 1000) / 1000 : null,
      fire,
      mine,
    });
  }

  function frame(_now: number, dt: number) {
    if (!snap) return;
    const covered = ctx.covered(cv);
    // The line along the top is gone once the match is over, which shouldn't move the arena.
    hudTall = ctx.stage.querySelector<HTMLElement>('.tr-hud-bar')?.offsetHeight || hudTall;
    world.render(snap, myId, lastAim, lastAimWorld, Math.min(dt, 0.05), { ...covered, top: covered.top + hudTall + 6 });
  }

  signal.addEventListener('abort', () => {
    audio.dispose();
    world.dispose();
  }, { once: true });

  return { view, tick, frame };
}
