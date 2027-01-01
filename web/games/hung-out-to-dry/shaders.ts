// Whether this browser still has to see the game's shaders. Once it has, it keeps them, and there is nothing to gain by
// getting them ready. So a match after that starts the plain way, and so does one where getting them ready went wrong.
import { preference } from '../../kit/input/store.ts';
import { BUILD } from '../../shared/client/build.ts';

const kept = preference('hung-out-to-dry-shaders', '', v => (typeof v === 'string' ? v : undefined));
/** Which browser this is, to the last digit where it says so: any update has it forget the shaders. */
let browser = globalThis.navigator?.userAgent ?? '';
type Hints = { getHighEntropyValues(of: string[]): Promise<unknown> };
void (globalThis.navigator as { userAgentData?: Hints } | undefined)?.userAgentData
  ?.getHighEntropyValues(['fullVersionList', 'platformVersion'])
  .then(
    all => (browser = JSON.stringify(all)),
    () => {},
  );
/** Another build may have other shaders. */
const now = () => `${BUILD} ${browser}`;
let plain = false;

/** Whether they may be new to it. */
export const unseen = () => !plain && kept.get() !== now();
/** It has drawn with all of them. */
export function seen() {
  if (kept.get() !== now()) kept.set(now());
  plain = true;
}
/** Getting them ready went wrong, so nothing on this page tries it again. */
export const giveUp = () => void (plain = true);
