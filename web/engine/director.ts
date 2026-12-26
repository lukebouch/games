// Positions are the interpolated bodies already visible to this spectator.
export type Runner = {
  id: number;
  team: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  carrier?: boolean;
  hill?: boolean;
  danger?: boolean;
};
export class Director {
  private since = -Infinity;
  private last = new Map<number, number>();
  private id = 0;
  caption = 'Field view';

  choose(now: number, up: Runner[], hot: number, visible?: (p: Runner, q: Runner) => boolean) {
    const current = up.find(p => p.id === this.id);
    const age = now - this.since;
    const ranked = up.map(p => {
      let duel = 0;
      for (const q of up) {
        if (q === p || (p.team >= 0 && p.team === q.team)) continue;
        const x = p.x - q.x;
        const z = p.z - q.z;
        const d = Math.hypot(x, p.y - q.y, z);
        if (d >= 22 || 40 - d <= duel || x * Math.sin(p.yaw) + z * Math.cos(p.yaw) <= d * 0.45) continue;
        if (!visible || visible(p, q)) duel = 40 - d;
      }
      const reason = p.carrier
        ? 'Flag run'
        : p.hill
          ? 'On the hill'
          : duel
            ? 'Face-off'
            : p.danger
              ? 'At the ring'
              : 'Player cam';
      const score =
        (p.carrier ? 200 : p.hill ? 65 : 0) + duel + (p.danger ? 12 : 0) + (p.id === hot ? 14 : 0) + (p.id > 0 ? 8 : 0);
      return { p, reason, score };
    });
    const here = ranked.find(r => r.p === current);
    // Give a new carrier priority, but hold the shot through a contested handoff.
    const best = ranked.sort(
      (a, b) => b.score - a.score || (this.last.get(a.p.id) ?? -1) - (this.last.get(b.p.id) ?? -1),
    )[0];
    let next = best;
    if (here && (age < 2 || (age < 5 && !best.p.carrier) || (age < 11 && best.score < here.score + 15))) next = here;
    else if (here && age >= 11) {
      if (best.score <= 8 && up.length > 1) return this.cut(0, now, 'Field view');
      if (best === here && ranked[1]?.score >= here.score - 10) next = ranked[1];
    }
    if (!this.id && age < 4 && !best?.p.carrier) return 0;
    return this.cut(next?.p.id ?? 0, now, next?.reason ?? 'Field view');
  }

  private cut(id: number, now: number, caption: string) {
    if (id !== this.id) {
      this.since = now;
      this.id = id;
      if (id) this.last.set(id, now);
    }
    this.caption = caption;
    return id;
  }
}
