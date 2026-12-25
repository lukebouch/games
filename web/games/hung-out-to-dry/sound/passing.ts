// Other planes, heard as they go by at their nearest.
import type { Plane } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import * as sounds from './sounds.ts';
import type { Speaker } from './speaker.ts';

/** How near one has to come to be heard, and how far off it is by when it can be again. */
const NEAR = 42;
const GONE = 80;

export class Passing {
  private planes = new Map<number, { far: number; said: boolean }>();
  private speaker: Speaker;
  constructor(speaker: Speaker) {
    this.speaker = speaker;
  }
  /** Every frame. Whoever is `watched` is never heard going by. */
  frame(cam: { x: number; y: number; z: number }, players: Plane[], all: ReadonlyMap<number, Drawn>, watched: number) {
    for (const { id } of players) {
      const plane = all.get(id);
      if (!plane?.on || id === watched) {
        this.planes.delete(id);
        continue;
      }
      const far = Math.hypot(plane.x - cam.x, plane.y - cam.y, plane.z - cam.z);
      const was = this.planes.get(id);
      if (was && was.far < NEAR && far > was.far && !was.said) {
        was.said = true;
        this.speaker.from([plane.x, plane.y, plane.z], vol => sounds.pass(Math.min(1, vol * 1.3)), 70);
      }
      this.planes.set(id, { far, said: !!was?.said && far < GONE });
    }
  }
}
