// An invisible touch target only as big as the map itself. Stick, mouse and arrows move the same pointer.
import { forDevice } from '../../kit/input/device.ts';
import { el } from '../../kit/ui/dom.ts';
import type { MapMark } from '../control.ts';
import type { Plan } from './field-map.ts';
import { MapCursor, mapPoint, type Source } from './map-cursor.ts';

const GUIDE = {
  keys: 'Hold P and aim with the mouse or arrows',
  pad: 'Hold L3 and aim with the right stick',
  touch: 'Tap the map to ping',
};
export class MapCall {
  private readonly pointer = el('i');
  private readonly hint = el('span');
  private readonly area = el('div', 'map-call', this.pointer, this.hint);
  private readonly cursor = new MapCursor();
  private outside = false;
  private readonly send: (mark: MapMark) => void;
  constructor(parent: HTMLElement, send: (mark: MapMark) => void) {
    this.send = send;
    this.area.hidden = true;
    parent.append(this.area);
    this.listen(parent);
  }
  get ready() {
    return this.cursor.ready;
  }
  get source() {
    return this.cursor.source;
  }
  hide() {
    if (this.area.hidden) return;
    this.cursor.close();
    this.area.hidden = true;
  }
  show(canvas: HTMLCanvasElement, { all: [x, y, w, h] }: Plan) {
    const sx = canvas.clientWidth / canvas.width;
    const sy = canvas.clientHeight / canvas.height;
    this.cursor.open(w * sx, h * sy);
    const left = canvas.offsetLeft + x * sx;
    const top = canvas.offsetTop + y * sy;
    const box = this.area.style;
    box.left = `${left}px`;
    box.top = `${top}px`;
    box.width = `${w * sx}px`;
    box.height = `${h * sy}px`;
    if (this.area.hidden) this.area.hidden = false;
    this.draw();
  }
  private draw() {
    const aiming = this.source !== null;
    const visible = aiming && !this.outside;
    if (this.pointer.hidden === visible) this.pointer.hidden = !visible;
    if (visible) {
      this.pointer.style.left = `${this.cursor.at.x * 100}%`;
      this.pointer.style.top = `${this.cursor.at.z * 100}%`;
    }
    const text = !aiming ? forDevice(GUIDE) : this.outside ? 'Release to cancel' : 'Release to ping';
    if (this.hint.textContent !== text) this.hint.textContent = text;
  }
  start(source: Source) {
    if (!this.cursor.start(source)) return;
    this.outside = false;
    this.draw();
  }
  move(dx: number, dy: number) {
    if (this.source === null || typeof this.source === 'number') return false;
    this.cursor.move(dx, dy);
    this.draw();
    return true;
  }
  key(code: string) {
    if (this.source !== 'keys') return false;
    const x = +(code === 'ArrowRight') - +(code === 'ArrowLeft');
    const y = +(code === 'ArrowDown') - +(code === 'ArrowUp');
    return !!(x || y) && this.move(x * 8, y * 8);
  }
  cancel() {
    if (this.source === null) return;
    this.cursor.cancel();
    this.draw();
  }
  finish(source: Source) {
    const mark = this.cursor.finish(source);
    if (!mark) return;
    this.draw();
    this.send(mark);
  }
  private listen(map: HTMLElement) {
    const { area, cursor } = this;
    const point = (e: PointerEvent) => mapPoint(area.getBoundingClientRect(), e.clientX, e.clientY);
    map.onpointerdown = e => {
      if (e.pointerType === 'mouse') return;
      const at = point(e);
      if (!at || !cursor.start(e.pointerId, at)) return;
      e.preventDefault();
      this.outside = false;
      map.setPointerCapture(e.pointerId);
      this.draw();
    };
    map.onpointermove = e => {
      if (e.pointerId !== this.source) return;
      const at = point(e);
      this.outside = !at;
      if (at) cursor.at = at;
      this.draw();
    };
    map.onpointerup = e => {
      if (e.pointerId !== this.source) return;
      const at = point(e);
      if (!at) return this.cancel();
      cursor.at = at;
      this.finish(e.pointerId);
    };
    map.onpointercancel = map.onlostpointercapture = e => {
      if (e.pointerId === this.source) this.cancel();
    };
  }
}
