// Takes out of three what no game can ever run, so that the games that draw with it download less (vite.config.ts uses it, for the build and for dev alike).
// What goes: the shaders of the materials no game uses, WebXR and PMREMGenerator. The renderer refers to all three, so the bundler can't tell they are never run.
// Every cut is checked against three's source as it is, and the build stops with the reason if anything is not exactly as expected (a new three, say).
// A game that starts to use what was cut stops the build too (`misuses`), and scripts/prune-three.test.ts checks every file.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import type { Plugin } from 'vite';

/**
 * The built-in shaders that stay, named as in three's ShaderLib. A material draws with the one its type is mapped to in WebGLPrograms (`shaderIDs`).
 * The games draw with MeshLambertMaterial, MeshBasicMaterial and LineBasicMaterial (both 'basic'), PointsMaterial and SpriteMaterial, and shaders of their own.
 * The renderer itself draws shadows with depth (sun and spot lights) and distance (point lights), and a picture or a cube as scene.background with background and backgroundCube.
 */
export const KEEP = ['basic', 'lambert', 'points', 'sprite', 'depth', 'distance', 'background', 'backgroundCube'];
/** What goes, so that a three with a ShaderLib entry nobody has decided about stops the build. cube and equirect are only for shaders of one's own: the renderer never draws with them. */
export const DROP = ['phong', 'standard', 'physical', 'toon', 'matcap', 'dashed', 'normal', 'cube', 'equirect', 'shadow'];
const REVISION = '187';
/** How many ShaderChunk pieces stay and go, as three r187 has them. */
const CHUNKS = { kept: 104, dropped: 37 };
/** Each top-level name in the cut, in order, so that nothing three later puts among them goes with them. The renderer's own uses are checked separately. */
const PMREM = ['MIN_SIZE', 'LOD_MIN', 'BLUR_SAMPLES', 'GGX_SAMPLES', 'INTEGRATION_SIZE', 'INTEGRATION_LEVELS', '_origin', '_clearColor', 'PMREMGenerator',
  '_createRenderTarget', '_getMaterial', '_getGGXMaterial', '_getIntegrationMaterial', '_getBlurMaterial', '_getEquirectMaterial', '_getCubemapMaterial'];
const XR = ['_occlusion_vertex', '_occlusion_fragment', 'WebXRDepthSensing', 'WebXRManager'];
/** Everything the renderer asks of `renderer.xr`. On a page that is not in XR, `enabled` or `isPresenting` is false, and the rest is never reached. */
const XR_USES = ['addEventListener', 'cameraAutoUpdate', 'dispose', 'enabled', 'getCamera', 'getDepthSensingMesh', 'getEnvironmentBlendMode', 'hasDepthSensing', 'isPresenting', 'removeEventListener', 'setAnimationLoop', 'updateCamera'];

const WHY = ' was cut from three for this build (scripts/prune-three.ts)';
/** Behaves as WebXRManager does while no XR session has started, which is always here. Real XR can't start: setSession is how it would. */
const XR_STANDIN = `class WebXRManager extends EventDispatcher {
	constructor() { super(); this.cameraAutoUpdate = true; this.enabled = false; this.isPresenting = false; }
	getEnvironmentBlendMode() {}
	setAnimationLoop() {}
	dispose() {}
	async setSession() { throw new Error( 'WebXR${WHY}' ); }
}
`;
/** The renderer makes one only for an environment map or a blurred background. */
const PMREM_STANDIN = `class PMREMGenerator { constructor() { throw new Error( 'PMREMGenerator (environment maps, blurred backgrounds)${WHY}' ); } }\n`;

type Lib = Record<string, { vertexShader: string; fragmentShader: string }>;
export type Pruned = { code: string; kept: Set<string>; dropped: string[] };

const fail = (why: string): never => { throw new Error(`prune-three: ${why}. three's source is not what scripts/prune-three.ts expects; read the new three and update it.`); };
/** The one place `find` is in `code`. */
function once(code: string, find: string) {
  const at = code.indexOf(find);
  if (at < 0 || code.indexOf(find, at + 1) >= 0) fail(`expected exactly one ${JSON.stringify(find.slice(0, 80))}`);
  return at;
}
function swap(code: string, find: string, put: string) { const at = once(code, find); return code.slice(0, at) + put + code.slice(at + find.length); }
const words = (code: string, name: string) => code.match(new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g'))?.length ?? 0;
const decl = /^(?:const|let|var|class|function) ([\w$]+)/;

/** Takes out the top-level declarations `names`, which must stand together in that order, and puts `put` where they were. */
function cut(code: string, names: string[], put: string) {
  const lines = code.split('\n'), first = lines.findIndex(l => decl.exec(l)?.[1] === names[0]);
  if (first < 0) fail(`no ${names[0]}`);
  const found: string[] = [];
  let end = first;
  for (; end < lines.length; end++) {
    const name = decl.exec(lines[end])?.[1];
    if (name && !names.includes(name)) break;
    if (name) found.push(name);
    if (/^(export|import)\b|^[\w$]+(\.[\w$]+)+ *=/.test(lines[end])) fail(`unexpected ${JSON.stringify(lines[end])} among ${names[0]}…`);
  }
  if (found.join() !== names.join()) fail(`expected ${names.join(', ')} together, found ${found.join(', ')}`);
  const out = [...lines.slice(0, first), put, ...lines.slice(end)].join('\n');
  // What stays must not need what went (the stand-in's own name is declared again by it).
  for (const n of names) if (words(out, n) > words(put, n) && !put.includes(`class ${n} `)) fail(`${n} is still used after the cut`);
  return out;
}

/** Follows `#include <…>` through the chunks: a superset of what three's WebGLProgram resolves, as it also follows those inside an #ifdef. */
function closure(roots: Iterable<string>, chunks: Record<string, string>) {
  const kept = new Set<string>(), walk = (n: string) => {
    if (kept.has(n)) return;
    if (chunks[n] === undefined) fail(`ShaderChunk has no ${n}`);
    kept.add(n);
    for (const [, m] of chunks[n].matchAll(/#include +<([\w./]+)>/g)) walk(m);
  };
  for (const r of roots) walk(r);
  return kept;
}

/** three.module.js without what no game can run. `chunks` and `lib` are its own ShaderChunk and ShaderLib, as it exports them. */
export function prune(code: string, chunks: Record<string, string>, lib: Lib): Pruned {
  if (Object.keys(lib).sort().join() !== [...KEEP, ...DROP].sort().join()) fail(`ShaderLib is ${Object.keys(lib).sort().join(', ')}`);

  code = cut(code, PMREM, PMREM_STANDIN);
  code = cut(code, XR, XR_STANDIN);
  const uses = [...new Set([...code.matchAll(/(?<![\w$])xr\.([\w$]+)/g)].map(m => m[1]))].sort();
  if (uses.join() !== XR_USES.join()) fail(`the renderer uses renderer.xr's ${uses.join(', ')}`);

  // ShaderLib: each entry is `\tname: {` … `\t},` within the object, and physical is added after it.
  const physical = once(code, '\nShaderLib.physical = {');
  code = code.slice(0, physical) + code.slice(code.indexOf('\n};\n', physical) + 3);
  const libAt = once(code, '\nconst ShaderLib = {\n'), libEnd = code.indexOf('\n};\n', libAt) + 3;
  let body = code.slice(libAt, libEnd);
  const entries = [...body.matchAll(/\n\t(\w+): \{\n[\s\S]*?\n\t\},?\n/g)];
  if (entries.map(m => m[1]).join() !== Object.keys(lib).filter(k => k !== 'physical').join()) fail(`ShaderLib is written as ${entries.map(m => m[1]).join(', ')}`);
  for (const [entry, k] of entries) {
    if (DROP.includes(k)) { body = body.replace(entry, '\n'); continue; }
    // A kept entry names its two chunks, which is how they stay.
    const v = /vertexShader: ShaderChunk\.(\w+),/.exec(entry)?.[1], f = /fragmentShader: ShaderChunk\.(\w+)\n/.exec(entry)?.[1];
    if (!v || !f || chunks[v] !== lib[k].vertexShader || chunks[f] !== lib[k].fragmentShader) fail(`ShaderLib.${k} is not written as its two chunks`);
  }
  code = code.slice(0, libAt) + body + code.slice(libEnd);

  // ShaderChunk: `\tname: variable,` per line, after the strings they name.
  const chunkHead = '\nconst ShaderChunk = {\n', chunkAt = once(code, chunkHead), chunkEnd = code.indexOf('\n};\n', chunkAt) + 3;
  const rows = code.slice(chunkAt + chunkHead.length, chunkEnd - 3).split('\n').filter(Boolean).map(l => /^\t(\w+): ([\w$]+),?$/.exec(l) ?? fail(`ShaderChunk has the line ${JSON.stringify(l)}`));
  if (rows.map(r => r[1]).join() !== Object.keys(chunks).join()) fail('ShaderChunk is not written as it exports');
  // The strings before it, each on its own line, are the chunks themselves: everything else is the renderer, and what it names stays.
  const from = code.lastIndexOf('\n}\n', chunkAt) + 3;
  for (const l of code.slice(from, chunkAt).split('\n')) if (l && !/^(var|const) [\w$]+ = "(?:[^"\\]|\\.)*";$/.test(l)) fail(`unexpected ${JSON.stringify(l.slice(0, 80))} among the chunks`);
  const rest = code.slice(0, from) + code.slice(chunkEnd);
  const roots = [...rest.matchAll(/ShaderChunk(?:\.(\w+)|\[ *'(\w+)' *\])|#include +<([\w./]+)>/g)].map(m => m[1] ?? m[2] ?? m[3]);
  const kept = closure(roots, chunks), dropped = Object.keys(chunks).filter(n => !kept.has(n));
  if (kept.size !== CHUNKS.kept || dropped.length !== CHUNKS.dropped) fail(`${kept.size} chunks would stay and ${dropped.length} go, not ${CHUNKS.kept} and ${CHUNKS.dropped}`);
  code = code.slice(0, chunkAt + chunkHead.length) + rows.filter(r => kept.has(r[1])).map(r => r[0]).join('\n') + code.slice(chunkEnd - 3);

  // Asked for what was cut, the renderer says so rather than drawing nothing.
  code = swap(code, `const shader = ShaderLib[ shaderID ];\n\n\t\t\tvertexShader = shader.vertexShader;`,
    `const shader = ShaderLib[ shaderID ];\n\n\t\t\tif ( shader === undefined ) throw new Error( material.type + '${WHY}' );\n\n\t\t\tvertexShader = shader.vertexShader;`);
  code = swap(code, `'THREE.WebGLProgram: Can not resolve #include <' + include + '>'`, `'THREE.WebGLProgram: Can not resolve #include <' + include + '>: perhaps it${WHY}'`);
  return { code, kept, dropped };
}

const require = createRequire(import.meta.url);
/** three as installed, pruned. */
export async function pruneInstalled(): Promise<Pruned & { file: string }> {
  const file = require.resolve('three').replace(/three\.cjs$/, 'three.module.js');
  const three = await import(pathToFileURL(file).href);
  // Every check below passing is not proof enough for a new three: compare its frames and shader programs with and without this, then change the number.
  if (three.REVISION !== REVISION) fail(`three is r${three.REVISION}, not r${REVISION}, the one these cuts were checked against`);
  return { file, ...prune(readFileSync(file, 'utf8'), three.ShaderChunk, three.ShaderLib) };
}

/**
 * The things from three a game may use: each is known to need nothing that was cut. Anything else stops the build until someone checks it and adds it here.
 * A material also needs its shader in KEEP (WebGLPrograms' `shaderIDs` says which).
 */
export const ALLOWED = new Set([
  'AdditiveBlending', 'BackSide', 'Box3', 'BoxGeometry', 'BufferAttribute', 'BufferGeometry', 'CanvasTexture', 'CatmullRomCurve3', 'Color', 'CylinderGeometry',
  'DataTexture', 'DataUtils', 'DepthTexture', 'DirectionalLight', 'DoubleSide', 'DynamicDrawUsage', 'EdgesGeometry', 'Euler', 'ExtrudeGeometry', 'Fog', 'GLSL3',
  'Group', 'HalfFloatType', 'HemisphereLight', 'IcosahedronGeometry', 'InstancedBufferAttribute', 'InstancedMesh', 'LatheGeometry', 'LineBasicMaterial',
  'LineSegments', 'LinearFilter', 'LinearMipmapLinearFilter', 'Matrix4', 'Mesh', 'MeshBasicMaterial', 'MeshLambertMaterial', 'NearestFilter', 'NoBlending',
  'Object3D', 'OrthographicCamera', 'PCFShadowMap', 'PCFSoftShadowMap', 'PerspectiveCamera', 'Plane', 'PlaneGeometry', 'Points', 'PointsMaterial', 'Quaternion',
  'RawShaderMaterial', 'RedFormat', 'RepeatWrapping', 'RingGeometry', 'SRGBColorSpace', 'Scene', 'ShaderMaterial', 'Shape', 'Sphere', 'SphereGeometry',
  'SplineCurve', 'SpotLight', 'Sprite', 'SpriteMaterial', 'TorusGeometry', 'TubeGeometry', 'UnsignedByteType', 'UnsignedIntType', 'Vector2', 'Vector3',
  'WebGLRenderTarget', 'WebGLRenderer',
]);
/** What reaches something cut without importing anything new. */
const RISKY: [RegExp, string][] = [
  [/\.environment\b/, 'scene.environment (needs PMREMGenerator)'],
  [/backgroundBlurriness/, 'a blurred background (needs PMREMGenerator)'],
  [/\.xr\b/, 'WebXR'],
];

/** What `source` uses of three that this build may not have, each said as what to do about it. `chunks` are the ShaderChunk pieces kept. */
export function misuses(source: string, chunks: Set<string>) {
  const out: string[] = [];
  for (const [, type, what, from] of source.matchAll(/^[ \t]*(?:import|export)\s+(type\s+)?([^;]*?)\s+from\s+['"](three(?:\/[^'"]*)?)['"]/gm)) {
    if (type) continue;
    const braces = /^\{([\s\S]*)\}$/.exec(what.trim());
    if (from !== 'three' || !braces) { out.push(`\`${what.trim()}\` from '${from}': import named things from 'three' only, so that each can be checked against ALLOWED in scripts/prune-three.ts`); continue; }
    for (const s of braces[1].split(',').map(s => s.trim()).filter(Boolean)) {
      if (s.startsWith('type ')) continue;
      const name = s.split(/\s+as\s+/)[0];
      if (!ALLOWED.has(name)) out.push(`${name} from three is not known to work without what scripts/prune-three.ts cuts: check that it needs none of it (a material needs its shader in KEEP) and add it to ALLOWED there`);
    }
  }
  for (const [, n] of source.matchAll(/#include +<([\w./]+)>/g)) if (!chunks.has(n)) out.push(`#include <${n}> was cut from three: add a shader that uses it to KEEP in scripts/prune-three.ts`);
  for (const [re, what] of RISKY) if (re.test(source)) out.push(`${what} was cut from three: see scripts/prune-three.ts`);
  return [...new Set(out)];
}

/** The Vite plugin. Dev uses it too (with three left out of the dependency bundling), so that what the build would lack fails there first. */
export function pruneThree(): Plugin {
  let pruned: Promise<Pruned & { file: string }> | undefined;
  const get = () => (pruned ??= pruneInstalled());
  return {
    name: 'prune-three', enforce: 'pre',
    config: () => ({ optimizeDeps: { exclude: ['three'] } }),
    async buildStart() { await get(); },
    async transform(code, id) {
      const { file, code: out, kept } = await get();
      if (id.split('?')[0] === file) return { code: out, map: null };
      if (!id.includes('/node_modules/') && /\.[jt]sx?$/.test(id) && code.includes('three')) {
        const bad = misuses(code, kept);
        if (bad.length) this.error(`${id}:\n  ${bad.join('\n  ')}`);
      }
    },
  };
}
