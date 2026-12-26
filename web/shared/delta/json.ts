// What both sides need to know of JSON.

export const isBox = (v: unknown): v is object => v !== null && typeof v === 'object';

/** Sets a key, `__proto__` included, as JSON.parse would: as the object's own. */
export function put(o: Record<string, unknown>, key: string, value: unknown) {
  if (key === '__proto__')
    Object.defineProperty(o, key, { value, enumerable: true, writable: true, configurable: true });
  else o[key] = value;
}
