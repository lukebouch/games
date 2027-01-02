import { fitWorld, scaled } from '../../kit/canvas/view.ts';
import { H, W } from './course.ts';

/** The sign and power meter fit beside the green on a short landscape
 * screen. Everywhere else they sit above and below it. */
export function fitCourse(stage: { w: number; h: number; dpr: number }, covered: Parameters<typeof scaled>[0]) {
  const px = scaled(covered, stage.dpr);
  const space = (stage.h - px.top - px.bottom) / stage.dpr;
  const width = (stage.w - px.left - px.right) / stage.dpr;
  const wide = width >= 440 && width > space * 2.15;
  if (wide) {
    const sides = Math.min(158, width * 0.18) * stage.dpr;
    px.left += sides;
    px.right += sides;
  } else {
    const pad = (space < 350 ? 30 : 48) * stage.dpr;
    px.top += pad;
    px.bottom += pad;
  }
  return { wide, camera: fitWorld(stage, { x: 0, y: 0, w: W, h: H }, { px, turn: 1.02 }) };
}
