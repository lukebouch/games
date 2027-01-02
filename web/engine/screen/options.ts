// How they look about, in the settings dialog. Battery saver is there for every game.
import { h } from 'preact';
import { LIGHTING, type Lighting } from '../lighting.ts';
import type { Option } from '../../kit/game.ts';
import { saving } from '../../kit/canvas/battery.ts';
import { still } from '../../kit/canvas/motion.ts';
import { device } from '../../kit/input/device.ts';
import { CROSSHAIRS, FOV, SENS, type CrosshairColor, type LookPrefs } from './prefs.ts';
import type { Struggle } from './struggle.ts';

type Chosen = { prefs: LookPrefs; set(p: Partial<LookPrefs>): void };

const blurLocked = () => (still() ? 'Reduced motion is on' : saving() && 'Battery saver turns off motion blur');
/** How much quick turns blur now, as a percentage. */
export const blurOf = (p: LookPrefs) => (blurLocked() ? 0 : p.blur);

function crosshairOptions(input: Chosen, sight: HTMLElement): Option[] {
  const apply = () => {
    sight.style.setProperty('--sight', CROSSHAIRS[input.prefs.crosshair]);
    sight.toggleAttribute('data-bold', input.prefs.boldCrosshair);
  };
  apply();
  return [
    {
      kind: 'choice',
      label: 'Crosshair color',
      choices: Object.keys(CROSSHAIRS),
      get: () => input.prefs.crosshair,
      set: color => {
        input.set({ crosshair: color as CrosshairColor });
        apply();
      },
    },
    {
      kind: 'switch',
      label: 'Bold crosshair',
      title: 'Thicker lines and a darker outline. The gap still shows the spread of a shot.',
      get: () => input.prefs.boldCrosshair,
      preview: () => {
        const example = () =>
          h(
            'span',
            null,
            h(
              'span',
              {
                class: 'aim-cross',
                style: { '--sight': CROSSHAIRS[input.prefs.crosshair] },
                'data-bold': input.prefs.boldCrosshair || undefined,
              },
              h('s', null),
              h('s', null),
              h('s', null),
              h('s', null),
            ),
          );
        return h('span', { class: 'aim-sample', 'aria-hidden': 'true' }, example(), example());
      },
      set: boldCrosshair => {
        input.set({ boldCrosshair });
        apply();
      },
    },
  ];
}

/** `balls` is what leaves streaks behind it. */
export const lookOptions = (input: Chosen, balls: string, sight: HTMLElement): Option[] => [
  {
    kind: 'range',
    label: 'Look speed',
    min: SENS[0],
    max: SENS[1],
    step: 0.05,
    get: () => input.prefs.sens,
    set: sens => input.set({ sens }),
    shown: n => n.toFixed(2),
  },
  {
    kind: 'range',
    label: 'Field of view',
    min: FOV[0],
    max: FOV[1],
    step: 1,
    get: () => input.prefs.fov,
    set: fov => input.set({ fov }),
  },
  {
    kind: 'range',
    label: 'Motion blur',
    min: 0,
    max: 100,
    step: 5,
    title: `Blur the edges on quick turns and leave short streaks behind ${balls}.`,
    locked: blurLocked,
    get: () => blurOf(input.prefs),
    set: blur => input.set({ blur }),
    shown: n => (n ? n + '%' : 'Off'),
  },
  ...crosshairOptions(input, sight),
  {
    kind: 'switch',
    label: 'Turn up and down over',
    get: () => input.prefs.invert,
    set: invert => input.set({ invert }),
  },
  {
    kind: 'switch',
    label: 'Toggle crouch',
    title: 'Press C, Shift or B to crouch. Press again or jump to stand.',
    hidden: () => device() === 'touch',
    get: () => input.prefs.toggleCrouch,
    set: toggleCrouch => input.set({ toggleCrouch }),
  },
  {
    kind: 'switch',
    label: 'Reverse scroll direction',
    title: 'Reverse how the mouse wheel and trackpad cycle through items.',
    hidden: () => device() !== 'keys',
    get: () => input.prefs.reverseScroll,
    set: reverseScroll => input.set({ reverseScroll }),
  },
  {
    kind: 'switch',
    label: 'Raw mouse',
    title: 'Ignore the system’s mouse speed and acceleration',
    hidden: () => device() !== 'keys',
    get: () => input.prefs.raw,
    set: raw => input.set({ raw }),
  },
];
/** `title` says what each lighting adds. */
export const lightingOption = (field: { readonly lighting: Lighting }, struggle: Struggle, title: string): Option => ({
  kind: 'choice',
  label: 'Lighting',
  choices: LIGHTING,
  title,
  locked: () => saving() && 'Battery saver uses low lighting',
  get: () => (saving() ? 'Low' : field.lighting),
  set: l => struggle.light(l as Lighting),
});
