import { Sketch } from '../../kit/three/sketch.ts';
import { button, el, press, show, text } from '../../kit/ui/dom.ts';
import { HOUSES } from './houses/index.ts';
import { spec } from './items.ts';
import { drawItem } from './models.ts';
import { entry, packingOrder } from './packing.ts';
import type { Item } from './physics.ts';
import { money, type View } from './rules.ts';

function portrait(i: Item) {
  const photo = el('canvas');
  photo.width = 132;
  photo.height = 104;
  photo.ariaHidden = 'true';
  const sketch = new Sketch(photo.getContext('2d')!, photo.width, photo.height);
  const { l,d,h } = spec(i), size = Math.max(l*.9, h+d*.48, .6);
  sketch.look(size*1.05,h/2+size*1.1,size*2.25,0,h/2,0,26);
  drawItem(sketch.rig,{id:i.id,kind:i.kind,hp:100},0);
  sketch.paint();
  return photo;
}

/** A local list. While the crew packs, leave every row in place and only change what it says. */
export function checklist(signal: AbortSignal) {
  let view: View, marked = 0;
  const open = button('md-open-list', display);
  open.title = 'Packing list · I or Y';
  open.setAttribute('aria-keyshortcuts','I');
  open.setAttribute('aria-haspopup','dialog');
  const heading = el('h2','','Packing list'), summary = el('span');
  const close = button('md-fold', () => sheet.close(), 'Done');
  const tip = el('p','','Mark a piece to find it. The clock keeps running.');
  const list = el('div','md-goods');
  const empty = el('p','md-all-in','All aboard!');
  const sheet = el('dialog','md-packing', el('div','md-pack-head',heading,close), summary, tip, list,empty);
  sheet.ariaLabel = 'Packing list';
  summary.setAttribute('role','status');
  sheet.setAttribute('closedby','any');
  sheet.addEventListener('keydown', e => {
    if (e.code === 'KeyI' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.stopPropagation();
      sheet.close();
    }
  });
  signal.addEventListener('abort', () => sheet.close());

  function row(i: Item) {
    const id = i.id;
    const title = el('b'), room = el('span'), price = el('b'), status = el('span');
    const line = button('md-good', () => {
      marked = marked===id ? 0 : id;
      sheet.close();
    }, portrait(i), el('span','',title,room), el('span','',price,status));
    return { line, title, room, price, status, dollars:-1 };
  }
  const rows = new Map<number, ReturnType<typeof row>>();
  function update() {
    const w = view.world, house = HOUSES[view.house];
    const left = packingOrder(w);
    const ids = new Set(left.map(i=>i.id));
    for (const [id,r] of rows) if (r.line.isConnected && !ids.has(id)) r.line.remove();
    let total = 0;
    for (const [index,i] of left.entries()) {
      let r = rows.get(i.id);
      if (!r) rows.set(i.id, r = row(i));
      if (list.children[index] !== r.line) list.insertBefore(r.line,list.children[index] ?? null);
      const data = entry(house, w, i);
      text(r.title,data.name);
      text(r.room,data.room);
      text(r.status,data.status);
      if (r.dollars !== data.price) { r.dollars = data.price; text(r.price,money(data.price)); }
      press(r.line,marked===i.id);
      total+=data.price;
    }
    text(summary, left.length + ' to go · ' + money(total));
    text(tip, marked ? 'Choose the marked piece again to clear it.' : 'Mark a piece to find it. The clock keeps running.');
    show(tip,!!left.length);
    show(empty,!left.length);
    show(list,!!left.length);
    if (sheet.open && !sheet.contains(document.activeElement)) close.focus();
  }
  function display() {
    if (view?.phase !== 'play' || view.driver || sheet.open) return;
    update();
    sheet.showModal();
    const pinned = rows.get(marked)?.line;
    if (pinned?.isConnected) pinned.focus();
    else list.scrollTop = 0;
  }
  return {
    open, sheet, display,
    get marked() { return marked; },
    view(v: View) {
      view = v;
      const disabled = v.phase!=='play' || !!v.driver;
      if (open.disabled !== disabled) open.disabled = disabled;
      if (open.disabled && sheet.open) sheet.close();
      if (marked && !v.world.items.some(i=>i.id===marked && !i.aboard)) marked=0;
      if (sheet.open) update();
    },
  };
}
