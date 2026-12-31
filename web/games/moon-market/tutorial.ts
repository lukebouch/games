import { BONUS, FRUIT, INCOME, OPENING, PURSE } from './auction.ts';
import type { Settings } from './rules.ts';
import type { Picture, Tutorial } from '../../shared/client/tutorial.ts';

const picture = (bids: boolean): Picture => ({
  view: [0, 0, 100],
  loop: 4,
  still: 3.5,
  draw({ g, say }, t) {
    g.fillStyle = '#211a43';
    g.fillRect(0, 0, 100, 57);
    const reveal = t > 1;
    const paid = t > 2.3;
    const text = { edge: null, size: 5, color: '#ffe288' };
    say(bids ? 'Three bids for one pear' : 'A full basket', 50, 8, text);
    for (const [i, name] of FRUIT.entries()) {
      const x = 19 + 31 * i;
      const crossed = bids && reveal && i < 2;
      g.fillStyle = crossed ? '#ef8095' : paid ? '#bbee89' : '#fff0cc';
      g.beginPath();
      g.roundRect(x - 14, 17, 28, 21, 3);
      g.fill();
      const label = bids ? (reveal ? (i === 2 ? '2' : '8') : '?') : name;
      say(label, x, 28, { ...text, color: '#241635', size: bids ? 11 : 4.55 });
      if (crossed) {
        g.strokeStyle = '#92243c';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(x - 9, 35);
        g.lineTo(x + 9, 20);
        g.stroke();
      }
    }
    const caption = bids
      ? paid
        ? '2 coins wins the pear!'
        : reveal
          ? 'Both 8s cancel'
          : 'Bids are secret'
      : paid
        ? '+' + BONUS + ' bonus stars!'
        : 'One of each kind';
    say(caption, 50, 47, { ...text, color: '#fff3db', size: 5.8 });
  },
});

export const tutorial = (s: Settings): Tutorial => ({
  goal: `Collect the most stars in ${s.rounds} auctions. Each night you can bid on one fruit.`,
  controls: [
    ['Pick a stall', 'Tap a fruit, press [1] [2] [3] or move left and right.'],
    ['Set your price', 'Use [+] and [−] or move up and down.'],
    ['Place a bid', 'Tap Bid, press [Space] or [Enter], or use [A] on a controller.'],
  ],
  chapters: [
    {
      title: 'At the market',
      steps: [
        {
          title: 'Equal bids cancel',
          text: 'After the bell, cross out every repeated bid at each stall. The highest bid left wins the fruit. **Only the winner pays.**',
          picture: picture(true),
        },
        {
          title: 'Collect all three',
          text: `Win the stars shown at your stall. Each new set of three different fruit earns **${BONUS} extra stars**.`,
          picture: picture(false),
        },
      ],
    },
  ],
  tips: [
    `Start with ${OPENING} coins. Get ${INCOME} more between auctions, up to ${PURSE}.`,
    `An auction closes after ${s.seconds} seconds or when everyone bids. Change your offer by placing a new one before then.`,
    'If you skip an auction, you keep your coins.',
  ],
});
