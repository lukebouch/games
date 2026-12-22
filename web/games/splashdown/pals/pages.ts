// The field guide's chapter for the small animals that go along with people: a page for each kind, something it does once it has somebody, and the look of it hardly anybody ever sees.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Chapter, More, Page } from '../guide/page.ts';
import { drawPal, newDrawn, settlePal } from './drawn.ts';
import { GLADLY, GOING, POINTS, newPal, put } from './go.ts';
import { CRAB, DOG, DUCK, FOX, KID, KINDS, LOOK, PARROT, PIGLET, RACCOON, ROLL, SIT, SLEEP, lookOf } from './kinds.ts';
import type { About } from './moves.ts';

/** What `glimpse` is given for one of a kind, for the odd one of it, and for what is on its page besides. */
export const PAGE = KINDS.map(k => `pal-${k.name}`), ODD = PAGE.map(p => `${p}/odd`);
const DID = ['point', 'swim', 'dance', 'sleep', 'bundle', 'roll', 'leap', 'shut'] as const;
export const DOES = PAGE.map((p, i) => `${p}/${DID[i]}`);
/** What a raccoon brings, held in its teeth: a bundle in a spotted cloth, as nobody is to know what it is until it is put down. */
export const bundle = (r: Rig) => { r.push().move(0, -0.09, -0.27).rz(0.1).box(0.2, 0.17, 0.18, '#e2473f').box(0.09, 0.07, 0.08, '#c93a33', 0, 0.11, 0).box(0.204, 0.045, 0.05, '#fff6e6', 0, 0.02, 0.03).box(0.05, 0.045, 0.184, '#fff6e6', -0.04, -0.04, 0).pop(); };

/** How one is held for its picture: at what, for how long, how fast, and how far through a leap. */
type Held = { d: number; for: number; v?: number; leap?: number; brings?: true; swims?: true; damp?: number };
/** Plays one through that, on level ground, and draws it as it is then. */
function held(r: Rig, kind: number, coat: number, q: Held) {
  const p = newPal(KINDS[kind], 1), d = newDrawn(), k = KINDS[kind], look = lookOf(kind, coat, kind % 6, 0), about: About = { t: 0, look: { x: 1.6, y: 1.1, z: -2 }, joy: 1, floor: () => 0, far: false };
  put(p, 0, 0, 0, 0); p.act = [2, 0]; p.doing = q.d; p.damp = q.damp ?? 0;
  if (q.swims) { p.swims = true; p.wet = k.float ?? 0; }
  for (let s = 0; s < q.for; s += 1 / 60) {
    about.t = 11.3 + s; p.v = q.v ?? 0; p.since = p.still = q.v ? 0 : s;
    if (q.v) { p.z -= q.v / 60; p.hz = p.z + k.long; }
    if (q.leap !== undefined) { p.leap = { t: 0.5 * q.leap, long: 0.5, up: 0.3, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, to: 0 }; p.y = p.hy = 1.5 * q.leap * (1 - q.leap); }
    settlePal(d, p, about, 1 / 60, look);
  }
  r.push().move(0, p.y, -k.long / 2); drawPal(r, d, p, about, look, 0, about.t, null, q.brings ? bundle : null); r.pop();
}
const page = (kind: number, now: Held, does: Held, did: Omit<More, 'id'>, odd: Omit<More, 'id' | 'rare'>, p: Omit<Page, 'id' | 'draw' | 'more'>): Page => ({
  turn: 0.6, ...p, id: PAGE[kind], draw: (r, more) => (more === 'odd' ? held(r, kind, KINDS[kind].coats - 1, now) : held(r, kind, more ? kind === DOG ? 1 : 0 : 0, more ? does : now)), more: [{ ...did, id: DID[kind] }, { ...odd, id: 'odd', rare: true }],
});
const PAGES: readonly Page[] = [
  page(DOG, { d: SIT, for: 2 }, { d: POINTS, for: 1.6 }, { name: 'On to something', hint: 'It goes very still. So does whatever it is looking at.' }, { name: 'In somebody’s old jumper', hint: 'There is one that feels the cold. Somebody knitted for it.' },
    { name: 'Boat dog', latin: 'Canis relictus', where: 'In a rowing boat, on a beach, minding the oars.', when: 'Until its owner comes back, or somebody says it is a good dog.', line: 'Has been guarding this boat since Tuesday. Nobody has asked it to.', hint: 'Something is barking at the tide.', on: 'beach', fill: 1.02 }),
  page(DUCK, { d: LOOK, for: 1.4 }, { d: GOING, for: 1.3, v: 1.1, swims: true }, { name: 'All afloat', hint: 'It is the same line, only lower.', on: 'water' }, { name: 'With a gosling at the back', hint: 'Count them. One of these is not like the others, and nobody has liked to say so.' },
    { name: 'Duck and ducklings', latin: 'Anas et cetera', where: 'By the water, near a sign that says not to feed them.', when: 'Whenever anybody rustles.', line: 'They will follow bread, and after that they will follow you, and they will tell everybody about it.', hint: 'Read the sign. Then look at who is standing under it.', on: 'beach', fill: 1.05 }),
  page(PARROT, { d: LOOK, for: 1.4 }, { d: GLADLY, for: 1.15 }, { name: 'Dancing', hint: 'It knows it is being watched. That is why.' }, { name: 'The Commodore', hint: 'One of them has a hat, and expects to be spoken to accordingly.' },
    { name: 'Signpost parrot', latin: 'Psittacus indiscretus', where: 'On a signpost, pointing the other way.', when: 'All day. It will tell you the time, and it will be wrong.', line: 'Never forgets a sound, or keeps one to itself.', hint: 'Somebody just whistled at you. There is nobody here.', on: 'post', fill: 0.88 }),
  page(FOX, { d: SIT, for: 2 }, { d: SLEEP, for: 5 }, { name: 'Asleep', hint: 'Round, warm, and one ear still up.' }, { name: 'The white one with red ears', hint: 'In some countries you would bow. In all of them you would be right to.' },
    { name: 'Snow fox', latin: 'Vulpes auscultans', where: 'Curled up in a hollow in the snow, by a scarf somebody lost.', when: 'When you have nearly walked past.', line: 'Can hear a mouse under a metre of snow. You are not a mouse, and it can certainly hear you.', hint: 'There is a scarf on that branch. There is something under it.', on: 'snow', fill: 1.02 }),
  page(RACCOON, { d: LOOK, for: 1.4 }, { d: GOING, for: 1.5, v: 1.4, brings: true }, { name: 'Bringing you something', hint: 'Do not ask where it got it.' }, { name: 'A red panda', hint: 'It is in the bin with the rest of them. It has not been found out yet.' },
    { name: 'Bin raccoon', latin: 'Procyon in flagrante', where: 'In a bin, in town, with the lid on.', when: 'Any time you hear a bin.', line: 'Regards everything on the island as lost property, and returns some of it.', hint: 'That bin is moving.', on: 'yard', fill: 1.02 }),
  page(PIGLET, { d: LOOK, for: 1.4 }, { d: ROLL, for: 2.7 }, { name: 'Upside down', hint: 'Mud is only the start of it.' }, { name: 'One that might fly', hint: 'It has the wings for it. It has not tried.' },
    { name: 'Gate piglet', latin: 'Sus impatiens', where: 'Behind a gate, in a field, saying so.', when: 'Until somebody opens it.', line: 'There is no fence on either side of the gate. It is a matter of principle.', hint: 'Something small is making a great deal of noise about a gate.', on: 'farm', fill: 1.02 }),
  page(KID, { d: LOOK, for: 1.4 }, { d: GOING, for: 0.5, leap: 0.4 }, { name: 'In the air', hint: 'It spends about a third of its time there.' }, { name: 'With golden horns', hint: 'Somebody has put flowers on it. It was probably a birthday.' },
    { name: 'Kid', latin: 'Capra deorsum', where: 'On top of a rock, looking at the ground.', when: 'Since this morning. It was easier going up.', line: 'Will not have anybody standing behind you. That is its job.', hint: 'Up there. No, further up. It would like a word.', on: 'crags', fill: 1.02 }),
  page(CRAB, { d: LOOK, for: 1.4 }, { d: SLEEP, for: 4 }, { name: 'Shut', hint: 'Tap the cup. Wait. It is considering it.' }, { name: 'In a golden cup', hint: 'One of them has gone up in the world.' },
    { name: 'Teacup crab', latin: 'Pagurus elevenses', where: 'Under an upturned cup, at the end of somebody’s picnic.', when: 'Between meals.', line: 'Went into the cup for the shade and came out with a home. It carries its own air about in it, and shares.', hint: 'One of those cups has legs.', on: 'beach', fill: 0.95, turn: 0.9 }),
];
export const STRAYS: Chapter = { id: 'strays', name: 'Strays', about: 'Be kind to one and it is yours. Or you are its.', c: '#b0713c', pages: PAGES };
