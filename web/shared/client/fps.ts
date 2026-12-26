// A count of frames drawn each second, in a corner, for any game. ` or the switch with the volume shows or hides it,
// and it is remembered.

export const FPS_KEY = 'Backquote';
const el = document.createElement('div');
el.id = 'fps';
el.setAttribute('aria-hidden', 'true');
let shown = false;
let frames = 0;
let since = 0;
try {
  shown = localStorage.getItem('fps') === '1';
} catch {
  /* private mode */
}
el.hidden = !shown;
document.body.append(el);

let heard = () => {};
export const fpsShown = () => shown;
/** Told whenever it is shown or hidden, so a switch for it can keep up with the key. */
export function onFps(f: () => void) {
  heard = f;
}
export function toggleFps() {
  shown = !shown;
  el.hidden = !shown;
  frames = 0;
  since = 0;
  el.textContent = '… FPS';
  try {
    localStorage.setItem('fps', shown ? '1' : '0');
  } catch {
    /* private mode */
  }
  heard();
}
/** Call on every frame that is drawn. */
export function countFrame(ms: number) {
  if (!shown) return;
  frames++;
  if (!since) {
    since = ms;
    return;
  }
  if (ms - since < 500) return;
  el.textContent = `${Math.round((frames * 1000) / (ms - since))} FPS`;
  frames = 0;
  since = ms;
}
