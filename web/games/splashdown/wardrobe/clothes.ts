// What people wear under their hats, out of boxes: tops, legs, what is on their backs and round their necks, and faces
// and hair of their own. Most of anyone is always in their own colour, as that says whose side they are on.
import { tint } from '../../../engine/look.ts';
import { badge, type Outfit } from '../screen/models.ts';
import { BACKS } from './clothes/backs.ts';
import { HIDE } from './clothes/cloth.ts';
import { FRONTS } from './clothes/fronts.ts';
import { FACES, HAIRS } from './clothes/heads.ts';
import { LEGS } from './clothes/legs.ts';
import { TOPS } from './clothes/tops.ts';
import { hatOf } from './hats.ts';
import type { Look, State } from './look.ts';

/** The whole of it as the engine's figures wear it. `s` is read each time it is drawn. */
export function dressed(l: Look, s: State): Outfit {
  const top = TOPS[l.top];
  const legs = LEGS[top.legs ?? l.legs];
  const shade = top.busy || !l.cloth;
  const back = BACKS[l.back];
  const front = FRONTS[l.front];
  const face = FACES[l.face];
  const hair = HAIRS[l.hair];
  const hat = hatOf(l.hat);
  const deep = top.front + top.rear;
  let was = '';
  let on = l;
  /** The look as it is in their colour. */
  const tinted = (c: string) => {
    if (shade && c !== was) {
      was = c;
      on = { ...l, cloth: tint(c, 0.6) };
    }
    return on;
  };
  return {
    eyes: 0.25,
    chest: -top.front - 0.02,
    face: -0.28,
    thigh: (r, c, e) => legs.thigh(r, c, tinted(c), e),
    shin: (r, c) => legs.shin(r, c, tinted(c)),
    foot: (r, c) => legs.foot(r, c, l),
    torso(r, c, team) {
      top.draw(r, c, tinted(c));
      badge(r, team, 0.17, 0, top.badge ?? 0.48, 0.005 - top.front);
      if (s.laden) {
        badge(r, team, 0.2, 0, 0.48, top.rear - 0.005);
      } else {
        r.push().move(0, 0, top.rear);
        back.draw(r, c, l);
        badge(r, team, 0.15, 0, back.at[0], back.at[1]);
        r.pop();
        if (back.straps === 2) {
          for (const e of [-1, 1]) r.box(0.07, 0.3, deep + 0.02, l.bag, e * 0.2, 0.575, (top.rear - top.front) / 2);
        } else if (back.straps === 1)
          r.push()
            .move(0, 0.42, (top.rear - top.front) / 2)
            .rz(0.68)
            .box(0.06, 0.84, deep + 0.02, HIDE)
            .pop();
      }
      if (!s.covered) {
        r.push().move(0, 0, -top.front);
        front.draw(r, c, deep);
        r.pop();
      }
    },
    sleeve: c => top.sleeve(c, l.skin),
    head(r, c) {
      r.up(0.2, 0.1, 0.2, l.skin, 0, -0.05, 0).up(0.42, 0.4, 0.42, l.skin, 0, 0.03, 0);
      face(r, c, l);
      const open = s.bare || hat.open;
      if (s.bare || !hat.hood) hair.under(r, l.mane, c);
      if (open) hair.over(r, l.mane);
      if (!s.bare) {
        r.push().move(0, hat.perched && hair.low ? 0.33 : 0.41, 0);
        hat.draw(r, c, s.t);
        r.pop();
      }
    },
  };
}
