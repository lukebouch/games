import * as T from 'three';
import type { Ship } from './rules.ts';

// A seamless noise tile shared by the cloud and water shaders.
function texture() {
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.random() * 256;
  const map = new T.DataTexture(pixels, 256, 256);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const sky = `
uniform sampler2D tile;
uniform float time;
varying vec3 world;
const vec3 sun = vec3(-.432,.278,-.858);
const vec3 haze = vec3(.79,.855,.88);
vec3 atmosphere(vec3 d) {
  float light = max(0.,dot(d,sun));
  vec3 col = mix(haze,vec3(.18,.46,.72),smoothstep(0.,.55,d.y));
  vec2 p = d.xz / max(.015,d.y) * .013 + time*.00045;
  float cloud = texture2D(tile,p).r*.52+texture2D(tile,p*2.3).g*.26+
    texture2D(tile,p*5.).b*.14+texture2D(tile,p*13.).a*.08;
  col = mix(col,mix(vec3(.70,.76,.8),vec3(1.,.99,.94),smoothstep(.42,.67,cloud)),
    smoothstep(.36,.63,cloud)*smoothstep(.01,.19,d.y));
  return col + vec3(1.,.79,.5)*(.37*pow(light,9.)+.6*pow(light,270.)+2.*pow(light,6000.));
}`;
const waves = `
uniform float time;
varying vec3 world;
void main(){
  world = (modelMatrix*vec4(position,1.)).xyz;
  vec2 p=world.xz;
  world.y = .32*sin(dot(p,vec2(.25,.14))+time*1.6)
          + .21*sin(dot(p,vec2(-.12,.36))+time*1.94)
          + .12*sin(dot(p,vec2(.67,-.31))-time*2.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const water =
  sky +
  `
uniform vec4 fleet[8];
uniform vec3 coast[8];
void main(){
  vec2 p=world.xz;
  vec3 eye=normalize(cameraPosition-world);
  float dist=distance(cameraPosition,world);
  vec2 q=p*.002;
  vec2 ripple = texture2D(tile,q+time*vec2(.001,.002)).rg
    + texture2D(tile,q*2.7-time*.003).ba
    + texture2D(tile,q*7.1+time*.005).gb
    + texture2D(tile,q*18.-time*.012).ar - 2.;
  vec3 n=normalize(cross(dFdx(world),dFdy(world))+vec3(0.,.000001,0.));
  n=normalize(n+vec3(ripple.x,0.,ripple.y)*.19);
  vec3 ray=reflect(-eye,n);
  float fresnel=.055+.85*pow(1.-clamp(dot(n,eye),0.,1.),4.);
  float shore=1000.;
  float foam=0., shadow=0.;
  for(int i=0;i<8;i++){
    shore=min(shore,length(p-coast[i].xy)-coast[i].z);
    vec2 rel=p-fleet[i].xy;
    vec2 back=fleet[i].zw;
    float z=dot(rel,back);
    float x=abs(dot(rel,vec2(back.y,-back.x)));
    shadow=max(shadow,1.-smoothstep(2.,5.,length(vec2(x,z*.22))));
    float wake=abs(x-2.6-max(z+5.,0.)*.23);
    foam=max(foam,(1.-smoothstep(.2,1.7+.045*max(z,0.),wake))*
      smoothstep(-13.,-5.,z)*(1.-smoothstep(6.,53.,z)));
    foam=max(foam,(1.-smoothstep(.4,4.+z*.06,x))*smoothstep(10.,15.,z)*(1.-smoothstep(15.,48.,z)));
  }
  vec3 base=mix(vec3(.025,.19,.245),vec3(.06,.43,.45),clamp(.3+world.y*.35+n.z*.65,0.,1.));
  base=mix(base,vec3(.12,.61,.58),1.-smoothstep(0.,16.,shore));
  vec3 col=mix(base,mix(haze,vec3(.31,.6,.78),smoothstep(.03,.5,ray.y)),fresnel);
  float shine=max(0.,dot(ray,sun));
  col+=vec3(1.,.9,.68)*(2.6*pow(shine,430.)+.19*pow(shine,24.));
  col*=1.-shadow*.66;
  foam=max(foam,1.-smoothstep(0.,3.,abs(shore-1.5-sin(time*1.8+p.x))));
  float bubbles=texture2D(tile,q*10.+time*.002).r;
  col=mix(col,vec3(.89,.99,1.),smoothstep(.18,.9,foam*(.68+bubbles*.64+ripple.x*.35)));
  gl_FragColor=vec4(mix(col,haze,smoothstep(75.,860.,dist)),1.);
}`;

export function ocean(scene: T.Scene, land: number[][], software: boolean) {
  const tile = texture(),
    time = { value: 0 };
  const fleet = Array.from({ length: 8 }, () => new T.Vector4());
  const coast = fleet.map((_, i) => new T.Vector3(...(land[i] ?? [9999, 9999, 0])));
  const uniforms = { time, tile: { value: tile }, fleet: { value: fleet }, coast: { value: coast } };
  const dome = new T.Mesh(
    new T.SphereGeometry(1400, 32, 20),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: sky + 'void main(){gl_FragColor=vec4(atmosphere(normalize(world)),1.);}',
    }),
  );
  dome.renderOrder = -1;
  // More vertices near the camera, where individual swells are visible.
  const segments = software ? 84 : 240;
  const mesh = new T.PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const pos = mesh.attributes.position;
  const expand = (x: number) => x * ((software ? 90 : 150) + 950 * x ** 4);
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, expand(pos.getX(i)), 0, expand(pos.getZ(i)));
  const sea = new T.Mesh(mesh, new T.ShaderMaterial({ uniforms, vertexShader: waves, fragmentShader: water }));
  scene.add(dome, sea);
  return {
    tile,
    update(t: number, ships: Ship[], focus: Ship) {
      time.value = t;
      sea.position.set(Math.round(focus.x / 1.25) * 1.25, 0, Math.round(focus.y / 1.25) * 1.25);
      fleet.forEach((f, i) => {
        const s = ships[i];
        if (!s || s.sunk) f.set(9999, 9999, 0, 1);
        else f.set(s.x, s.y, -Math.sin(s.angle), Math.cos(s.angle));
      });
    },
  };
}
