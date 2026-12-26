import { el, drawn, dot } from '../../kit/ui/dom.ts';
import { still } from '../../kit/canvas/motion.ts';
import { COLORS } from '../../shared/protocol.ts';
import { Sketch } from '../../kit/three/sketch.ts';
import { drawPet } from './models.ts';
import type { House } from './house.ts';
import { money, STARS, type Invoice } from './rules.ts';

function poster(kind: House['pet']) {
  const photo = el('canvas');
  photo.width = 132; photo.height = 108; photo.ariaHidden = 'true';
  const sketch = new Sketch(photo.getContext('2d')!, photo.width, photo.height);
  sketch.look(2.4, 1.35, 2.9, 0, .45, 0, 20);
  drawPet(sketch.rig, { kind, mood: 'rest', vx: 0, vy: 0 }, 0);
  sketch.paint();
  const slip = el('span', 'md-lost', photo, 'Lost');
  slip.setAttribute('role', 'img'); slip.ariaLabel = 'Lost ' + kind;
  return slip;
}

const sad = '<svg viewBox="0 0 24 32" fill="currentColor"><path fill="#193334" d="M5 25h5v6H3v-3h2zm9 0h5v3h2v3h-7z"/><path d="M4 13h16v14H4zM0 15h3v8H0zm21 0h3v8h-3z"/><path fill="#ffce90" d="M5 5h14v11H5z"/><path d="M4 7V2l14-2 2 5 4 2z"/><path stroke="#193334" fill="none" stroke-width="1.6" d="M9 8v2m6-2v2m-6 4q3-4 6 0"/></svg>';

export function invoice(b: Invoice, address: string, lost?: House['pet']) {
  const crew = new Map(b.crew.map(m => [m.id, m]));
  const stamp = b.record ? 'New record' : b.total < 0 ? 'Refund' : b.stars === 5 ? 'Paid' : 'Paid in part';
  const rows = b.lines.filter(line => line.amount || line.label === 'Goods delivered').map(({ label, amount }, i) => {
    const value = el('b', amount < 0 ? 'md-red' : '', money(amount));
    const row = el('div', 'md-line', el('span', '', label), value);
    if (lost && label === 'Pet') row.insertBefore(poster(lost), value);
    if (amount && !still()) {
      value.ariaHidden = 'true';
      row.setAttribute('role', 'group'); row.ariaLabel = label + ' ' + money(amount);
      row.addEventListener('animationstart', () => {
        const start = performance.now();
        function tick(now: number) {
          if (!row.isConnected) return;
          const f = still() ? 1 : Math.min(1, Math.max(0, now - start) / 180);
          value.textContent = money(Math.round(amount * f));
          if (f < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }, { once: true });
    }
    row.style.animationDelay = i * .22 + 's';
    return row;
  });
  const stars = el('span', 'md-stars', '★'.repeat(b.stars) + '☆'.repeat(5 - b.stars));
  stars.setAttribute('role', 'img'); stars.ariaLabel = b.stars + ' out of 5 stars';
  const total = el('div', 'md-line md-total', 'Total', stars, money(b.total));
  total.style.animationDelay = rows.length * .22 + 's';
  const next = STARS[b.stars - 1];
  const target = next ? el('small', 'md-next', (b.stars + 1) + ' stars from ' + money(Math.ceil(b.worth * next))) : '';
  const seal = el('strong', 'md-stamp', stamp);
  seal.style.animationDelay = rows.length * .22 + .36 + 's';
  const strays = el('div', 'md-strays', ...b.leftBehind.map(id => {
    const m = crew.get(id)!;
    const figure = drawn('md-sad', sad, m.name + ' was left behind');
    figure.style.color = COLORS[m.color];
    return figure;
  }));
  const page = el('section', 'md-invoice',
    el('div', 'md-ledger',
      el('div', 'md-title', 'Invoice', seal), el('b', 'md-address', address + ' · ' + money(b.worth)),
      ...rows, total, target, strays, el('div', 'md-review', '“' + b.review + '”')),
    el('div', 'md-awards', ...b.awards.map(a => {
      const m = crew.get(a.id)!;
      return el('div', 'md-award', el('b', '', dot(m.color), m.name), a.title);
    })));
  page.ariaLabel = 'Moving Day invoice';
  page.tabIndex = 0;
  return page;
}
