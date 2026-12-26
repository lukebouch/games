// The report as a page, with a map of where everyone went in one match of each kind.
import type { Row } from './analyze.ts';

export type Section = { text: string; chart: string };

const STYLE = [
  'body{background:#112230;color:#f1f6ff;max-width:900px;margin:3em auto;font:16px system-ui}',
  'pre{white-space:pre-wrap;line-height:1.65}',
  'section{border-top:1px solid #567;padding:1em 0}',
  'svg{background:#091622;margin-right:1em;max-width:100%}',
].join('');

export function page(intro: string, sections: Section[]) {
  const body = sections.map(s => `<section>${s.chart}<pre>${escape(s.text)}</pre></section>`).join('');
  return [
    '<!doctype html><meta charset="utf-8"><title>Bonus Room · Balance</title>',
    `<style>${STYLE}</style><h1>Bonus Room · Balance</h1><pre>${escape(intro)}</pre>${body}`,
  ].join('');
}
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** How often each part of the map was stood on, and beside it the way each robot went. */
export function plot({ heat, trails, cell, seed }: Row) {
  const cells = Object.entries(heat).map(([k, n]) => ({ xy: k.split(',').map(Number), n }));
  if (!cells.length) return '';
  const peak = Math.max(...cells.map(c => c.n));
  const [x, y] = [0, 1].map(axis => {
    const at = cells.map(c => c.xy[axis]);
    return { from: Math.min(...at) - 1, size: Math.max(...at) - Math.min(...at) + 3 };
  });
  const box = `${x.from} ${y.from} ${x.size} ${y.size}`;
  const svg = (body: string) => `<svg width="340" height="250" viewBox="${box}">${body}</svg>`;
  const squares = cells.map(({ xy: [x, y], n }) => {
    const opacity = Math.sqrt(n / peak);
    return `<rect x="${x}" y="${y}" width="1" height="1" fill="#ffb142" opacity="${opacity}"/>`;
  });
  const paths = Object.values(trails).map((path, i) => {
    const points = path.map(([x, y]) => `${x / cell},${y / cell}`).join(' ');
    return `<polyline fill="none" stroke="hsl(${i * 137} 80% 70%)" stroke-width=".16" points="${points}"/>`;
  });
  const caption =
    `Seed ${seed} · occupancy (peak ${peak} observations per ${cell} unit cell) ` + 'and first 120 positions per robot';
  return `<p>${caption}</p>${svg(squares.join(''))}${svg(paths.join(''))}`;
}
