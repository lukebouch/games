// Turning someone up or down for everyone in the voice call, which only an admin can: from the admin page, or from the
// settings of the game they are playing.
import { TRIM } from '../protocol.ts';
import { gainOfDb } from './speech.ts';

/** `dB` more, as a slider beside a person's name would have it (gainOf in volume.ts). */
export const percentOf = (dB: number) => `${Math.round(100 * Math.sqrt(gainOfDb(dB)))}%`;

export function Trim({ name, db, set }: { name: string; db: number; set: (db: number) => void }) {
  const step = (by: number, sign: string, how: string) => {
    const to = db + by;
    return (
      <button
        type="button"
        aria-label={`Turn ${name} ${how} for everyone`}
        disabled={to < TRIM.min || to > TRIM.max}
        onClick={() => set(to)}
      >
        {sign}
      </button>
    );
  };
  return (
    <span class="trim" role="group" aria-label={`${name} for everyone`}>
      {step(-TRIM.step, '−', 'down')}
      <output>{percentOf(db)}</output>
      {step(TRIM.step, '+', 'up')}
    </span>
  );
}
