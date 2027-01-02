// Named game settings on this device. The room only ever sees the ordinary choices.
import { preference } from '../../kit/input/store.ts';
import { applies, cleanSettings, defaultsOf, type GameInfo, type Settings } from '../protocol.ts';

export type Preset = { name: string; settings: Settings };
type Options = GameInfo['settings'];

export const tidy = (s: string) =>
  s
    .replace(/[\p{C}]/gu, '')
    .trim()
    .slice(0, 32);

/** New settings start at the default. Ignore a preset if one of its choices no longer exists or no longer fits. */
export function readPresets(all: Options, stored: unknown): Preset[] {
  const kept: Preset[] = [];
  if (!Array.isArray(stored)) return kept;
  for (const p of stored) {
    if (typeof p?.name !== 'string' || !p.settings || typeof p.settings !== 'object' || Array.isArray(p.settings))
      continue;
    const name = tidy(p.name);
    if (!name || kept.some(v => v.name === name)) continue;
    const valid = cleanSettings(all, p.settings);
    if (
      !Object.keys(valid).length ||
      Object.keys(all).some(k => Object.hasOwn(p.settings, k) && !Object.hasOwn(valid, k))
    )
      continue;
    kept.push({ name, settings: { ...defaultsOf(all), ...valid } });
  }
  return kept;
}

function memory({ id, settings }: GameInfo) {
  return preference<Preset[]>('presets:' + id, [], raw => readPresets(settings, raw));
}
const local = new Map<string, ReturnType<typeof memory>>();
/** Use the same in-memory fallback when storage is unavailable and the host opens another room. */
export function presets(info: GameInfo) {
  if (!local.has(info.id)) local.set(info.id, memory(info));
  return local.get(info.id)!;
}

export function proposedName(game: string, list: Preset[]) {
  let n = 1;
  while (list.some(p => p.name === game + ' ' + n)) n++;
  return game + ' ' + n;
}

/** Give each mode and map by name. For everything else, show what differs from the defaults. */
export function summarize(all: Options, settings: Settings, featured: (string | undefined)[] = []) {
  return (
    Object.entries(all)
      .filter(([k, s]) => applies(all, settings, k) && (featured.includes(k) || settings[k] !== s.value))
      .map(([k, s]) => {
        const value = s.options.find(o => o[0] === settings[k])![1];
        return featured.includes(k) ? value : s.label + ' ' + value;
      })
      .join(' · ') || 'Default settings'
  );
}

/** Modes decide which maps can be picked. Send those choices first, even if a map is listed above the mode. */
export function steps(all: Options, to: Settings) {
  return Object.entries(to).sort(([a], [b]) => Number(!!all[a].optionWhen) - Number(!!all[b].optionWhen));
}
