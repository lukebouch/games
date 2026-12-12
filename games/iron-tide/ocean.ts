import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Ship } from './rules.ts';

// Amplitude, horizontal wave vector and angular frequency, shared by the surface and the hulls.
const swell = [
  [0.49, 0.083, 0.105, 1.14],
  [0.27, -0.152, 0.076, 1.29],
  [0.16, 0.26, 0.19, 1.78],
  [0.082, 0.53, -0.24, 2.39],
  [0.045, -0.38, 0.92, 3.12],
];
export function seaLevel(x: number, z: number, t: number) {
  let y = 0;
  for (const [a, u, v, w] of swell) y += a * Math.sin(x * u + z * v + t * w);
  return y;
}

const sky = `
uniform sampler2D tile;
uniform float time;
varying vec3 world;
const vec3 sun = normalize(vec3(-.43,.32,-.86));
const vec3 haze = vec3(.59,.71,.82);
float cloudNoise(vec2 p){
  return dot(vec4(texture2D(tile,p).r, texture2D(tile,p*2.13).g,
    texture2D(tile,p*4.41).b, texture2D(tile,p*10.2).a), vec4(.49,.28,.15,.08));
}
vec3 atmosphere(vec3 d) {
  if(d.y < 0.) return mix(haze,vec3(.035,.11,.16),smoothstep(.0,.22,-d.y));
  float light = max(0.,dot(d,sun));
  float altitude = max(.0,d.y);
  vec3 col = mix(haze,vec3(.046,.207,.46),1.-exp(-4.7*altitude));
  vec2 p = d.xz / (altitude+.035) * vec2(.009,.014) + time*.00019;
  float cloud = cloudNoise(p);
  float edge = cloud - cloudNoise(p+sun.xz*.0013);
  vec3 vapor = mix(vec3(.26,.34,.45),vec3(1.32,1.24,1.1),clamp(.43+edge*2.2+light*.38,0.,1.));
  col = mix(col,vapor,smoothstep(.44,.67,cloud)*smoothstep(.0,.14,altitude));
  return col + vec3(1.,.76,.48)*(.41*pow(light,8.)+1.8*pow(light,170.)+18.*pow(light,9500.));
}
`;
const waves = `
uniform float time;
uniform mat4 textureMatrix;
varying vec4 mirror;
varying vec3 world;
varying vec2 slope;
void main(){
  world = (modelMatrix*vec4(position,1.)).xyz;
  mirror = textureMatrix*vec4(position,1.);
  slope = vec2(0.);
  ${swell
    .map(
      ([a, u, v, w]) => `{
    vec2 k = vec2(${u},${v});
    float phase = dot(world.xz,k)+time*${w};
    world.y += ${a}*sin(phase);
    slope += ${a}*cos(phase)*k;
  }`,
    )
    .join('\n')}
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const water =
  sky +
  `
uniform vec4 fleet[8];
uniform float speed[8];
uniform vec3 coast[8];
uniform sampler2D tDiffuse;
uniform bool reflections;
uniform vec3 deep;
varying vec4 mirror;
varying vec2 slope;
void main(){
  vec2 p=world.xz;
  vec3 eye=normalize(cameraPosition-world);
  float dist=distance(cameraPosition,world);
  vec2 q=p*vec2(.003,.005);
  // How much sea one pixel covers. Ripples smaller than that would only sparkle, so they settle to their average.
  float footprint=length(fwidth(p));
  vec2 ripple = texture2D(tile,q+time*vec2(.001,.002)).rg
    + texture2D(tile,q*2.7-time*.003).ba
    + mix(texture2D(tile,q*7.1+time*.005).gb,vec2(.5),smoothstep(.2,.9,footprint))
    + mix(texture2D(tile,q*18.-time*.012).ar,vec2(.5),smoothstep(.07,.35,footprint)) - 2.;
  // Keep short wind waves visible past the dense part of the ocean mesh.
  vec2 chop=texture2D(tile,p*vec2(.0014,.004)+time*.001).rg-.5;
  vec2 gradient=slope+ripple*.123+chop*.24;
  vec3 n=normalize(vec3(-gradient.x,1.,-gradient.y));
  if(cameraPosition.y<0.){
    // Looking up through the waves. At a grazing angle the surface disappears into blue haze.
    float light=clamp(-eye.y+.18+gradient.x*.45+gradient.y*.3,0.,1.);
    vec3 surface=mix(vec3(.012,.19,.28),vec3(.35,1.4,1.65),light*light);
    gl_FragColor=vec4(surface,1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb=mix(deep,gl_FragColor.rgb,exp(-dist*.025));
    #include <colorspace_fragment>
    return;
  }
  vec3 ray=reflect(-eye,n);
  float fresnel=.04+.75*pow(1.-clamp(dot(n,eye),0.,1.),4.);
  float shore=1000.;
  float foam=0., shadow=0.;
  for(int i=0;i<8;i++){
    shore=min(shore,length(p-coast[i].xy)-coast[i].z);
    vec2 rel=p-fleet[i].xy;
    float z=dot(rel,fleet[i].zw);
    float x=abs(dot(rel,vec2(fleet[i].w,-fleet[i].z)));
    shadow=max(shadow,1.-smoothstep(2.,5.,length(vec2(x,z*.22))));
    float power=speed[i];
    float trail=max(z-10.,0.);
    float fan=max(z+8.,0.);
    float wake=abs(x-2.4-fan*.21+ripple.x*.8+chop.x*min(fan*.3,3.));
    float crest=.68+.32*sin(z*1.7-time*4.+ripple.y+chop.y*3.);
    float bow=(1.-smoothstep(.1,1.5+.043*trail,wake))*smoothstep(-15.,-6.,z);
    float churn=(1.-smoothstep(.2,3.6+trail*.12,x))*smoothstep(9.,14.,z);
    foam=max(foam,(bow*crest+churn*.87)*power*(1.-smoothstep(0.,60.*power+1.,trail)));
  }
  vec3 base=mix(vec3(.003,.036,.066),vec3(.012,.152,.175),clamp(.4+world.y*.43+n.z,0.,1.));
  base=mix(base,vec3(.024,.32,.29),1.-smoothstep(0.,19.,shore));
  vec3 reflected=mix(haze,vec3(.12,.31,.56),smoothstep(.03,.6,ray.y));
  if(reflections){
    vec2 uv=mirror.xy/mirror.w;
    vec2 offset=n.xz*vec2(.11,.22)*min(1.,50./dist);
    // Fade at the distorted sample position so waves never stretch the last row of pixels.
    uv+=offset;
    vec2 edge=min(uv,1.-uv);
    float weight=smoothstep(.0,.04,min(edge.x,edge.y));
    reflected=texture2D(tDiffuse,uv).rgb;
    if(weight<1.) reflected=mix(atmosphere(ray),reflected,weight);
  }
  vec3 col=mix(base,reflected,fresnel);
  float shine=max(0.,dot(ray,sun));
  // The sun's reflection widens where ripples are too fine to draw, into a dimmer path of the same total light.
  float sharp=mix(510.,70.,smoothstep(.06,1.6,footprint));
  col+=vec3(1.,.83,.57)*(5.2*(sharp+2.)/512.*pow(shine,sharp)+.29*pow(shine,35.));
  col*=1.-shadow*.76;
  foam=max(foam,1.-smoothstep(0.,3.1,abs(shore-1.5-sin(time*1.8+p.x)-ripple.y-chop.x*3.)));
  foam=max(foam,smoothstep(.65,.97,world.y)*.68);
  float bubbles=texture2D(tile,q*5.+time*.002).r;
  float froth=smoothstep(.14,.86,foam*(.54+bubbles*.72+ripple.x*.55+chop.y*.6));
  col=mix(col,vec3(.78,.94,1.),froth);
  gl_FragColor=vec4(mix(col,haze,1.-exp(-dist*dist*.000006)),1.);
` +
  output;

export function ocean(scene: T.Scene, land: number[][], software: boolean, renderer: T.WebGLRenderer) {
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.random() * 256;
  const tile = new T.DataTexture(pixels, 256, 256);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = tile.needsUpdate = true;
  const time = { value: 0 },
    reflections = { value: false };
  const fleet = Array.from({ length: 8 }, () => new T.Vector4());
  const speed = new Float32Array(8);
  const coast = fleet.map((_, i) => new T.Vector3(...(land[i] ?? [9999, 9999, 0])));
  const haze = new T.FogExp2(0xcbdce7, 0.00245),
    mist = new T.FogExp2(0x063c55, 0.021);
  const uniforms = {
    time,
    deep: { value: mist.color },
    tile: { value: tile },
    fleet: { value: fleet },
    speed: { value: speed },
    coast: { value: coast },
    reflections,
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(1400, 32, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: sky + 'void main(){gl_FragColor=vec4(atmosphere(normalize(world)),1.);' + output,
    }),
  );
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  const segments = software ? 88 : 288;
  const mesh = new T.PlaneGeometry(2, 2, segments, segments);
  const pos = mesh.attributes.position;
  const expand = (x: number) => x * ((software ? 88 : 144) + 950 * x ** 4);
  for (let i = 0; i < pos.count; i++) pos.setXY(i, expand(pos.getX(i)), expand(pos.getY(i)));
  const sea = new Reflector(mesh, {
    textureWidth: 768,
    textureHeight: 512,
    multisample: 0,
    shader: {
      uniforms: { tDiffuse: { value: null }, textureMatrix: { value: null }, color: { value: null } },
      vertexShader: waves,
      fragmentShader: water,
    },
  });
  Object.assign((sea.material as T.ShaderMaterial).uniforms, uniforms);
  (sea.material as T.ShaderMaterial).side = T.DoubleSide;
  sea.rotation.x = -Math.PI / 2;
  const reflect = sea.onBeforeRender;
  sea.onBeforeRender = (...args) => {
    if (reflections.value) reflect.call(sea, ...args);
  };
  // Capture the HDR sky once for rough reflections on the ship and the cliffs.
  const skyScene = new T.Scene();
  skyScene.add(dome);
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(skyScene, 0, 0.1, 1800, { size: 64 });
  generator.dispose();
  scene.environment = environment.texture;
  scene.add(dome, sea);
  return {
    dispose() {
      environment.dispose();
      tile.dispose();
      sea.getRenderTarget().dispose();
    },
    update(t: number, ships: Ship[], focus: Ship, high: boolean, submerged: boolean) {
      dome.visible = !submerged;
      scene.background = submerged ? mist.color : null;
      scene.fog = submerged ? mist : haze;
      scene.environmentIntensity = submerged ? 0.14 : 0.72;
      reflections.value = high && !submerged;
      time.value = t;
      sea.position.set(Math.round(focus.x), 0, Math.round(focus.y));
      fleet.forEach((f, i) => {
        const s = ships[i];
        speed[i] = s && !s.sunk ? Math.min(1.25, Math.abs(s.speed) / 14) : 0;
        if (!s || s.sunk) f.set(9999, 9999, 0, 1);
        else f.set(s.x, s.y, -Math.sin(s.angle), Math.cos(s.angle));
      });
    },
  };
}
