// The browser's side of things to do in the park: what stands about, whoever is at it, and what they see, hear and are
// told.
import { angle } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import type { Show, Shown, Spot, Stage } from '../parts.ts';
import type { Own, View } from '../protocol.ts';
import { Camera } from './camera.ts';
import { chartOf } from '../chart.ts';
import { Charts } from './charts.ts';
import { Good } from './good.ts';
import { inHand, shining, zipping } from './in-hand.ts';
import { LIT, Lines } from './line.ts';
import { Noises } from './noises.ts';
import { poseOf, seatOf } from './poses.ts';
import { SetOut } from './set-out.ts';
import { shutter } from './sounds.ts';
import { Spotted } from './spotted.ts';
import { LOOK, standsOf, type Doing, type Stand } from './stand.ts';
import { Uses, type Use } from './uses.ts';
import { Viewfinder } from './viewfinder.ts';
import { meterOf, toStart, whileAt } from './words.ts';
import './style.css';

const NOWHERE: readonly (Stand | null)[] = [];

export const showPark: Show = stage => new ParkShow(stage).shown();

class ParkShow {
  private readonly stage: Stage;
  private view: View | null = null;
  private own: Own = { ack: 0 };
  private readonly uses = new Uses({
    begun: (u, was, justNow) => this.begun(u, was, justNow),
    ended: u => this.ended(u),
  });
  private readonly camera = new Camera();
  private readonly charts = new Charts();
  private readonly viewfinder: Viewfinder;
  private readonly noises: Noises;
  private readonly good: Good;
  private readonly spotted: Spotted;
  private readonly lines: Lines;
  private readonly setOut: SetOut;
  constructor(stage: Stage) {
    this.stage = stage;
    this.viewfinder = new Viewfinder(stage, this.uses);
    this.noises = new Noises(stage);
    this.good = new Good(stage);
    this.spotted = new Spotted(stage);
    this.lines = new Lines(stage, this.uses);
    this.setOut = new SetOut(stage, this.uses, this.lines);
  }
  shown(): Shown {
    return {
      is: 'camp',
      view: (next, own) => this.read(next, own),
      frame: (dt, tick, part) => this.frame(dt, tick + part),
      seat: id => this.seat(id),
      hang: id => this.hang(id),
      air: () => {
        const mine = this.mine();
        return mine && mine.what !== LOOK ? this.camera.look() : null;
      },
      lens: () => {
        const mine = this.mine();
        const s = mine && this.stands()[mine.n];
        return s && mine.what === LOOK ? this.viewfinder.lens(s) : null;
      },
      wear: (id, r) => this.wear(id, r),
      draw: (_now, light, at) => this.draw(light, at),
      finds: (x, z) => this.spotted.isAt(x, z),
      idle: () => !!this.mine(),
      worn: () => this.worn(),
      meters: () => {
        const mine = this.mine();
        const meter = mine && meterOf(mine.what, this.uses.since(mine));
        return meter ? [meter] : [];
      },
      pins: () => this.charts.pins(this.view?.loot),
      ask: () => this.ask(),
    };
  }
  private stands() {
    const world = this.stage.world();
    return world ? standsOf(world) : NOWHERE;
  }
  private mine() {
    return this.uses.get(this.stage.myId);
  }

  // ---- What is told
  private read(view: View, own: Own) {
    this.view = view;
    this.own = own;
    this.uses.read(view);
    if (view.phase !== 'play') return;
    this.good.read(own);
    this.spotted.read(own.spotted ?? []);
    this.charts.read(own.charts ?? [], this.stands(), view.loot, chartOf(this.stage.world()).loot);
  }
  private begun(u: Use, was: Doing | null, justNow: boolean) {
    const s = this.stands()[u.n];
    if (!s) return;
    const mine = u.id === this.stage.myId;
    if (mine && was === null) this.camera.begin(u, s, this.stage.world(), this.stage.me());
    this.noises.begun({ u, s, was, justNow, mine });
  }
  private ended(u: Use) {
    if (u.id === this.stage.myId && u.what === LOOK) this.stage.tell(shutter);
  }
  private frame(dt: number, clock: number) {
    this.uses.clock = clock;
    this.turnHeads(dt);
    const mine = this.mine();
    if (mine) this.camera.step(dt, mine.what);
    this.viewfinder.step(dt, mine);
    this.noises.step(dt, this.view, this.stands());
  }
  /** Those at something turn smoothly to look where they were last told to. */
  private turnHeads(dt: number) {
    const by = 1 - Math.exp(-dt * 16);
    for (const { id, p } of this.view?.players ?? []) {
      const u = this.uses.get(id);
      if (!u || !p) continue;
      u.yaw = angle(u.yaw + angle(p[3] - u.yaw) * by);
      u.pitch += (p[4] - u.pitch) * by;
    }
  }

  // ---- Those at something
  /** Where someone is: you as predicted, and others as last told. */
  private placeOf(id: number): Spot | null {
    const me = id === this.stage.myId ? this.stage.me() : null;
    if (me) return me;
    const p = this.view?.players.find(o => o.id === id)?.p;
    return p ? { x: p[0], y: p[1], z: p[2] } : null;
  }
  private seat(id: number) {
    const u = this.uses.get(id);
    const at = u && this.placeOf(id);
    return at ? seatOf(u, at, this.uses.since(u)) : null;
  }
  private hang(id: number) {
    const u = this.uses.get(id);
    const s = u && this.stands()[u.n];
    return s ? poseOf(u, s, this.placeOf(id) ?? s, this.uses.since(u)) : null;
  }
  private wear(id: number, r: Rig) {
    const { things } = this.stage.field;
    const u = this.uses.get(id);
    if (u) inHand(u, r, this.uses.since(u), things);
    if (this.view?.clean.includes(id)) shining(r, this.stage.now(), things);
    if (this.view?.zippy.includes(id)) zipping(r, this.stage.now());
  }

  // ---- Drawing
  private draw(light: Light, at: (id: number) => Spot | undefined) {
    const { view, stage, uses } = this;
    if (!view) return;
    const stands = this.stands();
    const { field } = stage;
    const t = stage.now();
    this.spotted.follow(view, at);
    this.setOut.draw(view, stands, t);
    for (const u of uses.everyone()) {
      const s = stands[u.n];
      if (s?.kind !== 'rod') continue;
      const float = s.float!;
      if (!field.inView((s.x + float.x) / 2, s.y + 1, (s.z + float.z) / 2, 8)) continue;
      field.things.light = this.setOut.lightAt(u.n, s);
      this.lines.draw(u, s, t);
    }
    if (this.viewfinder.near > 0.5) {
      field.things.light = LIT;
      this.spotted.draw(t, at);
    }
    field.things.light = light;
  }

  // ---- What you are told
  private worn() {
    const { clean, steady, zip } = this.own;
    const worn: string[] = [];
    if (clean) worn.push('Clean');
    if (steady) worn.push('Steady aim');
    if (zip) worn.push('Quick feet');
    return worn;
  }
  private ask() {
    const { view, uses, lines } = this;
    const me = this.stage.me();
    const mine = this.mine();
    if (!view || !me) return null;
    return mine ? whileAt(mine.what, uses.since(mine)) : toStart(view, this.own, this.stands(), me, { uses, lines });
  }
}
