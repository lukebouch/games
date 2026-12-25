import { Color } from 'three';

const tints = new Map<string, Color>();
/** A color, made once. */
export function tint(name: string) {
  let color = tints.get(name);
  if (!color) tints.set(name, (color = new Color(name)));
  return color;
}
