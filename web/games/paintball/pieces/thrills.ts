// What carries people about Splashdown's island and throws them across it.
import { num, piece } from './piece.ts';

/** A tower with a ladder up and a zip line from its top to a spot `x`, `y`, `z` from its foot. 5 m by 5, the line going off to the south. */
piece('Getting about', 'ground', 'Zip tower', { h: num(9, 4, 20, 0.5), x: num(0, -400, 400), y: num(0, -60, 60), z: num(60, -400, 400) }, (k, { h, x, y, z }) => { k.off(3, h, 3, '#8f5642', 0, 0, -0.6); k.ladder(0, 0.9, 0, h, 's'); k.mark('zip', 0, h, 1.5, { to: [x, y, z] }); });
/** Where a zip line comes down: a mat and a post. 4 m by 6. */
piece('Getting about', 'ground', 'Zip landing', {}, k => { k.box(3, 0.3, 5, '#3f86c9', 0, 0, 0); });
/** A station of the cable car, its floor `h` up, and the car's way on to the next at `x`, `y`, `z` from here. 10 m by 10. */
piece('Getting about', 'ground', 'Cable station', { h: num(3, 0, 12, 0.5), x: num(0, -600, 600), y: num(0, -80, 80), z: num(100, -600, 600) }, (k, { h, x, y, z }) => { k.box(8, Math.max(0.3, h), 8, '#c8b48a', 0, 0, 0); k.mark('cable', 0, Math.max(0.3, h), 0, { to: [x, y, z] }); });
/** A cannon to climb into, which shoots whoever is in it to a spot `x`, `y`, `z` from here. 5 m by 7, pointing south. */
piece('Getting about', 'ground', 'Circus cannon', { x: num(0, -400, 400), y: num(0, -60, 60), z: num(90, -400, 400) }, (k, { x, y, z }) => { k.off(2.4, 1.2, 4, '#e2483d', 0, 0, 0); k.mark('cannon', 0, 1.2, 0, { to: [x, y, z] }); });
/** A mushroom that throws whoever lands on it `up` metres into the air. 5 m across. */
piece('Getting about', 'ground', 'Bounce mushroom', { up: num(9, 3, 30, 0.5), seed: num(1, 0, 99, 1) }, (k, { up }) => { k.box(3.4, 1, 3.4, '#e2483d', 0, 0, 0); k.mark('bounce', 0, 1, 0, { n: up }); });
/** A geyser that goes off now and then and takes whoever stands on it `up` metres into the air, high enough to open their parachute again. 6 m across. */
piece('Nature and rock', 'ground', 'Launch geyser', { up: num(50, 10, 90, 1) }, (k, { up }) => { k.deco(5, 0.06, 5, '#e9dcc0', 0, 0, 0); k.mark('geyser', 0, 0, 0, { n: up }); });
/** A drilling rig over deep water, its main deck at 0 and its legs down to the bed, with ladders up from the sea. Give it about 9 m over the sea. 30 m by 26. */
piece('Landmarks', 'ground', 'Sea rig', {}, k => { k.box(28, 0.5, 24, '#8d97ab', 0, -0.5, 0); for (const x of [-12, 12]) for (const z of [-10, 10]) k.off(2, 24, 2, '#e2a23d', x, -24.5, z); k.mark('chest', 0, 0, 0, { is: 'gilded' }); });
