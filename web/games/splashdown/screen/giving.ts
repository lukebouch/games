// What the field gives whatever is drawn into it (given.ts).
import { earn } from '../../../engine/screen/gun-sounds.ts';
import type { Given } from './given.ts';
import type { Play } from './play.ts';
import { pocket } from './sounds.ts';

/** Seconds that something rare is named for, and anything else. */
const RARE_FOR = 3.2;
const FOR = 1.8;

export function given({ field, ctx, match, hud, input, ahead, ears, spray }: Play): Given {
  /** Until when something rare is being named, which a common find doesn't talk over. */
  let told = 0;
  return {
    field,
    signal: ctx.signal,
    myId: match.myId,
    hud: hud.root,
    holding: () => input.item,
    yaw: () => input.yaw,
    me: () => ahead.me,
    world: () => match.land,
    left: () => match.ringLeft(),
    tell: (...sound) => ears.tell(...sound),
    say(words, rare) {
      const now = performance.now() / 1000;
      if (rare || now > told) hud.say(words, now, rare ? RARE_FOR : FOR);
      if (rare) told = now + RARE_FOR;
      ears.tell(rare ? earn : pocket, 0.16);
    },
    name: id => hud.name(id),
    sound(...sound) {
      if (match.land) ears.sound(...sound);
    },
    splash: (...way) => spray.splash(...way),
    burst: (...way) => spray.burst(...way),
  };
}
