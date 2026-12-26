// The live server is installed without devDependencies, so nothing it imports may need one. Everywhere else they are
// there, and it would only show in a deploy.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { promisify } from 'node:util';

test("the server's games load without devDependencies", async () => {
  const { devDependencies } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const code = `
    import { registerHooks } from 'node:module';
    const dev = ${JSON.stringify(Object.keys(devDependencies))};
    registerHooks({ resolve(name, context, next) {
      if (dev.some((d) => name === d || name.startsWith(d + '/'))) throw new Error(name + ' is a devDependency, imported from ' + context.parentURL);
      return next(name, context);
    } });
    await import(${JSON.stringify(new URL('../../games/server.ts', import.meta.url).href)});
    process.exit(0);`;
  await assert.doesNotReject(promisify(execFile)(process.execPath, ['--input-type=module', '-e', code]));
});
