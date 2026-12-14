// Contact sheets of shots: node sheet.ts OUT.png name1 name2 ... (names of files in shots/, without .png)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire('/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/package.json'), { chromium } = need('@playwright/test');
const D = '/tmp/gold-rush-gulch/review-play/shots/', [out, ...names] = process.argv.slice(2), cols = Number(process.env.COLS ?? 3), cw = Math.floor(1920 / cols), ch = Math.round(cw * 9 / 16), rows = Math.ceil(names.length / cols);
const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${cw}px);font:bold 13px sans-serif;color:#fff">${names.map(n => `<div style="position:relative;width:${cw}px;height:${ch}px"><img src="data:image/png;base64,${readFileSync(D + n + '.png').toString('base64')}" style="width:100%;height:100%"><span style="position:absolute;left:4px;top:3px;background:rgba(0,0,0,.7);padding:1px 5px">${n}</span></div>`).join('')}</body>`;
const b = await chromium.launch(), t = await b.newPage({ viewport: { width: cols * cw, height: rows * ch } });
await t.setContent(html); await t.waitForLoadState('load'); await t.screenshot({ path: out }); await b.close(); console.log(out);
