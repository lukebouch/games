import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vertexShader = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

// Karis-weighted, so a single glinting wave can't make the glow flicker. The knee lets highlights fade in softly.
const bright = `uniform sampler2D image;
uniform vec2 pixel;
uniform float threshold;
varying vec2 vUv;
vec3 sum=vec3(0.);
float weight=0.;
void tap(vec2 o,float w){
  vec3 c=min(texture2D(image,vUv+o*pixel).rgb,vec3(80.));
  w/=1.+max(c.r,max(c.g,c.b));
  sum+=c*w;
  weight+=w;
}
void main(){
  tap(vec2(0.),4.);
  tap(vec2(-1.,-1.),1.);tap(vec2(1.,-1.),1.);tap(vec2(-1.,1.),1.);tap(vec2(1.,1.),1.);
  vec3 c=sum/weight;
  float l=max(c.r,max(c.g,c.b));
  float soft=clamp(l-threshold+.5,0.,1.);
  gl_FragColor=vec4(c*max(soft*soft*.5,l-threshold)/max(l,1e-4),1.);
}`;

const shrink = `uniform sampler2D image;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
  vec3 c=texture2D(image,vUv).rgb*4.;
  c+=texture2D(image,vUv+vec2(-1.,-1.)*pixel).rgb+texture2D(image,vUv+vec2(1.,-1.)*pixel).rgb;
  c+=texture2D(image,vUv+vec2(-1.,1.)*pixel).rgb+texture2D(image,vUv+vec2(1.,1.)*pixel).rgb;
  gl_FragColor=vec4(c/8.,1.);
}`;

const grow = `uniform sampler2D image;
uniform sampler2D base;
uniform vec2 pixel;
varying vec2 vUv;
vec3 at(float x,float y){return texture2D(image,vUv+vec2(x,y)*pixel).rgb;}
void main(){
  vec3 c=at(0.,0.)*4.+(at(-1.,0.)+at(1.,0.)+at(0.,-1.)+at(0.,1.))*2.+at(-1.,-1.)+at(1.,-1.)+at(-1.,1.)+at(1.,1.);
  gl_FragColor=vec4(texture2D(base,vUv).rgb+c/16.,1.);
}`;

// ACESFilmicToneMapping and toneMappingExposure come from three, because this pass draws to the screen. Output is encoded here
// rather than by three, so the same pass can also write values above white for an HDR display.
const final = `uniform sampler2D image;
uniform sampler2D bloom;
uniform float strength;
uniform int mode;
varying vec2 vUv;
// How many times brighter than paper white the brightest highlights get on an HDR display.
const float peak=3.2;
vec3 encode(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
void main(){
  vec3 col=texture2D(image,vUv).rgb+texture2D(bloom,vUv).rgb*strength;
  vec2 p=vUv-.5;
  col*=1.-.42*dot(p,p);
  vec3 sdr=ACESFilmicToneMapping(col);
  if(mode==0){
    // Break up banding in the sky with a little noise below one step of 8-bit output.
    float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor=vec4(encode(sdr)+noise/255.,1.);
    return;
  }
  // Below white the picture matches SDR. Above it, highlights climb towards the peak instead of clipping.
  float level=max(col.r,max(col.g,col.b))*toneMappingExposure;
  vec3 hdr=encode(sdr*(1.+(peak-1.)*(1.-exp(-max(0.,level-1.)*.35))));
  // An 8-bit canvas carries the extended range squeezed under 1, and the HDR canvas unpacks it.
  gl_FragColor=vec4(mode==2?sqrt(hdr/2.25):hdr,1.);
}`;

/** HDR output: off, from a half-float canvas, or packed into an 8-bit canvas. */
export type Output = 0 | 1 | 2;

/** Draws the scene off screen, then adds a glow round anything brighter than white and tone maps it onto the canvas. */
export function post(renderer: T.WebGLRenderer) {
  const target = (depthBuffer = false) => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer });
  const frame = target(true);
  frame.samples = 4;
  const down = Array.from({ length: 6 }, () => target());
  const up = down.slice(1).map(() => target());
  const quad = new FullScreenQuad();
  const pass = (fragmentShader: string, uniforms: Record<string, T.IUniform> = {}, toneMapped = false) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { image: { value: null }, pixel: { value: new T.Vector2() }, ...uniforms },
      depthTest: false,
      depthWrite: false,
      toneMapped,
    });
  const threshold = pass(bright, { threshold: { value: 1.15 } }),
    blur = pass(shrink),
    add = pass(grow, { base: { value: null } }),
    show = pass(final, { bloom: { value: null }, strength: { value: 0.07 }, mode: { value: 0 } }, true);
  const size = new T.Vector2();
  function run(material: T.ShaderMaterial, from: T.WebGLRenderTarget, to: T.WebGLRenderTarget | null) {
    material.uniforms.image.value = from.texture;
    material.uniforms.pixel.value.set(1 / from.width, 1 / from.height);
    quad.material = material;
    renderer.setRenderTarget(to);
    quad.render(renderer);
  }
  return {
    /** `levels` is how many halvings the glow spreads over, from 1 to 6. */
    render(scene: T.Scene, camera: T.Camera, levels: number, output: Output) {
      renderer.getDrawingBufferSize(size);
      if (frame.width !== size.x || frame.height !== size.y) {
        frame.setSize(size.x, size.y);
        down.forEach((d, i) => {
          const w = Math.max(1, Math.ceil(size.x / 2 ** (i + 1))),
            h = Math.max(1, Math.ceil(size.y / 2 ** (i + 1)));
          d.setSize(w, h);
          up[i]?.setSize(w, h);
        });
      }
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      run(threshold, frame, down[0]);
      for (let i = 1; i < levels; i++) run(blur, down[i - 1], down[i]);
      let glow = down[levels - 1];
      for (let i = levels - 2; i >= 0; i--) {
        add.uniforms.base.value = down[i].texture;
        run(add, glow, up[i]);
        glow = up[i];
      }
      show.uniforms.bloom.value = glow.texture;
      show.uniforms.mode.value = output;
      run(show, frame, null);
    },
    dispose() {
      for (const t of [frame, ...down, ...up]) t.dispose();
      for (const m of [threshold, blur, add, show]) m.dispose();
      quad.dispose();
    },
  };
}
