function item<K extends string>(name: K, size: [number, number, number], need: number, worth: number, tough: number, frail: number, mass: number, special?: 'soft' | 'wheels' | 'small') {
  const [l, d, h] = size;
  return { name, size, l, d, h, need, worth, tough, frail, mass, soft: special === 'soft', wheels: special === 'wheels', small: special === 'small' };
}

// Order on the wire. Mass is relative to a box.
export const KINDS = [
  item('sofa', [2.1, .9, .8], 2, 260, 6, 5, 6, 'soft'),
  item('mattress', [2, 1.3, .3], 1, 120, 99, 0, 3, 'soft'),
  item('piano', [1.6, .7, 1.2], 3, 600, 3, 9, 12, 'wheels'),
  item('fridge', [.8, .8, 1.8], 2, 320, 4, 7, 8, 'wheels'),
  item('wardrobe', [1.3, .65, 2], 2, 220, 4, 7, 7),
  item('bath', [1.7, .8, .6], 3, 280, 8, 3, 10),
  item('table', [1.5, .9, .75], 2, 160, 4, 6, 5),
  item('clock', [.55, .4, 2], 2, 340, 2, 16, 4),
  item('tv', [1.3, .25, .8], 1, 280, 1.5, 22, 3),
  item('mirror', [1.1, .12, 1.5], 1, 180, 1, 40, 2),
  item('rug', [2.3, .3, .3], 1, 90, 99, 0, 2),
  item('chair', [.55, .55, .9], 1, 50, 4, 6, 2),
  item('lamp', [.4, .4, 1.4], 1, 80, 2, 18, 1.5),
  item('box', [.5, .4, .4], 1, 40, 5, 5, 1, 'small'),
  item('vase', [.3, .3, .5], 1, 220, .8, 60, .7, 'small'),
  item('fishbowl', [.35, .35, .35], 1, 200, 1.5, 30, 1.2, 'small'),
  item('plant', [.4, .4, .9], 1, 50, 3, 12, 1, 'small'),
  item('gnome', [.25, .25, .5], 1, 30, 3, 15, .6, 'small'),
];
export type ItemKind = typeof KINDS[number]['name'];
export const kindOf = (name: ItemKind) => KINDS.findIndex(k => k.name === name);
export const spec = (i: { kind: number }) => KINDS[i.kind];
export const need = (i: { kind: number }, crew: number) => Math.min(crew, spec(i).need);
export const SHOWPIECES: ItemKind[] = ['piano', 'clock', 'bath', 'tv'];

export function dims(i: { kind: number; toppled?: boolean }) {
  const k = spec(i);
  return i.toppled ? { ...k,d:k.h,h:k.d } : k;
}
