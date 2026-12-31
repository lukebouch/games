// A map can put a short scene beside the score while the sides switch. The match clock drives both.
import type { PerspectiveCamera } from 'three';
import type { Field } from '../../engine/scene.ts';
import type { Zone } from '../../engine/world.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { circling, drawDragons, hatchShot, KEEP } from './dragon.ts';
import type { View } from './protocol.ts';
import { MAP_NAMES } from './rules.ts';
import { highTide, SANDCASTLE } from './screen/sandcastle.ts';
import { blastOff } from './screen/blast-off.ts';
import { deepFreeze } from './screen/deep-freeze.ts';
import { jackpot } from './screen/gumball.ts';
import { soundcheck } from './screen/soundcheck.ts';

export type CaptureScene = {
  /** Moving scenery in its usual pose, both during play and for the map picture. */
  landmark?(rig: Rig, seconds: number, field?: Field): void;
  /** Place the camera, allowing for the tally at the right or below, and return its focus distance. */
  camera(camera: PerspectiveCamera, zone: Zone, v: View, calm: boolean, w: number, h: number): number;
  draw(field: Field, zone: Zone, elapsed: number, v: View, calm: boolean): void;
};

const scenes: Record<string, CaptureScene> = {
  [KEEP]: { camera: hatchShot, draw: drawDragons, landmark: circling },
  [SANDCASTLE]: highTide,
  'Blast Off': blastOff,
  'Deep Freeze': deepFreeze,
  Soundcheck: soundcheck,
  'Gumball Grove': jackpot,
};

export const landmarkOf = (name: string) => scenes[name]?.landmark;

export function captureScene(v: View): CaptureScene | undefined {
  if (v.phase === 'switch' && v.round?.result?.reason === 'capture') return scenes[MAP_NAMES[v.map]];
}
