// The island's people going away for good, before the ring gets to them: into a suitcase, off with it to the way out,
// and out.
import { DOWN, GONE, HOVER, HURRY, OFF, PACK, RISE, SAIL, UPS, here } from './act.ts';
import { LINGERS, thanker } from './errands.ts';
import { LEAVE } from './lines.ts';
import { DONE, LEFT, OVER } from './told.ts';
import { LEAVING, PACKING, SETTING_OFF, apart, type Folk, type Village } from './village.ts';

/** Seconds before the ring that they get ready to go. */
export const GOES = 48;

export function packs(village: Village, f: Folk) {
  const now = village.host.ticks;
  callsOff(village, f);
  f.offer = null;
  f.next = Infinity;
  // Whoever is down there already stays there.
  if (f.act[0] === DOWN) {
    f.going = LEAVING;
    f.until = now;
    return;
  }
  if (f.act[0] === HOVER) {
    f.going = LEAVING;
    f.was = f.act;
    f.act = [RISE, now - UPS, ...f.act.slice(2, 7), 0];
    f.until = village.after(26);
    village.say(f, LEAVE, -1, true);
    return;
  }
  f.going = PACKING;
  village.say(f, LEAVE, -1, true);
  village.stop(f, PACK, f.at.yaw, 3.4);
}
/** Whatever they owe is left for whoever it is owed to, and nobody is sent on anything more for them. */
function callsOff(village: Village, f: Folk) {
  const { errands, host } = village;
  const { crate } = f.home;
  for (const [id, e] of errands) {
    const isTheirs = e.asker === f || (e.stage === DONE && thanker(village, e) === f);
    if (!isTheirs || e.stage >= OVER) continue;
    if (e.stage === DONE && e.offer.has !== -1) {
      host.lay(e.offer.kind, [crate.x, crate.y, crate.z], e.offer.n);
      e.offer.has = 0;
    }
    errands.set(id, { ...e, stage: LEFT, till: village.after(LINGERS) });
  }
}

/** The next step of it, once they are done with the last. */
export function leaves(village: Village, f: Folk) {
  const now = village.host.ticks;
  if (now < f.until) return;
  const { quay, out } = f.home;
  if (f.going === PACKING) {
    f.going = SETTING_OFF;
    if (village.go(f, OFF, HURRY, quay, out.yaw, 0.3)) return;
  }
  if (f.going === SETTING_OFF) {
    f.going = LEAVING;
    goesOut(village, f);
    return;
  }
  village.begin(f, here(GONE, now, f.at, 0), 0);
}
function goesOut(village: Village, f: Folk) {
  const { how, quay, out } = f.home;
  const isThere = apart(f.at, quay) < 1.2;
  const tick = village.soon(f);
  // Wherever they are if they can't get to it, there is always a hatch.
  if (!isThere || how === 'cellar') village.begin(f, here(DOWN, tick, village.spot, f.at.yaw), 4.5);
  else if (how === 'balloon') village.begin(f, [...here(RISE, tick, quay, f.at.yaw), 0], 34);
  else {
    const way = [Math.round(-Math.sin(out.yaw) * 100), Math.round(-Math.cos(out.yaw) * 100)];
    village.begin(f, [...here(SAIL, tick, out, out.yaw), ...way], 17);
  }
}
