// What a part of Splashdown is: the sea, the boats and cars, the rides, the chests. Each has a server's side (match.ts runs them all) and a browser's (ride.ts does), and none knows of another.
import type { Step } from '../paintball/inbox.ts';
import type { Extra, Hang, Lens, Pocket, Soul } from '../paintball/arena.ts';
import type { Solid } from '../paintball/behind.ts';
import type { Card, Meter } from '../paintball/hud.ts';
import type { Dot, Pin } from '../paintball/minimap.ts';
import type { Bait, Player } from '../paintball/match.ts';
import type { Gun } from '../paintball/rules.ts';
import type { Weapon } from '../paintball/physics.ts';
import type { Control, Vec } from '../paintball/protocol.ts';
import type { Guide } from '../paintball/nav.ts';
import type { World } from '../paintball/world.ts';
import type { Rig } from '../../kit/three/rig.ts';
import type { Light } from '../../kit/three/boxes.ts';
import type { Outfit } from '../paintball/models.ts';
import type { Cloth } from './chute.ts';
import type { Ring } from '../paintball/ring.ts';
import type { Find, Kind } from './gear.ts';
import type { Jumper } from './jumper.ts';
import type { Own, View } from './protocol.ts';

export type Spot = { x: number; y: number; z: number };
/** Something someone did that is worth a ranger badge (badges/tasks.ts), told by whichever part it was done to. */
export type Deed = 'chest' | 'toy' | 'fish' | 'animal' | 'favour' | 'forage' | 'ride' | 'balloon' | 'tune' | 'swap' | 'dig' | 'pal';

// ---- On the server
/** What the match lets its parts do. */
export type Host = {
  readonly world: World; readonly players: readonly Player[]; readonly teams: boolean;
  /** Counts up from the start, countdown and all. */ readonly ticks: number;
  /** Seconds of play so far, and until the end. */ readonly played: number; readonly left: number;
  /** It has been won, and only the scores are up. */ readonly over: boolean;
  /** How far off anyone can be made out now, as a share of how far on a clear day. */ readonly sight: number;
  /** Whether smoke or a disguise keeps `p` from making `o` out from there, when nothing of the island is in the way. */ hid(p: Player, from: Spot, o: Player): boolean;
  rnd(): number;
  /** How robots find their way about in this match, once that is worked out, or null. */ readonly guide: Guide | null;
  find(id: number): Player | undefined;
  /** Whether the ring leaves a spot alone for that many seconds more. */ inside(x: number, z: number, seconds: number): boolean;
  /** The ring closing in, for the circles it stops at. */ readonly ring: Ring;
  /** What people and parts have left lying about, though not what the island was dealt. */ readonly lying: readonly Find[];
  /** Leaves something lying there, and gives its Find's id. `n` is how many balls are in a gun. */ lay(kind: Kind, at: readonly [x: number, y: number, z: number], n?: number): number;
  /** Whether they have a use for it: a gun they have room for, say. */ wants(p: Player, f: Find): boolean;
  /** Takes the gun out of their hands, unless it is their only one: what it was and how many balls were in it, for whatever took it to keep, carry off or lay down. */ disarm(p: Player): { kind: Kind; n: number } | null;
  /** Everything there is to pick up, dealt or dropped, how many balls are in it, where it lies, and a way to take it away. */ finds(): Iterable<{ kind: Kind; n: number; p: readonly [x: number, y: number, z: number]; take(): void }>;
  /** Takes away everything lying where `covered` says, and says what it was. */ sweep(covered: (x: number, y: number, z: number) => boolean): { kind: Kind; n: number; p: readonly [x: number, y: number, z: number] }[];
  /** Has balls, eyes and ears go by where this says the sea stands (world.ts World.surge), or by the sea at rest again. */ surge(top: World['surge']): void;
  /** The ground as it stands under snow that has come down on it, and wind for balls to bend in (world.ts World.high and gale). */ nature(to: Pick<World, 'high' | 'gale'>): void;
  /** Washes off the paint where `wet` says, and breaks the sentries, and whatever else is set down, where `rough` does. */ wash(wet: (x: number, y: number, z: number) => boolean, rough: (x: number, y: number, z: number) => boolean): void;
  /** They have run out of breath, and are out for the rest of the match. */ drown(p: Player): void;
  /** Everything that G would be for, for them, but for whatever has no `reach` (Part): where each is. */ reached(p: Player): Spot[];
  /** They can be heard by robots of the other side that far off. */ loud(p: Player, far: number): void;
  /** They did something, to whichever of its sort `which` says. */ did(p: Player, what: Deed, which: number): void;
  /** Fires a ball of that gun's from somewhere they aren't, which splats whoever it meets as theirs. */ squirt(by: Player, x: number, y: number, z: number, yaw: number, pitch: number, gun: Gun): void;
  /** Paint of theirs that hurts nobody, on the island or on someone. `n` is the way what it landed on faces. */ dab(by: Player, at: Vec, n: Vec, on?: Player): void;
};
export const jumper = (p: Player) => p.body as Jumper;
/** What G does goes to whatever is nearest, and something right behind counts as twice this many metres further off than it is. */
const SQUARELY = 2;
/** How far off whatever they stand right up against counts as, in metres, for `reach`: any nearer and they are taken to be at it already. */
export const AGAINST = 0.35;
/** How plainly a press of G is for something there: how far off it is, and more so the further round from where they look. The least is the plainest. */
export function plainly({ body: b, yaw }: { body: { x: number; z: number }; yaw: number }, o: { x: number; z: number }): number {
  const x = o.x - b.x, z = o.z - b.z, d = Math.sqrt(x * x + z * z);
  return d < 0.3 ? d : d + SQUARELY * (1 + (Math.sin(yaw) * x + Math.cos(yaw) * z) / d);
}
export type Part = {
  /** The name that its show has too (Shown), so that what is said of G is said by whichever part a press would go to. */ is?: string;
  /** Once a tick in play, after everyone has moved. */ tick?(): void;
  /** They pressed G. True if that was for this part, so that nothing else takes it. Asked first of whatever has no `reach`, and then of the rest, the plainest first. */ press?(p: Player): boolean;
  /** What that would be for just now, if it were for this part: where it is, or where they are themselves if they are already at it, or null. */ reach?(p: Player): Spot | null;
  /** One control of theirs has just been run. */ moved?(p: Player, k: Control): void;
  /** One control of someone's who is out for good. */ after?(p: Player, k: Control): void;
  /** What a robot does this tick instead of what it would on foot, or null. */ steps?(p: Player): Step[] | null;
  /** Somewhere of this part's worth a robot's while to go, once it has nothing nearer to do, or null. */ quest?(p: Player): Spot | null;
  /** Where a robot off somewhere, or nowhere, should go instead, whatever it was after. */ heed?(p: Player, to: Spot | null): Spot | null;
  /** Nothing can hurt them where they are. */ safe?(p: Player): boolean;
  /** Paint that would have splatted them doesn't, as something of this part's saves them. Asked only once nothing else does, so it may use that up. */ spared?(p: Player): boolean;
  /** They have been hit, and are only wetter for it, or their raincoat is. */ doused?(p: Player): void;
  /** How far off anyone can be made out now, as a share of how far on a clear day. */ sight?(): number;
  /** They are out, or gone. What is theirs is let go. */ out?(p: Player): void;
  /** What Host.did was told. */ did?(p: Player, what: Deed, which: number): void;
  /** How far along a ball's way this tick, 0 to 1, something of this part is in it, or null. */ blocks?(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null;
  /** What lies about that this part looks after, to be picked up like the rest. `far` is where robots can't get. When `r` is given, only what is within `r` metres of `x`, `z` need be yielded. */ lies?(x?: number, y?: number, z?: number, r?: number): Iterable<{ kind: Kind; p: readonly [x: number, y: number, z: number]; far?: true; take(): void }>;
  /** A ball of theirs stopped on what `blocks` said was in its way. */ hit?(by: Player, at: Vec): void;
  /** Paint has landed on the island itself: whose, where, and which way that surface faces. */ painted?(by: number, at: Vec, n: Vec): void;
  /** A grenade or rocket of theirs went off, painting whatever is within `reach` metres in its sight. */ boom?(by: Player, at: Vec, reach: number): void;
  /** Water comes over the land, as rough as knocks things over where `rough` says. */ soaked?(rough: (x: number, y: number, z: number) => boolean): void;
  /** Whether something of this part hides one spot from another, though paint may go through it. */ veils?(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** Whether `p` can't tell that someone in plain sight is someone. */ hides?(o: Player, p: Player): boolean;
  /** What of this part a robot would break. Ids are below 0. */ baits?(p: Player): readonly Bait[];
  /** What everyone is told, 30 times a second: numbers rounded, in flat lists where there are many, as only what changed is sent. */ view(): Partial<View>;
  /** What only they are told. */ own?(id: number): Partial<Own>;
};

// ---- In the browser
export type Mine = Jumper & Weapon;
/** What a part has to draw and speak with: all that Paintball's arena gives, and the latest there is. */
export type Stage = Omit<Parameters<Extra['open']>[0], 'me'> & {
  /** The latest view, null until there is one. */ view(): View | null;
  /** You, as predicted, or null while you are out or only watching. */ me(): Mine | null;
  /** The colour someone wears. */ colour(id: number): string;
  /** Tells everyone's radio something about the island as a whole, in a sentence or two. It waits its turn, though what is `urgent` cuts in. `say` is for what is only about them. */ news(words: string, urgent?: boolean): void;
  /** What the radio is saying, or null. */ radio(): string | null;
  /** Whether some part has put something on their back, so that nothing else goes there. */ laden(id: number): boolean;
  /** How far whatever floats there stands above or below where it would on the sea at rest, in metres, on the bed at the lowest. */ heave(x: number, z: number): number;
  /** Whether smoke, or something of the kind, hides one spot from another when nothing of the island does. */ veiled(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  /** Seconds, for whatever only has to go on moving. It stands still for those who asked for less motion. */ now(): number;
};
/** Everything is optional. What answers for one person, or with one thing, is asked of each part in turn until one does. See arena.ts Extra for what each is for. */
export type Shown = {
  /** The part's name (Part), if G is for anything in it. */ is?: string;
  world?(w: World, v: View): World;
  view?(v: View, o: Own): void;
  frame?(dt: number, tick: number, part: number): void;
  seat?(id: number): Spot | null;
  hang?(id: number): Hang | null;
  air?(): { yaw: number; roll: number; up: number; back: number; pitch?: number; only?: boolean } | null;
  around?(): Solid | null;
  wear?(id: number, r: Rig): void;
  /** The clothes they have on, and what their canopy is sewn from. */ dress?(id: number): Outfit | null;
  /** Those same clothes with something of this part's done to them, or null for as they are. */ alter?(id: number, o: Outfit | null): Outfit | null;
  cloth?(id: number): Cloth | null;
  /** Whether something of this part's is on their back. */ back?(id: number): boolean;
  draw?(now: number, light: Light, at: (id: number) => Spot | undefined): void;
  ask?(): string | null;
  /** What can't wait, such as a wave that is coming: it is said ahead of whatever G is for. */ warn?(): string | null;
  worn?(): string[];
  meters?(): Meter[];
  card?(open: boolean): Card | null;
  pins?(): Pin[];
  flood?(): CanvasImageSource | null;
  heave?(x: number, z: number): number | null;
  gadget?(): string | null;
  lens?(): Lens | null;
  /** Everything this part has lying about, for ride.ts to draw with the rest. */ lies?(f: (kind: Kind, x: number, y: number, z: number) => void): void;
  blocks?(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number | null;
  /** Whether someone at `x`, `z` whom they can't see shows on their map all the same. */ finds?(x: number, z: number): boolean;
  /** Whether what a ball met there makes a noise of its own, and needn't clang as well. */ soft?(at: Vec): boolean;
  /** Something of theirs to show with the final scores, the same each time it is asked. */ keepsake?(): HTMLElement | null;
  /** Something other than a gun has their hands. */ idle?(): boolean;
  veils?(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
  hides?(id: number): boolean;
  dots?(): Dot[];
  /** Every kind of thing they have to throw or set down. */ things?(): readonly Pocket[];
  used?(): void;
  after?(k: Control, seq: number): boolean;
  soul?(dt: number): Soul | null;
  /** What someone who is out can turn into. */ turns?: string;
};
export type Show = (s: Stage) => Shown;
/** Pins for the nearest of each kind within `far` metres, saying what it is: a map with one for everything can't be read, and one that doesn't say what it is for is no use. */
export function nearby<T extends { x: number; z: number; kind: string }>(all: readonly T[], me: { x: number; z: number }, far: number, name: (o: T) => string, colour: (o: T) => string): Pin[] {
  const best = new Map<string, [number, T]>();
  for (const o of all) { const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < far && d < (best.get(o.kind)?.[0] ?? Infinity)) best.set(o.kind, [d, o]); }
  return [...best.values()].map(([, o]) => { const n = name(o); return { x: o.x, z: o.z, c: colour(o), kind: 'spot', name: n[0].toUpperCase() + n.slice(1) }; });
}
