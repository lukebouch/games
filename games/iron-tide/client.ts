import './style.css';
import { Vector3 } from 'three';
import * as G from './rules.ts';
import * as P from './physics.ts';
import * as S from './sounds.ts';
import { world } from './scene.ts';
import { tutorial } from './tutorial.ts';
import art from './art.svg';
import * as A from '../../shared/client/audio.ts';
import { mmss } from '../../kit/format.ts';
import type { Context, Screen } from '../../kit/game.ts';
import { actions, button, stick } from '../../kit/input/actions.ts';
import { forDevice } from '../../kit/input/device.ts';
import { ranked } from '../../kit/match/standings.ts';
import { isRobot, robotName } from '../../kit/robots.ts';
import { mount } from '../../kit/ui/mount.ts';
import { Card, Scores } from '../../kit/ui/parts.ts';

function open(ctx: Context<G.Settings, G.Input>): Screen<G.View, G.Own> {
  const { myId, signal, spectating, stage } = ctx;
  const land = ctx.settings.sea ? P.islands : [];
  const scene = world(stage, signal, !!ctx.settings.sea);
  const overlay = document.createElement('canvas'),
    g = overlay.getContext('2d')!;
  overlay.style.cssText = scene.canvas.style.cssText + ';pointer-events:none';
  stage.append(overlay);
  const input = actions(
    ctx,
    {
      way: stick({ touch: { label: 'Helm' } }),
      fire: button({ keys: ['Space'], mouse: 0, pad: ['A', 'RT'], touch: { label: 'Fire', text: 'Fire' } }),
    },
    { surface: scene.canvas },
  );
  const name = (id: number) => (isRobot(id) ? robotName(G.NAMES, id) : (ctx.players().find(p => p.id === id)?.name ?? 'Captain'));
  const card = mount<G.Ship[]>(stage, signal, rows =>
    Card({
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
  function view(v: G.View) {
    snap = v;
    const me = focus(v);
    for (const e of v.events) {
      const ship = v.players.find(s => s.id === e.id);
      if (!ship || !me) continue;
      scene.event(e, ship, me.id);
      if (P.distance(me, e) < 135) A.effect(e.e === 'splash' ? S.splash : S.boom, v.clock);
      if (e.e === 'sink') ctx.feed(name(e.id) + ' sank');
    }
    const play = v.phase === 'play';
    ctx.clock(play ? mmss(v.left) : '');
    hint =
      !play || spectating || v.time > 12
        ? ''
        : forDevice({
            keys: 'A/D steer · W/S speed · Space or click to fire',
            pad: 'Left stick to steer and change speed · RT to fire',
            touch: 'Drag left to steer · Hold Fire',
          });
    ctx.banner(v.phase === 'ready' ? String(Math.ceil(v.left)) : play && me?.sunk ? `Returning in ${Math.ceil(me.sunk)}` : '');
    ctx.marks(new Map(v.players.map(s => [s.id, { note: s.score + ' sunk' }])));
    card.show(v.phase === 'over' ? ranked(v.players, s => s.score) : null);
    input.show(play);
  }
  function tick() {
    const { way, fire } = input.read();
    if (!spectating && snap?.phase === 'play') ctx.send({ seq: ++seq, dx: way.x, dy: way.y, fire: fire.on });
  }
  function frame(now: number, dt: number) {
    if (!snap) return;
    const me = focus(snap);
    if (!me) return;
    scene.draw(snap, me, now, dt);
    const w = overlay.clientWidth,
      h = overlay.clientHeight;
    if (!w || !h) return;
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    g.setTransform(overlay.width / w, 0, 0, overlay.height / h, 0, 0);
    g.clearRect(0, 0, w, h);
    const gold = '#ffda76',
      mint = '#8ff5ce',
      red = '#ff806d',
      ink = '#041c2be0';
    const lock = P.target(me, snap.players, land);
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
      const label = (s === lock ? '◆ ' : '') + name(s.id);
      const width = g.measureText(label).width + 14;
      g.fillStyle = ink;
      g.fillRect(x - width / 2, y - 24, width, 21);
      g.fillStyle = s.shield ? mint : s === lock ? gold : red;
      g.fillText(label, x, y - 10);
      g.fillRect(x - width / 2, y - 4, (width * s.hp) / 100, 3);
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
    g.rotate(-me.angle);
    const scale = (r - 5) / P.radius;
    g.save();
    circle(0, 0, r);
    g.clip();
    if (ctx.settings.sea) for (const [x, y, size] of P.islands) circle(x * scale, y * scale, size * scale, '#58766c');
    g.restore();
    for (const s of snap.players)
      if (!s.sunk) circle(s.x * scale, s.y * scale, s === me ? 4 : 3, s === me ? mint : s === lock ? gold : red);
    g.translate(me.x * scale, me.y * scale);
    g.rotate(me.angle);
    g.fillStyle = mint;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(-4, -3);
    g.lineTo(4, -3);
    g.fill();
    g.restore();
    const warning = Math.hypot(me.x, me.y) > 277;
    const status = warning
      ? 'TURN BACK'
      : me.shield
        ? 'PROTECTED'
        : me.reload
          ? 'RELOAD ' + me.reload.toFixed(1)
          : lock
            ? 'LOCKED'
            : 'READY';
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
    g.fillRect(w / 2 + 6, y + 3, 84 * Math.max(0, 1 - me.reload / P.reload), 4);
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
