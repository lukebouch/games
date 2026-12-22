// The field guide, open: who there is on the left, and one of them at a time on the right, or a page at a time on a phone. It is a dialog, so a controller already goes about it (shared/client/menu.ts), and it only ever opens where it does no harm: from the menu, after the match, and once they are out.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { button, drawn, el, replay } from '../../../kit/ui/dom.ts';
import { padReader } from '../../../shared/client/pad.ts';
import type { Sound } from '../../paintball/sounds.ts';
import { DARK, count, dated, full } from './book.ts';
import { ALL, CHAPTERS } from './chapters.ts';
import { hang, work } from './pictures.ts';
import type { Chapter, Page } from './page.ts';
import { newThisMatch, onChange, open } from './shelf.ts';
import { turned } from './sounds.ts';

/** Whoever opens it: their name, and how it is heard. */
type From = { myId: number; name(id: number): string; tell(s: Sound, pan?: number, loud?: number): void };
/** Milliseconds of painting a frame while it is open, when nothing else is going on that would mind. */
const BRUSH = 7;
/** Seconds a page takes to turn. guide.css has the same. */
const TURNS = 0.42;
/** How far a finger goes for a page to turn, in pixels. */
const SWIPE = 46;
/** Small pictures of the seasons, and of the dark, to be ticked off. */
const MARKS: readonly [name: string, svg: string][] = [
  ['spring', '<g fill="currentColor"><circle cx="12" cy="6.4" r="3.4"/><circle cx="17.4" cy="10.4" r="3.4"/><circle cx="15.3" cy="16.8" r="3.4"/><circle cx="8.7" cy="16.8" r="3.4"/><circle cx="6.6" cy="10.4" r="3.4"/></g>'],
  ['summer', '<g fill="currentColor"><circle cx="12" cy="12" r="5"/><path d="M11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.9 3.5l2.8 2.8-1.4 1.4-2.8-2.8zM17.7 16.3l2.8 2.8-1.4 1.4-2.8-2.8zM20.5 4.9l-2.8 2.8-1.4-1.4 2.8-2.8zM7.7 17.7l-2.8 2.8-1.4-1.4 2.8-2.8z"/></g>'],
  ['autumn', '<path fill="currentColor" d="M20 3c.8 8-2 15-9.5 15.5-1.8 0-3.2-.5-4.3-1.3L4 21l-1.5-1 2.4-4.2C2.5 9.5 9 4 20 3z"/>'],
  ['winter', '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5M3 10.5l3.5-1.3L6 5.5M21 13.5l-3.5 1.3.5 3.7M21 10.5l-3.5-1.3.5-3.7M3 13.5l3.5 1.3-.5 3.7"/>'],
  ['after dark', '<path fill="currentColor" d="M14.5 2A10 10 0 1 0 22 15.5 8.3 8.3 0 0 1 14.5 2z"/>'],
];

let it: ReturnType<typeof bind> | null = null;
/** Whether it is open. */
export const reading = () => !!it?.dialog.open;
export const closeGuide = () => it?.dialog.close();
/** Whoever is playing, for the title page and for how it sounds, kept from when their match began. */
let reader: From | null = null;
export const lend = (to: From) => { reader = to; };
export function openGuide() { if (!it?.dialog.isConnected) it = bind(); it.show(); }
/** The way in, for wherever there is one: how much of it is filled in is on it. */
export const guideButton = () => { const b = open(); return button('ghost', openGuide, el('span', '', 'Field guide'), el('span', 'sd-guide-n', `${count(b)} of ${ALL.length}`)); };

/** Makes the book. There is only ever one, and it keeps its place. */
function bind() {
  const dialog = el('dialog', 'sd-guide'), book = el('div', 'sd-book'), left = el('section', 'sd-leaf sd-index'), right = el('section', 'sd-leaf sd-page'), tabs = el('div', 'sd-row'), shelf = el('nav', 'sd-tabs', tabs);
  const back = button('sd-turn prev', () => leaf(-1), '‹'), on = button('sd-turn next', () => leaf(1), '›'), shut = button('sd-shut', () => dialog.close(), drawn('', '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" d="M5 5l14 14M19 5L5 19"/></svg>', 'Close the guide'));
  const keys = el('p', 'sd-keys'), place = el('p', 'sd-place');
  back.ariaLabel = 'The page before'; on.ariaLabel = 'The next page'; dialog.ariaLabel = 'Field guide';
  book.append(shelf, left, right, back, place, on, shut); dialog.append(book, keys);
  let chapter: Chapter | null = null, page: Page | null = null, part: string | undefined, stale = true;
  const wide = () => getComputedStyle(right).getPropertyValue('--alone') !== '1';
  const pad = padReader({ dialogs: true }), tell = () => reader?.tell(turned, 0, 0.7);

  const cover = button('sd-tab', () => go(null, null), el('span', '', 'Cover')); tabs.append(cover);
  const marks = CHAPTERS.map(c => { const b = button('sd-tab', () => go(c, null), el('span', '', c.name)); b.style.setProperty('--c', c.c); tabs.append(b); return b; });

  /** Says at either end of the tabs whether there are more that way. */
  const ends = () => { shelf.classList.toggle('before', tabs.scrollLeft > 3); shelf.classList.toggle('after', tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 3); };
  tabs.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe(tabs);
  tabs.addEventListener('wheel', e => { if (!e.deltaX) tabs.scrollLeft += e.deltaY; }, { passive: true });

  /** The title page: whose it is, and a picture of whoever went into it last. */
  function front(): Node[] {
    const b = open(), last = ALL.filter(p => b[p.id]).reduce<Page | null>((q, p) => (q && (b[q.id].day > b[p.id].day || newThisMatch().indexOf(q.id) > newThisMatch().indexOf(p.id)) ? q : p), null), art = el('canvas');
    hang(art, last ?? ALL[1], !!last, undefined, true);
    return [el('header', 'sd-title', el('small', '', 'A pocket'), el('h2', '', 'Field Guide'), el('small', '', 'to the living things of Splashdown Island')), el('figure', last ? '' : 'blank', art), el('p', 'sd-owner', 'This book belongs to ', el('em', '', reader?.name(reader.myId) ?? ''))];
  }
  /** Opposite it: how much of each chapter is filled in, and what is new. */
  function contents(): Node[] {
    const b = open(), fresh = newThisMatch().filter(id => ALL.some(p => p.id === id)).slice(-8), list = el('ul', 'sd-chapters');
    for (const c of CHAPTERS) { const n = count(b, c.pages), li = el('li', full(b, c.pages) ? 'full' : ''); li.style.setProperty('--c', c.c); li.style.setProperty('--n', String(n / c.pages.length)); li.append(button('', () => go(c, null), el('b', '', c.name), el('i', '', `${n} of ${c.pages.length}`))); list.append(li); }
    const news = el('div', 'sd-new'); if (fresh.length) news.append(el('h4', '', 'New this match'), ...fresh.map(id => cell(ALL.find(p => p.id === id)!)));
    return [el('header', '', el('h2', '', 'In this book'), el('b', '', `${count(b)} of ${ALL.length}`)), list, fresh.length ? news : el('p', 'sd-how', count(b) ? 'Get near, look for a moment, and it goes in the book.' : 'Nothing in it yet. Get near to something living, look at it for a moment, and it goes in the book.')];
  }
  /** One of the small pictures: whoever it is, or the shape of them. */
  function cell(p: Page): HTMLButtonElement {
    const seen = !!open()[p.id], c = el('canvas'), all = p.more ?? [], had = all.filter(m => open()[`${p.id}/${m.id}`]).length;
    const b = button(`sd-cell${seen ? ' on' : ''}${p === page ? ' at' : ''}`, () => { if (page !== p || !wide()) go(CHAPTERS.find(q => q.pages.includes(p))!, p); }, c, el('span', '', seen ? p.name : ''), el('span', 'sd-pips', ...all.map((m, i) => el('i', `${i < had ? 'on' : ''}`))));
    b.ariaLabel = seen ? p.name : 'Not seen yet'; b.dataset.id = p.id; hang(c, p, seen); return b;
  }
  function index(c: Chapter): Node[] {
    const b = open(), grid = el('div', 'sd-grid'); grid.append(...c.pages.map(cell)); grid.style.setProperty('--many', String(c.pages.length));
    return [el('header', '', el('h2', '', c.name), el('b', '', `${count(b, c.pages)} of ${c.pages.length}`)), el('p', 'sd-about', c.about), grid];
  }
  /** One animal's own page. */
  function entry(c: Chapter, p: Page): Node[] {
    const b = open(), had = b[p.id], art = el('canvas'), plate = el('figure', had ? '' : 'blank', art), n = c.pages.indexOf(p) + 1; hang(art, p, !!had, had ? part : undefined, true);
    const foot = el('footer', '', `${c.name}, ${n} of ${c.pages.length}`);
    if (!had) return [el('header', '', el('h2', 'sd-unknown', ''), el('i', '', 'Not seen yet')), plate, el('p', 'sd-line sd-hint', p.hint), foot];
    const about = el('dl', '', el('div', '', el('dt', '', 'Where'), el('dd', '', p.where)), el('div', '', el('dt', '', 'When'), el('dd', '', p.when)));
    const seasons = el('p', 'sd-seasons', el('span', '', 'Seen in')); MARKS.forEach(([name, svg], i) => { const has = !!(had.in >> i & 1), m = drawn(has ? 'on' : '', `<svg viewBox="0 0 24 24">${svg}</svg>`, `${has ? 'Seen' : 'Not seen'} ${i < DARK ? `in ${name}` : name}`); seasons.append(m); });
    const pen = el('p', 'sd-pen', `${had.at ? `${had.at}, ` : ''}${dated(had.day)}`);
    const more = el('div', `sd-more n${p.more?.length ?? 0}`); if (p.more?.length) {
      more.append(el('h4', '', 'Also look out for'));
      for (const m of p.more) {
        const id = `${p.id}/${m.id}`, seen = !!b[id], pic = el('canvas'); hang(pic, p, seen, m.id);
        const words = el('span', '', el('b', '', seen ? m.name : ''), el('small', '', seen ? `${b[id].at ? `${b[id].at}, ` : ''}${dated(b[id].day)}` : m.hint));
        const one = button(`sd-one${seen ? ' on' : ''}${m.rare ? ' rare' : ''}${part === m.id ? ' at' : ''}`, () => { if (!seen) return; part = part === m.id ? undefined : m.id; hang(art, p, true, part, true); for (const e of more.querySelectorAll('.at')) e.classList.remove('at'); one.classList.toggle('at', part === m.id); }, pic, words);
        if (!seen) one.setAttribute('aria-disabled', 'true'); more.append(one);
      }
    }
    return [el('header', '', el('h2', '', p.name), el('i', '', p.latin)), plate, pen, el('p', 'sd-line', p.line), about, seasons, more, foot];
  }
  /** Puts what is open on the two pages, or on the one there is room for. */
  function lay() {
    stale = false;
    left.replaceChildren(...(chapter ? index(chapter) : wide() ? front() : [...front(), ...contents()])); left.classList.toggle('front', !chapter);
    right.replaceChildren(...(chapter && page ? entry(chapter, page) : wide() ? contents() : [])); right.scrollTop = 0;
    book.classList.toggle('one', !!page); book.style.setProperty('--c', chapter?.c ?? '#7a6a45'); right.dataset.id = page?.id ?? '';
    cover.classList.toggle('at', !chapter); marks.forEach((m, i) => { m.classList.toggle('at', CHAPTERS[i] === chapter); m.ariaCurrent = String(CHAPTERS[i] === chapter); });
    place.textContent = page && chapter ? `${chapter.pages.indexOf(page) + 1} of ${chapter.pages.length}` : '';
    // On a phone there are more of them than there is room for.
    const tab = chapter ? marks[CHAPTERS.indexOf(chapter)] : cover; tabs.scrollTo({ left: tab.offsetLeft - tabs.clientWidth * 0.3, behavior: still() ? 'auto' : 'smooth' }); ends();
    back.disabled = !chapter; on.disabled = chapter === CHAPTERS.at(-1) && page === chapter?.pages.at(-1);
    keys.textContent = forDevice({ keys: 'Arrow keys turn the page · Esc closes it', pad: 'LB and RB turn the page · B closes it', touch: '' });
  }
  /** Turns to somewhere, with the leaf that turns drawn as it was. `c` and `p` are null for the cover and for a chapter's list of who is in it. */
  function go(c: Chapter | null, p: Page | null) {
    if (c && !p && wide()) p = c.pages.find(q => open()[q.id]) ?? c.pages[0];
    if (c === chapter && p === page) return;
    const rank = (a: Chapter | null, b: Page | null) => (a ? (CHAPTERS.indexOf(a) + 1) * 1000 + (b ? a.pages.indexOf(b) + 1 : 0) : 0), fore = rank(c, p) > rank(chapter, page), had = book.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.id : undefined;
    const old = still() ? null : (wide() ? right : page ? right : left).cloneNode(true) as HTMLElement;
    if (old) for (const [i, a] of [...(wide() ? right : page ? right : left).querySelectorAll('canvas')].entries()) { const b = old.querySelectorAll('canvas')[i]; b.width = a.width; b.height = a.height; b.getContext('2d')!.drawImage(a, 0, 0); }
    chapter = c; page = p; part = undefined; lay();
    if (old) { old.classList.add('sd-turning', fore ? 'fore' : 'aft'); old.inert = true; old.ariaHidden = 'true'; book.querySelector('.sd-turning')?.remove(); book.append(old); setTimeout(() => old.remove(), TURNS * 1000); } else replay(right, 'sd-new-leaf');
    // Whoever goes about with keys or a controller stays where they were on the page.
    if (had !== undefined) book.querySelector<HTMLElement>(`.sd-cell[data-id="${CSS.escape(p?.id ?? had)}"]`)?.focus({ preventScroll: true });
    book.querySelector('.sd-cell.at')?.scrollIntoView({ block: 'nearest' });
    tell();
  }
  /** The next page or the one before, on into the next chapter. */
  function leaf(by: number) {
    if (!chapter) { if (by > 0) go(CHAPTERS[0], null); return; }
    const i = page ? chapter.pages.indexOf(page) + by : by > 0 ? 0 : -1, k = CHAPTERS.indexOf(chapter);
    if (i >= 0 && i < chapter.pages.length) go(chapter, chapter.pages[i]);
    else if (i < 0) { if (page && !wide()) go(chapter, null); else { const c = CHAPTERS[k - 1]; go(c ?? null, c ? c.pages.at(-1)! : null); } }
    else if (CHAPTERS[k + 1]) go(CHAPTERS[k + 1], wide() ? CHAPTERS[k + 1].pages[0] : null);
  }
  const turn = (by: number) => { const k = (chapter ? CHAPTERS.indexOf(chapter) : -1) + by; if (k >= -1 && k < CHAPTERS.length) go(CHAPTERS[k] ?? null, null); };

  // Clicking a button leaves the keys with nobody, so they are read from the window while it is open, and nothing of the game's hears them.
  const keyed = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; e.stopPropagation();
    if (by) { leaf(by); e.preventDefault(); } else if (e.key === 'PageDown' || e.key === 'PageUp') { turn(e.key === 'PageDown' ? 1 : -1); e.preventDefault(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // Up and down the list by a row, as it is laid out.
      const all = [...left.querySelectorAll<HTMLElement>('.sd-cell')], at = all.findIndex(q => q.dataset.id === page?.id), across = all.filter(q => q.offsetTop === all[0]?.offsetTop).length, to = all[at + (e.key === 'ArrowDown' ? across : -across)];
      if (wide() && chapter && at >= 0) { if (to) to.click(); e.preventDefault(); }
    }
  };
  dialog.addEventListener('close', () => removeEventListener('keydown', keyed, true));
  // On a controller, the page follows whichever of them is picked out.
  left.addEventListener('focusin', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('.sd-cell'), p = b && chapter?.pages.find(q => q.id === b.dataset.id); if (p && p !== page && wide()) go(chapter, p); });
  let start: { x: number; y: number } | null = null;
  book.addEventListener('pointerdown', e => { start = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; });
  book.addEventListener('pointerup', e => { if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null; if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.6) leaf(dx < 0 ? 1 : -1); });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  onChange(() => { stale = true; });
  let size = false;
  function frame() {
    if (!dialog.open) return;
    const p = pad(); if (p) { const by = +p.hit('RB') - +p.hit('LB'), far = +p.hit('RT') - +p.hit('LT'); if (by) leaf(by); else if (far) turn(far); }
    // Turned on its side, a phone has room for both pages.
    if (size !== wide()) { size = wide(); stale = true; if (size && chapter && !page) page = chapter.pages.find(q => open()[q.id]) ?? chapter.pages[0]; }
    if (stale && !book.querySelector('.sd-turning')) lay();
    work(BRUSH); requestAnimationFrame(frame);
  }
  return {
    dialog,
    show() {
      if (!dialog.isConnected) document.body.append(dialog); if (dialog.open) return;
      dialog.showModal(); addEventListener('keydown', keyed, true); size = wide(); lay(); requestAnimationFrame(frame); tell(); dialog.focus();
    },
  };
}
