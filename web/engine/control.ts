// What someone holds down and where they look, one 60 Hz tick at a time, and how that is sent.
/** Buttons common to the games, and the mask for all the bits a game can use. */
export const JUMP = 1;
export const CROUCH = 2;
/** Once per press, a call for your side to look where you aim. */
export const PING = 33554432;
/** A place on the full map, in thousandths from its north-west corner. */
export const MAP_UNITS = 1000;
export type MapMark = { a: 'mark'; x: number; z: number };
export const BUTTONS = 1073741823;
/** What a player does in one 60 Hz tick. Both sides must run physics on a `tidy` one, so they agree exactly. */
export type Control = {
  /**
   * Held buttons: JUMP | CROUCH | FIRE | RELOAD | ITEM | USE | ZOOM | LIGHT | BRIGHT | GUN_LIGHT | GUN_BRIGHT | DROP |
   * GADGET | TOSS | PING.
   */
  b: number;
  /** -1 to 1: right of, and ahead of, where they look. */
  side: number;
  fwd: number;
  yaw: number;
  pitch: number;
};
export const IDLE: Control = { b: 0, side: 0, fwd: 0, yaw: 0, pitch: 0 };
export const MAX_PITCH = 1.55;
/** Rounds and limits a control. The browser does this before predicting with it. */
export function tidy(k: Control): Control {
  const r = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 100) / 100;
  const a = (n: number) => Math.round(n * 1e4) / 1e4;
  return {
    b: k.b & BUTTONS,
    side: r(k.side),
    fwd: r(k.fwd),
    yaw: a(Math.atan2(Math.sin(k.yaw), Math.cos(k.yaw))),
    pitch: a(Math.max(-MAX_PITCH, Math.min(MAX_PITCH, k.pitch))),
  };
}
/** [seq, buttons, side * 100, fwd * 100, yaw * 1e4, pitch * 1e4], all whole numbers. */
export type Packed = [seq: number, b: number, side: number, fwd: number, yaw: number, pitch: number];
export const MAX_BATCH = 12;
/** `k` must be tidy. */
export const pack = (seq: number, k: Control): Packed => [
  seq,
  k.b,
  Math.round(k.side * 100),
  Math.round(k.fwd * 100),
  Math.round(k.yaw * 1e4),
  Math.round(k.pitch * 1e4),
];
/** Reads one untrusted packed control, or null if it is nonsense. Gives back exactly what was packed. */
export function unpack(p: unknown): { seq: number; k: Control } | null {
  if (!Array.isArray(p) || p.length !== 6 || !p.every(n => Number.isSafeInteger(n)) || p[0] < 1) return null;
  const [seq, b, side, fwd, yaw, pitch] = p as Packed;
  if (
    b < 0 ||
    b > BUTTONS ||
    Math.abs(side) > 100 ||
    Math.abs(fwd) > 100 ||
    Math.abs(yaw) > 31416 ||
    Math.abs(pitch) > MAX_PITCH * 1e4
  )
    return null;
  return { seq, k: { b, side: side / 100, fwd: fwd / 100, yaw: yaw / 1e4, pitch: pitch / 1e4 } };
}

export type Vec = [x: number, y: number, z: number];
/** Rounds for sending. Own state in `Own.me` is never rounded. */
export const mm = (n: number) => Math.round(n * 1000) / 1000;
