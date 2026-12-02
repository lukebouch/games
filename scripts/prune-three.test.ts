import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { KEEP, misuses, prune, pruneInstalled } from './prune-three.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const pruned = await pruneInstalled();
const three = await import(pathToFileURL(pruned.file).href);

test('nothing in the games uses what is cut from three', () => {
  const found: string[] = [];
  let users = 0;
  for (const dir of ['shared', 'kit', 'games', 'e2e', 'scripts']) for (const f of readdirSync(join(root, dir), { recursive: true }) as string[]) {
    if (!/\.[jt]sx?$/.test(f) || f.includes('node_modules') || f.startsWith('prune-three')) continue;
    const source = readFileSync(join(root, dir, f), 'utf8');
    if (/from ['"]three['"]/.test(source)) users++;
    for (const m of misuses(source, pruned.kept)) found.push(`${dir}/${f}: ${m}`);
  }
  assert.deepEqual(found, []);
  assert.ok(users >= 9, `only ${users} files seen using three`);
});

test('what would need something cut is caught', () => {
  const said = (s: string) => misuses(s, pruned.kept).join('\n');
  assert.match(said(`import { Mesh, MeshPhongMaterial } from 'three';`), /^MeshPhongMaterial from three .* KEEP/);
  assert.match(said(`import {\n  Mesh,\n  PMREMGenerator as P,\n} from 'three';`), /^PMREMGenerator from three/);
  assert.match(said(`import * as THREE from 'three';`), /named things/);
  assert.match(said(`import { OrbitControls } from 'three/addons/controls/OrbitControls.js';`), /named things/);
  assert.match(said(`s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\n#include <lights_phong_pars_fragment>');`), /lights_phong_pars_fragment/);
  assert.match(said('scene.environment = tex;'), /PMREMGenerator/);
  assert.match(said('gl.xr.enabled = true;'), /WebXR/);
  assert.equal(said(`import { Mesh, type Material } from 'three';\nimport type { Fog } from 'three';\n// import this from three, or everyone would download it.\ns.vertexShader.replace('#include <begin_vertex>', '');`), '');
});

test('three, pruned, still loads and has only what was kept', async () => {
  // Next to the real three.core.js, as the build has it.
  const dir = mkdtempSync(join(tmpdir(), 'three-')), at = join(dir, 'three.module.js');
  writeFileSync(at, pruned.code.replaceAll("from './three.core.js'", `from ${JSON.stringify(pathToFileURL(pruned.file.replace(/three\.module\.js$/, 'three.core.js')).href)}`));
  const cut = await import(pathToFileURL(at).href);
  assert.deepEqual(Object.keys(cut.ShaderLib).sort(), [...KEEP].sort());
  assert.deepEqual(Object.keys(cut.ShaderChunk), Object.keys(three.ShaderChunk).filter(n => pruned.kept.has(n)));
  for (const k of KEEP) assert.deepEqual([cut.ShaderLib[k].vertexShader, cut.ShaderLib[k].fragmentShader], [three.ShaderLib[k].vertexShader, three.ShaderLib[k].fragmentShader]);
  for (const n of pruned.kept) assert.equal(cut.ShaderChunk[n], three.ShaderChunk[n]);
  assert.throws(() => new cut.PMREMGenerator(), /PMREMGenerator .* cut from three/);
  assert.deepEqual(Object.keys(cut).sort(), Object.keys(three).sort());
});

test('a three that is not as expected stops the build', () => {
  const code = readFileSync(pruned.file, 'utf8'), { ShaderChunk, ShaderLib } = three;
  assert.throws(() => prune(code, ShaderChunk, { ...ShaderLib, fancy: ShaderLib.basic }), /ShaderLib is/);
  assert.throws(() => prune(code.replace('const MIN_SIZE = 256;', 'const MIN_SIZE2 = 256;'), ShaderChunk, ShaderLib), /no MIN_SIZE/);
  assert.throws(() => prune(code.replace('function WebGLEnvironments(', 'const LOD_MIN2 = LOD_MIN;\nfunction WebGLEnvironments('), ShaderChunk, ShaderLib), /LOD_MIN/);
  assert.throws(() => prune(code.replace('xr.isPresenting ) {', 'xr.isPresenting && xr.getFoveation() ) {'), ShaderChunk, ShaderLib), /renderer\.xr's/);
  assert.throws(() => prune(code, { ...ShaderChunk, meshbasic_frag: ShaderChunk.meshbasic_frag + '\n#include <lights_phong_pars_fragment>' }, ShaderLib), /not written as its two chunks/);
  assert.throws(() => prune(code.replace("ShaderChunk[ 'colorspace_pars_fragment' ]", "ShaderChunk[ 'colorspace_pars_fragment' ] + ShaderChunk.meshtoon_frag"), ShaderChunk, ShaderLib), /108 chunks would stay and 33 go/);
  assert.throws(() => prune(code.replace('const shader = ShaderLib[ shaderID ];', 'const shader = ShaderLib[ shaderID ] ;'), ShaderChunk, ShaderLib), /exactly one/);
});
