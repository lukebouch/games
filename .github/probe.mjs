import { createRequire } from 'module';
const { chromium } = createRequire(process.argv[2])('@playwright/test');
const url = process.argv[3];
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
for (const slow of [0, 30]) for (const pause of [0, 500]) for (const zero of [false, true]) {
  const r = [];
  for (let k = 0; k < 4; k++) {
    const ctx = await b.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });
    const page = await ctx.newPage(); await page.goto(url + '/?edit'); await page.locator('.pe-tbar').waitFor();
    await page.evaluate(`(() => { const e = window.levelEditor; e.load({ name: 'T', w: 60, d: 60, pieces: [{ piece: 'cottage', x: 0, z: 0 }, { piece: 'hill-zone', x: 20, z: 20 }] }); e.rebuild(); window.log=[]; for (const t of ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel','click','mousedown']) addEventListener(t, ev => log.push(t + ':' + (ev.target.ariaLabel || ev.target.textContent || ev.target.tagName).slice(0, 15)), true); })()`);
    const cdp = await ctx.newCDPSession(page), bx = await page.locator('.pe-main canvas').boundingBox();
    const at = (x, y) => [bx.x + bx.width * x, bx.y + bx.height * y], send = (type, ps) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ps.map(([x, y], id) => ({ x, y, id })) });
    const btn = n => page.getByRole('button', { name: n, exact: true });
    await btn('Box').tap();
    const A = at(.02, .2), B = at(.98, .8);
    await send('touchStart', [A]);
    for (let s = 1; s <= 6; s++) { await send('touchMove', [[A[0] + (B[0] - A[0]) * s / 6, A[1] + (B[1] - A[1]) * s / 6]]); if (slow) await page.waitForTimeout(slow); }
    if (zero) { await page.waitForTimeout(200); await send('touchMove', [B]); }
    await send('touchEnd', []);
    const before = await page.evaluate('levelEditor.sel.join()');
    await page.evaluate('log.length=0'); if (pause) await page.waitForTimeout(pause);
    await btn('Select nothing').tap(); await page.waitForTimeout(100);
    r.push(before + '>' + await page.evaluate('levelEditor.sel.join()') + ' ' + (k ? '' : await page.evaluate('log.join(" ")')));
    await ctx.close();
  }
  console.log({ slow, pause, zero }, r);
}
await b.close();
