// Everything made of boxes that moves, in a few batches that are each drawn at once.
import { type Material, MeshBasicMaterial, MeshLambertMaterial, type Scene } from 'three';
import { Boxes } from '../../kit/three/boxes.ts';
import { gunFinish } from '../hand-finish.ts';
import { streakMaterial } from '../motion-blur.ts';
import { WILDLIFE } from '../scenery.ts';
import { contact, lit } from '../shading/lit.ts';

/**
 * Each fighter is up to 117 with a light, so 25 of them (with someone lying splatted) 2925, then 220 balls, 260 drops,
 * 54 for 6 flags, 24 for two to carry, 16 for each grenade and 36 for each sentry, with room for two dozen of the one
 * and a dozen and a half of the other. 24 dressed ones all in the air together, under canopies, are up to 5200.
 */
const THINGS = 9000;

export class Batches {
  readonly things: Boxes;
  readonly hands: Boxes;
  readonly streaks: Boxes;
  readonly wildlife: Boxes;
  readonly smoke: Boxes;
  readonly shades: Boxes;
  readonly ghosts: Boxes;
  /** Those that another game on this engine fills by itself. */
  readonly adopted: Boxes[] = [];

  /** `hands` is how many boxes at most are in someone's own hands. */
  constructor(hands: number) {
    this.things = new Boxes(THINGS, lit(new MeshLambertMaterial()));
    this.things.mesh.receiveShadow = true;
    this.hands = new Boxes(hands, gunFinish(lit(new MeshLambertMaterial())));
    this.streaks = new Boxes(800, streakMaterial());
    this.wildlife = new Boxes(WILDLIFE, lit(new MeshLambertMaterial()));
    this.wildlife.mesh.receiveShadow = true;
    this.smoke = new Boxes(64, lit(new MeshLambertMaterial({ transparent: true, opacity: 0.34, depthWrite: false })));
    this.shades = new Boxes(40, contact());
    this.ghosts = new Boxes(
      3000,
      new MeshBasicMaterial({ transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, fog: false }),
    );
    this.ghosts.shade = '#fff';
    this.ghosts.mesh.renderOrder = 3;
  }

  /** All but the hands, which have a scene of their own. */
  addTo(scene: Scene) {
    for (const b of [this.wildlife, this.smoke, this.things, this.streaks, this.shades, this.ghosts]) scene.add(b.mesh);
  }

  /** Those of the field, which no water mirrors: they are too small or too brief. */
  meshes() {
    const own = [this.things, this.streaks, this.ghosts, this.shades, this.wildlife, this.smoke];
    return [...own, ...this.adopted].map(b => b.mesh);
  }

  /** The materials that know of a sea. */
  materials() {
    const wet = [this.things, this.hands, this.wildlife, this.smoke, this.streaks, this.shades];
    return wet.map(b => b.mesh.material as Material);
  }

  /** Sends what has been put in them since the last frame to the graphics card. */
  end() {
    this.things.end();
    this.streaks.end();
    this.shades.end();
    this.ghosts.end();
  }

  dispose() {
    this.wildlife.dispose();
    this.smoke.dispose();
    this.streaks.dispose();
    for (const b of this.adopted) b.dispose();
    this.things.dispose();
    this.hands.dispose();
    this.shades.dispose();
    this.ghosts.dispose();
  }
}
