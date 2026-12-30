// What lives in the sea. Only for looks: the browser makes it all up from the clock, and none of it touches anybody.
// Who lives where is settled a place at a time as you come near (life-settling.ts), and only what is near is drawn.
import { MeshLambertMaterial, type Fog } from 'three';
import { Boxes } from '../../../kit/three/boxes.ts';
import { lit } from '../../../engine/shading.ts';
import type { World } from '../../../engine/world.ts';
import { ebb, FALL, tidalWater } from '../events/keys.ts';
import type { Show, Spot, Stage } from '../parts.ts';
import { Dolphins } from './life-dolphins.ts';
import type { Dweller, Now } from './life-dwellers.ts';
import { Shoals } from './life-fish.ts';
import { Giant } from './life-giant.ts';
import { homesIn, type Place } from './life-homes.ts';
import { Motes } from './life-motes.ts';
import { Noises } from './life-noises.ts';
import { depthAt, free } from './life-paths.ts';
import { Settling } from './life-settling.ts';
import { ink } from './life-sounds.ts';
import { Specks } from './life-specks.ts';
import { drawSmoke, drawVent, ventsIn, type Vent } from './life-vents.ts';

/** From over the water only what is this near shows through, in metres. */
const THROUGH = 30;
/** How far is seen under water where no fog says, in metres. */
const CLEAR = 60;
/** The most people that anything keeps clear of, and how near they have to be, in metres. */
const CROWD = 24;
const ABOUT = 40;
/** The most boxes, bubbles and specks there are at once. */
const SOLID = 2600;
const SOFT = 420;
const MOTES = 700;
/** Seconds from looking the light up on one of them to the next. */
const LAMP = 0.09;
/** Seconds for which no whale sings after one has come by. */
const HUSH = 60;

type Placed = (id: number) => Spot | undefined;

class Sea {
  private readonly stage: Stage;
  private readonly homes: Place[];
  private readonly smokes: Place[];
  private readonly vents: Vent[];
  private readonly solid = new Boxes(SOLID, lit(new MeshLambertMaterial()));
  private readonly soft = new Boxes(
    SOFT,
    lit(new MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false })),
  );
  private readonly motes: Motes;
  private readonly now: Now;
  private readonly usual: Settling;
  private low?: Settling;
  private get settling() {
    return this.low ?? this.usual;
  }
  private fall = 0;
  private level = 0;
  private readonly noises: Noises;
  private readonly specks: Specks;
  private readonly giant: Giant;
  private readonly dolphins: Dolphins;
  /** Seconds until another light is looked up. */
  private lamp = 0;
  private under = false;

  constructor(w: World, stage: Stage) {
    this.stage = stage;
    this.homes = homesIn(w).filter(q => q.kind !== 'smoke' || depthAt(w, q.x, q.z) > 1);
    this.smokes = this.homes.filter(q => q.kind === 'smoke');
    this.vents = ventsIn(w);
    const { field } = stage;
    const scene = field.stage;
    this.solid.mesh.receiveShadow = true;
    this.soft.mesh.renderOrder = 2;
    scene.add(this.solid.mesh, this.soft.mesh);
    this.motes = new Motes(scene, MOTES, 0.72);
    this.motes.mesh.renderOrder = 2;
    this.usual = new Settling(w, this.homes);
    this.noises = new Noises(stage, this.homes, this.vents);
    this.specks = new Specks(w);
    this.giant = new Giant(w, stage);
    this.dolphins = new Dolphins(w, stage);
    this.now = {
      t: 0,
      dt: 0,
      x: 0,
      y: 0,
      z: 0,
      who: new Float32Array(CROWD * 3),
      many: 0,
      fish: new Shoals(scene),
      solid: this.solid,
      soft: this.soft,
      motes: this.motes,
      light: (x, y, z, out) => field.light(x, y, z, out),
      inView: (x, y, z, r) => field.inView(x, y, z, r),
      clear: (x, y, z, r, h) => free(w, x, y, z, r, h),
      inked: (x, y, z) => stage.sound(ink, x, y, z, 0.8),
    };
  }

  frame(dt: number) {
    const { field } = this.stage;
    const { x, y, z } = field.cam.position;
    this.now.dt = Math.min(dt, 0.1);
    this.lamp -= dt;
    const w = this.stage.world()!;
    this.level = w.deeps![0].y;
    this.fall = (w.under?.deeps?.[0]?.y ?? this.level) - this.level;
    // Paths already chosen for high water can hang in the air over a dry sandbar or grotto.
    // Find routes below the lowest tide just once, still trying only one per frame.
    if (this.fall > 0 && !this.low) {
      const low = { ...w, ...tidalWater(w) };
      ebb(low, -FALL);
      this.low = new Settling(low, this.homes);
    } else if (this.fall <= 0) this.low = undefined;
    this.settling.step(dt, x, y, z);
    for (const v of this.vents) v.top = this.level;
    this.under = this.settling.near && field.under;
    if (this.under) this.noises.step(dt, x, y, z);
  }

  draw(time: number, at: Placed) {
    const { now: n, stage } = this;
    const eye = stage.field.cam.position;
    n.fish.begin();
    this.solid.begin();
    this.soft.begin();
    this.motes.begin();
    n.t = time;
    n.x = eye.x;
    n.y = eye.y;
    n.z = eye.z;
    if (this.settling.near) {
      if (this.under || eye.y < THROUGH) this.drawLife(at);
      for (const v of this.vents) drawVent(n, v, this.under);
      this.dolphins.draw(n, stage.me() ? at(stage.myId) : undefined, this.under);
    }
    n.fish.end();
    this.solid.end();
    this.soft.end();
    this.motes.end();
  }
  /** All that is seen in the water itself. */
  private drawLife(at: Placed) {
    const { now: n, under } = this;
    const far = (this.stage.field.stage.fog as Fog | null)?.far ?? CLEAR;
    this.lookWho(at);
    const see = under ? far + 4 : THROUGH + 6;
    // Ease between the two sets of swimmers in the first few centimetres of the ebb.
    const low = this.low ? Math.min(1, this.fall / 0.12) : 0;
    if (low < 1) this.drawDwellers(see, this.usual, 1 - low);
    if (this.low) this.drawDwellers(see, this.low, low);
    for (const q of this.smokes) drawSmoke(n, q, this.level);
    if (!under) return;
    this.specks.draw(n);
    if (this.giant.draw(n, far)) this.noises.hushWhale(HUSH);
  }
  /** Notes everyone who is near, you among them, for what lives there to keep clear of. */
  private lookWho(at: Placed) {
    const { now: n, stage } = this;
    n.many = 0;
    this.addWho(n.x, n.y, n.z);
    for (const p of stage.view()?.players ?? []) {
      const q = at(p.id);
      if (q && q.y < n.y + 20) this.addWho(q.x, q.y + 0.8, q.z);
    }
  }
  private addWho(x: number, y: number, z: number) {
    const { now: n } = this;
    if (n.many >= CROWD || Math.hypot(x - n.x, z - n.z) >= ABOUT) return;
    n.who[n.many * 3] = x;
    n.who[n.many * 3 + 1] = y;
    n.who[n.many * 3 + 2] = z;
    n.many++;
  }
  /** Everyone who has settled anywhere within `see` metres. */
  private drawDwellers(see: number, places: Settling, scale: number) {
    const { now: n } = this;
    let looked = this.lamp > 0;
    if (!looked) this.lamp = LAMP;
    for (const q of places.places()) {
      for (const d of q.all) {
        const off = Math.hypot(d.x - n.x, d.y - n.y, d.z - n.z) - d.r;
        const far = Math.min(d.far, see);
        if (off > far || !n.inView(d.x, d.y, d.z, d.r + 1)) continue;
        // One light looked up at a time, and each in turn.
        if (!looked && (isUnlit(d) || Math.random() < 0.15)) {
          looked = true;
          n.light(d.x, d.y, d.z, d.light);
        }
        d.draw(n, scale * Math.min(1, (far - Math.max(0, off)) / 6));
      }
    }
  }

  dispose() {
    const { solid, soft, motes } = this;
    for (const m of [solid.mesh, soft.mesh, motes.mesh]) m.removeFromParent();
    solid.dispose();
    soft.dispose();
    motes.dispose();
    this.now.fish.dispose();
  }
  count() {
    return {
      fish: this.now.fish.drawn,
      solid: this.solid.count,
      soft: this.soft.count,
      dwellers: [...this.settling.places()].reduce((a, q) => a + q.all.length, 0),
      queue: this.settling.waiting,
    };
  }
}
/** Whether its light has never been looked up (life-dwellers.ts lights). */
const isUnlit = (d: Dweller) => d.light[3] === 1 && d.light[0] === 0;

export const showLife: Show = stage => {
  let sea: Sea | null = null;
  let of: World | null = null;
  const shown = {
    frame(dt: number) {
      const w = stage.world();
      if (w !== of) {
        of = w;
        sea?.dispose();
        sea = w?.deeps?.length ? new Sea(w, stage) : null;
      }
      sea?.frame(dt);
    },
    draw(_now: number, _light: unknown, at: Placed) {
      sea?.draw(stage.now(), at);
    },
    /** For whoever measures it. */ count: () => sea?.count(),
  };
  return shown;
};
