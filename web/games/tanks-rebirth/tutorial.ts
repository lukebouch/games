import * as G from './rules.ts';
import { type Kit, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const VIEW: Picture['view'] = [0, 0, 16];

function drawTable(g: CanvasRenderingContext2D) {
  g.fillStyle = '#d8b482';
  g.fillRect(0, 0, 16, 9);
  g.strokeStyle = '#6b4728';
  g.lineWidth = 0.5;
  g.strokeRect(0.25, 0.25, 15.5, 8.5);
}

function drawTank(g: CanvasRenderingContext2D, x: number, y: number, body: number, turret: number, color: string) {
  g.save();
  g.translate(x, y);
  g.rotate(body);
  g.fillStyle = '#2b2927';
  g.fillRect(-0.55, -0.52, 1.1, 0.22);
  g.fillRect(-0.55, 0.3, 1.1, 0.22);
  g.fillStyle = color;
  g.fillRect(-0.48, -0.36, 0.96, 0.72);
  g.restore();

  g.save();
  g.translate(x, y);
  g.rotate(turret);
  g.fillStyle = '#45484f';
  g.fillRect(0.1, -0.09, 0.72, 0.18);
  g.fillStyle = color;
  g.beginPath();
  g.arc(0, 0, 0.28, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

const ricochetPic: Picture = {
  view: VIEW,
  loop: 3.2,
  still: 1.5,
  draw(k: Kit, t: number) {
    const { g } = k;
    drawTable(g);
    // Wooden divider block
    g.fillStyle = '#ba854d';
    g.fillRect(7.2, 3.0, 1.6, 5.5);
    g.strokeStyle = '#6b4728';
    g.lineWidth = 0.12;
    g.strokeRect(7.2, 3.0, 1.6, 5.5);

    // Player tank & Brown enemy tank
    drawTank(g, 3.2, 6.2, 0, -0.78, '#3fa7e0');
    drawTank(g, 12.6, 5.8, Math.PI, Math.PI, '#8f5b2c');

    // Dotted bounce guide
    g.save();
    g.setLineDash([0.25, 0.25]);
    g.strokeStyle = 'rgba(255,248,214,0.85)';
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(3.7, 5.7);
    g.lineTo(8.0, 0.6);
    g.lineTo(12.6, 5.8);
    g.stroke();
    g.restore();

    // Moving shell along the bank shot
    const u = Math.min(1, (t % 3.2) / 2.2);
    const sx = u < 0.5 ? 3.7 + (8.0 - 3.7) * (u * 2) : 8.0 + (12.6 - 8.0) * ((u - 0.5) * 2);
    const sy = u < 0.5 ? 5.7 + (0.6 - 5.7) * (u * 2) : 0.6 + (5.8 - 0.6) * ((u - 0.5) * 2);
    g.fillStyle = '#ffe57f';
    g.beginPath();
    g.arc(sx, sy, 0.18, 0, Math.PI * 2);
    g.fill();
  },
};

const minePic: Picture = {
  view: VIEW,
  loop: 3.0,
  still: 2.0,
  draw(k: Kit, t: number) {
    const { g } = k;
    drawTable(g);
    const phase = t % 3.0;
    const blown = phase > 1.85;
    if (!blown) {
      g.fillStyle = '#d6b98b';
      for (const y of [2.5, 4.0, 5.5]) {
        g.fillRect(7.2, y, 1.4, 1.35);
        g.strokeStyle = '#8f6b3e';
        g.lineWidth = 0.1;
        g.strokeRect(7.2, y, 1.4, 1.35);
      }
    }
    const tx = phase < 0.6 ? 5.6 : Math.max(2.6, 5.6 - (phase - 0.6) * 2.8);
    drawTank(g, tx, 4.7, Math.PI, 0, '#3fa7e0');
    if (!blown) {
      g.fillStyle = '#78736a';
      g.beginPath();
      g.arc(6.6, 4.7, 0.32, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = phase > 1.2 && Math.floor(phase * 14) % 2 === 0 ? '#ff2a40' : '#ebe449';
      g.beginPath();
      g.arc(6.6, 4.7, 0.14, 0, Math.PI * 2);
      g.fill();
    } else {
      const r = Math.min(2.3, (phase - 1.85) * 3.8);
      g.fillStyle = 'rgba(255, 130, 36, 0.55)';
      g.beginPath();
      g.arc(6.6, 4.7, r, 0, Math.PI * 2);
      g.fill();
    }
    k.key('Space', 3.4, 7.6, phase < 0.45);
  },
};

export const tutorial = (s: G.Settings): Tutorial => ({
  goal: s.mode === 0
    ? 'Destroy every enemy tank across 10 tabletop missions before running out of lives.'
    : `Outlast the other tanks and be the first to win ${s.rounds} rounds.`,
  controls: [
    ['Keyboard & Mouse', '[W] [A] [S] [D] or arrows to drive, Mouse to aim, [Left Click] to shoot, [Space] or [Right Click] to lay a mine'],
    ['Controller', 'Left stick to drive, Right stick to aim, [RT] to shoot, [A] to lay a mine'],
    ['Touch', 'Left thumb drives, Right thumb aims and fires on release, tap Mine to drop a mine'],
  ],
  chapters: [{
    title: 'Tabletop Tank Tactics',
    steps: [
      {
        title: 'Bank your shots',
        text: 'Your shells bounce **once** off wooden walls and borders, and fly straight over **holes**. You can have up to **5 shells** in flight at once — and you can shoot enemy shells right out of the air.',
        picture: ricochetPic,
      },
      {
        title: 'Mines & Cork walls',
        text: 'Drop up to **2 mines** to blast open light-colored **cork blocks**, trap pursuing enemies, or trigger chain explosions. Shoot a mine to detonate it early!',
        picture: minePic,
      },
    ],
  }],
  tips: [
    'Watch the wooden floor for tread marks — invisible White tanks still leave tracks!',
    'Green tanks fire fast double-ricochet rockets; stay out of their bounce lines.',
    'Step on matching glowing pads to warp across the arena.',
  ],
});
