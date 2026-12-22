// Every chapter there is, in the order they are in the book. A folder that adds something living writes a Chapter (page.ts) of its own and puts it here, or adds a page to one of these, and calls `glimpse` where it draws it. That is all there is to it: the book, the counts, the pictures and what is noted all go by this list.
import { LOCALS } from '../folk/pages.ts';
import { ROOTED } from '../forage/pages.ts';
import { STRAYS } from '../pals/pages.ts';
import { AIR } from './air.ts';
import { LAND } from './land.ts';
import { LINE } from './line.ts';
import type { Chapter, Page } from './page.ts';
import { TALES } from './tales.ts';
import { SEA } from './under.ts';

export const CHAPTERS: readonly Chapter[] = [LAND, AIR, SEA, LINE, ROOTED, LOCALS, STRAYS, TALES];
export const ALL: readonly Page[] = CHAPTERS.flatMap(c => c.pages);
