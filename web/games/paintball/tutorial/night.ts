// Pictures of finding your way, and other people, in the dark.
import { C } from '../../../engine/look.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import type { Kit } from '../../../shared/client/tutorial.ts';
import { RIFLE, THERMAL } from '../rules.ts';
import {
  BLUE,
  H,
  RED,
  W,
  between,
  caption,
  cover,
  crate,
  crosshair,
  during,
  field,
  man,
  picture,
  press,
  span,
  stand,
  yard,
  yourHands,
} from './scene.ts';

/** Paints over the whole picture. */
function shade({ g }: Kit, c: string | CanvasGradient) {
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
}
const darkness = (k: Kit) => shade(k, '#05070ee0');
/** Dark everywhere but a beam `r` across, as a share of the picture's height. */
function beam(k: Kit, r: number) {
  const light = k.g.createRadialGradient(W / 2, H / 2, H * r * 0.3, W / 2, H / 2, H * r);
  light.addColorStop(0, '#05070e18');
  light.addColorStop(1, '#05070ef0');
  shade(k, light);
}

function lurker(s: Sketch) {
  yard(s);
  crate(s, 3.4, -3);
  man(s, 0.2, 0, -3, 0.2, { c: RED, team: 0, outfit: 2 });
}
/** In the dark: what the flashlight shows, and who can see it. */
export const dark = picture(5, 1.6, (k, t) => {
  const on = during(t, 0.8, 4);
  field(k, s => {
    stand(s);
    lurker(s);
    s.paint();
  });
  if (on) beam(k, 0.7);
  else darkness(k);
  crosshair(k);
  press(k, 'light', { x: 120, y: 490, down: during(t, 0.7, 0.95) || during(t, 3.9, 4.15) });
  if (on) caption(k, 'Others see it too');
});
/** Zoomed in, then the light on the gun: narrower and further than the flashlight. */
export const aimDark = picture(5.6, 2.6, (k, t) => {
  const zoom = between(t, [0.6, 0.8], [4.7, 4.9]);
  const lit = during(t, 1.6, 4.7);
  field(k, s => {
    stand(s, 62 - zoom * 18);
    lurker(s);
    yourHands(s, { aim: zoom, torch: true });
  });
  if (lit) beam(k, 0.42);
  else darkness(k);
  crosshair(k, { gap: 6 - zoom * 3 });
  press(k, 'zoom', { x: 120, y: 490, down: during(t, 0.5, 0.75) || during(t, 4.6, 4.85) });
  press(k, 'light', { x: 200, y: 490, down: during(t, 1.5, 1.75), nth: 1 });
  if (lit) caption(k, 'Others see it too');
});

/** The yard with a wall to walk past. */
function wall(s: Sketch) {
  yard(s);
  cover(s, 1.6, -2.6, [2, 0.8], BLUE);
}
/** Through the binoculars, whose two round windows meet: all is dark but people, who glow white. */
function throughBinoculars(k: Kit, t: number, x: number) {
  const { g } = k;
  const r = H * 0.38;
  shade(k, '#020304');
  g.save();
  g.beginPath();
  for (const i of [-1, 1]) {
    const middle = W / 2 + i * H * 0.17;
    g.moveTo(middle + r, H / 2);
    g.arc(middle, H / 2, r, 0, Math.PI * 2);
  }
  g.clip();
  field(k, s => {
    stand(s, 30);
    wall(s);
    s.paint();
  });
  shade(k, '#0b0d10e8');
  const s = new Sketch(g, W, H);
  const put = s.rig.put;
  s.rig.put = (m, w, h, d, c) => put(m, w, h, d, c === C.ink || c === C.lens ? '#b4b8bd' : '#f4f6f8');
  stand(s, 30);
  man(s, x, 0, -3.4, 0.2, { c: '#ffffff', team: -1, stride: t * 7, pace: 0.5 });
  s.paint();
  g.restore();
}
/** Out come the binoculars, and through them people glow white, whichever side they are on. */
export const heat = picture(5.4, 2.4, (k, t) => {
  const x = Math.sin(t) * 0.8;
  if (during(t, 1.1, 4.6)) {
    throughBinoculars(k, t, x);
  } else {
    const rifle = t < 0.4;
    field(k, s => {
      stand(s);
      wall(s);
      man(s, x, 0, -3.4, 0.2, { c: RED, team: 0, stride: t * 7, pace: 0.5 });
      yourHands(s, {
        item: rifle ? RIFLE : THERMAL,
        draw: rifle ? span(t, 0.2, 0.4) : 1 - span(t, 0.4, 0.7),
      });
    });
    darkness(k);
    crosshair(k);
  }
  press(k, 'thermal', { x: 120, y: 490, down: during(t, 0.15, 0.4) });
  press(k, 'zoom', { x: 200, y: 490, down: during(t, 0.9, 1.15) || during(t, 4.4, 4.65), nth: 1 });
});
