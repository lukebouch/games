// Everyone, out of blocks. Figures face +z with their feet at 0, about 1.85 tall.
import { Group, Mesh, type Material } from 'three';
import { block, group } from './blocks.ts';
import { bucketHelm } from './props.ts';

const GOLD = '#f2c230';
const EYES = '#1a1a1a';

/** What someone wears. */
export type Look = {
  skin: string;
  shirt: string;
  sleeve?: string;
  pants: string;
  shoes: string;
  hair?: string;
  beard?: string;
  mustache?: string;
  scar?: boolean;
  /** A guard's cap, or a helmet with a cross. */
  cap?: string;
  helmet?: string;
  pads?: string;
  badge?: string;
  star?: boolean;
  belt?: string;
  straps?: string;
  patch?: string;
  /** Brows down in a scowl, and an apron over the shirt. */
  angry?: boolean;
  apron?: string;
};
export type Figure = {
  root: Group;
  body: Group;
  legs: [Group, Group];
  arms: [Group, Group];
  /** What is in their right hand hangs from here, pointing on down the arm. */
  held: Group;
  /** How far through their walk they are, in radians. */
  walk: number;
};

/** Someone, standing. Arms and legs swing at the shoulder and hip. */
export function figure(look: Look, size = 1): Figure {
  const root = new Group();
  const body = group(root);
  body.scale.setScalar(size);
  const legs: Figure['legs'] = [group(body, [-0.13, 0.75, 0]), group(body, [0.13, 0.75, 0])];
  for (const leg of legs) {
    block(leg, [0.24, 0.62, 0.26], look.pants, [0, -0.31, 0]);
    block(leg, [0.26, 0.15, 0.32], look.shoes, [0, -0.67, 0.03]);
  }
  torso(body, look);
  const arms: Figure['arms'] = [group(body, [-0.35, 1.34, 0]), group(body, [0.35, 1.34, 0])];
  for (const arm of arms) {
    block(arm, [0.16, 0.5, 0.2], look.sleeve ?? look.shirt, [0, -0.25, 0]);
    block(arm, [0.16, 0.13, 0.2], look.skin, [0, -0.56, 0]);
    if (look.pads) block(arm, [0.24, 0.16, 0.3], look.pads, [0, 0, 0]);
  }
  const head = group(body, [0, 1.38, 0]);
  if (look.helmet) helmed(head, look.helmet);
  else bareheaded(head, look);
  const held = group(arms[1], [0, -0.6, 0]);
  root.traverse(o => {
    if (o instanceof Mesh) o.userData.mat = o.material;
  });
  return { root, body, legs, arms, held, walk: 0 };
}
function torso(body: Group, look: Look) {
  const { belt, patch, apron, straps, badge } = look;
  block(body, [0.54, 0.64, 0.3], look.shirt, [0, 1.06, 0]);
  if (belt) block(body, [0.56, 0.08, 0.32], belt, [0, 0.8, 0]);
  if (patch) block(body, [0.2, 0.06, 0.02], patch, [0.1, 1.2, 0.16]);
  if (apron) {
    block(body, [0.44, 0.7, 0.02], apron, [0, 0.98, 0.16]);
    block(body, [0.56, 0.05, 0.32], apron, [0, 1.22, 0]);
  }
  if (straps) {
    for (const x of [-0.13, 0.13]) block(body, [0.06, 0.64, 0.32], straps, [x, 1.06, 0]);
    block(body, [0.56, 0.06, 0.32], straps, [0, 0.98, 0]);
    for (const x of [-0.17, 0.17]) block(body, [0.12, 0.12, 0.06], '#4a3426', [x, 0.9, 0.17]);
  }
  if (badge) block(body, [0.08, 0.1, 0.02], badge, [0.14, 1.22, 0.16]);
  if (look.star) {
    block(body, [0.12, 0.04, 0.02], GOLD, [-0.14, 1.22, 0.16]);
    block(body, [0.04, 0.12, 0.02], GOLD, [-0.14, 1.22, 0.16]);
  }
}
/** The eye slits sit in the middle of the helmet's cross's two side arms. */
function helmed(head: Group, color: string) {
  bucketHelm(head, color);
  for (const x of [-0.1, 0.1]) block(head, [0.08, 0.045, 0.02], EYES, [x, 0.27, 0.272]);
}
function bareheaded(head: Group, look: Look) {
  const { hair, beard, mustache, cap } = look;
  block(head, [0.46, 0.46, 0.46], look.skin, [0, 0.23, 0]);
  for (const x of [-0.1, 0.1]) block(head, [0.06, 0.06, 0.02], EYES, [x, 0.27, 0.235]);
  for (const x of [-0.1, 0.1]) {
    const brow = block(head, [0.12, 0.035, 0.02], '#3a2a20', [x, look.angry ? 0.32 : 0.33, 0.235]);
    if (look.angry) brow.rotation.z = x < 0 ? -0.45 : 0.45;
  }
  if (look.angry) block(head, [0.16, 0.03, 0.02], '#5a1a1a', [0, 0.12, 0.235]);
  if (hair) {
    block(head, [0.48, 0.1, 0.48], hair, [0, 0.45, 0]);
    block(head, [0.48, 0.2, 0.08], hair, [0, 0.35, -0.21]);
  }
  if (beard) block(head, [0.46, 0.14, 0.04], beard, [0, 0.07, 0.23]);
  if (mustache) block(head, [0.22, 0.05, 0.03], mustache, [0, 0.17, 0.24]);
  if (look.scar) block(head, [0.03, 0.14, 0.02], '#a33', [-0.12, 0.3, 0.237]);
  if (cap) {
    block(head, [0.5, 0.14, 0.5], cap, [0, 0.5, 0]);
    block(head, [0.5, 0.04, 0.2], '#22344c', [0, 0.44, 0.32]);
    block(head, [0.08, 0.08, 0.02], '#c8ccd2', [0, 0.5, 0.255]);
  }
}

/** Shows someone all in one material, or back as they were. */
export function tint(f: Figure, m: Material | null) {
  f.root.traverse(o => {
    if (o instanceof Mesh && o.userData.mat) o.material = m ?? o.userData.mat;
  });
}
