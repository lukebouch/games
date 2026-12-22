// The naturalist's field guide: whoever gets near enough to something living, and looks at it for a moment, has seen it. It goes in their guide, which they keep from match to match, and the first time for each a slip says so once nobody is shooting at them. Nothing of it is sent anywhere, and nothing in the match goes by it.
import type { Fog } from 'three';
import { button, el } from '../../../kit/ui/dom.ts';
import { padReader } from '../../../shared/client/pad.ts';
import { segment, type World } from '../../paintball/world.ts';
import type { Show } from '../parts.ts';
import type { View } from '../protocol.ts';
import { where } from '../finale/trip.ts';
import { today } from '../skies/today.ts';
import { about, count, marksOf, pageOf } from './book.ts';
import { ALL, CHAPTERS } from './chapters.ts';
import { glimpse, look, settled, shut, sights, type Sight } from './glimpse.ts';
import { busy, hang, work } from './pictures.ts';
import { lend, openGuide, reading } from './reader.ts';
import { open, put, settledOn, turnPage } from './shelf.ts';
import { noted } from './sounds.ts';
import { dress } from './wild.ts';
import './guide.css';

/** Seconds between looks into whether anything is in the way, that something must be looked at for, that a slip stays up, that one waits after any paint flies nearby, and a slip must have been up for not to come again after a fight breaks it off. */
const LOOK = 0.15, LONG = 0.75, UP = 4, CALM = 5, READ = 1.4;
/** Seconds it stays up while more are waiting. */
const BRISK = 2.2;
/** Paint that flies or lands nearer than this is a fight, in metres. The explorer's log has the same. */
const NEAR = 24;
/** How far into the fog something can still be told from a shadow. */
const MURK = 0.55;
/** The tangent of half of how wide one sees with nothing to their eye. */
const WIDE = 0.754;
/** What lives in the sea can only be seen from in it, but for the one that jumps out, and what is on a line. */
const SWIMS = new Set(CHAPTERS.find(c => c.id === 'sea')!.pages.concat(ALL.filter(p => p.under)).map(p => p.id).filter(id => id !== 'dolphin')), wet = (id: string) => !id.endsWith('/line') && SWIMS.has(id.split('/')[0]), both = (id: string) => id === 'dolphin' || id.endsWith('/eaten'), /** Only ever seen a long way off. */ far = (id: string) => id === 'whale';
/** How many of what lives round here the map has room for, and seconds between working out who that is. */
const HERE = 5, AGAIN = 1.5;

export const showGuide: Show = s => {
  turnPage(); lend(s);
  const { field } = s, pad = padReader();
  let v: View | null = null, kinds: readonly number[] | null = null, marks = 0, over = false, outside = false, gull = false, time = 0, since = 0, loud = -CALM, again = 0;
  let queue: string[] = [], up: string | null = null, from = 0;
  const slip = el('div', 'sd-noted'), art = el('canvas'), what = el('small'), name = el('b'), tally = el('i');
  slip.role = 'status'; slip.append(art, el('div', '', what, name), tally);
  const here = el('div', 'sd-here'), title = el('h3'), row = el('ul'), cells = Array.from({ length: HERE }, () => { const li = el('li'), c = el('canvas'); li.append(c); row.append(li); return { li, c, key: '' }; });
  here.ariaHidden = 'true'; here.append(title, row);
  s.hud.append(slip, here);
  const map = s.hud.querySelector<HTMLElement>('.pb-map');
  // A finger has no map to open, so the way in is under the log's own page while that is up.
  const log = s.hud.querySelector<HTMLElement>('.sd-log'), way = button('sd-guide-open', () => openGuide(), 'Field guide');
  log?.after(way);

  /** Nothing is between their eyes and it that hides it. */
  function clear(w: World, q: Sight): boolean {
    const { x, y, z } = field.cam.position, d = Math.hypot(q.x - x, q.y - y, q.z - z), fog = field.stage.fog as Fog | null;
    if (!both(q.id) && field.under !== wet(q.id)) return false;
    if (fog && !far(q.id) && d > fog.near + (fog.far - fog.near) * MURK) return false;
    const hit = segment(w, x, y, z, q.x, q.y, q.z);
    return !(hit && hit.dist < d - q.size * 0.55) && !s.veiled(x, y, z, q.x, q.y, q.z);
  }
  /** Written down at once, and told of when there is time for it. */
  function see(q: Sight) {
    q.looked = 0;
    if (!put(q.id, where(q.x, q.z).replace(/^./, c => c.toUpperCase()), marks)) return;
    // Seeing something of an animal for the first time is seeing the animal, which is news enough.
    const page = pageOf(q.id)!; if (page.id !== q.id && !open()[page.id]) put(page.id, where(q.x, q.z).replace(/^./, c => c.toUpperCase()), marks);
    queue.push(q.id); settled(settledOn(marks));
  }
  /** Birds that sit about on the island's landmarks, which the field draws by itself. */
  let perched: { id: string; x: number; y: number; z: number }[] = [], of: World | null = null;
  let step = 0, looking: World | null = null;
  const watch = (q: Sight) => { if (since <= 0 && looking) q.clear = clear(looking, q); q.looked = q.clear ? q.looked + step : 0; if (q.looked > LONG) see(q); };
  function tell(id: string) {
    // An animal, and a thing about it, seen for the first time together are one piece of news: the thing.
    const fresh = pageOf(id)!.id === id, also = fresh ? queue.findIndex(q => q.startsWith(`${id}/`)) : -1; if (also >= 0) [id] = queue.splice(also, 1);
    const page = pageOf(id)!, more = page.more?.find(m => `${page.id}/${m.id}` === id);
    up = id; from = time;
    hang(art, page, true, more?.id);
    what.textContent = more ? `${page.name}, noted` : 'Seen, and noted'; name.textContent = more?.name ?? page.name; tally.textContent = fresh ? `${count(open())} of ${ALL.length}` : '';
    slip.classList.toggle('rare', !!more?.rare); slip.classList.add('on'); s.tell(noted(!!more?.rare), 0.2, 0.7);
  }
  function hide() { up = null; slip.classList.remove('on'); }
  /** Beside the map: who lives round here, and who of them has yet to be seen. */
  function round() {
    const m = s.me(), w = s.world(); if (!m || !w) return;
    here.style.setProperty('--long', String(w.w / w.d));
    const b = open(), all = about(b, m.x, m.z, !!m.swim, HERE);
    title.replaceChildren('Living round here', el('span', '', `${count(b)} of ${ALL.length} seen`));
    cells.forEach((c, i) => {
      const p = all[i], seen = !!p && !!b[p.id], key = p ? p.id + seen : ''; if (c.key === key) return;
      c.key = key; c.li.hidden = !p; if (!p) return;
      hang(c.c, p, seen);
    });
    here.classList.toggle('none', !all.length);
  }
  return {
    view(next, o) {
      v = next; over = next.phase === 'over'; outside = o.outside !== undefined; gull = !!o.gull;
      if (next.wild && next.wild.kinds !== kinds) {
        kinds = next.wild.kinds; const day = today(next)!;
        dress(kinds, next.flight.x0 + next.flight.z0 * 1.7, day.season, day.hour); marks = marksOf(day); settled(settledOn(marks));
      }
      const m = s.me();
      for (const e of next.events) {
        if (e.e === 'reload' || e.e === 'back' || e.e === 'gone') continue;
        const at = 'at' in e ? e.at : null;
        if ('by' in e && e.by === s.myId || 'on' in e && e.on === s.myId || m && at && Math.hypot(at[0] - m.x, at[1] - m.y, at[2] - m.z) < NEAR) loud = time;
      }
    },
    frame(dt) {
      time += dt; step = Math.min(dt, 0.1);
      const w = looking = s.world(), m = s.me(), p = pad();
      if (p?.hit('X') && document.querySelector('.pb-menu:not([hidden])')) openGuide();
      if (!w || !v || over || !(m && !m.aboard || gull)) shut();
      else {
        since -= dt; sights(watch); if (since <= 0) since = LOOK;
        const e = field.cam.matrixWorld.elements, { x, y, z } = field.cam.position; look(x, y, z, -e[8], -e[9], -e[10], WIDE / Math.tan(field.cam.fov * Math.PI / 360));
        if (of !== w) { of = w; perched = w.boxes.filter(b => b.emit === 'gulls' || b.emit === 'macaws').map(b => ({ id: b.emit === 'gulls' ? 'gull' : 'macaw', x: (b.x0 + b.x1) / 2, y: b.y1 + 0.3, z: (b.z0 + b.z1) / 2 })); }
        for (const b of perched) glimpse(b.id, b.x, b.y, b.z, 1);
      }
      if (up || queue.length) {
        const calm = !over && !outside && time - loud > CALM && map?.hidden !== false && !s.hud.querySelector('.sd-stamp.on');
        if (up && (!calm && time - from > 0.4 || time - from > (queue.length ? BRISK : UP))) { if (!calm && time - from < READ) queue.unshift(up); hide(); from = time; }
        else if (!up && calm && time - from > 0.5) tell(queue.shift()!);
      }
      if (map && !map.hidden && (again -= dt) <= 0) { again = AGAIN; round(); } else if (map?.hidden !== false) again = 0;
      if (busy() && !reading()) work(1.5);
    },
  };
};
