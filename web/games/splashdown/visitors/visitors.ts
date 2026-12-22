// Who may come to the island. Where in the list each is says which it is in the view, so add to the end.
import type { Visitor } from './models/parts.ts';
import { circus } from './models/circus.ts';

export const VISITORS: readonly Visitor[] = [circus];
