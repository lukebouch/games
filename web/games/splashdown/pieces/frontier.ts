// What only Splashdown's maps have, besides what engine/pieces/frontier.ts has for any.
import { upright } from '../../../engine/pieces/frontier.ts';
import { piece } from './piece.ts';

piece('Furniture', 'ground', 'Piano', {}, k => upright(k));
