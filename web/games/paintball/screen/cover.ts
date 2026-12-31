// The menu over the game, and the buttons in the corner while there is none.
import { Cover as Over } from '../../../engine/screen/cover.ts';
import { cornerButton, gearButton, relabel } from '../../../engine/screen/stage.ts';
import type { Tune } from '../../../shared/protocol.ts';
import { device } from '../../../kit/input/device.ts';
import { isRobot } from '../../../kit/robots.ts';
import { show } from '../../../kit/ui/dom.ts';
import { colorOf } from '../look.ts';
import { matchStatus, pauseMenu, type Menu } from '../menu.ts';
import type { PlayerView } from '../protocol.ts';
import { MODE_NAMES, SOLO } from '../rules.ts';
import type { Play } from './play.ts';

type Corner = Readonly<Record<'gear' | 'viewer' | 'chart', HTMLElement>>;

export class Cover extends Over<Menu> {
  declare protected readonly play: Play;
  private readonly corner: Corner;
  /** The render switches this admin has set for each player this match. */
  private readonly tunes = new Map<number, Tune>();
  constructor(play: Play, corner: Corner) {
    const { ctx } = play;
    super(
      play,
      'pb-menu',
      pauseMenu({
        quick: ctx.quick,
        night: play.night,
        exploring: play.exploring,
        drops: play.drops,
        brush: play.settings.melee === 1,
        play: () => this.resume(),
        ease: () => play.struggle.ease(),
        keep: () => play.struggle.keep(),
        choose: g => play.cards.choose(g),
        options: () => ctx.openOptions(),
        rank: (id, n) => ctx.send({ a: 'rank', id, n }),
        tune: (id, o) => this.tune(id, o),
      }),
    );
    this.corner = corner;
  }
  protected get idle() {
    return super.idle && !this.play.input.picking;
  }
  private tune(id: number, o: Tune) {
    this.tunes.set(id, o);
    this.play.ctx.tune?.(id, o);
    this.update();
  }
  /** Dresses the menu for looking out over the map, or no longer. */
  arriving(on: boolean) {
    this.menu.root.classList.toggle('pb-arrival', on);
  }

  update() {
    const { input, struggle, visit, cards, playing } = this.play;
    const { root } = this.menu;
    const on = this.idle && !struggle.asking;
    const opened = on && root.hidden;
    const visited = !!visit.shot;
    const inMenu = on && root.contains(document.activeElement);
    visit.update(on);
    if (on) cards.shown();
    this.menu.show(on ? this.now() : null);
    if (opened) input.stand();
    // The page that they were on went with what they were looking at.
    if (opened || (visited && !visit.shot && inMenu)) this.focus();
    const { gear, viewer, chart } = this.corner;
    const map = input.prefs.map;
    show(gear, !on && playing);
    show(viewer, !on && playing);
    show(chart, !on && playing);
    chart.classList.toggle('on', map);
    relabel(chart, map ? 'Close' : 'Map', map ? 'Close the map' : 'Open the map');
    this.tell(on);
  }
  private now(): Menu {
    const { match, input, struggle, visit, cards, settings } = this.play;
    const all = match.latest?.players ?? [];
    const robots = all.filter(p => isRobot(p.id)).length;
    const { mine } = match;
    const { shot } = visit;
    return {
      slow: shot ? null : struggle.offer,
      fresh: cards.fresh,
      status: matchStatus(match.latest, match.own),
      watching: !!match.own.out,
      arrival: shot ? { name: match.world.name, mode: MODE_NAMES[settings.mode], light: shot.light } : null,
      device: device(),
      waiting: input.waiting,
      people: all.length - robots,
      robots,
      pick: cards.pickable ? input.gun : null,
      c: colorOf(mine),
      team: mine?.team ?? SOLO,
      ...this.forAdmin(all),
    };
  }
  private forAdmin(all: PlayerView[]): Pick<Menu, 'ranks' | 'tunes'> {
    const { ctx, hud } = this.play;
    const named = (p: PlayerView) => ({ id: p.id, name: hud.name(p.id), c: colorOf(p) });
    const people = () => all.filter(p => !isRobot(p.id));
    return {
      ranks: ctx.admin ? all.map(p => ({ ...named(p), n: p.rank ?? 1 })) : null,
      tunes: ctx.tune ? people().map(p => ({ ...named(p), o: this.tunes.get(p.id) ?? {} })) : null,
    };
  }
}
/** What is in the corner while they play. */
export const cornerButtons = (play: Play) => ({
  gear: gearButton('pb-gear', () => play.input.openMenu()),
  viewer: cornerButton('pb-gear pb-view', () => play.input.turnView(), 'View', 'Change how you see yourself'),
  chart: cornerButton('pb-gear pb-view pb-chart', () => play.input.turnMap(), 'Map', 'Open the map'),
});
