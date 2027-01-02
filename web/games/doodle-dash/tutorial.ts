// How to play, with pictures.
import * as G from './rules.ts';
import { plural } from '../../kit/format.ts';
import { type Kit, type Picture, type Tutorial } from '../../shared/client/tutorial.ts';

const VIEW: Picture['view'] = [0, 0, 16];

function paintPad(k: Kit) {
  const { g } = k;
  g.fillStyle = '#28428c';
  g.fillRect(0, 0, 16, 10);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#192c63';
  g.lineWidth = 0.25;
  g.beginPath();
  g.roundRect(1, 0.8, 14, 8.2, 0.5);
  g.fill();
  g.stroke();
}

const drawPic: Picture = {
  view: VIEW,
  loop: 4,
  still: 2.2,
  draw(k, t) {
    paintPad(k);
    const { g } = k;
    const p = Math.min(1, t / 2.6);

    // Draw a cheerful sun progressively
    g.save();
    g.strokeStyle = '#ff9900';
    g.fillStyle = '#ffe400';
    g.lineWidth = 0.32;
    g.lineCap = 'round';
    const arcEnd = Math.min(1, p * 2.2) * Math.PI * 2;
    if (arcEnd > 0.05) {
      g.beginPath();
      g.arc(8, 4.7, 1.8, 0, arcEnd);
      if (p > 0.48) g.fill();
      g.stroke();
    }
    const rays = Math.floor(Math.max(0, (p - 0.45) / 0.55) * 8);
    for (let i = 0; i < rays; i++) {
      const a = (i * Math.PI) / 4;
      g.beginPath();
      g.moveTo(8 + Math.cos(a) * 2.3, 4.7 + Math.sin(a) * 2.3);
      g.lineTo(8 + Math.cos(a) * 3.1, 4.7 + Math.sin(a) * 3.1);
      g.stroke();
    }
    // Palette dots at bottom
    const swatches = ['#ef130b', '#ff7100', '#ffe400', '#00cc00', '#00b2ff', '#a300ba', '#000000'];
    swatches.forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(3.5 + i * 1.5, 8.35, 0.34, 0, Math.PI * 2);
      g.fill();
    });
    g.restore();
    k.say('SUN', 8, 1.65, { color: '#192c63', size: 1.05 });
  },
};

const guessPic: Picture = {
  view: VIEW,
  loop: 4,
  still: 2.4,
  draw(k, t) {
    paintPad(k);
    const { g } = k;
    // Mini house doodle on the left
    g.save();
    g.fillStyle = '#ffe400';
    g.strokeStyle = '#192c63';
    g.lineWidth = 0.22;
    g.fillRect(2.4, 4.5, 4.2, 3.0);
    g.strokeRect(2.4, 4.5, 4.2, 3.0);
    g.fillStyle = '#ef130b';
    g.beginPath();
    g.moveTo(1.9, 4.5);
    g.lineTo(4.5, 2.3);
    g.lineTo(7.1, 4.5);
    g.closePath();
    g.fill();
    g.stroke();
    // Chat panel on the right
    g.fillStyle = '#edf2ff';
    g.fillRect(8.4, 1.8, 5.8, 6.4);
    g.strokeRect(8.4, 1.8, 5.8, 6.4);
    g.restore();

    k.say('_ O _ S _', 4.5, 1.55, { color: '#192c63', size: 0.9 });
    if (t > 0.6) k.say('barn?', 11.3, 3.1, { color: '#4c5a80', size: 0.85 });
    if (t > 1.5) k.say('house!', 11.3, 4.7, { color: '#146c2e', size: 0.95 });
    if (t > 2.0) k.say('+420', 11.3, 6.4, { color: '#c99600', size: 1.05 });
  },
};

export const tutorial = (s: G.Settings): Tutorial => ({
  goal: `Score the most points across ${plural(s.rounds, 'round')} of drawing and guessing.`,
  controls: [
    [
      'Drawing',
      'Drag on the canvas to draw · [B] brush · [E] eraser · [G] fill bucket · [Z] undo · [Y] redo · [C] clear · [1]-[4] brush sizes',
    ],
    ['Guessing', 'Type your guess in the chat box and press [Enter]'],
    ['Touch', 'Draw with your finger and tap the palette or tools below'],
  ],
  chapters: [
    {
      title: 'How it works',
      steps: [
        {
          title: 'Pick & draw',
          text: `When it is your turn, choose one of three secret words and sketch it in ${s.time} seconds. Use colors, brush sizes, and the **fill bucket** — no letters or numbers!`,
          picture: drawPic,
        },
        {
          title: 'Guess fast',
          text: 'Watch the canvas and type guesses in chat. **Faster guesses** earn bigger points, and a close guess gives you a private nudge without telling everyone else.',
          picture: guessPic,
        },
      ],
    },
  ],
  tips: [
    'Use the fill bucket (G) to color big shapes fast.',
    'Keep an eye on the underscores at the top — hint letters appear as time ticks down.',
  ],
});
