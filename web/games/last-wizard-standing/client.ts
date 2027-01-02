// The battle itself is a page of its own in a frame (screen.ts), fetched once this game is opened.
import './style.css';
import './music.ts';
import art from './art.svg';
import { fetchAhead, open } from './screen.ts';
import { GAME } from './rules.ts';
import { tutorial } from './tutorial.ts';

export const lastWizardStanding = GAME.client({ art, tutorial, open, prepare: fetchAhead });
