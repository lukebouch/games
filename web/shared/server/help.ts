// What an admin can do for someone in a room as they are now: see Help in protocol.ts.
import type { Help } from '../protocol.ts';
import type { Player } from './room.ts';

/** Whether it makes sense for them. In Quick Play (`quick`) nobody has a name of their own, and there is no call. */
export function helpable(p: Pick<Player, 'voice' | 'muted' | 'asking'>, h: Help, quick: boolean): boolean {
  switch (h.do) {
    case 'letin':
      return !!p.asking;
    case 'mute':
      return !!p.voice && !p.muted;
    case 'unmute':
      return !!p.voice && !!p.muted;
    case 'redial':
    case 'trim':
      return !!p.voice;
    case 'rename':
      return !quick;
    default:
      return true;
  }
}

/** What an admin sees of someone to help them by. How a call goes is only of use while they are in that very one. */
export const supportOf = (p: Pick<Player, 'voice' | 'asking' | 'eased' | 'checked' | 'line' | 'trim'>) => ({
  asking: !!p.asking,
  eased: !!p.eased,
  checked: p.checked,
  trim: p.trim ?? 0,
  line: p.voice && p.line?.call === p.voice ? p.line : undefined,
});
