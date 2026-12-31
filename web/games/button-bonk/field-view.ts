import { guide, sew, table, tag } from './board.ts';
import { nameOf } from './names.ts';
import { spools, trace, type Shot, type Spot } from './physics.ts';
import type { Input, Player, Settings, View } from './rules.ts';
import { Particles } from '../../kit/canvas/fx.ts';
import { mix, mixPoint } from '../../kit/canvas/smooth.ts';
import { Stage } from '../../kit/canvas/stage.ts';
import { fitWorld } from '../../kit/canvas/view.ts';
import type { Context } from '../../kit/game.ts';
import { clamp } from '../../kit/math.ts';
import { el } from '../../kit/ui/dom.ts';

export function field(ctx: Context<Settings, Input>) {
  const box = el('div', 'bb-board');
  const stage = new Stage(
    box,
    'A felt table. Land in the center for 5 points, the middle ring for 3 or the outer ring for 1.',
  );
  const bits = new Particles({ max: 48 });
  let round = 0;
  let reels: Spot[] = [];
  let old: Player[] = [];
  let players: Player[] = [];
  let time = 0;
  let preview: Shot | null = null;
  let path: Spot[] = [];
  let dirty = true;
  const resize = new ResizeObserver(() => {
    dirty = true;
  });
  resize.observe(stage.cv);
  ctx.signal.addEventListener('abort', () => resize.disconnect());
  document.fonts.ready.then(() => {
    dirty = true;
  });

  return {
    box,
    canvas: stage.cv,
    show(v: View) {
      if (round !== v.round) {
        round = v.round;
        reels = spools(ctx.settings.table, round, ctx.settings.rounds);
        preview = null;
      }
      old = v.phase === 'slide' ? players : [];
      players = v.players;
      time = 0;
      for (const hit of v.hits) {
        bits.burst(hit, hit.button ? 9 : 5, ['#fff6dc', '#ffce66'], {
          speed: Math.min(42, hit.speed),
          drag: 3,
          r: 0.48,
          life: 0.3,
        });
      }
    },
    invalidate() {
      dirty = true;
    },
    draw(dt: number, v: View, me: Player | undefined, shot: Shot | null, locked: boolean) {
      if (!dirty && shot === preview && v.phase !== 'slide' && !bits.bits.length) return;
      if (!stage.begin()) return;
      dirty = false;
      const { g } = stage;
      const view = fitWorld(stage, { x: -55, y: -55, w: 110, h: 111 });
      stage.still(String(round) + document.fonts.status, view, g => table(g, reels));
      view.apply(g);

      if (me && shot) {
        if (shot !== preview) path = trace(me, shot, reels);
        guide(g, path, locked);
      }
      preview = shot;
      // The room sends 30 views a second. Ease from the last one up to this one only during a slide.
      time += dt;
      const f = Math.min(1, time * 30);
      for (const p of players) {
        if (p.waiting) continue;
        const a = old.find(b => b.place === p.place);
        const rolling = a ? { ...p, ...mixPoint(a, p, f, 10), turn: mix(a.turn, p.turn, f) } : p;
        const mine = p.id === ctx.myId;
        sew(g, rolling, mine);
        if ((v.phase === 'ready' || v.phase === 'aim') && view.k / stage.dpr >= 2.15) {
          const x = clamp(p.x, -38, 38),
            y = p.y + (p.y > 1 ? 7 : -7);
          // A name mustn't hide a bank off the rail or the projected stop.
          if (shot && path.some(q => Math.abs(q.x - x) < 9 && Math.abs(q.y - y) < 4)) continue;
          const name = mine ? 'You' : nameOf(ctx, p.id);
          tag(g, (p.locked ? '✓ ' : '') + name, x, y, mine);
        }
      }
      if (v.phase === 'score') {
        for (const p of players) {
          if (p.waiting || !p.gain) continue;
          tag(g, '+' + p.gain, p.x, p.y, p.id === ctx.myId);
        }
      }
      bits.step(dt);
      bits.draw(g, view.at);
    },
  };
}
