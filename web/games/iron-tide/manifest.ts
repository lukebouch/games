// Register the countdown before the 3D scene loads. Audio files are fetched only when cued.
import './recordings.ts';
import type { Manifest } from '../../shared/client/game.ts';
import info from './rules.ts?info';
import art from './art.svg';

export default { info, art, load: async () => (await import('./client.ts')).ironTide } satisfies Manifest;
