// What the platform shows around the board: the clock, the banner, the hint and a note by everyone's name.
import type { Seen, SeenPlayer } from './field.ts';
import { SHOUT, type Input, type PlayerView, type Settings } from './rules.ts';
import { scores } from './teams.ts';
import { mmss, plural } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { forDevice, device } from '../../kit/input/device.ts';

const HOLD_TO_LOB = { keys: 'Space', pad: 'A', touch: 'the bomb' };

/** `board` is what the match is drawn on, for a TV to show the finish of again. */
export function makeHud(ctx: Context<Settings, Input>, settings: Settings, board: HTMLCanvasElement) {
  const howToPlay = playHints(settings);
  const solo = settings.teams ? playHints({ ...settings, teams: 0 }) : howToPlay;

  function hint(me: SeenPlayer): string {
    switch (me.life) {
      case 'alive':
        return forDevice(me.team ? howToPlay : solo);
      case 'ghost':
        if (me.cooldown > 0) return `Next lob in ${Math.ceil(me.cooldown)}`;
        return `You are a ghost. Drive around the rim, hold ${forDevice(HOLD_TO_LOB)} to aim, release to lob.`;
      case 'dying':
        if (me.lives) return `You lost a life. ${plural(me.lives, 'life', 'lives')} left.`;
        return settings.lobs ? 'You are out. Coming back as a ghost…' : 'You are out.';
      default:
        return 'You are in the next match.';
    }
  }

  return function show(seen: Seen) {
    const me = seen.players.find(p => p.id === ctx.myId);
    ctx.clock(seen.phase === 'play' ? mmss(seen.left) : '');
    const teams = settings.teams && !seen.solo;
    let score = '';
    if (teams) {
      const { Sun, Moon } = scores(seen.players);
      score = 'Sun ' + Sun.lives + ' · Moon ' + Moon.lives;
      ctx.place(score);
    }
    const notes = new Map(seen.players.map(p => [p.id, note(p, settings.lives)]));
    ctx.broadcast?.({
      phase: seen.phase,
      title: score && seen.phase !== 'over' ? score : headline(seen, settings),
      focus: winnerOf(seen)?.id,
      board,
      rows: seen.players
        .filter(p => p.life !== 'spectator')
        .map(({ id, name, color, life, lives }) => {
          return { id, name, color, stat: notes.get(id)!, out: !lives && life !== 'ghost' };
        }),
    });
    ctx.marks(new Map(seen.players.map(p => [p.id, { out: p.life !== 'alive' && !p.lives, note: notes.get(p.id)! }])));
    const resultShown = seen.phase === 'over' && seen.left === 0; // the platform's result panel takes over
    const team = me?.team ? 'Team ' + me.team : '';
    const countIn = team && seen.phase === 'countdown' ? team + ' · ' : '';
    ctx.banner(resultShown ? '' : countIn + banner(seen, settings));
    ctx.stage.dataset.life = me?.life ?? '';
    const prefix = me?.team && device() === 'touch' ? score.replace(me.team, me.team + ' (you)') : team;
    ctx.hint(!me || resultShown ? '' : (prefix ? prefix + ' · ' : '') + hint(me));
  };
}

const winnerOf = (seen: Seen) => seen.players.find(p => p.id === seen.winner);
/** What a TV has over its list of players. */
function headline(seen: Seen, { bombs }: Settings): string {
  if (seen.phase !== 'over') return bombs ? 'Bomb arena' : 'Ricochet';
  if (seen.winningTeam) return 'Team ' + seen.winningTeam + ' wins';
  const winner = winnerOf(seen);
  if (winner) return `${winner.name} wins`;
  return seen.solo ? 'Practice over' : 'Draw';
}
function banner(seen: Seen, settings: Settings): string {
  switch (seen.phase) {
    case 'countdown':
      return String(Math.max(1, Math.ceil(seen.left)));
    case 'play':
      if (seen.left <= settings.time - SHOUT) return '';
      return settings.boxes ? 'DIG!' : 'GO!';
    case 'over': {
      if (seen.winningTeam) return headline(seen, settings) + '!';
      const winner = winnerOf(seen);
      if (winner) return `${winner.name} wins!`;
      return seen.solo ? 'Boom! Practice over' : 'Draw!';
    }
  }
}

function note(p: PlayerView, livesEach: number): string {
  const parts = [
    p.team,
    p.life === 'ghost' ? 'ghost' : '',
    livesEach > 1 && p.lives ? plural(p.lives, 'life', 'lives') : '',
    p.life !== 'spectator' || p.kills ? plural(p.kills, 'kill') : '', // nothing for those waiting for the next match
  ];
  return parts.filter(Boolean).join(', ');
}

/** How to play with these settings, for each way of playing. */
function playHints({ bombs, turrets, friendly, teams }: Settings) {
  const words = (...parts: (string | false)[]) => parts.filter(Boolean).join(' ');
  const warning = () => {
    if (teams) return friendly ? 'Watch your teammates!' : 'Your team can’t hurt you.';
    if (!bombs) return 'Shots bounce!';
    return friendly ? 'Get out of the marked squares!' : "Your own bombs can't hurt you.";
  };
  return {
    keys: words(
      'WASD or arrows to drive.',
      !!bombs && 'Space drops a bomb.',
      !!turrets && 'Aim with the mouse, click or F fires.',
      warning(),
    ),
    pad: words(
      'Left stick to drive.',
      !!bombs && 'A or LT drops a bomb.',
      !!turrets && 'Aim with the right stick, RT fires.',
      warning(),
    ),
    touch: words(
      'Left thumb drives.',
      !!bombs && 'Tap the bomb to drop it.',
      !!turrets && 'Drag right to aim, let go to fire.',
    ),
  };
}
