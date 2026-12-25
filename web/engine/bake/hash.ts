/** A whole number stirred up well enough to pick a slot of a hash table, once cut down to the table's size. */
export function stir(key: number) {
  const h = Math.imul(key ^ (key >>> 16), 2246822519);
  return h ^ (h >>> 13);
}
