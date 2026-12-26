// What is new of what gulls let go of: that it is on its way, that it has landed, and on whose head.
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Heard } from './heard.ts';
import { POOP } from './models.ts';
import { pfft, plop, squawk } from './sounds.ts';
import { MESS, POOPED, type Poop } from './told.ts';
import { Veil } from './veil.ts';

/** Ticks after poop lands that it is still news, so that whoever joins later doesn't hear of all of it. */
const NEWS = 30;

export class News {
  private readonly stage: Stage;
  private readonly heard: Heard;
  private readonly veil: Veil;
  /** What has been let go of, and what has landed, that is known of already. */
  private falling = new Set<number>();
  private landed = new Set<number>();
  /** When whoever has some on their head got it. */
  private worn = new Map<number, number>();

  constructor(stage: Stage, heard: Heard) {
    this.stage = stage;
    this.heard = heard;
    this.veil = new Veil(stage.hud);
  }
  isWorn(id: number): boolean {
    return this.worn.has(id);
  }
  frame(dt: number) {
    this.veil.frame(dt);
  }
  view(next: View) {
    const { poops = [], messes = [], pooped = [] } = next;
    for (const poop of poops) {
      if (!this.falling.has(poop.id)) this.letsGo(poop);
    }
    this.falling = new Set(poops.map(({ id }) => id));
    this.lands(messes, next.tick);
    this.meetsHeads(pooped, next);
  }
  private letsGo({ id, by, p }: Poop) {
    const { tell, sound } = this.stage;
    const calls = id % 3 === 0;
    if (by === this.stage.myId) {
      tell(pfft, 0, 0.7);
      if (calls) tell(squawk, 0, 0.6);
    } else if (this.heard.isNear(...p)) sound(calls ? squawk : pfft, ...p, 0.8);
  }
  private lands(messes: readonly number[], tick: number) {
    const { burst, sound, splash } = this.stage;
    const landed = new Set<number>();
    for (let i = 0; i < messes.length; i += MESS) {
      const [id, t, x, y, z, nx, ny, nz] = messes.slice(i, i + MESS);
      landed.add(id);
      if (this.landed.has(id) || tick - t > NEWS || !this.heard.isNear(x, y, z)) continue;
      if (nx || ny || nz) {
        sound(plop, x, y, z, 0.8);
        burst([x, y, z], [nx, ny, nz], POOP, 7, 0.7, false);
      } else splash(x, y, z, 0.25);
    }
    this.landed = landed;
  }
  private meetsHeads(pooped: readonly number[], next: View) {
    const worn = new Map<number, number>();
    for (let i = 0; i < pooped.length; i += POOPED) {
      const [id, by, t] = pooped.slice(i, i + POOPED);
      worn.set(id, t);
      if (this.worn.get(id) !== t && next.tick - t <= NEWS) this.meetsHead(id, by, next);
    }
    // Washed off is washed off, on the screen too.
    if (!worn.has(this.stage.myId)) this.veil.washes();
    this.worn = worn;
  }
  private meetsHead(id: number, by: number, { players }: View) {
    const { myId, burst, name, say, sound, tell } = this.stage;
    if (id === myId) {
      tell(plop, 0, 1);
      say(`${name(by)} pooped on you`, false);
      this.veil.smears();
      return;
    }
    if (by === myId) say(`You pooped on ${name(id)}`, false);
    const at = players.find(player => player.id === id)?.p;
    if (!at || !this.heard.isNear(at[0], at[1], at[2])) return;
    sound(plop, at[0], at[1] + 1.7, at[2], 1);
    burst([at[0], at[1] + 1.8, at[2]], [0, 1, 0], POOP, 10, 0.8, false);
  }
}
