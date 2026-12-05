// Everything over the arena: your car's damage, speed, the map, the standings, the feed and the big words in the middle.
// Plain DOM through the kit, so it stays sharp on a TV.
import { BINS, HALF_L, HALF_W, LOOSE, MOST_CRUSH, OUTLINE, PART, WHEEL_AT, type PartName } from './car.ts';
import { arenas, type Arena } from './arenas.ts';
import { COLORS } from '../../shared/protocol.ts';
import { el } from '../../kit/ui/dom.ts';
import { mount } from '../../kit/ui/mount.ts';
import { h } from '../../kit/ui/parts.ts';

// ---- your car, from above ----
export type Damage = { crush: number[]; parts: number[]; engine: number; radiator: number; misfire: boolean; boiling: boolean; wrecked: boolean };
/** Pixels a metre, in the picture of the car. Nose up, the driver's left on the left. */
const S = 26;
const sx = (y: number) => -y * S, sy = (x: number) => -x * S;
const pt = (x: number, y: number) => `${sx(y).toFixed(1)},${sy(x).toFixed(1)}`;
/** How bad crush is, as a colour: grey-green, then yellow, orange and red as it nears all it can take. */
function hurtColor(f: number) {
  const stops: [number, number, number, number][] = [[0, 120, 150, 130], [0.25, 236, 205, 72], [0.6, 238, 128, 44], [1, 214, 46, 36]];
  let i = 0;
  while (i < stops.length - 2 && f > stops[i + 1][0]) i++;
  const [a, b] = [stops[i], stops[i + 1]], u = Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0])));
  return `rgb(${[1, 2, 3].map(k => Math.round(a[k] + (b[k] - a[k]) * u)).join(',')})`;
}
const stateOf = (c: number) => (c <= 0 ? 'gone' : c < LOOSE ? 'loose' : c < 0.999 ? 'bent' : 'ok');
const PART_WORDS: Partial<Record<PartName, string>> = { bumperF: 'front bumper', bumperR: 'rear bumper', hood: 'hood', trunk: 'trunk', doorFL: 'front left door', doorFR: 'front right door', doorRL: 'rear left door', doorRR: 'rear right door', wheelFL: 'front left wheel', wheelFR: 'front right wheel', wheelRL: 'rear left wheel', wheelRR: 'rear right wheel' };

function Car({ d }: { d: Damage }) {
  const at = (i: number) => { const o = OUTLINE[i % BINS], c = d.crush[i % BINS]; return [o.x - o.nx * c, o.y - o.ny * c] as const; };
  const ring = Array.from({ length: BINS }, (_, i) => at(i));
  const wedges = ring.map((p, i) => {
    const q = ring[(i + 1) % BINS], f = Math.max(d.crush[i] / MOST_CRUSH(i), d.crush[(i + 1) % BINS] / MOST_CRUSH(i + 1));
    return h('path', { key: i, d: `M0,0L${pt(p[0], p[1])}L${pt(q[0], q[1])}Z`, fill: hurtColor(f), stroke: hurtColor(f), 'stroke-width': 0.6 });
  });
  const p = (n: PartName) => stateOf(d.parts[PART[n]]);
  const panel = (n: PartName, path: string) => h('path', { key: n, class: `cz-p ${p(n)}`, d: path });
  const box = (x0: number, x1: number, y0: number, y1: number) => `M${pt(x0, y0)}L${pt(x1, y0)}L${pt(x1, y1)}L${pt(x0, y1)}Z`;
  const line = (x0: number, y0: number, x1: number, y1: number) => `M${pt(x0, y0)}L${pt(x1, y1)}`;
  // How far in each end is, so the bumpers and lids sit on the metal that is left.
  const front = Math.max(d.crush[0], d.crush[1], d.crush[BINS - 1]), rear = Math.max(d.crush[BINS / 2], d.crush[BINS / 2 - 1], d.crush[BINS / 2 + 1]);
  const left = Math.max(d.crush[5], d.crush[6], d.crush[7]), right = Math.max(d.crush[17], d.crush[18], d.crush[19]);
  const glass = (n: PartName, path: string) => { const c = d.parts[PART[n]]; return h('path', { key: n, class: `cz-g ${c <= 0 ? 'gone' : c < 1 ? 'cracked' : 'ok'}`, d: path }); };
  const wheels = WHEEL_AT.map(([x, y], i) => {
    const n = (['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'] as const)[i], s = p(n), toe = s === 'loose' || s === 'bent' ? (1 - d.parts[PART[n]]) * 25 * (y > 0 ? 1 : -1) : 0;
    return h('rect', { key: n, class: `cz-w ${s}`, x: sx(y) - 0.15 * S, y: sy(x) - 0.36 * S, width: 0.3 * S, height: 0.72 * S, rx: 3, transform: toe ? `rotate(${toe.toFixed(0)} ${sx(y)} ${sy(x)})` : undefined });
  });
  return h('svg', { class: 'cz-car', viewBox: `${-HALF_W * S - 14} ${-HALF_L * S - 12} ${HALF_W * S * 2 + 28} ${HALF_L * S * 2 + 24}`, 'aria-hidden': 'true' },
    wheels,
    wedges,
    h('path', { class: 'cz-skin', d: `M${ring.map(([x, y]) => pt(x, y)).join('L')}Z` }),
    panel('hood', box(1.05, 2.15 - front * 0.8, -0.72, 0.72)),
    panel('trunk', box(-1.55, -2.2 + rear * 0.8, -0.72, 0.72)),
    panel('doorFL', line(0.85, HALF_W - 0.06 - left, -0.2, HALF_W - 0.06 - left)), panel('doorRL', line(-0.24, HALF_W - 0.06 - left, -1.2, HALF_W - 0.06 - left)),
    panel('doorFR', line(0.85, -HALF_W + 0.06 + right, -0.2, -HALF_W + 0.06 + right)), panel('doorRR', line(-0.24, -HALF_W + 0.06 + right, -1.2, -HALF_W + 0.06 + right)),
    panel('bumperF', line(HALF_L + 0.04 - front, -0.85, HALF_L + 0.04 - front, 0.85)), panel('bumperR', line(-HALF_L - 0.04 + rear, -0.85, -HALF_L - 0.04 + rear, 0.85)),
    h('path', { class: 'cz-roof', d: box(0.55, -1.3, -0.68, 0.68) }),
    glass('glassF', `M${pt(0.95, -0.66)}L${pt(0.95, 0.66)}L${pt(0.6, 0.62)}L${pt(0.6, -0.62)}Z`),
    glass('glassR', `M${pt(-1.3, -0.62)}L${pt(-1.3, 0.62)}L${pt(-1.6, 0.6)}L${pt(-1.6, -0.6)}Z`),
    glass('glassL', line(0.5, 0.76, -1.2, 0.76)), glass('glassRt', line(0.5, -0.76, -1.2, -0.76)),
    d.wrecked && h('text', { class: 'cz-dead', x: 0, y: 6, 'text-anchor': 'middle' }, 'WRECKED'),
  );
}
const Bar = ({ label, value, cls }: { label: string; value: number; cls: string }) =>
  h('div', { class: `cz-bar ${cls}`, role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(value * 100) },
    h('span', null, label, h('b', null, `${Math.round(value * 100)}%`)), h('i', null, h('u', { style: { width: `${Math.round(value * 100)}%` } })));
/** What has gone, in words, for anyone who can't see the picture. */
const missing = (d: Damage) => (Object.keys(PART_WORDS) as PartName[]).filter(n => d.parts[PART[n]] <= 0).map(n => PART_WORDS[n]);

// ---- the arena, from above ----
export type Dot = { id: number; x: number; y: number; h: number; color: number; me: boolean; dead: boolean; crown: boolean };
export type MapView = { arena: number; edge: number; dots: Dot[]; crownAt: { x: number; y: number } | null };
function Minimap({ arena, edge, dots, crownAt }: MapView) {
  const a = arenas[arena], pad = 3, w = a.w + pad * 2, ht = a.h + pad * 2;
  return h('svg', { class: 'cz-map', viewBox: `${-w / 2} ${-ht / 2} ${w} ${ht}`, 'aria-hidden': 'true' },
    h(Ground, { a }),
    a.crumble && h('circle', { class: 'cz-edge', r: edge }),
    crownAt && h('text', { class: 'cz-crownmark', x: crownAt.x, y: -crownAt.y + 2, 'text-anchor': 'middle' }, '♛'),
    dots.map(d => h('g', { key: d.id, transform: `translate(${d.x.toFixed(1)} ${(-d.y).toFixed(1)}) rotate(${(-d.h * 180 / Math.PI).toFixed(0)})`, class: d.me ? 'me' : d.dead ? 'dead' : '' },
      h('rect', { x: -2.6, y: -1.2, width: 5.2, height: 2.4, rx: 0.8, fill: d.dead ? '#3a3633' : COLORS[d.color] }),
      h('path', { d: 'M1.4 -0.9L3.4 0L1.4 0.9Z', fill: '#fff' }),
      d.crown && h('circle', { r: 3.8, class: 'cz-crowned' }))),
  );
}
/** What never changes on the map: floor, walls, islands, ramps and oil. */
const grounds = new WeakMap<Arena, ReturnType<typeof h>>();
function Ground({ a }: { a: Arena }) {
  let g = grounds.get(a);
  if (!g) {
    const pts = (p: readonly (readonly [number, number])[]) => p.map(([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`).join(' ');
    grounds.set(a, g = h('g', null,
      a.crumble ? h('circle', { class: 'cz-floor', r: a.crumble.from }) : a.walls.map((wl, i) => h('polygon', { key: i, class: 'cz-floor', points: pts(wl.points) })),
      a.patches.map((p, i) => h('ellipse', { key: `m${i}`, class: 'cz-mud', cx: p.x, cy: -p.y, rx: p.rx, ry: p.ry, transform: `rotate(${(-p.a * 180 / Math.PI).toFixed(0)} ${p.x} ${-p.y})`, opacity: 0.3 + p.deep * 0.5 })),
      a.oil.map((p, i) => h('ellipse', { key: `o${i}`, class: 'cz-oil', cx: p.x, cy: -p.y, rx: p.rx, ry: p.ry })),
      a.ramps.map((r, i) => h('rect', { key: `r${i}`, class: 'cz-ramp', x: r.x - r.len / 2, y: -r.y - r.wide / 2, width: r.len, height: r.wide, transform: `rotate(${(-r.a * 180 / Math.PI).toFixed(0)} ${r.x} ${-r.y})` })),
      a.posts.map((p, i) => h('circle', { key: `p${i}`, class: `cz-post ${p.kind}`, cx: p.x, cy: -p.y, r: p.r })),
      a.walls.map((wl, i) => h(wl.loop ? 'polygon' : 'polyline', { key: `w${i}`, class: `cz-wall ${wl.kind}`, points: pts(wl.points) })),
    ));
  }
  return g;
}

// ---- standings ----
export type Row = { id: number; name: string; color: number; score: string; sub: string; me: boolean; out: boolean; crown: boolean; back: number };
const Board = ({ title, rows }: { title: string; rows: Row[] }) => [
  h('h3', null, title),
  rows.map(r => h('p', { key: r.id, class: [r.me ? 'me' : '', r.out ? 'out' : ''].join(' ') },
    h('i', { style: { background: COLORS[r.color] } }),
    h('span', null, r.crown ? '♛ ' : '', r.name),
    r.back > 0 ? h('em', null, `back in ${Math.ceil(r.back)}`) : r.sub ? h('em', null, r.sub) : null,
    h('b', null, r.score))),
];

export class Hud {
  readonly root = el('div', 'cz-hud');
  private car; private speedEl = el('div', 'cz-speed'); private map; private board;
  private feedEl = el('div', 'cz-feed'); private word = el('div', 'cz-word'); private wordSub = el('small'); private wordBig = el('b');
  private tagsEl = el('div', 'cz-tags');
  private lines: { e: HTMLElement; until: number }[] = [];
  private wordTill = 0;
  private tags = new Map<string, HTMLElement>();
  private used = new Set<string>();
  constructor(stage: HTMLElement, signal: AbortSignal) {
    stage.append(this.root);
    this.root.append(this.tagsEl);
    this.car = mount<Damage>(this.root, signal, d => [
      h(Car, { d }),
      h('div', { class: 'cz-bars' },
        h(Bar, { label: 'Engine', value: d.engine, cls: d.wrecked ? 'dead' : d.misfire ? 'misfire' : d.engine < 0.35 ? 'low' : '' }),
        h(Bar, { label: 'Radiator', value: d.radiator, cls: d.boiling ? 'boiling' : d.radiator < 0.5 ? 'low' : '' })),
      h('p', { class: 'cz-sr' }, missing(d).length ? `Gone: ${missing(d).join(', ')}.` : 'Nothing has come off.'),
    ], { cls: 'cz-dmg' });
    this.root.append(this.speedEl);
    this.map = mount<MapView>(this.root, signal, m => h(Minimap, m), { cls: 'cz-minimap' });
    this.board = mount<{ title: string; rows: Row[] }>(this.root, signal, b => Board(b), { cls: 'cz-board' });
    this.word.append(this.wordBig, this.wordSub);
    this.root.append(this.feedEl, this.word);
  }
  damage(d: Damage | null) { this.car.show(d); }
  speed(mph: number | null) {
    this.speedEl.hidden = mph === null;
    if (mph !== null) { const t = String(Math.round(mph)); if (this.speedEl.dataset.n !== t) { this.speedEl.dataset.n = t; this.speedEl.innerHTML = `<b>${t}</b><small>mph</small>`; } }
  }
  minimap(m: MapView | null) { this.map.show(m); }
  standings(b: { title: string; rows: Row[] } | null) { this.board.show(b); }
  /** A line in the corner for a few seconds. */
  feed(text: string, tone = '') {
    const e = el('p', tone, text);
    this.feedEl.prepend(e);
    this.lines.unshift({ e, until: performance.now() + 6000 });
    while (this.lines.length > 5) this.lines.pop()!.e.remove();
  }
  /** Big words in the middle. `tone` is good, bad or plain. */
  shout(big: string, small = '', tone: 'good' | 'bad' | '' = '', secs = 1.8) {
    this.wordBig.textContent = big; this.wordSub.textContent = small;
    this.word.className = `cz-word ${tone}`; void this.word.offsetWidth; this.word.classList.add('on');
    this.wordTill = performance.now() + secs * 1000;
  }
  /** Keeps a message up for as long as it is called, without starting it over. */
  hold(big: string, small: string, tone: 'good' | 'bad' | '' = '') {
    if (this.wordBig.textContent !== big || !this.word.classList.contains('on')) this.shout(big, small, tone, 0.3);
    else { this.wordSub.textContent = small; this.wordTill = performance.now() + 300; }
  }
  /** Words over something in the world, at a place on the screen, or null to hide it. Call `begin` and `end` around them each frame. */
  begin() { this.used.clear(); }
  tag(key: string, text: string, x: number, y: number, cls: string) {
    let e = this.tags.get(key);
    if (!e) { e = el('span', cls); this.tags.set(key, e); this.tagsEl.append(e); }
    this.used.add(key);
    if (e.className !== cls) e.className = cls;
    if (e.textContent !== text) e.textContent = text;
    e.hidden = false;
    e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }
  end() {
    for (const [k, e] of this.tags) if (!this.used.has(k)) e.hidden = true;
    const now = performance.now();
    if (this.word.classList.contains('on') && now > this.wordTill) this.word.classList.remove('on');
    for (const l of this.lines) l.e.classList.toggle('old', now > l.until);
  }
  show(on: boolean) { this.root.hidden = !on; }
}
