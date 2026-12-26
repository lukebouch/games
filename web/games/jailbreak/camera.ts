// Where the prison is seen from: your eyes, over your shoulder, or above for spectators.
import type { Cast } from './cast.ts';
import { ITEMS } from './items.ts';
import { blocks } from './level.ts';
import type { Look } from './look.ts';
import { SWING } from './physics.ts';
import { heldItem } from './props.ts';
import type { Inmate } from './rules.ts';
import type { World } from './scene.ts';
import { oneOf, preference } from '../../kit/input/store.ts';

const kept = preference<'eyes' | 'behind'>('jailbreak-view', 'eyes', oneOf('eyes', 'behind'));

export class Camera {
  behind = kept.get() === 'behind';
  private world: World;
  private hand: ReturnType<World['hand']> | null = null;
  /** What the hand was made holding, or null when there is no hand. */
  private holding: number | null = null;
  constructor(world: World) {
    this.world = world;
  }
  /** Changes between your eyes and over your shoulder, and remembers it. */
  swap() {
    this.behind = !this.behind;
    kept.set(this.behind ? 'behind' : 'eyes');
  }

  /** From above for spectators, over whoever has the id `focus`, or over everyone. */
  watch(cast: Cast, focus = 0) {
    const front = cast.inmate(focus);
    const at = front ?? cast.middle();
    if (at) this.world.above(at.x, at.y, !!front);
    this.hold(null);
  }
  follow(body: Inmate | undefined, cast: Cast, look: Look) {
    const you = body && cast.inmate(body.id);
    if (!body || !you) return this.watch(cast);
    const from = { x: you.x, y: body.z, z: you.y, yaw: look.yaw, pitch: look.pitch };
    if (this.behind) this.world.behind(from, blocks(body.level));
    else this.world.eyes(from);
    you.fig.root.visible = this.behind;
    this.hold(this.behind || body.dead ? null : body.held);
    this.moveHand(body, you.fig.walk);
  }
  /** Makes your own hand anew when what it holds changes: a place in ITEMS, -1 for nothing, or null for no hand. */
  private hold(held: number | null) {
    if (held === this.holding) return;
    this.holding = held;
    this.hand?.root.removeFromParent();
    this.hand = held === null ? null : this.world.hand();
    if (this.hand && held !== null && held >= 0) heldItem(this.hand.item, ITEMS[held].id);
  }
  /** It bobs as you walk, and reaches out in a swing. */
  private moveHand(body: Inmate, walk: number) {
    if (!this.hand) return;
    const { arm } = this.hand;
    const reach = body.swing > 0 ? Math.sin(Math.PI * (1 - body.swing / SWING)) : 0;
    arm.position.set(0.3, -0.32 + Math.sin(walk) * 0.015, -0.32 - 0.25 * reach);
    arm.rotation.x = body.held >= 0 ? 0.9 * reach : 0;
  }
}
