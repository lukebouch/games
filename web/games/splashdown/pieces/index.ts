// The complete catalogue, used by the server, scripts and tests. In play, island-file.ts brings in just the
// additions needed for the map that was chosen.
import './standard.ts';
import './cinder.ts';
import './parrot.ts';
import { PIECES as all } from './piece.ts';

export const PIECES = all.all;
export const pieceOf = (id: string) => all.of(id);
export { all as catalogue };
