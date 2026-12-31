// The menu over the game, and the buttons in the corner while there is none.
import { Cover as Over } from '../../../engine/screen/cover.ts';
import { cornerButton, gearButton } from '../../../engine/screen/stage.ts';
import { device } from '../../../kit/input/device.ts';
import { isRobot } from '../../../kit/robots.ts';
import { show } from '../../../kit/ui/dom.ts';
import { matchStatus, pauseMenu, type Menu } from './menu.ts';
import type { Play } from './play.ts';

type Corner = Readonly<Record<'gear' | 'viewer' | 'chart', HTMLElement>>;

export class Cover extends Over<Menu> {
  declare protected readonly play: Play;
  private readonly corner: Corner;
  constructor(play: Play, corner: Corner) {
    const { ctx } = play;
    super(
      play,
      'sd-menu',
      pauseMenu({
        quick: ctx.quick,
        play: () => this.resume(),
        ease: () => play.struggle.ease(),
        keep: () => play.struggle.keep(),
        options: () => ctx.openOptions(),
      }),
    );
    this.corner = corner;
  }
  update() {
    const { input, struggle, playing } = this.play;
    const on = this.idle && !struggle.asking;
    const opened = on && this.menu.root.hidden;
    this.menu.show(on ? this.now() : null);
    if (opened) {
      input.stand();
      this.focus();
    }
    for (const b of Object.values(this.corner)) show(b, !on && playing);
    this.labelChart(input.prefs.map);
    this.tell(on);
  }
  private now(): Menu {
    const { match, input, struggle } = this.play;
    const all = match.latest?.players ?? [];
    const robots = all.filter(p => isRobot(p.id)).length;
    return {
      slow: struggle.offer,
      status: matchStatus(match.latest, match.own),
      watching: !!match.own.out,
      teams: !!match.latest?.teams,
      device: device(),
      waiting: input.waiting,
      people: all.length - robots,
      robots,
    };
  }
  /** `up` is that the map is. */
  private labelChart(up: boolean) {
    const { chart } = this.corner;
    chart.classList.toggle('on', up);
    const words = up ? 'Close' : 'Map';
    if (chart.textContent === words) return;
    chart.textContent = words;
    chart.ariaLabel = up ? 'Close the map' : 'Open the map';
  }
}
/** What is in the corner while they play. */
export const cornerButtons = (play: Play): Corner => ({
  gear: gearButton('sd-gear', () => play.input.openMenu()),
  viewer: cornerButton('sd-gear sd-view', () => play.input.turnView(), 'View', 'Change how you see yourself'),
  chart: cornerButton('sd-gear sd-view sd-chart', () => play.input.turnMap(), 'Map', 'Open the map'),
});
