import { BONUS, FRUIT, valueOf, type Bid } from './auction.ts';
import type { Input, Settings, Shopper, View } from './rules.ts';
import strawberry from './strawberry.svg';
import pear from './pear.svg';
import grapes from './grapes.svg';
import vendor from './vendor.svg';
import lanterns from './lanterns.svg';
import rooftops from './rooftops.svg';
import { plural } from '../../kit/format.ts';
import type { Context } from '../../kit/game.ts';
import { mount } from '../../kit/ui/mount.ts';
import { COLORS } from '../../shared/protocol.ts';

const picture = (art: string) => 'data:image/svg+xml,' + encodeURIComponent(art);
const pictures = [strawberry, pear, grapes].map(picture);
const bat = picture(vendor);
const lights = picture(lanterns);
const roofs = picture(rooftops);
type Customer = Shopper & { name: string };
type Display = Pick<View, 'phase' | 'round' | 'stars'> & {
  seconds: number;
  people: Customer[];
  fruit: number;
  price: number;
  sealed: Bid | null;
};
type Actions = { choose: (index: number) => void; change: (delta: number) => void; confirm: () => void };

function Coin({ n }: { n: number }) {
  return (
    <span class="mm-money" aria-label={plural(n, 'coin')}>
      <i aria-hidden="true" />
      {n}
    </span>
  );
}
function Fruit({ id }: { id: number }) {
  return <img draggable={false} src={pictures[id]} alt={FRUIT[id]} />;
}

function Bags({ p }: { p: Customer }) {
  const { sale } = p;
  if (!sale)
    return (
      <span class="mm-stock">
        {p.basket.map((count, i) => (
          <span key={i} data-empty={count === 0 || undefined}>
            <Fruit id={i} />
            {count}
          </span>
        ))}
      </span>
    );
  if (!sale.bid) return <span class="mm-pass">Passed</span>;
  return (
    <span class="mm-offer" data-result={sale.result}>
      <Fruit id={sale.bid.fruit} />
      <Coin n={sale.bid.coins} />
      <b>{sale.result === 'win' ? '+' + sale.gain + ' ★' : sale.result === 'tie' ? 'Tied' : 'Outbid'}</b>
    </span>
  );
}

function notice(me: Customer | undefined, d: Display, last: boolean) {
  if (d.phase === 'ready') return 'Opens in ' + d.seconds + '…';
  if (d.phase === 'sold') {
    const sale = me?.sale;
    if (!sale) return last ? 'Market closed' : 'Bids revealed';
    if (!sale.bid) return 'You passed this time';
    if (sale.result === 'tie') return 'Matching bids cancel';
    if (sale.result === 'low') return 'Someone bid more';
    return sale.gain + ' stars!' + (sale.gain > d.stars[sale.bid.fruit] ? ' Set complete!' : '');
  }
  return d.people.filter(p => p.locked).length + ' of ' + d.people.length + ' bids in';
}

export function stalls(ctx: Context<Settings, Input>, { choose, change, confirm }: Actions) {
  return mount<Display>(
    ctx.stage,
    ctx.signal,
    d => {
      const { phase, round, stars, people, fruit, price, sealed } = d;
      const me = people.find(p => p.id === ctx.myId);
      const sold = phase === 'sold';
      const picking = phase === 'bid' && !!me && !ctx.spectating;
      const placed = sealed && sealed.fruit === fruit && sealed.coins === price;
      const last = round === ctx.settings.rounds;
      return (
        <div class="mm-layout" data-stage={phase}>
          <img class="mm-lights" src={lights} alt="" />
          <img class="mm-roofs" src={roofs} alt="" />
          <section class="mm-shop" aria-label="Fruit stalls">
            <header class="mm-sign">
              <img src={bat} alt="" draggable={false} />
              <div>
                <b>
                  Auction {round} <span>of {ctx.settings.rounds}</span>
                </b>
                <span>{sold ? (last ? 'Final sales' : 'Sold tonight') : 'Moon Market'}</span>
              </div>
              {me && (
                <div class="mm-purse">
                  Purse
                  <Coin n={me.coins} />
                </div>
              )}
            </header>
            <div class="mm-stalls">
              {FRUIT.map((name, i) => {
                const winner = sold ? people.find(p => p.sale?.bid?.fruit === i && p.sale.result === 'win') : undefined;
                const bonus = !!me && !sold && valueOf(stars, me.basket, i) > stars[i];
                const value = stars[i] + (bonus ? BONUS : 0);
                const label = sold ? (winner?.name ?? 'Unsold') : name;
                const content = (
                  <>
                    <span class="mm-awning" aria-hidden="true" />
                    <span class="mm-produce">
                      <Fruit id={i} />
                    </span>
                    <span class="mm-stars">
                      {stars[i]}
                      {bonus && <strong>+{BONUS}</strong>} ★
                    </span>
                    <span class="mm-label" title={label}>
                      {label}
                    </span>
                  </>
                );
                return picking ? (
                  <button
                    key={i}
                    class="mm-stall"
                    aria-label={name + ', ' + plural(value, 'star') + (bonus ? ', completes a set' : '')}
                    aria-pressed={i === fruit}
                    onClick={() => choose(i)}
                  >
                    {content}
                  </button>
                ) : (
                  <div key={i} class="mm-stall" data-won={(winner && winner.id === ctx.myId) || undefined}>
                    {content}
                  </div>
                );
              })}
            </div>
            {picking && me ? (
              <div class="mm-trade">
                <div class="mm-adjust">
                  <button aria-label="Bid one less" disabled={price <= 1} onClick={() => change(-1)}>
                    −
                  </button>
                  <output aria-label="Your offer">
                    <Coin n={price} />
                  </output>
                  <button aria-label="Bid one more" disabled={price >= me.coins} onClick={() => change(1)}>
                    +
                  </button>
                </div>
                <button id="mm-lock" onClick={confirm} aria-disabled={!!placed}>
                  {placed ? 'Bid placed' : sealed ? 'Change bid' : 'Place bid'}
                </button>
              </div>
            ) : (
              <div class="mm-news" role="status">
                {notice(me, d, last)}
              </div>
            )}
            <div class="mm-tip" aria-live="polite">
              {sold
                ? last
                  ? 'Most stars wins'
                  : '+3 coins before the next auction'
                : sealed
                  ? `Your bid · ${FRUIT[sealed.fruit]} for ${plural(sealed.coins, 'coin')}`
                  : 'One of each fruit earns 5 extra stars'}
            </div>
          </section>
          <section class="mm-board" aria-label="Standings">
            <header>
              <b>{sold ? 'Bids revealed' : 'Baskets'}</b>
              <span>{sold ? 'Stars earned' : notice(undefined, d, last)}</span>
            </header>
            <ol>
              {people.map(p => (
                <li key={p.id} data-me={p === me || undefined} data-locked={(!sold && p.locked) || undefined}>
                  <span class="mm-person" style={{ '--player': COLORS[p.color] }}>
                    <i aria-label={!sold && p.locked ? 'Bid placed' : undefined}>{!sold && p.locked ? '✓' : ''}</i>
                    <span title={p.name} aria-current={p === me ? 'true' : undefined}>
                      {p.name}
                    </span>
                  </span>
                  {!sold && <Coin n={p.coins} />}
                  <Bags p={p} />
                  <b class="mm-points" aria-label={plural(p.score, 'star')}>
                    {p.score} ★
                  </b>
                </li>
              ))}
            </ol>
          </section>
        </div>
      );
    },
    { cls: 'mm-stage' },
  );
}
