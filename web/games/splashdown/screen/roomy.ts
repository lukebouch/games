/** The most GB of memory every browser that tells will own up to. */
const ENOUGH = 8;
type Told = { deviceMemory?: number; maxTouchPoints: number };
/**
 * Whether there is memory to spare for getting an island ready while the room waits. Chrome tells. Of the others, phones
 * and tablets don't have it, and they are the ones that can be touched.
 */
export const roomy = ({ deviceMemory, maxTouchPoints }: Told = navigator) =>
  deviceMemory === undefined ? !maxTouchPoints : deviceMemory >= ENOUGH;
