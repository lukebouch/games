// The volcano: it smokes all day, steams where its lava meets the sea, and now and then it goes up (eruption.ts).
import { facing } from '../../../engine/far/far.ts';
import { outfall } from '../../../engine/far/isles.ts';
import { hash } from '../../../engine/kit.ts';
import { bang } from './eruption.ts';
import { GLOW, LAVA, SOFT } from './models.ts';
import { eruption } from './sounds.ts';
import { mod, shade, type Of, type Vista } from './vista.ts';

const { cos, exp, floor, max, min, sin, sqrt } = Math;
/** Smoke, from where it comes out to where it is lost. */
const SMOKE = ['#e0764a', '#8d6a68', '#8a7b80', '#a39aa0', '#bdb7bd', '#d3d0d5', '#e2e2e6'];
const ASH = ['#8f4636', '#54474c', '#5a4f55', '#6b6167', '#80777d', '#9a9299', '#b3adb3'];
/** How fast the wind that the clouds go by takes smoke along, in metres a second, and how much of that east and south. */
const WIND = 5.5;
const EAST = 0.94;
const SOUTH = 0.33;
/** How far round from one puff to the next, so that no two are ever in line. */
const TURN = 2.4;
/** Seconds that it throws out red hot stones for. */
const STONES = 13;

/** The mountain, how high its mouth is over the sea and how wide. */
type Mouth = { f: Of<'volcano'>; top: number; wide: number };

export function drawVolcano(v: Vista, f: Of<'volcano'>) {
  const top = v.sea + f.h * 0.93;
  const mouth = { f, top, wide: f.r * 0.1 };
  const e = bang(v.t);
  if (e !== null) v.hear(eruption, f.x, f.z, v.t - e, 0.9);
  if (!v.sees(f.x, top + 160, f.z, f.r + 200)) return;
  smokes(v, mouth);
  steams(v, f);
  if (e === null) return;
  if (e < STONES) throwsStones(v, mouth, e);
  throwsAsh(v, mouth, e);
}

function smokes(v: Vista, { f, top, wide: mouth }: Mouth) {
  v.boxes.light = SOFT;
  for (let i = 0; i < 26; i++) {
    const a = mod(v.t / 88 + i / 26, 1);
    const s = mouth * (0.42 + 1.15 * sqrt(a)) * min(1, (1 - a) * 3.4) * (0.75 + 0.5 * hash(i, 1, 405));
    const wide = mouth * (0.3 + a * 0.9);
    v.boxes.rig
      .reset()
      .move(
        f.x + a * 88 * WIND * EAST * (0.4 + a) + sin(i * TURN) * wide,
        top + 300 * a ** 0.7,
        f.z + a * 88 * WIND * SOUTH * (0.4 + a) + cos(i * TURN) * wide,
      )
      .ry(i)
      .box(s, s * 0.8, s, shade(SMOKE, a * 1.5));
  }
}

/** Steam where the lava meets the sea. */
function steams(v: Vista, f: Of<'volcano'>) {
  const o = outfall(f);
  const yaw = facing(f);
  const x = f.x + o.x * cos(yaw) + o.z * sin(yaw);
  const z = f.z - o.x * sin(yaw) + o.z * cos(yaw);
  for (let i = 0; i < 18; i++) {
    const a = mod(v.t / 19 + i / 18, 1);
    const s = (13 + 34 * a) * min(1, (1 - a) * 3);
    v.boxes.rig
      .reset()
      .move(x + sin(i * TURN) * (34 + 30 * a) + a * 70, v.sea + 4 + 120 * a, z + cos(i * TURN) * (34 + 30 * a))
      .ry(i)
      .box(s, s * 0.8, s, i % 4 ? '#f6fafc' : '#dfe8ee');
  }
}

/** Red hot stones, over a glare in its mouth. */
function throwsStones(v: Vista, { f, top, wide: mouth }: Mouth, e: number) {
  const { boxes } = v;
  boxes.light = GLOW;
  const glare = mouth * (1.1 + 0.25 * hash(floor(v.t * 9), 1, 406)) * min(1, (STONES - e) / 5);
  boxes.rig
    .reset()
    .move(f.x, top - 14, f.z)
    .up(glare, 24, glare, '#ffb648');
  boxes.light = LAVA;
  for (let i = 0; i < 64; i++) {
    const a = e - i * 0.1;
    if (a < 0) continue;
    const up = 66 + 46 * hash(i, 2, 407);
    const out = 9 + 26 * hash(i, 3, 407);
    const way = i * TURN;
    const d = out * a;
    const y = up * a - 6.5 * a * a;
    const ground = f.h * max(0, 1 - d / f.r) ** 1.6 - f.h * 0.93;
    if (y < ground) continue;
    const s = 9 + 13 * hash(i, 4, 407);
    boxes.rig
      .reset()
      .move(f.x + sin(way) * d, top + y, f.z + cos(way) * d)
      .ry(a * 2 + i)
      .rx(a * 3)
      .box(s, s, s, '#ff8a2a');
  }
}

/** A column of ash that spreads out at the top. */
function throwsAsh(v: Vista, { f, top, wide: mouth }: Mouth, e: number) {
  for (let i = 0; i < 44; i++) {
    const a = e - i * 0.27;
    const life = 46 + 12 * hash(i, 5, 408);
    if (a < 0 || a > life) continue;
    const high = 1 - exp(-a / 6.5);
    const y = (240 + 190 * (1 - i / 44)) * high;
    const cap = max(0, y / 430 - 0.45);
    const wide = mouth * (0.35 + 0.5 * high + 3.4 * cap);
    const s = mouth * (0.45 + 0.8 * high + 0.7 * cap) * (0.7 + 0.6 * hash(i, 7, 408)) * min(1, (life - a) / 14);
    v.boxes.light = a < 2.6 ? GLOW : SOFT;
    v.boxes.rig
      .reset()
      .move(
        f.x + sin(i * TURN) * wide * (0.5 + 0.5 * hash(i, 6, 408)) + a * WIND * EAST,
        top + y - a * 0.7,
        f.z + cos(i * TURN) * wide * (0.5 + 0.5 * hash(i, 6, 408)) + a * WIND * SOUTH,
      )
      .ry(i * 1.7 + a * 0.05)
      .box(s, s * 0.86, s, colourOf(i, a));
  }
}
/**
 * It comes out alight, and is soot before it is halfway up. No two puffs side by side are quite one grey, or they would
 * run together into a slab.
 */
function colourOf(i: number, a: number) {
  if (a < 1.2) return '#ffa02e';
  return a < 2.6 ? '#f0601c' : shade(ASH, (a - 2.6) / 34 + hash(i, 8, 408) * 0.42);
}
