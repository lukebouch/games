// The compass along the top: which way the camera looks, north being up the map.
import type { Show } from './parts.ts';

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
/** Degrees between marks, and how far past a whole turn the strip goes on at each end, so that it never runs out. */
const MARK = 15;
const PAST = 90;

/** Degrees clockwise from north, from 0 to 360, for a yaw, which is in radians and grows to the left. */
export const degrees = (yaw: number) => ((((-yaw * 180) / Math.PI) % 360) + 360) % 360;

export const showCompass: Show = ({ field, hud, me }) => {
  const box = document.createElement('div');
  const strip = document.createElement('div');
  box.className = 'sd-compass';
  box.ariaHidden = 'true';
  box.hidden = true;
  for (let d = -PAST; d <= 360 + PAST; d += MARK) {
    const point = d % 45 ? null : POINTS[(d / 45 + 8) % 8];
    const mark = document.createElement(point ? 'b' : 'i');
    mark.style.setProperty('--d', `${d}`);
    if (point) {
      mark.textContent = point;
      mark.classList.toggle('main', point.length === 1);
    }
    strip.append(mark);
  }
  box.append(strip);
  hud.append(box);
  let shown = -1;
  let playing = false;
  return {
    view(v) {
      playing = v.phase !== 'over';
    },
    draw() {
      const hide = !playing || !me();
      if (box.hidden !== hide) box.hidden = hide;
      if (hide) return;
      const d = Math.round(degrees(field.cam.rotation.y) * 10) / 10;
      if (d !== shown) {
        shown = d;
        strip.style.setProperty('--at', `${d}`);
      }
    },
  };
};
