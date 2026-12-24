import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS } from '../../shared/protocol.ts';
import { TEAM_COLORS } from '../paintball/rules.ts';
import { SHEETS } from './poster/sheets.ts';

const light = (c: string) => { const n = parseInt(c.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => { const u = v / 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [p, q] = [light(a), light(b)].sort((x, y) => y - x); return (p + 0.05) / (q + 0.05); };

const mix = (a: string, b: string, t: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// These colours are style.css's, and hud.ts's for names.
test('all that is said on screen can be read, in the ink of every day', () => {
  const enough = (a: string, b: string, on: string) => assert.ok(contrast(a, b) >= 4.5, `${on}: ${a} with ${b} is ${contrast(a, b).toFixed(2)}`);
  for (const [i, { from, to }] of SHEETS.entries()) for (const { hud } of to ? [from, to] : [from]) {
    for (const c of ['#fff3d8', '#ffcb3d', '#ffb39f']) enough(c, hud, `day ${i}`);
    for (const c of [...TEAM_COLORS, ...COLORS]) enough(mix(c, '#ffffff', 0.38), mix(hud, '#000000', 0.32), `names, day ${i}`);
  }
  for (const c of ['#cc3825', '#2459c4', '#b3174f', '#6d3f28']) enough(c, '#fff3d8', 'paper');
});
