import type { Coverage } from '../../shared/client/broadcast.tsx';
import { HOUSE_NAMES } from './houses/names.ts';
import { money, NOTES, STARS, type Event, type View } from './rules.ts';

type Name = (id: number) => string;

// The match sends a repair charge immediately after the hit that caused it.
// Item prices can arrive later, so don't guess who was responsible for those.
function incident(e: Event, before: Event | undefined, name: Name) {
  if (e.e === 'eject') return name(e.id) + ' left the cab';
  if (e.e === 'flat') return name(e.id) + ' got flattened';
  if (e.e === 'neighbour') return 'The neighbour woke up';
  if (e.e !== 'price') return '';
  const amount = (e.amount > 0 ? '+' : '') + money(e.amount);
  if (before && (before.e === 'break' || before.e === 'crack' || before.e === 'free') &&
      ['window', 'rail', 'frame', 'plaster'].includes(e.label)) {
    const who = before.id ? name(before.id) : 'The crew';
    const what = e.label === 'window' ? 'broke a window' : e.label === 'rail' ? 'took out the banister' :
      e.label === 'frame' ? 'broke a door frame' : before.e === 'crack' ? 'cracked a wall' : 'went through a wall';
    return who + ' ' + what + ' ' + amount;
  }
  if (before?.e === 'pet' && (before.action === 'saved' || before.action === 'lost')) return 'Pet ' + before.action + ' ' + amount;
  return (e.amount > 0 ? 'Packed ' : 'Loss on ') + e.label + ' ' + amount;
}

export function coverage(name: Name) {
  let latest = '';
  return (v: View): Coverage => {
    const { phase, world, invoice } = v;
    if (phase === 'ready') return {
      phase, title: HOUSE_NAMES[v.house],
      rows: world.movers.map(m => ({ id: m.id, color: m.color, name: name(m.id), stat: 'Moving crew' })),
    };
    for (const [i, event] of v.events.entries()) latest = incident(event, v.events[i - 1], name) || latest;
    const stars = invoice?.stars ?? 1 + STARS.filter(at => v.total >= v.worth * at).length;
    const packed = world.items.filter(i => i.aboard).length;
    const truck = phase === 'away' ? (v.driver ? name(v.driver) + ' driving' : 'Jump on!') + ' · ' + Math.ceil(v.left) + 's' :
      v.driver ? name(v.driver) + ' drives in ' + Math.ceil(v.countdown) + 's' : v.keys ? 'Keys ready' : 'Loading';
    const note = world.mods.note;
    return {
      phase, title: money(invoice?.total ?? v.total) + ' · ' + '★'.repeat(stars) + '☆'.repeat(5 - stars),
      rows: [
        { id: 1, color: '#a3ebc3', name: packed + '/' + world.items.length + ' packed', stat: money(v.loaded) + ' of ' + money(v.worth) },
        { id: 2, color: '#ff9585', name: 'House ' + money(-v.damage), stat: (world.pet?.kind ?? 'Pet') + ' ' + v.pet },
        { id: 3, color: '#ffda68', name: invoice ? invoice.record ? 'New record' : 'Job finished' : truck,
          stat: invoice ? '“' + invoice.review + '”' : latest || (note ? NOTES[note].text : HOUSE_NAMES[v.house]) },
      ],
    };
  };
}
