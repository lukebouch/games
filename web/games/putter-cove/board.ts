import { numberAt, type Course } from './courses.ts';
import { nightSea } from './lanterns.ts';
import { BALL, LIMIT, type Hole, type Point } from './course.ts';
import { CREAM, disc, INK, line, SUN, upright, type G } from './brush.ts';
import { ball, flag, green } from './green.ts';
import { sea } from './harbor.ts';
import { trail } from './preview.ts';
import { move, resting, type Shot } from './roll.ts';
import type { Player, View } from './rules.ts';
import { COLORS, TICK } from '../../shared/protocol.ts';
import { still } from '../../kit/canvas/motion.ts';
import { nameTags, type Tag } from '../../kit/canvas/text.ts';
import type { Stage } from '../../kit/canvas/stage.ts';
import type { View as Camera } from '../../kit/canvas/view.ts';

function guide(g: G, at: Point, shot: Shot, way: ReturnType<typeof trail>, pulling: boolean) {
  g.save();
  for (const p of way.path) {
    disc(g, p.x, p.y, 5.4, '#18434aab');
    disc(g, p.x, p.y, 3.4, CREAM);
  }
  const end = way.end;
  if (end && !end.in) {
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(end.x, end.y, BALL, 0, 2 * Math.PI);
    g.stroke();
    disc(g, end.x, end.y, BALL - 1, '#fffbe899');
  }
  g.translate(at.x, at.y);
  g.rotate(shot.angle);
  const reach = pulling ? Math.max(27, shot.power * 232) : 26;
  if (pulling) line(g, '#14384799', 5, -reach, 0, 0, 0);
  line(g, INK, 15, -reach, -16, -reach, 16);
  line(g, SUN, 9, -reach, -16, -reach, 16);
  g.restore();
}

/** A little gold ripple above the mouth when a ball drops. */
function splash(g: G, h: Hole, t: number) {
  if (t < 0 || t > 0.7) return;
  const f = t / 0.7;
  g.save();
  g.globalAlpha = 1 - f;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const r = 21 + f * (i % 2 ? 68 : 48);
    disc(g, h.cup.x + r * Math.cos(a), h.cup.y + r * Math.sin(a), 5, i % 2 ? SUN : CREAM);
  }
  g.restore();
}

export function board(stage: Stage, name: (id: number) => string, course: Course) {
  const drops = new Map<number, number>();
  let last: Shot | undefined;
  let path: ReturnType<typeof trail> | undefined;
  return {
    drop(id: number, now: number) {
      drops.set(id, now);
    },
    draw(
      camera: Camera,
      v: View,
      mine: Player | undefined,
      shot: Shot | null,
      pulling: boolean,
      level: number,
      elapsed: number,
      now: number,
    ) {
      const { w, h, g } = stage;
      const hole = course.holes[v.hole],
        turned = camera.turned;
      stage.still(String(v.hole), camera, base => {
        const water = course.night ? nightSea : sea;
        water(base, w, h, camera, hole);
        green(base, hole, turned, course.night);
      });
      camera.apply(g);
      const time = still() ? 0 : now;
      flag(g, hole, turned, numberAt(course, v.hole), time);
      if (shot && mine) {
        if (last !== shot || !path) path = trail(hole, mine.ball, shot, level);
        last = shot;
        guide(g, mine.ball, shot, path, pulling);
      }
      const watching = !mine || mine.ball.in || (mine.strokes === LIMIT && resting(mine.ball));
      const tags: Tag[] = [];
      function paint(player: Player) {
        const own = player === mine;
        const b = { ...player.ball };
        if (b.in) {
          const dropped = drops.get(player.id);
          if (dropped !== undefined && !still()) splash(g, hole, now - dropped);
          return;
        }
        // Continue a rolling ball over the small gap to the next server view.
        for (let i = 0; i < Math.min(5, Math.round(elapsed / TICK)) && !resting(b); i++) move(hole, b);
        if (b.in) return;
        g.save();
        if (mine && !own && !watching) g.globalAlpha = 0.72;
        if (watching && player.strokes && v.phase === 'play') {
          const { x, y } = camera.at(b.x, b.y, BALL + 5);
          const px = Math.max(11 * stage.dpr, 14 * camera.k);
          tags.push({ text: name(player.id), x, y: y - px * 0.6, px });
        }
        ball(g, b.x, b.y, COLORS[player.color], own);
        if (own && resting(b) && v.phase === 'play')
          upright(g, b.x, b.y, turned, () => {
            // Stay perpendicular to the putter, including on a turned board.
            if (shot) g.rotate(shot.angle + (turned ? Math.PI / 2 : 0));
            const y = -27 + Math.sin(time * 4) * 2;
            line(g, INK, 9, -8, y - 6, 0, y, 8, y - 6);
            line(g, SUN, 5, -8, y - 6, 0, y, 8, y - 6);
          });
        g.restore();
      }
      for (const p of v.players) if (p !== mine) paint(p);
      if (mine) paint(mine);
      if (tags.length) {
        stage.pixels();
        nameTags(g, tags, { weight: 800, color: CREAM, edge: INK, thick: 0.32 });
      }
    },
  };
}
