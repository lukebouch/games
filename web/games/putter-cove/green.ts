// Top-down green with a raised wooden edge. Its silhouette is the union of
// the same rounded segments that guide the ball in roll.ts.
import { box, CORAL, CREAM, disc, ellipse, INK, line, scatter, shape, SUN, TAU, upright, type G } from './brush.ts';
import { BALL, CUP, H, TUNNEL, W, type Hole } from './course.ts';

function turf(h: Hole) {
  const outline = new Path2D();
  for (let i = 1; i < h.route.length; i++) {
    const a = h.route[i - 1],
      b = h.route[i];
    const angle = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    const r = h.width / 2 - 4;
    outline.moveTo(b.x + r * Math.cos(angle), b.y + r * Math.sin(angle));
    outline.arc(b.x, b.y, r, angle, angle + Math.PI);
    outline.arc(a.x, a.y, r, angle + Math.PI, angle + TAU);
    outline.closePath();
  }
  return outline;
}
function ribbon(h: Hole) {
  const p = new Path2D();
  for (const point of h.route) p.lineTo(point.x, point.y);
  return p;
}

function float(g: G, r: number) {
  disc(g, 3, 7, r + 2, '#0a4f4988');
  disc(g, 0, 0, r + 2, INK);
  disc(g, 0, 0, r - 1, '#b3392e');
  disc(g, 0, -3, r - 2, CREAM);
  const ring = r * 0.75;
  g.strokeStyle = CORAL;
  g.lineWidth = r * 0.36;
  g.lineCap = 'butt';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    g.beginPath();
    g.arc(0, -3, ring, a - 0.43, a + 0.43);
    g.stroke();
  }
  disc(g, 0, -3, r * 0.54, INK);
  disc(g, 0, -2, r * 0.42, '#1a8472');
  disc(g, -r * 0.1, 0, r * 0.29, '#3ab391');
  ellipse(g, -r * 0.49, -r * 0.6, r * 0.14, r * 0.075, '#ffffffbf');
}
function tunnel(g: G) {
  const r = TUNNEL;
  disc(g, 2, 4, r + 6, '#18405b88');
  disc(g, 0, 0, r + 6, INK);
  disc(g, 0, 0, r + 3, '#27b9ed');
  disc(g, 0, 0, r - 2, '#ecfff9');
  disc(g, 0, 0, r - 6, '#102c54');
  g.strokeStyle = '#518be9';
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.rotate(TAU / 3);
    g.beginPath();
    g.moveTo(2, 1);
    g.quadraticCurveTo(16, 2, 8, 13);
    g.stroke();
  }
}
function star(g: G, x: number, y: number) {
  g.save();
  g.translate(x, y);
  for (let i = 0; i < 5; i++) {
    shape(g, '#df7541', -3, 0, 3, 0, 2, 9);
    g.rotate(TAU / 5);
  }
  disc(g, 0, 0, 2, '#ffb754');
  g.restore();
}

export function green(g: G, h: Hole, turned: boolean, night = false) {
  const p = ribbon(h);
  const band = (extra: number, fill: string, z = 0) => {
    g.save();
    g.translate(turned ? z : 0, turned ? 0 : z);
    g.strokeStyle = fill;
    g.lineWidth = h.width + extra * 2;
    g.lineJoin = g.lineCap = 'round';
    g.stroke(p);
    g.restore();
  };
  band(36, night ? '#6a45ff26' : '#99fcd445', 4);
  band(22, night ? '#9cefff48' : '#ccfff297', 5);
  band(18, night ? '#17193c' : '#0a617a', 9);
  band(16, night ? '#752d50' : '#944032', 7);
  band(16, night ? '#211d3f' : INK);
  band(13, night ? '#ff8e6d' : '#f7a45c');
  band(10, night ? '#ffe091' : '#ffdfa1');
  band(4, night ? '#a94366' : '#ab6136');
  band(1, night ? '#1e3752' : '#316348');
  band(0, night ? '#1d6972' : '#368852');

  g.save();
  g.clip(turf(h));
  const grass = g.createLinearGradient(0, 5, 145, H);
  grass.addColorStop(0, night ? '#49c9a2' : '#84ce65');
  grass.addColorStop(1, night ? '#128487' : '#48af6b');
  g.fillStyle = grass;
  g.fillRect(0, 0, W, H);
  for (let x = -H; x < W; x += 108)
    shape(g, night ? '#98ffce32' : '#eeff9140', x, 0, x + 54, 0, x + 54 + H, H, x + H, H);
  const rnd = scatter(h.tee.x);
  for (let i = 0; i < 1000; i++) {
    const x = rnd() * W,
      y = rnd() * H;
    line(g, i % 2 ? '#258d573d' : '#f9ffd54d', 2, x, y, x + 1 + rnd() * 4, y);
    if (i % 13 === 0) line(g, '#29714b66', 2, x - 2, y - 3, x, y, x + 2, y - 4);
  }
  disc(g, h.cup.x, h.cup.y, 67, '#c4ee8069');
  disc(g, h.tee.x, h.tee.y, 35, '#2693548f');
  g.save();
  g.setLineDash([5, 5]);
  g.lineWidth = 2;
  g.strokeStyle = '#c7ffae';
  g.beginPath();
  g.arc(h.tee.x, h.tee.y, 32, 0, TAU);
  g.stroke();
  g.restore();
  for (const { x, y, r } of h.sand) {
    disc(g, x, y, r + 2, '#638640');
    disc(g, x, y, r, '#ce8b45');
    disc(g, x + (turned ? 4 : 0), y + (turned ? 0 : 4), r - 4, '#ffdc87');
    for (let n = 0; n < 78; n++) {
      const a = rnd() * TAU,
        d = (r - 9) * Math.sqrt(rnd());
      ellipse(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + rnd() * 3, 1.6, n % 2 ? '#e5af56' : '#fff4bd');
    }
    star(g, x - 3, y + 3);
  }
  g.restore();
  for (const s of h.buoys) upright(g, s.x, s.y, turned, () => float(g, s.r));
  for (const p of h.pipes ?? []) upright(g, p.x, p.y, turned, () => tunnel(g));

  upright(g, h.cup.x, h.cup.y, turned, () => {
    ellipse(g, 2, 3, CUP + 5, CUP + 4, '#17634c');
    disc(g, 0, 0, CUP + 3, CREAM);
    disc(g, 0, 0, CUP, INK);
    disc(g, 0, 2, CUP - 3, '#084332');
  });
}

export function flag(g: G, h: Hole, turned: boolean, number: number, time: number) {
  upright(g, h.cup.x, h.cup.y, turned, () => {
    line(g, '#12344440', 5, 2, 0, 36, -14);
    line(g, INK, 6, 0, 1, 0, -79);
    line(g, CREAM, 3, -1, 0, -1, -79);
    const drift = Math.cos(time * 3.4) * 3;
    shape(g, INK, 1, -79, 57 + drift, -75, 45 + drift, -56, 55 + drift, -39, 1, -44);
    shape(g, CORAL, 2, -76, 51 + drift, -72, 40 + drift, -56, 49 + drift, -43, 2, -47);
    box(g, -5, -86, 10, 10, 5, INK);
    disc(g, 0, -82, 4, SUN);
    g.fillStyle = CREAM;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 23px system-ui';
    g.fillText(String(number), 21, -59);
  });
}

export function ball(g: G, x: number, y: number, c: string, mine: boolean) {
  ellipse(g, x + 3, y + 5, BALL + 2, BALL, '#0d5e4dbd');
  if (mine) disc(g, x, y, BALL + 5, CREAM);
  disc(g, x, y, BALL + 2, INK);
  disc(g, x, y, BALL, c);
  ellipse(g, x - 3, y - 4, 4, 3, '#fffefaeb');
  disc(g, x + 5, y + 4, 1.8, '#0d41294d');
}
