// The clouds of spores that puffballs have become, and whoever sneezes in them.
import type { Light } from '../../../kit/three/boxes.ts';
import { cloudAt, clouds, type Prop } from '../arms/rules.ts';
import { Haze, cloud } from '../arms/smoke.ts';
import { ALIVE } from '../fight/messages.ts';
import type { Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { cloudOf } from './ball.ts';
import type { Crop } from './crop.ts';
import { SPORES } from './models.ts';
import { PUFF } from './plants.ts';
import * as S from './sounds.ts';

type At = Parameters<NonNullable<Shown['draw']>>[2];
type Cloud = {
  prop: Prop;
  /** Whether it has been heard to go off. */
  popped: boolean;
  /** Seconds until the next sneeze in it. */
  sneeze: number;
};

export class Clouds {
  private readonly stage: Stage;
  private readonly crop: Crop;
  private told: number[] | null = null;
  private all: Cloud[] = [];
  private readonly haze = new Haze();
  constructor(stage: Stage, crop: Crop) {
    this.stage = stage;
    this.crop = crop;
  }
  /** `fresh` for the first view of all, whose clouds went off before you came. */
  view(told: number[], fresh: boolean) {
    if (this.told === told) return;
    this.told = told;
    const had = this.all;
    this.all = [];
    for (let i = 0; i < told.length; i += PUFF) {
      const n = told[i];
      const old = had.find(p => p.prop.id === n);
      const g = this.crop.find(n);
      if (old) this.all.push(old);
      else if (g) this.all.push({ prop: cloudOf(g, told[i + 1]), popped: fresh, sneeze: 0.8 });
    }
  }
  frame(dt: number, tick: number) {
    for (const p of this.all) {
      const { prop } = p;
      if (tick < prop.at) continue;
      if (!p.popped) {
        p.popped = true;
        this.stage.sound(S.poof, prop.x, prop.y + 0.6, prop.z, 1.3);
        this.stage.burst([prop.x, prop.y + 0.6, prop.z], [0, 1, 0], SPORES, 26, 1.4, false);
      }
      p.sneeze -= dt;
    }
  }
  draw(v: View, tick: number, day: Light, at: At) {
    if (!this.all.length) return;
    const { field } = this.stage;
    const { things, streaks: film } = field;
    things.light = film.light = this.haze.in(this.stage.world());
    for (const p of this.all) {
      if (tick < p.prop.at) continue;
      const c = cloudAt(p.prop, tick);
      cloud(field, c, SPORES, this.stage.now());
      // Nobody can stand in it for long and keep it to themselves.
      if (p.sneeze > 0 || c.k < 0.5) continue;
      p.sneeze = 1.3 + Math.random() * 1.9;
      this.sneeze(v, c, at);
    }
    things.light = film.light = day;
  }
  /** Any one of those who stand in it. */
  private sneeze(v: View, c: ReturnType<typeof cloudAt>, at: At) {
    const inIt = v.players.filter(o => {
      const a = o.f & ALIVE ? at(o.id) : undefined;
      return a && Math.hypot(a.x - c.x, a.z - c.z) < 2.2 && Math.abs(a.y + 1 - c.y) < 2.4;
    });
    const o = inIt[Math.floor(Math.random() * inIt.length)];
    const a = o && at(o.id);
    if (!a) return;
    if (o.id === this.stage.myId) this.stage.tell(S.sneeze, 0, 0.7);
    else this.stage.sound(S.sneeze, a.x, a.y + 1.5, a.z, 1);
  }
  veils(tick: number, way: Parameters<NonNullable<Shown['veils']>>) {
    return this.all.some(p => tick >= p.prop.at && clouds(p.prop, tick, ...way));
  }
}
