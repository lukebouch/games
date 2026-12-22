// The jetpack and the grappling hook, a tick at a time. The server and browsers both run it.
import type { Way } from '../jumper.ts';

/** Where the hook has caught, or how far it has flown while it hasn't. */
export type Line = { x: number; y: number; z: number };

/** Flying on a jetpack or drawn along by a hook. It may also only add to how they move and leave the rest to their feet, and then it is null. */
export const gadgets: Way = () => null;
