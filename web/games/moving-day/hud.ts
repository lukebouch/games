import type { Context } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { clamp } from '../../kit/math.ts';
import { robotName } from '../../kit/robots.ts';
import { el, keyed, show, text } from '../../kit/ui/dom.ts';
import { COLORS } from '../../shared/protocol.ts';
import { CAB_REACH, money, NAMES, NOTES, STARS, type Input, type Own, type Settings, type View } from './rules.ts';
import { target, type World } from './physics.ts';
import { heightAt, truck, type Point } from './house.ts';
import { HOUSES } from './houses/index.ts';
import { dims, need, spec } from './items.ts';
import { reserve, type Space } from './tags.ts';
import { coverage } from './broadcast.ts';
import { invoice } from './invoice.ts';
import { checklist } from './checklist.ts';
import { pieceName, pointer } from './packing.ts';
import type { Project } from './scene.ts';

const positions = new WeakMap<HTMLElement, string>();
function place(node: HTMLElement, { x, y }: Point) {
  const transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  if (positions.get(node) === transform) return;
  positions.set(node, transform);
  node.style.transform = transform + ' rotate(var(--tilt,0deg)) scale(var(--pop,1))';
}

export function hud(ctx: Context<Settings, Input>) {
  const update = keyed(), seen = new Set<string>();
  const book = ctx.spectating || ctx.broadcast ? null : checklist(ctx.signal);
  const pay = el('strong'), count = book?.open ?? el('b'), list = el('div', 'md-list'), damage = el('span', 'md-red');
  const pet = el('span'), keys = el('b'), note = el('div', 'md-note'), fill = el('i');
  const stars = [0, ...STARS].map(at => {
    const star = el('span'); star.style.left = at * 100 + '%'; return star;
  });
  const meter = el('div', 'md-meter', fill, ...stars), remaining = el('span', 'md-remaining');
  meter.setAttribute('role', 'img');
  const clip = el('div', 'md-clip',
    el('div', 'md-pay', el('div', 'md-row', pay, count), meter),
    list, el('div', 'md-account', el('div', 'md-row', damage, pet), el('div', 'md-row', keys, remaining)), note);
  const address = el('strong'), instructions = el('div', 'md-note'), seconds = el('b', 'md-count');
  const ready = el('div', 'md-ready', 'Collect from', address, 'Pack everything. Break less.', instructions, seconds);
  const tape = el('div', 'md-tape'), labels = el('div', 'md-labels'), page = el('div', 'md-page', labels);
  if (!ctx.broadcast) page.append(clip, ready, tape);
  const news = el('div', 'md-news');
  news.setAttribute('aria-live', 'polite'); news.setAttribute('aria-atomic', 'true');
  page.append(news);
  if (book) page.append(book.sheet);
  ctx.stage.append(page);
  let width = 0, height = 0, until = 0, hint = '', keysUntil = 0, v: View;
  const bounds = new WeakMap<Element, ResizeObserverSize>();
  const size = new ResizeObserver(entries => {
    for (const entry of entries) {
      if (entry.target === page) ({ width, height } = entry.contentRect);
      else if (entry.contentRect.width) bounds.set(entry.target, entry.borderBoxSize[0]);
    }
  });
  size.observe(page); ctx.signal.addEventListener('abort', () => size.disconnect());
  const name = (id: number) => id < 0 ? robotName(NAMES, id) : ctx.players().find(p => p.id === id)?.name ?? 'Mover';
  const report = ctx.broadcast && coverage(name);
  // Keep only current news while a previous announcement is being read.
  let nextNews = 0, lastGrip = '', lastDriver = 0, pendingGrip = '', pendingPet = '', pendingWindow = '', pendingKeys = false, departed = false;
  function announce() {
    const w = v.world, me = ctx.spectating ? undefined : w.movers.find(m => m.id === ctx.myId);
    const item = w.items.find(i => i.id === me?.hold);
    const missing = item ? need(item, w.movers.length) - w.movers.filter(m => m.hold === item.id).length : 0;
    const grip = item ? item.stuck ? 'Stuck' : 'Holding the ' + spec(item).name + (missing > 0 ? ', needs ' + missing + ' more' : '') :
      me && w.pet?.by === me.id ? 'Holding the ' + w.pet.kind : '';
    if (grip !== lastGrip) pendingGrip = lastGrip = grip;
    if (!v.driver) lastDriver = 0;
    for (const e of v.events) {
      if (e.e === 'keys') pendingKeys = true;
      if (e.e === 'pet' && (e.action === 'lost' || e.action === 'saved'))
        pendingPet = 'The ' + HOUSES[v.house].pet + (e.action === 'lost' ? ' got away' : ' is safe');
      if (e.e === 'price' && e.label === 'window') pendingWindow = 'Window broken, ' + Math.abs(e.amount) + ' dollars';
    }
    if (v.time < nextNews) return;
    let line = '';
    if (v.phase === 'away' && !departed) {
      line = 'Truck leaving. Jump on!'; departed = true; pendingKeys = false;
    } else if (v.phase === 'play' && v.driver && lastDriver !== v.driver) {
      const sec = Math.ceil(v.countdown);
      line = name(v.driver) + ' is leaving, ' + sec + (sec === 1 ? ' second' : ' seconds');
      lastDriver = v.driver; pendingKeys = false;
    } else if (pendingPet) { line = pendingPet; pendingPet = ''; }
    else if (pendingKeys) { line = 'Keys'; pendingKeys = false; }
    else if (pendingGrip) { line = pendingGrip; pendingGrip = ''; }
    else if (pendingWindow) { line = pendingWindow; pendingWindow = ''; }
    if (line) { news.replaceChildren(line); nextNews = v.time + 2; }
  }
  const tags = new Map<string, HTMLElement>(), live = new Set<string>(), names = new Map<number, string>();
  const floats: { at: Point; z: number; node: HTMLElement; left: number }[] = [];
  function tag(key: string, cls: string, s: string, p: Point) {
    let node = tags.get(key);
    if (!node) { node = el('div'); tags.set(key, node); labels.append(node); size.observe(node); }
    live.add(key); show(node, true);
    if (node.className !== cls) node.className = cls;
    // Reserve a full-size tag until the observer has the new text's size.
    // Re-observe even for equal-width replacements such as ●○ becoming ●●.
    if (node.textContent !== s && bounds.delete(node)) {
      size.unobserve(node); size.observe(node);
    }
    text(node, s);
    if (cls.includes('md-name') || cls === 'md-pips' || cls === 'md-stuck') {
      const box = bounds.get(node), half = Math.ceil((box?.inlineSize ?? 200) / 2) + 3;
      const tall = Math.ceil(box?.blockSize ?? 34) + (cls === 'md-stuck' ? 12 : 5);
      const kind = cls === 'md-pips' ? 'below' : cls === 'md-stuck' ? 'above' : cls === 'md-name' ? 'name' : 'mine';
      const y = reserve(occupied, p, half, tall, kind);
      // Keep measuring a crowded name. It can return as soon as there's room.
      const visibility = y === null ? 'hidden' : '';
      if (node.style.visibility !== visibility) node.style.visibility = visibility;
      if (y === null) return node;
      p.y = y;
    }
    place(node, p);
    return node;
  }
  const occupied: Space[] = [];
  function hintFor(s: string) {
    if (!ctx.spectating && s && !seen.has(s)) { seen.add(s); hint = s; until = v.time + 5; }
    if (v.time > until || v.phase === 'over') hint = '';
    update('hint', hint, () => ctx.hint(hint));
  }
  function edge(key: string, p: Point, s: string) {
    if ((width >= 900 && HOUSES[v.house].second === undefined) || (p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height)) return;
    const x = p.x - width / 2, y = p.y - height / 2;
    const scale = Math.min((width / 2 - 48) / Math.abs(x), (height / 2 - 27) / Math.abs(y));
    const arrow = '→↘↓↙←↖↑↗'[(Math.round(Math.atan2(y, x) * 4 / Math.PI) + 8) % 8];
    tag(key, 'md-arrow', arrow + ' ' + s, { x: width / 2 + x * scale, y: height / 2 + y * scale });
  }
  return {
    openList() { book?.display(); },
    get reading() { return book?.sheet.open ?? false; },
    view(next: View, _own: Own) {
      v = next;
      book?.view(v);
      const w = v.world, h = HOUSES[v.house], n = w.mods.note && NOTES[w.mods.note];
      for (const m of w.movers) names.set(m.id, name(m.id));
      const clock = mmss(v.left);
      update('clock', clock, () => ctx.clock(clock));
      update('place', h.name, () => ctx.place(h.name));
      const playing = v.phase === 'play' || v.phase === 'away';
      show(labels, playing);
      if (report) {
        ctx.broadcast?.(report(v));
        return;
      }
      show(ready, v.phase === 'ready'); show(clip, playing);
      if (!ready.hidden) {
        text(address, h.name); text(seconds, String(Math.ceil(v.left)));
        show(instructions, !!n); text(instructions, n ? n.name + '. ' + n.text : '');
      }
      if (v.invoice) {
        const bill = v.invoice;
        update('bill', bill, () => page.replaceChildren(invoice(bill, h.name, v.pet === 'lost' ? h.pet : undefined)));
        hintFor(''); return;
      }
      if (clip.hidden) return;
      announce();
      update('pay', [v.total, v.worth], () => {
        text(pay, money(v.total));
        meter.ariaLabel = (1 + STARS.filter(at => v.total >= v.worth * at).length) + ' out of 5 stars';
        fill.style.width = clamp(v.total / v.worth * 100, 0, 100) + '%';
        stars.forEach((star, i) => text(star, !i || v.total >= v.worth * STARS[i - 1] ? '★' : '☆'));
      });
      const left = new Map<string, number>();
      let packed = 0;
      for (const i of w.items) {
        if (i.aboard) { packed++; continue; }
        const s = spec(i).name;
        left.set(s, (left.get(s) ?? 0) + 1);
      }
      text(count, packed + '/' + w.items.length + ' aboard');
      if (book) {
        const label = 'Packing list, ' + count.textContent;
        if (count.ariaLabel !== label) count.ariaLabel = label;
      }
      text(remaining, (w.items.length - packed) + ' to go');
      update('list', left, () => {
        const entries = Array.from(left), rest = entries.length > 9 ? entries.splice(8) : [];
        const lines = entries.map(([s, num]) => el('span', '', '□ ' + (s === 'tv' ? 'TV' : s) + (num > 1 ? ' ×' + num : '')));
        if (rest.length) lines.push(el('b', '', '+' + rest.reduce((n, [, count]) => n + count, 0) + ' more'));
        list.replaceChildren(...lines);
      });
      text(damage, 'House ' + money(-v.damage)); text(pet, h.pet + ' ' + v.pet);
      text(keys, v.keys ? 'Keys ✓' : 'Keys at half packed');
      show(note, !!n); text(note, n ? n.name : '');
      for (const e of v.events) {
        if (e.e === 'keys') keysUntil = v.time + 2;
        if (e.e !== 'price' && e.e !== 'heave') continue;
        const node = e.e === 'price' ? el('div', e.amount > 0 ? 'md-plus' : 'md-minus', (e.amount > 0 ? '+' : '') + money(e.amount)) : el('div', 'md-heave', 'HEAVE!');
        if (e.e === 'heave') node.style.fontSize = (1 + e.n * .28) + 'em';
        labels.append(node);
        floats.push({ node, at: e, z: heightAt(h, e.x, e.y, w.truck.x) + 1.8, left: e.e === 'price' ? 1.35 : .68 });
      }
      const banner = v.phase === 'away' ? 'Jump on! ' + Math.ceil(v.left) :
        v.driver ? name(v.driver) + ' is leaving! ' + Math.ceil(v.countdown) + '…' : v.time < keysUntil ? 'Keys!' : '';
      show(tape, !!banner); text(tape, banner);
      const me = w.movers.find(m => m.id === ctx.myId), held = w.items.find(i => i.id === me?.hold);
      hintFor(v.phase === 'away' ? 'Run for the truck. Jump on before it goes.' :
        me?.cab ? 'Grab again to get out.' : v.driver ? 'Grab the cab door to pull the driver out.' :
        held?.stuck ? 'Straighten it or heave together.' : held && spec(held).small ? 'Hold Heave to wind up. Release to throw.' :
        held ? 'Grab again to let go. Heave together for a bigger shove.' :
        v.keys ? 'Grab the cab door to start the countdown.' : 'Face an item and press Grab. Each circle needs a mover.');
    },
    frame(w: World, project: Project, dt: number, bar: number) {
      if (labels.hidden || !width) return;
      live.clear();
      occupied.length = 0;
      const h = HOUSES[v.house], me = w.movers.find(m => m.id === ctx.myId);
      const near = me && !me.hold && !me.cab && !me.flat ? target(w, me, h) : undefined;
      const { door, tail } = truck(h, w.truck.x);
      edge('truck', project(tail + 1, h.truck.y, 1), 'Truck');
      if (me && !me.cab && !w.truck.go && Math.hypot(me.x - door.x, me.y - door.y) <= CAB_REACH)
        tag('cab', 'md-pips', v.driver ? 'Pull driver out' : me.lock ? 'Locked ' + Math.ceil(me.lock) : v.keys ? 'Grab to drive' : 'Load half or wait for 0:45', project(door.x, door.y, 2.6));
      // Your own name gets the nearest spot. Other players come before robots.
      const order = (m: World['movers'][number]) => m===me ? 0 : m.id>0 ? 1 : 2;
      for (const m of w.movers.toSorted((a,b)=>order(a)-order(b))) {
        if (m.wet) continue;
        const p = m.cab ? project(door.x, door.y, 2.8) : project(m.x, m.y, m.z + (m.flat ? .5 : 1.55));
        const node = tag('m' + m.id, m === me ? 'md-name md-me' : 'md-name', names.get(m.id) ?? '', p);
        if (node.dataset.seat !== String(m.color)) { node.dataset.seat = String(m.color); node.style.borderColor = COLORS[m.color]; }
      }
      for (const i of w.items) {
        if (book?.marked === i.id && !i.aboard && v.phase === 'play') {
          const p = pointer(project(i.x,i.y,i.z+dims(i).h+.5),width,height,bar);
          const label = pieceName(w,i);
          tag('marked', 'md-find' + (p.arrow ? ' edge' : ''), p.arrow ? p.arrow+' '+label : label,p);
        }
        const holders = w.movers.filter(m => m.hold === i.id);
        if (!holders.length && near !== i && !i.stuck) continue;
        const want = need(i, w.movers.length), missing = Math.max(0, want - holders.length);
        const p = project(i.x, i.y, i.z);
        if (want > 1 || missing) {
          const pips = tag('i' + i.id, 'md-pips', '●'.repeat(holders.length) + '○'.repeat(missing), { x: p.x, y: p.y + 5 });
          const description = spec(i).name + ', ' + holders.length + ' holding, ' + missing + ' more needed';
          if (pips.ariaLabel !== description) { pips.setAttribute('role', 'img'); pips.ariaLabel = description; }
        }
        if (i.stuck) tag('s' + i.id, 'md-stuck', 'STUCK!', project(i.x, i.y, i.z + dims(i).h + .35));
        if (missing && holders.length) edge('help' + i.id, p, names.get(holders[0].id)?.slice(0, 7) + ' ○');
      }
      for (const [key, node] of tags) if (!live.has(key)) show(node, false);
      for (let j = floats.length - 1; j >= 0; j--) {
        const f = floats[j];
        if ((f.left -= dt) <= 0) { f.node.remove(); floats.splice(j, 1); }
        else place(f.node, project(f.at.x, f.at.y, f.z));
      }
    },
  };
}
