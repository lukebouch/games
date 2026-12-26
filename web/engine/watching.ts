// Who someone out for the rest of the match watches, and who is next either way.

/**
 * The one after `now` going `by` 1 or -1 round the list, or the first one there is if `now` isn't on it: their own side
 * first, then the rest, each in the order they came, passing over any who `can`'t be watched. 0 if nobody else can.
 */
export function beside(
  players: readonly { id: number; team: number }[],
  me: number,
  now: number,
  by: 1 | -1,
  can: (id: number) => boolean,
): number {
  const team = players.find(p => p.id === me)?.team ?? -1;
  const others = players.filter(p => p.id !== me);
  const ours = (p: { team: number }) => team >= 0 && p.team === team;
  const ids = [...others.filter(ours), ...others.filter(p => !ours(p))].map(p => p.id);
  const n = ids.length;
  const i = ids.indexOf(now);
  const from = i < 0 && by < 0 ? 0 : i;
  for (let j = 1; j <= n; j++) {
    const id = ids[(from + by * j + n * 2) % n];
    if (id !== now && can(id)) return id;
  }
  return 0;
}
