import { MAPS, type Settings } from './rules.ts';
import { ramp, type Kit, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const VIEW: Picture['view'] = [0, 0, 16];
const INK = '#1d1430';
const BLUE = '#6cbdec';
const RED = '#e2564a';
const GLOW = '#3fd3ff';

function ground({ g }: Kit) {
  g.fillStyle = '#4f7a3a';
  g.fillRect(0, 0, 16, 9);
  g.fillStyle = '#5d8c45';
  for (const [x, y, r] of [
    [3, 7.4, 1.6],
    [12.6, 1.6, 1.9],
    [8.2, 4.6, 1.3],
  ])
    g.fillRect(x - r, y - r / 2, r * 2, r);
}
/** A fighter from above. A wizard wears a hat. */
function fighter({ g, disc, ring }: Kit, x: number, y: number, color: string, wizard = false) {
  disc(x, y + 0.1, 0.5, '#0004');
  disc(x, y, 0.46, color);
  ring(x, y, 0.46, INK, 0.1);
  if (!wizard) return;
  g.beginPath();
  g.moveTo(x - 0.5, y + 0.02);
  g.lineTo(x, y - 1.05);
  g.lineTo(x + 0.5, y + 0.02);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 0.1;
  g.strokeStyle = INK;
  g.stroke();
  disc(x, y - 0.4, 0.11, '#ffd968');
}
const wizards: Picture = {
  view: VIEW,
  loop: 5,
  still: 3.4,
  draw(k, t) {
    ground(k);
    const down = [t > 1.4, t > 2.6, t > 3.8];
    const aim = Math.min(2, Math.floor(ramp(t, 0.6, 4.2) * 3));
    fighter(k, 3, 5, BLUE, true);
    fighter(k, 4.6, 6.8, BLUE);
    [2.2, 4.6, 7].forEach((y, i) => {
      if (down[i]) k.mark(false, 12.6, y - 0.3, 6);
      else fighter(k, 12.6, y, RED, true);
    });
    const go = ramp(t, 0.4 + aim * 1.2, 1.4 + aim * 1.2);
    if (go > 0 && go < 1) k.disc(3.6 + go * 8.6, 4.8 + go * ([2, 4.4, 6.8][aim] - 4.8), 0.24, GLOW);
    if (t > 4) k.tag('You win!', 8, 2, { size: 6 });
  },
};
const spring: Picture = {
  view: VIEW,
  loop: 6,
  still: 3.6,
  draw(k, t) {
    ground(k);
    const held = ramp(t, 1.4, 4.8);
    k.disc(10, 4.9, 2.3, '#e2564a55');
    k.ring(10, 4.9, 2.3, RED, 0.16);
    k.g.beginPath();
    k.g.arc(10, 4.9, 2.3, -Math.PI / 2, -Math.PI / 2 + held * Math.PI * 2);
    k.g.lineWidth = 0.3;
    k.g.strokeStyle = GLOW;
    k.g.stroke();
    fighter(k, 3 + ramp(t, 0, 1.4) * 7, 5, BLUE, true);
    fighter(k, 13.6 - ramp(t, 2, 5) * 0.8, 7.4, RED);
    k.tag(held < 1 ? 'Hold their Wellspring' : 'You win!', 8, 1.4, { size: 5 });
  },
};
const souls: Picture = {
  view: VIEW,
  loop: 4,
  still: 2.4,
  draw(k, t) {
    ground(k);
    fighter(k, 4, 5, BLUE, true);
    fighter(k, 7, 6, BLUE);
    if (t < 1) fighter(k, 10, 5.2, RED);
    else if (t < 2.6) {
      const go = ramp(t, 1.2, 2.6);
      k.disc(10 - go * 5.6, 5.2 - Math.sin(go * Math.PI), 0.26, '#fff6cf');
    }
    const n = t > 2.6 ? 3 : 2;
    for (let i = 0; i < 3; i++) k.disc(3.3 + i * 0.7, 3, 0.24, i < n ? '#ffd968' : '#0006');
    if (n === 3) k.tag('+1 health', 4, 1.8, { size: 5 });
  },
};

export const tutorial = (s: Settings): Tutorial => ({
  goal:
    'Bring down all three enemy wizards, or have one of yours hold the enemy Wellspring.' +
    (s.map ? ` You fight in the ${MAPS[s.map - 1].name}.` : ''),
  controls: [
    ['Move', '[W] [A] [S] [D], [Space] to jump'],
    ['Look', 'Mouse'],
    ['Attack', 'Left click. Hold it to charge a stronger one'],
    ['Second skill', 'Right click: shield, shove, arrow stab or cloak'],
    ['Come back as', '[1] Warrior, [2] Hunter or [3] Assassin'],
    ['Scores', 'Hold [Tab]'],
  ],
  chapters: [
    {
      title: 'How a battle is won',
      steps: [
        {
          title: 'Wizards don’t come back',
          text: 'Each team has **three wizards**. Soldiers return a few seconds after they fall. A wizard who falls is gone, and the team without any has lost.',
          picture: wizards,
        },
        {
          title: 'Hold their Wellspring',
          text: 'A wizard who stands in the **enemy Wellspring** long enough wins at once. While they do, nobody on the other team comes back.',
          picture: spring,
        },
        {
          title: 'Fight beside your wizards',
          text: 'Wizards heal soldiers near them and mend their gear. **Three kills** near a wizard win them back a health.',
          picture: souls,
        },
      ],
    },
  ],
  tips: [
    'You are given a class at the start. Soldiers can choose another each time they fall.',
    'A warrior’s bash or a wizard’s magic wave sends a shot back where it came from.',
    'A hunter’s arrows can be picked up again.',
    'An assassin’s fully charged stab shatters their dagger. A wizard or your own Wellspring makes it whole.',
  ],
});
