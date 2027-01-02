import type { Input, Settings } from './rules.ts';
import type { Snap } from './snap.ts';
import type { Context } from '../../kit/game.ts';
import { actions, aim, button, stick } from '../../kit/input/actions.ts';
import { show, text } from '../../kit/ui/dom.ts';

/** a: grab, or hold to steal. b: room lights, or pose. c: leave a decoy, swap an exhibit or use the cameras. */
export function controls(ctx: Context<Settings, Input>, surface: HTMLCanvasElement) {
  const act = (label: string, text: string) => ({ label, text, cls: 'ns-act', in: 'ns-acts' });
  return actions(
    ctx,
    {
      move: stick({ touch: { label: 'Move', cls: 'ns-thumb ns-move' } }),
      aim: aim({ touch: { label: 'Aim the flashlight', cls: 'ns-thumb ns-aim' } }),
      c: button({ keys: ['KeyQ'], pad: ['Y'], touch: act('Use a decoy or check cameras', 'Decoy') }),
      b: button({ keys: ['KeyE'], pad: ['X', 'LT'], mouse: 2, touch: act('Pose, or room lights', 'Pose') }),
      a: button({ keys: ['Space'], pad: ['A', 'RT'], mouse: 0, touch: act('Grab, steal or rescue', 'Steal') }),
      zoom: button({ keys: ['KeyZ'], pad: ['RB'], touch: act('Zoom in', 'Zoom') }),
    },
    { surface },
  );
}
export type Controls = ReturnType<typeof controls>;

/** Shows only the touch controls there is a use for, under the names that use has. */
export function touchLabels(ctx: Context<Settings, Input>, input: Controls) {
  const { settings, spectating } = ctx;
  let shown = '';
  return ({ v, own }: Snap) => {
    const on = v.phase === 'play' && own.role !== 'spectator';
    const guard = own.role === 'guard';
    const steal = own.me?.status === 'jailed' ? 'Rattle' : 'Steal';
    const key = `${on},${own.role},${steal}`;
    if (key === shown || spectating) return;
    shown = key;
    input.show(on);
    if (!on) return;
    show(input.zone('aim')!, guard);
    show(input.zone('b')!, !guard || !!settings.lights);
    const extra = input.zone('c')!;
    show(extra, guard ? !!settings.lights : !!settings.decoys);
    text(extra, guard ? 'CCTV' : 'Decoy');
    extra.ariaLabel = guard ? 'Check cameras' : 'Swap an exhibit or leave a decoy';
    text(input.zone('a')!, guard ? 'Grab' : steal);
    text(input.zone('b')!, guard ? 'Lights' : 'Pose');
  };
}
