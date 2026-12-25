// Who sees what, and who has their hands free, on the server.
import { sees } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { jumper, type Host, type Spot } from '../parts.ts';

/** As far as anybody would notice one coming or going, and how near one behind them has to be for that, in metres. */
const NOTICED = 66;
const BACKS = 11;
/** Right beside them, they know of it whichever way they look. */
const BESIDE = 4;

const EYE = 1.65;
const EYE_LOW = 1.1;
export const eyeOf = ({ body }: Player) => body.y + (body.crouch ? EYE_LOW : EYE);

/**
 * Whether anybody still in would see it there, which nobody does well behind their own back. Robots don't mind where a
 * dog comes from.
 */
export const seen = (h: Host, x: number, y: number, z: number): boolean =>
  h.players.some(p => {
    if (!p.alive || isRobot(p.id)) return false;
    const { body, yaw } = p;
    const dx = x - body.x;
    const dz = z - body.z;
    const d = Math.hypot(dx, dz);
    if (d < BESIDE) return true;
    if (d >= NOTICED) return false;
    const ahead = -(Math.sin(yaw) * dx + Math.cos(yaw) * dz) > d * 0.15;
    return (d < BACKS || ahead) && sees(h.world, body.x, eyeOf(p), body.z, x, y + 0.45, z);
  });
export const spotted = (h: Host, { x, y, z }: Spot): boolean => seen(h, x, y, z);

/** On their own feet, and in nothing that carries them. */
export function free(p: Player): boolean {
  if (!p.alive) return false;
  const { aboard, air, drive, seat, rail, ride, mount, glide, tumble, snow, whirl, perch } = jumper(p);
  const carried = aboard || air || drive || seat || rail || ride || mount || glide || tumble || snow || whirl || perch;
  return !carried;
}
/** Whether `o` is somebody for `p` to beware of. */
export const isFoe = (h: Host, p: Player, o: Player): boolean =>
  o.id !== p.id && o.alive && !(h.teams && o.team === p.team);
