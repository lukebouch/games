// Where the songs are. They are only fetched when they are played. How they are made is in music/crumple-zone.
import { songs } from '../../kit/audio/stems.ts';
import { songOf } from './music.ts';

const files = import.meta.glob<string>('./songs/*.mp3', { eager: true, import: 'default', query: '?url' });
/** The match, and the last stretch on top of it, which the client brings in by intensity. */
const LAYERS = [[-1, -1], [0.2, 0.9]];

songs(files, songOf, () => LAYERS, 'smash', 'smashEnd');
