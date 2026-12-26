// The line under the museum that says what you can do right now.
import type { Controls } from './controls.ts';
import type { Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { lootName, nameOf } from './names.ts';
import { jobAt, plinthAt } from './nearby.ts';
import { atPost, fossil, type Input, type MyThief, type Settings } from './rules.ts';
import type { Snap } from './snap.ts';
import type { Context } from '../../kit/game.ts';
import { device, forDevice } from '../../kit/input/device.ts';

const WORKING = {
  steal: 'Keep holding…',
  swap: 'Sliding the fake into place…',
  rescue: 'Picking the lock…',
};

/** `at` is where you are, if you are on the floor. */
export function hint(ctx: Context<Settings, Input>, input: Controls, snap: Snap, at: Vec | null): string {
  const { settings } = ctx;
  const { v, own } = snap;
  if (v.guard.camera) return 'CCTV live · All galleries visible · Statues still look like art.';
  switch (own.role) {
    case 'spectator':
      return `${alarmWords(snap)}You see what the guard sees.${ctx.spectating ? '' : ' You will play in the next match.'}`;
    case 'guard':
      return guardHint(settings, input, snap);
    case 'thief': {
      const me = own.me!;
      if (me.status === 'jailed') return jailedHint(settings);
      if (me.posed) return posedHint(input, me);
      if (!at) return '';
      if (me.goal) return WORKING[me.goal];
      return thiefHint(ctx, input, snap, at);
    }
  }
}

function alarmWords({ v, own }: Snap) {
  if (own.alarm < 0) return '';
  return `Alarm in the ${maps[v.map].galleries[own.alarm][0].replace(/^The /, '')}! `;
}

function guardHint(settings: Settings, input: Controls, snap: Snap) {
  const { guard } = snap.v;
  if (guard.stun > 0) return 'Embarrassing. You grabbed real art.';
  if (guard.scans && atPost(maps[snap.v.map], guard)) {
    const button = device() === 'touch' ? 'CCTV' : input.name('c');
    return `${alarmWords(snap)}${button} to scan every gallery (${guard.scans} left).`;
  }
  const grab = forDevice({
    keys: 'Click or Space to grab.',
    pad: `${input.name('a')} to grab.`,
    touch: 'Light them up, then Grab.',
  });
  return alarmWords(snap) + grab + lightsWords(settings, input, guard.lightsIn);
}

function lightsWords(settings: Settings, input: Controls, wait: number) {
  if (!settings.lights) return '';
  if (wait > 0) return ` Room lights in ${Math.ceil(wait)}.`;
  return forDevice({
    keys: ' E for room lights.',
    pad: ` ${input.name('b')} for room lights.`,
    touch: ' Room lights are ready.',
  });
}

function jailedHint({ rescue }: Settings) {
  const button = forDevice({ keys: 'Space', pad: 'A', touch: 'Rattle' });
  return `You are in the cell ${rescue ? 'until someone frees you' : 'for the night'}. ${button} rattles the bars.`;
}

function posedHint(input: Controls, me: MyThief) {
  const decoy = me.decoys ? `, ${input.name('c')} to leave a decoy (${me.decoys} left)` : '';
  return `You are art. Hold still. ${input.name('b')} to hop down${decoy}.`;
}

/** For whoever has the dinosaur, or could help with it. */
function fossilHint(ctx: Context<Settings, Input>, { v, own }: Snap): string | null {
  if (own.support === ctx.myId) return 'You have the tail! Stay close to score two at the exit.';
  const carrier = own.seen.find(t => t.carry === fossil(maps[v.map]));
  if (!carrier) return null;
  if (carrier.id !== ctx.myId) {
    if (carrier.broken || own.support || own.me!.carry >= 0) return null;
    return `Stay beside ${nameOf(ctx, carrier.id)} to carry the tail for an extra point.`;
  }
  if (carrier.broken) return 'Get the skull to a green exit.';
  if (own.support) return 'Stay together to score two at a green exit!';
  return v.thieves.length > 1
    ? 'Bring a teammate close or the tail falls off! Head for an exit.'
    : 'It’s coming apart! Take the skull to an exit.';
}

function thiefHint(ctx: Context<Settings, Input>, input: Controls, snap: Snap, at: Vec) {
  const { v, own } = snap;
  const { carry, decoys } = own.me!;
  const job = jobAt(at, snap, ctx.settings);
  if (job === 'rescue') return `Hold ${input.name('a')} to free everyone in the cell.`;
  if (job) {
    const swap = decoys ? ` Hold ${input.name('c')} for a silent swap (${decoys} left).` : '';
    return `Hold ${input.name('a')} to steal the ${lootName(v, job.case)}.${swap}`;
  }
  const heist = fossilHint(ctx, snap);
  if (heist) return heist;
  const pose = plinthAt(at, snap) >= 0 ? ` ${input.name('b')} to pose here.` : '';
  if (carry >= 0) return `Carry the ${lootName(v, carry)} to an exit that isn’t jammed.${pose}`;
  const keys = forDevice({ keys: 'WASD or arrows', pad: 'Left stick', touch: 'Left thumb' });
  return `${keys} to sneak. Find a treasure.${pose}`;
}
