// The room remembers its settings for each game. A guest is ready for just the setup they saw.
import {
  allowed,
  changeSetting,
  cleanSettings,
  defaultsOf,
  type GameInfo,
  type Phase,
  type Settings,
} from '../protocol.ts';
import type { ServerGame } from './match.ts';
import type { Player, SavedRoom } from './player.ts';

export class Setup {
  readonly saved = new Map<string, Settings>();
  private revision = 0;
  private ready = new Set<number>();

  restore(saved: SavedRoom, games: ServerGame[]) {
    for (const { info } of games) {
      const picks = saved.settings?.[info.id];
      if (picks || saved.game === info.id) this.remember(info, picks);
    }
  }
  private remember({ id, settings }: GameInfo, picks: unknown) {
    this.saved.set(id, { ...defaultsOf(settings), ...cleanSettings(settings, picks) });
  }
  pick(game: ServerGame | null, picks: unknown) {
    if (game && !this.saved.has(game.info.id)) this.remember(game.info, picks);
    this.clear();
  }
  change({ id, settings }: GameInfo, phase: Phase, key: unknown, value: unknown) {
    if (!allowed(settings, key, value) || (phase !== 'setup' && !settings[key].live)) return false;
    if (!changeSetting(settings, this.saved.get(id)!, key, value as number)) return false;
    this.clear();
    return true;
  }
  reset({ id, settings }: GameInfo) {
    const now = this.saved.get(id)!;
    if (Object.entries(settings).every(([k, s]) => now[k] === s.value)) return;
    Object.assign(now, defaultsOf(settings));
    this.clear();
  }
  clear() {
    this.revision++;
    this.ready.clear();
  }
  leave(id: number) {
    this.ready.delete(id);
  }
  answer(p: Player, revision: number, on: boolean) {
    if (!p.connected || revision !== this.revision || this.ready.has(p.id) === on) return false;
    if (on) this.ready.add(p.id);
    else this.ready.delete(p.id);
    return true;
  }
  view(host: number) {
    return { revision: this.revision, ids: [...this.ready].filter(id => id !== host) };
  }
}
