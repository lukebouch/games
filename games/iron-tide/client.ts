import './style.css';
import { Vector3 } from 'three';
import * as G from './rules.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { world } from './scene.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import * as A from '../../shared/client/audio.ts';
import { replaying } from '../../shared/client/replay.ts';
import { mmss } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, aim, button, stick, type Aim } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';
import { Smooth } from '../../kit/net/smooth.ts';
import { clamp } from '../../kit/math.ts';
import { ranked } from '../../kit/match/standings.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Scores } from '../../kit/ui/parts.ts';

/** How close to a rival's lead the guns must be, either side, in radians, for the sight to show they are on it. */
const ON_TARGET = 0.14;

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const { myId, signal, spectating, stage } = ctx;
  const land = ctx.settings.sea ? P.islands : [];
  signal.addEventListener('abort', () => A.setIntensity(0));
  const scene = world(stage, signal, !!ctx.settings.sea);
  ctx.options([scene.graphics]);
  const overlay = document.createElement('canvas'),
    g = overlay.getContext('2d')!;
  overlay.style.cssText = scene.canvas.style.cssText + ';pointer-events:none';
  stage.append(overlay);
  // The mouse is drawn as a crosshair over the sea, with the sight trailing it as the guns come round.
  if (!spectating) scene.canvas.style.cursor = 'none';
  const input = actions(
    ctx,
    {
      way: stick({ keys: 'wasd', dpad: false, touch: { label: 'Helm' } }),
      // The arrows and D-pad turn the camera round the ship. Down puts it back over the stern.
      look: stick({ keys: 'arrows', pad: 'none', dpad: true }),
      aim: aim({ touch: { label: 'Aim the guns, let go to fire', cls: 'it-aim' } }),
      fire: button({ keys: ['Space'], mouse: 0, pad: ['A', 'RT'], touch: { label: 'Fire', text: 'Fire' } }),
    },
    { surface: scene.canvas },
  );
  /** How far round the ship the camera is, and which way the arrows are turning it. */
  let look = 0,
    turning = 0,
    pointing: Aim = { cursor: null, way: null, released: false };
  // Holding the right button and moving the mouse turns the view round the ship. The guns stay on their heading meanwhile, as the
  // cursor wanders off what it was aimed at, and follow the cursor again once the button is let go.
  let dragging = false,
    held: number | null = null;
  if (!spectating) {
    scene.canvas.addEventListener('mousedown', e => { if (e.button === 2) { dragging = true; e.preventDefault(); } }, { signal });
    addEventListener('mouseup', e => { if (e.button === 2) dragging = false; }, { signal });
    addEventListener('blur', () => { dragging = false; }, { signal });
    addEventListener('mousemove', e => { if (dragging) look = P.wrap(look + e.movementX * 0.006); }, { signal });
    scene.canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
  }
  /** The heading the guns should be on. The mouse picks a spot on the sea. A stick points from the ship, up being the bow. */
  function aimFor(me: G.Ship) {
    if (pointing.cursor) {
      const r = scene.canvas.getBoundingClientRect();
      const p = scene.pick(((pointing.cursor.x - r.left) / r.width) * 2 - 1, 1 - ((pointing.cursor.y - r.top) / r.height) * 2);
      reach = clamp(P.distance(me, p), P.closest, P.farthest);
      return P.heading(me, p);
    }
    if (!pointing.way) return null;
    reach = 150;
    return me.angle + Math.atan2(pointing.way.x, -pointing.way.y);
  }
  /** How far off the guns should lay a volley: where the mouse is, or a set distance with a stick. The sight shows where the guns' elevation would drop it. */
  let reach = 150,
    shown = 150;
  const name = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : (ctx.players().find(p => p.id === id)?.name ?? 'Captain'));
  const card = mount<G.Ship[]>(stage, signal, rows =>
    Card({
      cls: 'it-card',
      title: 'Ships sunk',
      children: Scores({
        rows,
        id: r => r.id,
        me: r => r.id === myId,
        color: r => r.color,
        columns: [{ name: true, cell: r => name(r.id) }, { cell: r => r.score }],
      }),
    }),
  );
  let hint = '';
  let snap: G.View | undefined,
    seq = 0;
  ctx.place(ctx.settings.sea ? 'Pine Strait' : 'Open ocean');
  const focus = (v: G.View) => v.players.find(s => s.id === myId) ?? v.players[0];
  // The camera, hulls, wakes and labels must all follow the same pose between server updates.
  const motion = new Smooth({ axes: ['x', 'y', 'angle'], angles: ['angle'], rate: 17, jump: 35 });
  const sinking = new Smooth({ axes: ['sunk'], rate: 20, jump: 0.25 });
  let lastHit: { id: number; damage: number; time: number; sunk: boolean } | undefined;
  const heard = new Map<string, number>();
  function view(v: G.View) {
    motion.shiftAll(snap?.players ?? [], v.players, s => !s.sunk);
    sinking.shiftAll(snap?.players ?? [], v.players, s => !!s.sunk);
    snap = v;
    const me = focus(v);
    if (!replaying()) A.setIntensity(S.intensity(v, me, land));
    for (const e of v.events) {
      if (!me) continue;
      scene.event(e, me.id);
      const dealt = (e.e === 'hit' || e.e === 'sink') && e.by === me.id;
      if (dealt) {
        const prior = lastHit?.id === e.id && v.time - lastHit.time < 0.35 ? lastHit.damage : 0;
        lastHit = { id: e.id, damage: prior + e.damage, time: v.time, sunk: e.e === 'sink' };
      }
      // A cluster of shells landing together should sound like one impact.
      const key = e.e + e.id;
      if ((dealt || P.distance(me, e) < 135) && v.time - (heard.get(key) ?? -1) > 0.16) {
        A.effect(e.e === 'splash' ? S.splash : e.e === 'hit' ? S.impact : S.boom, v.clock);
        heard.set(key, v.time);
      }
      if (e.e === 'sink') ctx.feed(name(e.id) + ' sank');
    }
    const play = v.phase === 'play';
    ctx.clock(play ? mmss(v.left) : '');
    hint =
      !play || spectating || v.time > 12
        ? ''
        : forDevice({
            keys: 'WASD to steer · Mouse to aim · Click or Space to fire · Right-drag or arrows turn the view',
            pad: 'Left stick steers · Right stick aims · RT fires · D-pad turns the view',
            touch: 'Drag left to steer · Drag right to aim, let go to fire',
          });
    scene.canvas.classList.toggle('it-sinking', play && !!me?.sunk);
    ctx.banner(v.phase === 'ready' ? String(Math.ceil(v.left)) : play && me?.sunk ? `Returning in ${Math.ceil(me.sunk)}` : '');
    ctx.marks(new Map(v.players.map(s => [s.id, { note: s.score + ' sunk' }])));
    card.show(v.phase === 'over' ? ranked(v.players, s => s.score) : null);
    input.show(play && !me?.sunk);
  }
  function tick() {
    const { way, look: arrows, aim: a, fire } = input.read();
    pointing = a;
    turning = arrows.x;
    if (arrows.dy > 0) look = 0;
    const me = snap && focus(snap);
    if (spectating || snap?.phase !== 'play' || !me) return;
    const at = me.sunk ? null : dragging && pointing.cursor ? held : aimFor(me);
    held = at;
    // Aiming with a stick, the camera swings round to show where the guns point.
    if (!pointing.cursor && pointing.way && !arrows.x && at !== null) follow = clamp(P.wrap(at - me.angle), -P.arc, P.arc) * 0.6;
    else follow = null;
    ctx.send({ seq: ++seq, dx: way.x, dy: way.y, fire: fire.on || a.released, aim: at, range: at === null ? null : reach });
  }
  let follow: number | null = null;
  function frame(now: number, dt: number) {
    if (!snap) return;
    motion.fade(dt);
    sinking.fade(dt);
    const players = snap.players.map(s => {
      const offset = motion.get(s.id);
      return { ...s, x: s.x + offset.x, y: s.y + offset.y, angle: s.angle + offset.angle, sunk: s.sunk + sinking.get(s.id).sunk };
    });
    draw({ ...snap, players }, now, dt);
  }
  function draw(snap: G.View, now: number, dt: number) {
    const me = focus(snap);
    if (!me) return;
    look = P.wrap(look + turning * dt * 1.9);
    if (follow !== null) look += P.wrap(follow - look) * (1 - Math.exp(-dt * 3));
    scene.draw(snap, me, look, now, dt);
    const w = overlay.clientWidth,
      h = overlay.clientHeight;
    if (!w || !h) return;
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    g.setTransform(overlay.width / w, 0, 0, overlay.height / h, 0, 0);
    g.clearRect(0, 0, w, h);
    // Once the match is over the results take the screen, so the heads-up display goes.
    if (snap.phase === 'over' || me.sunk) return;
    const gold = '#ffda76',
      mint = '#8ff5ce',
      red = '#ff806d',
      ink = '#041c2be0';
    const guns = me.angle + me.turret,
      rival = P.target(me, snap.players, land, guns, ON_TARGET),
      lock = rival && Math.abs(P.rangeOf(me.elevation) - P.distance(me, P.lead(me, rival))) < 6 ? rival : undefined;
    const score = (spectating ? name(me.id) + ' · ' : '') + me.score + ' SUNK';
    g.font = 'bold 13px monospace';
    g.textAlign = 'left';
    g.fillStyle = ink;
    g.fillRect(14, 14, g.measureText(score).width + 24, 29);
    g.fillStyle = 'white';
    g.fillText(score, 26, 33);
    g.textAlign = 'center';
    g.font = 'bold 12px monospace';
    if (hint && w > 550 && h > 350) {
      const width = g.measureText(hint).width + 22;
      g.fillStyle = ink;
      g.fillRect(w / 2 - width / 2, 14, width, 29);
      g.fillStyle = 'white';
      g.fillText(hint, w / 2, 33);
    }
    for (const s of snap.players) {
      if (s === me || s.sunk || !P.clear(me, s, land)) continue;
      const p = new Vector3(s.x, 10, s.y).project(scene.camera);
      if (p.z > 1 || p.z < 0 || Math.abs(p.x) > 1) continue;
      const x = ((1 + p.x) * w) / 2,
        y = ((1 - p.y) * h) / 2;
      const label = s === lock ? '◆ ' + name(s.id) + ' · ' + s.hp : name(s.id);
      const width = g.measureText(label).width + 14;
      g.fillStyle = ink;
      g.fillRect(x - width / 2, y - 24, width, 23);
      g.fillStyle = s.shield ? mint : s === lock ? gold : red;
      g.fillText(label, x, y - 10);
      g.fillRect(x - width / 2, y - 4, (width * s.hp) / 100, 3);
    }
    const mouse = !spectating && pointing.cursor;
    shown += (P.rangeOf(me.elevation) - shown) * (1 - Math.exp(-dt * 12));
    if (snap.phase === 'play') {
      // A sight on the water where the guns would drop a volley. It comes round and reaches out as the turrets turn and rise,
      // so with the mouse it trails the crosshair. Aiming with a stick there is no crosshair, so it carries the cross itself.
      const p = new Vector3(me.x + Math.sin(guns) * shown, 0, me.y - Math.cos(guns) * shown).project(scene.camera);
      if (p.z < 1 && Math.abs(p.x) < 1.2 && Math.abs(p.y) < 1.2) {
        const x = ((1 + p.x) * w) / 2,
          y = ((1 - p.y) * h) / 2;
        g.strokeStyle = lock ? gold : '#ffffffcc';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 11, 0, Math.PI * 2);
        if (!mouse)
          for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            g.moveTo(x + u * 6, y + v * 6);
            g.lineTo(x + u * 17, y + v * 17);
          }
        g.stroke();
        g.lineWidth = 1;
      }
    }
    if (mouse) {
      const o = overlay.getBoundingClientRect(),
        x = mouse.x - o.left,
        y = mouse.y - o.top;
      g.lineCap = 'round';
      for (const [width, colour] of [[4, ink], [1.5, 'white']] as const) {
        g.strokeStyle = colour;
        g.lineWidth = width;
        g.beginPath();
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          g.moveTo(x + u * 4, y + v * 4);
          g.lineTo(x + u * 12, y + v * 12);
        }
        g.stroke();
      }
      g.fillStyle = 'white';
      g.fillRect(x - 1, y - 1, 2, 2);
      g.lineWidth = 1;
      g.lineCap = 'butt';
    }
    const r = Math.min(74, w * 0.115, h * 0.16);
    g.save();
    g.translate(w - r - 16, r + 16);
    function circle(x: number, y: number, size: number, fill?: string) {
      g.beginPath();
      g.arc(x, y, size, 0, Math.PI * 2);
      if (fill) {
        g.fillStyle = fill;
        g.fill();
      } else g.stroke();
    }
    g.strokeStyle = '#abdfdc99';
    circle(0, 0, r, ink);
    circle(0, 0, r);
    circle(0, 0, r * 0.5);
    g.beginPath();
    g.moveTo(-r, 0);
    g.lineTo(r, 0);
    g.moveTo(0, -r);
    g.lineTo(0, r);
    g.stroke();
    g.rotate(-me.angle - look);
    const scale = (r - 5) / P.radius;
    g.save();
    circle(0, 0, r);
    g.clip();
    if (ctx.settings.sea) for (const [x, y, size] of P.islands) circle(x * scale, y * scale, size * scale, '#58766c');
    g.restore();
    for (const s of snap.players)
      if (!s.sunk) circle(s.x * scale, s.y * scale, s === me ? 4 : 3, s === me ? mint : s === lock ? gold : red);
    g.translate(me.x * scale, me.y * scale);
    g.strokeStyle = gold;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(guns) * r * 0.6, -Math.cos(guns) * r * 0.6);
    g.stroke();
    g.rotate(me.angle);
    g.fillStyle = mint;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(-4, -3);
    g.lineTo(4, -3);
    g.fill();
    g.restore();
    if (lastHit && snap.time - lastHit.time < 1.5 && snap.phase === 'play') {
      const text = (lastHit.sunk ? 'SUNK' : 'HIT') + ' · ' + name(lastHit.id) + ' −' + lastHit.damage;
      const width = g.measureText(text).width + 24;
      g.fillStyle = ink;
      g.fillRect((w - width) / 2, h - 83, width, 26);
      g.fillStyle = lastHit.sunk ? gold : mint;
      g.fillText(text, w / 2, h - 66);
    }
    const warning = Math.hypot(me.x, me.y) > 277;
    const status = warning
      ? 'TURN BACK'
      : me.shield
        ? 'PROTECTED'
        : me.reload
          ? 'RELOAD ' + me.reload.toFixed(1)
          : (P.broadside(me) ? '4× ' : '2× ') + (lock ? 'LOCKED' : 'READY');
    const y = h - 24;
    g.fillStyle = ink;
    g.fillRect(w / 2 - 102, y - 25, 204, 41);
    g.fillStyle = 'white';
    g.fillText('HULL ' + me.hp, w / 2 - 54, y - 6);
    g.fillStyle = warning ? red : gold;
    g.fillText(status, w / 2 + 48, y - 6);
    g.fillStyle = me.hp > 25 ? mint : red;
    g.fillRect(w / 2 - 90, y + 3, 0.84 * me.hp, 4);
    g.fillStyle = gold;
    g.fillRect(w / 2 + 6, y + 3, 84 * Math.max(0, 1 - me.reload / (isRobot(me.id) ? P.robotReload : P.reload)), 4);
  }
  return {
    view,
    tick,
    frame,
    rejoined() {
      seq = 0;
    },
  };
}
export const ironTide = G.GAME.client({ art, tutorial, open });
