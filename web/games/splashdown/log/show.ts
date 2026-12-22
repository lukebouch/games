// The explorer's log: which of the island's places and secrets someone has found, kept on their device from match to match. A new find is stamped on a page of its own, and all of them are either side of the map.
import { preference } from '../../../kit/input/store.ts';
import { eyeOf } from '../../paintball/physics.ts';
import { PLACES } from '../places.ts';
import { EMPTY, been, count, note, remember, secretsIn, spotted, tidy, turnPage, type Found } from './book.ts';
import { emblem, lookOf } from './emblems.ts';
import { noted } from './sounds.ts';
import { marksOf } from '../chests/hoard.ts';
import type { World } from '../../paintball/world.ts';
import type { Show } from '../parts.ts';
import './log.css';

const kept = preference('splashdown:log', EMPTY, tidy);
/** Seconds between looks at what is near, that a page stays up, that one waits after any paint flies nearby, and a page must have been seen for not to be shown again after a fight breaks it off. */
const LOOK = 0.2, UP = 4.8, CALM = 5, READ = 1.6;
/** Paint that flies or lands nearer than this is a fight, in metres. */
const NEAR = 24;
/** On a touch screen, seconds after they are out until the log comes up, and that it stays. */
const OUT = { from: 2.5, to: 17 };
/** What is still to be found is drawn all in this. */
const BLANK = '#dccda4';

const make = <T extends keyof HTMLElementTagNameMap>(tag: T, to?: HTMLElement, words = ''): HTMLElementTagNameMap[T] => { const e = document.createElement(tag); if (words) e.textContent = words; to?.append(e); return e; };
/** One thing there is to find, on the page. `drawn` is how it was last drawn. */
type Cell = { kind: Found['kind']; name: string; key: string | number; up?: number; li: HTMLLIElement; canvas: HTMLCanvasElement; words: HTMLElement; drawn?: boolean };

export const showLog: Show = s => {
  turnPage();
  let book = kept.get(), of: World | null = null, cells: Cell[] = [], counts: HTMLElement[] = [], /** Something on the page may not be as it should. */ stale = false;
  let time = 0, look = 0, loud = -CALM, outside = false, over = false, wentOut = Infinity;
  /** Pages still to be shown, and the one that is and since when. */
  let queue: Found[] = [], up: Found | null = null, since = 0;
  const upOf = (kind: Found['kind'], name: string) => (kind === 'secret' && of ? marksOf(of, 'secret').find(m => m.n === secretsIn(of!).find(q => q.name === name)?.n)?.y : undefined);

  const page = make('div'), stamp = make('div', page), art = make('canvas', stamp), sort = make('small', stamp), name = make('b', stamp), mark = make('i', page);
  page.className = 'sd-stamp'; page.role = 'status'; art.width = 440; art.height = 340;
  const log = make('div'); log.className = 'sd-log'; log.ariaHidden = 'true';
  s.hud.append(log, page);
  /** Only there to be looked at: while it is open, a page would lie over the log beside it. */
  const map = s.hud.querySelector<HTMLElement>('.pb-map');

  /** A line for everything there is, once the island is there. */
  function rule(w: World) {
    of = w; cells = []; counts = []; log.replaceChildren(); log.style.setProperty('--long', String(w.w / w.d));
    const list = (title: string, all: Omit<Cell, 'li' | 'canvas' | 'words'>[]) => {
      const box = make('section', log), head = make('h3', box, title), ul = make('ul', box);
      counts.push(make('span', head));
      for (const a of all) { const li = make('li', ul), canvas = make('canvas', li); canvas.width = canvas.height = 150; cells.push({ ...a, li, canvas, words: make('span', li) }); }
    };
    list('Places', PLACES.map(p => ({ kind: 'place', name: p.name, key: p.name })));
    list('Secrets', secretsIn(w).map(q => ({ kind: 'secret', name: q.name, key: q.n, up: upOf('secret', q.name) })));
    tally(); stale = true;
  }
  function tally() { const n = count(book, of!), all = [[n.places, PLACES.length], [n.secrets, secretsIn(of!).length]]; counts.forEach((e, i) => { e.textContent = `${all[i][0]} of ${all[i][1]}`; }); }
  const has = (c: Cell) => c.kind === 'place' ? book.places.includes(c.name) : book.secrets.includes(c.key as number);
  /** Draws one thing on the page that isn't as it should be, if there is one. */
  function fillIn() {
    const c = cells.find(c => c.drawn !== has(c));
    if (!c) { stale = false; return; }
    // Those found since the match began are marked, not those they came with.
    c.li.classList.toggle('new', c.drawn === false);
    c.drawn = has(c); c.li.classList.toggle('on', c.drawn); c.words.textContent = c.drawn ? c.name : '';
    const g = c.canvas.getContext('2d')!;
    if (c.drawn || c.kind === 'place') { emblem(g, lookOf(c.name, c.up), c.drawn ? undefined : BLANK); return; }
    g.clearRect(0, 0, 150, 150); g.strokeStyle = g.fillStyle = BLANK; g.lineWidth = 7; g.setLineDash([15, 11]); g.beginPath(); g.arc(75, 78, 52, 0, Math.PI * 2); g.stroke();
    g.font = `400 72px ${getComputedStyle(log).fontFamily}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 75, 82);
  }
  function show(f: Found) {
    up = f; since = time;
    emblem(art.getContext('2d')!, lookOf(f.name, upOf(f.kind, f.name)));
    sort.textContent = f.kind === 'place' ? 'New place' : 'Secret found'; name.textContent = f.name;
    mark.replaceChildren(String(f.n)); make('span', mark, `of ${f.of}`);
    page.classList.toggle('secret', f.kind === 'secret'); page.classList.add('on');
    s.tell(noted(f.kind === 'secret'), 0.2, 0.8);
  }
  function hide() { up = null; page.classList.remove('on'); }
  /** What they have come to, written down at once, and shown when there is time for it. */
  function find(w: World, x: number, y: number, z: number) {
    for (const at of spotted(w, x, y, z)) {
      if (been(at)) continue;
      const got = note(book, w, at);
      remember(got.found);
      if (!got.found.first) continue;
      book = got.book; kept.set(book); tally(); stale = true; queue.push(got.found);
    }
  }
  return {
    view(v, o) {
      over = v.phase === 'over'; outside = o.outside !== undefined;
      if (!o.out) wentOut = Infinity; else if (wentOut === Infinity) wentOut = time;
      const m = s.me();
      for (const e of v.events) {
        if (e.e === 'reload' || e.e === 'back' || e.e === 'gone') continue;
        const at = 'at' in e ? e.at : null;
        if ('by' in e && e.by === s.myId || 'on' in e && e.on === s.myId || m && at && Math.hypot(at[0] - m.x, at[1] - m.y, at[2] - m.z) < NEAR) loud = time;
      }
    },
    frame(dt) {
      time += dt;
      const w = s.world(), m = s.me();
      if (!w) return;
      if (w !== of) rule(w);
      if (stale) fillIn();
      if (m && !m.aboard && !m.air && !m.glide && !over && (look -= dt) <= 0) { look = LOOK; find(w, m.x, eyeOf(m), m.z); }
      const out = time - wentOut;
      log.classList.toggle('out', !over && out > OUT.from && out < OUT.to);
      const calm = !over && !outside && time - loud > CALM && map?.hidden !== false;
      if (up && (!calm && time - since > 0.4 || time - since > UP)) { if (!calm && time - since < READ) queue.unshift(up); hide(); since = time; }
      else if (!up && calm && queue.length && time - since > 0.6) show(queue.shift()!);
    },
  };
};
