import { boulder } from './banks.ts';
import { arc, oval, TAU } from './brush.ts';
import { boat, pup, ring } from './otters.ts';
import { RANGE } from './physics.ts';
import { colors } from './places.ts';
import { target, type Rower, type Settings } from './rules.ts';
import { clamp, lerp, mod } from '../../kit/math.ts';
import type { Picture, Tutorial } from '../../shared/client/tutorial.ts';

const crew: Rower[] = [1, 4].map((color, id) => ({ id, color, dx: 0, dy: 1, casts: 0, saves: 0, rest: 0, bot: false }));
function lesson(river: number, throwing: boolean): Picture {
  const p = colors[river];
  return {
    view: [0, 0, 16],
    loop: 4,
    still: throwing ? 1.78 : 1.5,
    draw(k, t) {
      const { g } = k;
      g.fillStyle = p.water;
      g.fillRect(0, 0, 16, 9);
      for (let i = 0; i < 46; i++)
        oval(g, mod(9 * i - t * 3, 18) - 1, (i * 1.73) % 9, 0.12 + (i % 5) * 0.12, 0.047, i % 2 ? p.stream : p.shallow);
      const x = 3 + t * 2.5;
      const y = throwing ? 6.1 : 5.3 - 2.85 * Math.sin((Math.PI * t) / 4);
      if (!throwing) {
        g.save();
        g.translate(8, 6.5);
        g.scale(1.56, 1.56);
        boulder(g, p);
        g.restore();
      }
      const px = throwing ? 9.4 : 11,
        py = throwing ? 2.25 : 3.45;
      const catchAt = throwing ? 1.93 : 2.33;
      const f = clamp((t - catchAt) / 0.6, 0, 1);
      const held = t >= catchAt;
      const reach = Math.hypot(x - px, y - py) < RANGE;
      if (throwing) {
        g.save();
        g.setLineDash([0.24, 0.25]);
        arc(g, x, y, RANGE, 0, TAU, '#f8ffefb0', 0.095);
        g.restore();
        if (!held && reach) oval(g, px, py, 1.92, 1.92, '#fff3ad55', '#fff091', 0.16);
        const release = 1.52;
        if (t >= release && !held) {
          const u = (t - release) / (catchAt - release);
          const tx = lerp(x, px, u),
            ty = lerp(y, py, u) - Math.sin(u * Math.PI);
          g.strokeStyle = '#fff7bf';
          g.lineWidth = 0.09;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(tx, ty);
          g.stroke();
          ring(g, tx, ty, 0.84);
        }
        k.key('Space', 3.25, 1.5, t >= release && t < catchAt + 0.14);
      }
      g.save();
      g.translate(lerp(px, x - 3.77, f), lerp(py, y, f));
      pup(g, 1, t, held);
      g.restore();
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 2);
      boat(g, crew, 0, t, 0, false, Math.PI / 2);
      g.restore();
      if (held) k.say('+1', px, py - 1.1, { color: '#ffffce', size: 5 });
    },
  };
}

export const tutorial = (s: Settings): Tutorial => ({
  goal: 'Bring at least ' + target(s.pups) + ' of the ' + s.pups + ' otter pups home in one raft.',
  controls: [
    ['Keyboard', '[W] [A] [S] [D] or arrows to paddle, [Space] or click to throw'],
    ['Controller', 'Left stick or D-pad to paddle, [A] or [RT] to throw'],
    ['Touch', 'Drag on the left to paddle, tap Throw to toss a ring'],
  ],
  chapters: [
    {
      title: 'Downriver',
      steps: [
        {
          title: 'Paddle together',
          text: 'The river carries you along. Steer close to a pup to **scoop it up**. The raft follows the average of everyone paddling. Paddle against the current to slow down.',
          picture: lesson(s.river, false),
        },
        {
          title: 'Throw a life ring',
          text: 'Each paddler has a ring. Throw when a pup **glows inside the circle**. Hold off on the next throw until the ring comes back.',
          picture: lesson(s.river, true),
        },
      ],
    },
  ],
  tips: [
    'Passing a pup or hitting a rock breaks your streak. Everyone already on board stays safe.',
    'Try one person steering while the others throw. Robot guides can take the tiller when everyone rests.',
  ],
});
