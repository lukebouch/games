// The judge checks the level file against these shapes. The game only imports the types.
import { z } from 'zod';

const colour = z.string().regex(/^#[0-9a-f]{6}$/i), size = z.number().positive();
const tree = z.enum(['leafy', 'autumn', 'pine', 'palm', 'cactus']);
const at = { x: z.number(), z: z.number(), turn: z.literal([0, 1, 2, 3]).optional() };
const area = { ...at, w: size, d: size };
const course = z.array(z.tuple([z.number(), z.number()])).min(2);

// A block is [x, bottom, z, width, height, depth, colour, glow?] about a landmark's origin.
const block = z.tuple([z.number(), z.number(), z.number(), size, size, size, colour, z.boolean().optional()]);
const model = z.strictObject({ pad: size.optional(), blocks: z.array(block).min(1) });

// All positions, including a road or river's course, are in the same metres as the pieces.
const feature = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('landmark'), ...at, model: z.string(), anchor: z.enum(['ground', 'water', 'level']).optional(), scale: size.optional(), y: z.number().optional() }),
  z.strictObject({ kind: z.literal(['hill', 'mountain']), ...at, r: size, h: size }),
  z.strictObject({ kind: z.literal('ridge'), ...at, l: size, w: size, h: size }),
  z.strictObject({ kind: z.literal('mesa'), ...area, h: size }),
  z.strictObject({ kind: z.literal('lake'), ...area }),
  z.strictObject({ kind: z.literal('river'), w: size, course }),
  z.strictObject({ kind: z.literal('road'), w: size, c: colour, course }),
  z.strictObject({ kind: z.literal('forest'), ...area, tree, thick: z.number().nonnegative() }),
  z.strictObject({ kind: z.literal('crops'), ...area, crop: z.enum(['wheat', 'lavender', 'greens', 'ploughed', 'sunflowers']) }),
  z.strictObject({ kind: z.literal('village'), ...at, r: size, houses: z.int().nonnegative(), style: z.enum(['country', 'alpine', 'frontier']), church: z.boolean() }),
  z.strictObject({ kind: z.literal('towers'), ...area, tall: size }),
  z.strictObject({ kind: z.literal(['viaduct', 'bridge', 'train']), ...at, l: size, h: size }),
  z.strictObject({ kind: z.literal('pier'), ...at, l: size }),
  z.strictObject({ kind: z.literal('boat'), ...at, c: colour, k: size }),
  z.strictObject({ kind: z.literal('balloon'), ...at, c: colour, h: size }),
  z.strictObject({ kind: z.literal('rocks'), ...at, n: z.int().positive(), k: size, c: colour }),
  z.strictObject({ kind: z.literal('arch'), ...at, k: size }),
  z.strictObject({ kind: z.literal(['farm', 'windmill', 'cableway', 'lighthouse', 'castle', 'water-tower', 'headframe', 'lodge', 'lookout']), ...at }),
]);

export const surroundings = z.strictObject({
  base: z.enum(['valley', 'alpine', 'canyon', 'coast', 'city']),
  island: z.boolean().optional(),
  seed: z.int(), water: z.number(), mist: z.number().min(0).max(1).optional(),
  grass: z.array(colour).length(4), floor: colour.optional(), shore: colour, rock: colour, rock2: colour,
  wild: tree, thick: z.number().nonnegative(),
  fence: z.strictObject({ post: size, thick: size, rails: z.array(z.number()), c: colour, wood: colour }),
  models: z.record(z.string(), model).optional(),
  features: z.array(feature),
}).superRefine(({ features, models }, ctx) => {
  features.forEach((f, i) => {
    if (f.kind === 'landmark' && !Object.hasOwn(models ?? {}, f.model)) {
      ctx.addIssue({ code: 'custom', path: ['features', i, 'model'], message: `There is no model called ${f.model}` });
    }
  });
});
export type Surroundings = z.infer<typeof surroundings>;
export type Feature = z.infer<typeof feature>;
export type Tree = z.infer<typeof tree>;
