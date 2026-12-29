import type { RoomSummary } from '../../monitor.ts';
import type { Help } from '../../protocol.ts';

/** Does something for someone in a room. Whether it was done. */
export async function giveHelp(room: RoomSummary, id: number, help: Help) {
  try {
    const res = await fetch(`/admin/api/rooms/${room.code}/players/${id}/help`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-admin-action': 'help' },
      body: JSON.stringify({ instance: room.instance, help }),
    });
    if (res.status === 401) location.reload();
    return res.ok;
  } catch {
    return false;
  }
}
