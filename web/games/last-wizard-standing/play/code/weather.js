// Wind, leaves, clouds and fog. All of it is for the eye only: nothing here is known to the rules of the game.
(function (root) {
  'use strict';
  const { T3, V, SHADE, PASSING, SKY, biome, rng } = root.ViewKit, TAU = Math.PI * 2;
  const SPEED = 1.7, WIND = SHADE.wind.value, CLOUD = SHADE.cloud.value;
  // What blows about on each map: how many, by day and by night, and how big
  const LEAVES = {
    forest: [90, ['#7fb84a', '#d9a53a', '#c9742c'], ['#7a5f9c', '#4d3c6a', '#8f6a86'], 1], village: [64, ['#8cc050', '#e0b040', '#d0803a'], ['#6f5890', '#4a3a62', '#86647c'], 1],
    castle: [50, ['#86bb4c', '#dba83c', '#c9742c'], ['#6f5890', '#4a3a62', '#86647c'], 1], manor: [64, ['#7fbf55', '#e8b0c0', '#dba83c'], ['#6f5890', '#4a3a62', '#7c5a78'], 0.95],
    mountain: [34, ['#6f9a78', '#b08a4e', '#8fae8c'], ['#5a4a4e', '#3a3038', '#6d5a50'], 0.85], harbor: [30, ['#8cc050', '#dba83c', '#c98a3a'], ['#6a5a88', '#4a3f66', '#7c6478'], 0.9], temple: [34, ['#a8b04a', '#d8b45c', '#c08a44'], ['#6a6a8c', '#4a4a70', '#7c6c84'], 1.15],
  };
  const GLSL = `uniform vec4 wind,cloud;
    float g1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(g1(i),g1(i+vec2(1,0)),f.x),mix(g1(i+vec2(0,1)),g1(i+vec2(1,1)),f.x),f.y);}
    `;
  const GRID = `uniform highp sampler3D gridA;uniform vec3 gridO,gridS;
    vec4 air(vec3 p){vec3 c=(p-gridO)*gridS;if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return vec4(0.,0.,0.,1.);return texture(gridA,c);}
    `;
  const shared = (more) => ({ wind: SHADE.wind, cloud: SHADE.cloud, gridA: SHADE.gridA, gridO: SHADE.gridO, gridS: SHADE.gridS, ...more });
  const instanced = (from, n, parts) => { const g = new T3.InstancedBufferGeometry(); g.index = from.index; g.setAttribute('position', from.attributes.position); if (from.attributes.normal) g.setAttribute('normal', from.attributes.normal); for (const k in parts) { const a = new T3.InstancedBufferAttribute(parts[k], parts[k].length / n); g.setAttribute(k, a); } g.instanceCount = n; return g; };
  const shown = (geo, mat, order) => { const m = new T3.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order || 0; return m; };

  // ---- Clouds: heaps of round puffs on a flat base, all on their way across the sky
  const SPAN = 400;
  function clouds() {
    const r = rng(41), heap = [], puff = [], tone = [];
    for (let n = 0; n < 17; n++) {
      const cx = (r() - 0.5) * SPAN, cz = (r() - 0.5) * SPAN, cy = 58 + r() * 30, big = 0.75 + r() * 0.65, turn = (r() - 0.5) * 1.1, many = 6 + Math.floor(r() * 4);
      for (let i = 0; i < many; i++) {
        const u = many > 1 ? i / (many - 1) * 2 - 1 : 0, R = big * (11.5 * (1 - 0.62 * u * u) * (0.78 + r() * 0.4) + 1.5), x = u * 21 * big, z = (r() - 0.5) * 11 * big;
        heap.push(cx, cy, cz, tone.length); puff.push(x * Math.cos(turn) - z * Math.sin(turn), R * 0.18 + r() * 2 * big, x * Math.sin(turn) + z * Math.cos(turn), R); tone.push(r());
      }
    }
    const n = tone.length, geo = instanced(new T3.SphereGeometry(1, 20, 12), n, { heap: new Float32Array(heap), puff: new Float32Array(puff) });
    return shown(geo, new T3.ShaderMaterial({
      uniforms: shared({ f: SKY.uniforms.f, sun: { value: V(0.45, 0.6, -0.6).normalize() } }),
      vertexShader: GLSL + `attribute vec4 heap,puff;varying vec3 vN,vAt;varying float vLow;
        void main(){ const float S=${SPAN}.;vec2 c=mod(heap.xz+wind.zw*wind.x*${SPEED.toFixed(2)}+S*.5,S)-S*.5;float far=smoothstep(${(SPAN / 2).toFixed(1)},${(SPAN / 2 - 45).toFixed(1)},max(abs(c.x),abs(c.y)));
          vec3 p=position,q=p*2.6+heap.w;p*=1.+.075*(sin(q.x+1.7*sin(q.y))+sin(q.y*1.3+q.z)+sin(q.z*1.1-q.x));p*=1.+.02*sin(wind.x*.13+heap.w*2.);p.y*=p.y<0.?.3:.86;vN=normalize(mix(normal*vec3(1.,1.2,1.)+.14*vec3(cos(q.x+1.7*sin(q.y)),cos(q.y*1.3+q.z),cos(q.z*1.1-q.x)),normalize((puff.xyz+p*puff.w)*vec3(.55,1.,1.)+vec3(0.,-2.,0.)),.66));
          vec3 w=vec3(c.x,heap.y,c.y)+(puff.xyz+p*puff.w)*far;vLow=(puff.y+p.y*puff.w)/9.;vAt=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(far<=0.)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform float f;uniform vec3 sun;varying vec3 vN,vAt;varying float vLow;
        void main(){ vec3 d=vAt-cameraPosition;float l=length(d);d/=l;float u=f<0.?smoothstep(-.55,.55,d.z):f,y=max(d.y,0.);vec3 n=normalize(vN),s=normalize(mix(sun,vec3(-.35,.6,.7),u));
          float a=smoothstep(-.6,.85,dot(n,s)),b=smoothstep(-.4,1.3,vLow);a=a*.62+b*.38;
          vec3 day=mix(vec3(.70,.78,.90),vec3(1.,.985,.95),a),nig=mix(vec3(.165,.125,.28),vec3(.47,.41,.64),a*a),c=mix(day,nig,u);
          vec3 sky=mix(mix(vec3(1.,.86,.66),vec3(.36,.68,.93),pow(y,.45)),mix(vec3(.42,.36,.55),vec3(.11,.06,.22),pow(y,.5)),u);
          gl_FragColor=vec4(mix(c,sky,smoothstep(105.,265.,l)*.72),1.); }`,
    }));
  }

  // ---- Leaves that tumble past, worked out by the graphics chip around wherever the viewer is. Under a roof there are none
  function leaves() {
    const N = 90, r = rng(17), seed = new Float32Array(N * 4), own = new Float32Array(N * 3); for (let i = 0; i < N; i++) { seed.set([r(), r(), r(), r()], i * 4); own.set([r(), 0.75 + r() * 0.6, r()], i * 3); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute([0, 0, -1, 0.42, 0.16, -0.1, 0, 0, 1, 0, 0, -1, 0, 0, 1, -0.42, 0.16, -0.1, 0, 0, 1, 0.05, 0.02, 1.45, -0.05, 0.02, 1.45], 3));
    const U = shared({ eye: { value: V(0, 0, 0) }, size: { value: 0.1 }, day: { value: [0, 1, 2].map(() => new T3.Color()) }, nig: { value: [0, 1, 2].map(() => new T3.Color()) }, mood: SKY.uniforms.f }), m = shown(instanced(g, N, { seed, own }), new T3.ShaderMaterial({
      uniforms: U, side: T3.DoubleSide,
      vertexShader: GLSL + GRID + `uniform vec3 eye,day[3],nig[3];uniform float size,mood;attribute vec4 seed;attribute vec3 own;varying vec3 vC,vAt;
        mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
        void main(){ const float R=17.,H=9.;float t=wind.x,k=.75+.5*seed.w,a=seed.w*40.;
          vec3 p=vec3(seed.x*R*2.,seed.y*H,seed.z*R*2.);p.xz+=wind.zw*t*2.3*k+vec2(-wind.w,wind.z)*(.9*sin(t*.55+a)+.35*sin(t*1.5+a*2.));p.y+=-t*.42*k+.55*sin(t*.9+a*1.7);
          vec3 o=vec3(mod(p.x-eye.x+R,R*2.)-R,mod(p.y-eye.y+2.6,H)-2.6,mod(p.z-eye.z+R,R*2.)-R),w=eye+o;
          float l=length(o),s=size*own.y*smoothstep(R,R-4.,max(abs(o.x),abs(o.z)))*smoothstep(1.,2.4,l)*smoothstep(-2.6,-2.1,o.y)*smoothstep(6.4,5.2,o.y)*smoothstep(.45,.72,air(w).a);
          vec3 q=position*s;q.xy=rot(t*(1.6+own.x*1.6)+a)*q.xy;q.yz=rot(.9*sin(t*1.3+a)+t*.9*k)*q.yz;q.xz=rot(t*.8*k+a)*q.xz;
          vAt=w+q;int i=int(own.z*2.999);float u=mood<0.?smoothstep(-9.,9.,w.z+(own.x-.5)*8.):mood;vC=mix(day[i],nig[i],u)*(.82+.3*own.x);gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);if(s<=.001)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `uniform vec4 cloud;varying vec3 vC,vAt;${PASSING}
        void main(){ vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt)));float b=.66+.46*abs(dot(n,normalize(vec3(.45,.8,-.4))));gl_FragColor=vec4(vC*b*(1.-.6*passing(vAt)),1.); }`,
    })); m.U = U; return m;
  }

  // ---- Wisps of fog: thin, low, and never in the same place twice
  const MANY = 13, SHEETS = 3;
  class Wisps {
    constructor() {
      const N = MANY * SHEETS; this.list = Array.from({ length: MANY }, () => ({ life: 0, max: 0, wait: Math.random() * 7 })); this.at = new Float32Array(N * 4).fill(0); this.form = new Float32Array(N * 4); this.tint = new Float32Array(N * 3);
      const g = new T3.PlaneGeometry(1, 1, 1, 1); this.geo = instanced(g, N, { at: this.at, form: this.form, tint: this.tint }); for (const k of ['at', 'form', 'tint']) this.geo.attributes[k].setUsage(T3.DynamicDrawUsage);
      this.mesh = shown(this.geo, new T3.ShaderMaterial({
        uniforms: shared({ lampOn: SHADE.lampOn, lampA: SHADE.lampA, lampB: SHADE.lampB }), transparent: true, depthWrite: false, side: T3.DoubleSide,
        vertexShader: GLSL + GRID + `uniform vec2 lampOn;uniform vec3 lampA,lampB;attribute vec4 at,form;attribute vec3 tint;varying vec2 vU;varying vec4 vF;varying vec3 vC;varying float vSeed;
          void main(){ vec3 to=cameraPosition-at.xyz;float l=length(to.xz);vec2 r=vec2(to.z,-to.x)/max(l,.01);vU=position.xy+.5;vec3 w=at.xyz;w.xz+=r*position.x*form.x;w.y+=(position.y+.5)*form.y;
            vec4 a=air(at.xyz+vec3(0.,.8,0.));vec3 L=a.rgb*a.rgb;float hi=max(L.r,max(L.g,L.b));if(at.z<0.&&lampOn.x>.5)L=mix(vec3(hi),lampA*hi,.6);if(at.z>=0.&&lampOn.y>.5)L=mix(vec3(hi),lampB*hi,.6);vC=tint*(.55+.45*a.a)+L*.5;vSeed=form.z;vF=vec4(form.x,form.y,at.w*smoothstep(2.2,6.,l)*smoothstep(46.,30.,l),0.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(vF.z<=.002)gl_Position=vec4(2.,2.,2.,1.); }`,
        fragmentShader: GLSL + `varying vec2 vU;varying vec4 vF;varying vec3 vC;varying float vSeed;
          void main(){ vec2 p=vec2((vU.x-.5)*vF.x,vU.y*vF.y);float t=wind.x,n=gn(vec2(p.x*.55-t*.16+vSeed,p.y*1.5+vSeed*.7+t*.05)),m=gn(vec2(p.x*1.5-t*.3+vSeed*2.,p.y*3.2-t*.07));
            float e=abs(vU.x-.5)*2.,v=vU.y+.16*(n-.5),a=(1.-smoothstep(.35,1.,e))*smoothstep(0.,.3,vU.y)*(1.-smoothstep(.34,.96,v))*smoothstep(.2,.72,n*.66+m*.34);
            gl_FragColor=vec4(vC,a*vF.z); }`,
      }), 2);
    }
    // Somewhere on open, level ground near the viewer, mostly ahead
    place(q, world, cam, first) {
      for (let tries = 0; tries < 7; tries++) {
        const a = (Math.random() < 0.7 ? cam.yaw + Math.PI + (Math.random() - 0.5) * 2 : Math.random() * TAU), d = 7 + Math.random() * 24, x = cam.x + Math.sin(a) * d, z = cam.z + Math.cos(a) * d; if (Math.abs(x) > world.w - 1 || Math.abs(z) > world.l - 1) continue;
        const wet = world.water && world.water(x, z), h = (u, v) => (wet ? -0.9 : world.floorAt(x + u, cam.y - 1, z + v)), y = h(0, 0); if (y < -5 || Math.abs(y - cam.y) > 9 || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => Math.abs(h(u, v) - y) > 0.3)) continue;
        let room = 5; for (const [u, v] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) for (const c of world.near(x + u, z + v)) if (c.top > y + 0.35 && c.bot < y + 1.2) room = Math.min(room, Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1))); if (room < 1.2) continue;
        q.x = x; q.y = y; q.z = z; q.max = 10 + Math.random() * 9; q.life = 0; q.peak = 0.55 + Math.random() * 0.45; q.seed = Math.random() * 90; q.w = Math.min(5.5 + Math.random() * 4.5, room * 2 + 1); q.h = 0.9 + Math.random() * 0.6; q.v = 0.25 + Math.random() * 0.35; return true;
      } return false;
    }
    update(dt, world, cam, strong) {
      const deep = world.ceil > 0, { at, form, tint } = this;
      this.list.forEach((q, i) => {
        if (q.max) { q.life += dt; if (q.life >= q.max) { q.max = 0; q.wait = 1 + Math.random() * 9; } } else if ((q.wait -= dt) <= 0 && !this.place(q, world, cam)) q.wait = 0.5 + Math.random();
        const k = q.max ? Math.sin(Math.PI * Math.min(1, q.life / q.max)) ** 2 * q.peak * strong : 0; if (k) { q.x += WIND.z * q.v * dt * (deep ? 0.6 : 1); q.z += WIND.w * q.v * dt * (deep ? 0.6 : 1); }
        const b = q.max ? (world.mood === undefined ? biome(q.z) : world.mood) : 0, low = deep || (q.max && q.y < -2), day = low ? [0.5, 0.45, 0.41] : [0.97, 0.96, 0.93], nig = low ? [0.4, 0.48, 0.5] : [0.66, 0.64, 0.84];
        for (let s = 0; s < SHEETS; s++) { const o = i * SHEETS + s, u = s - 1; at[o * 4] = (q.x || 0) + Math.sin((q.seed || 0) + s * 2.4) * 1.3 * Math.abs(u); at[o * 4 + 1] = (q.y || 0) + 0.02; at[o * 4 + 2] = (q.z || 0) + Math.cos((q.seed || 0) + s * 2.4) * 1.3 * Math.abs(u); at[o * 4 + 3] = k * (low ? 0.62 : 0.72); form[o * 4] = (q.w || 1) * (1 - Math.abs(u) * 0.22); form[o * 4 + 1] = (q.h || 1) * (1 - Math.abs(u) * 0.25); form[o * 4 + 2] = (q.seed || 0) + s * 7.3; for (let c = 0; c < 3; c++) tint[o * 3 + c] = day[c] + (nig[c] - day[c]) * b; }
      });
      for (const k of ['at', 'form', 'tint']) this.geo.attributes[k].needsUpdate = true;
    }
    clear() { for (const q of this.list) { q.max = 0; q.wait = Math.random() * 6; } }
  }

  // ---- Fog lying in a chasm: sheet under sheet of it, thicker and darker the deeper it lies, and black at the bottom. glow: a dim light far below, [red, green, blue, where along z, how wide]
  const PITFOG = new T3.ShaderMaterial({
    uniforms: shared({}), transparent: true, depthWrite: false, side: T3.DoubleSide,
    vertexShader: GLSL + `attribute vec2 lie;attribute vec4 warm;attribute float warmth,free;varying float vFree;varying vec3 vAt;varying vec2 vLie;varying vec4 vWarm;varying float vWidth;void main(){vec3 p=position;vFree=free;if(lie.x<.999)p.y+=1.2*(gn(p.xz*.42+lie.y*5.+vec2(wind.x*.09,0.))-.5)+.4*(gn(p.xz*1.3+lie.y*3.)-.5);vAt=p;vLie=lie;vWarm=warm;vWidth=warmth;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: GLSL + `varying float vFree;varying vec3 vAt;varying vec2 vLie;varying vec4 vWarm;varying float vWidth;
      void main(){ float h=vLie.x,t=wind.x,s=vLie.y;vec2 p=vAt.xz+vec2(t*(.34-.2*h),t*.05)+s*vec2(17.3,9.1);float n=gn(p*.24)*.55+gn(p*.62+vec2(t*.05,0.))*.3+gn(p*1.5)*.15;
        float a=h>.995?1.:smoothstep(.36-.2*h,.78-.1*h,n)*mix(.34,.66,h)*vFree;vec3 c=mix(vec3(.37,.385,.50),vec3(.03,.028,.055),smoothstep(0.,.7,h))*(.5+.95*n);
        float g=vWidth>0.?exp(-pow((vAt.z-vWarm.w)/vWidth,2.))*smoothstep(.25,1.,h)*(.55+.45*sin(t*.5+vAt.x*.21)*sin(vAt.x*.13-t*.23))*(.35+1.1*n):0.;c+=vWarm.rgb*max(g,0.);
        gl_FragColor=vec4(c,a); }`,
  });
  function pit(scene, x0, x1, z0, z1, top, bottom, abyss, glow) {
    const reach = (x, z) => { if (!abyss(x, z)) return 0; let m = 1.5; for (let i = 0; i < 12; i++) for (const d of [0.25, 0.5, 0.75, 1, 1.25]) if (d < m && !abyss(x + Math.sin(i * TAU / 12) * d, z + Math.cos(i * TAU / 12) * d)) m = d; return Math.max(0, (m - 0.25) / 1.25); }, seen = new Map(), room = (x, z) => { const k = x.toFixed(2) + z.toFixed(2); if (!seen.has(k)) seen.set(k, reach(x, z)); return seen.get(k); };
    const F = [], N = 11, P = [], A = [], W = [], K = []; for (let i = N - 1; i >= 0; i--) { const h = i / (N - 1), y = top + (bottom - top) * h; const nx = Math.ceil(x1 - x0), nz = 13, at = (a, b) => [x0 + (x1 - x0) * a / nx, z0 + (z1 - z0) * b / nz]; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) for (const [x, z] of [at(a, b), at(a, b + 1), at(a + 1, b + 1), at(a, b), at(a + 1, b + 1), at(a + 1, b)]) { P.push(x, y, z); F.push(room(x, z)); A.push(h, i * 1.37); W.push(...(glow ? glow.slice(0, 4) : [0, 0, 0, 0])); K.push(glow ? glow[4] : 0); } }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('free', new T3.Float32BufferAttribute(F, 1)); g.setAttribute('lie', new T3.Float32BufferAttribute(A, 2)); g.setAttribute('warm', new T3.Float32BufferAttribute(W, 4)); g.setAttribute('warmth', new T3.Float32BufferAttribute(K, 1)); const m = new T3.Mesh(g, PITFOG); m.renderOrder = 1; scene.add(m);
  }

  // ---- Birds. Every now and then a flock crosses the sky, of a kind that suits the map and the side of it. The eagles of the mountain circle instead
  // n: how many, span: wings from tip to tip in meters, v: meters a second, beat: wing beats a second, glide: how much of the time the wings are held still, form: wedge, loose, or wide apart
  // tones: body, wings, wing tips, head
  const BIRDS = {
    geese: { n: [7, 12], span: 1.9, v: 8.5, beat: 1.7, glide: 0.15, form: 'wedge', tones: ['#a89a88', '#7d6c5c', '#3c342f', '#2c2a2c'] },
    songbirds: { n: [14, 24], span: 0.85, v: 8, beat: 5, glide: 0.45, form: 'loose', tones: ['#5d78a8', '#3f5788', '#2c3d66', '#b8623a'] },
    swallows: { n: [10, 18], span: 0.95, v: 11, beat: 4.2, glide: 0.55, form: 'loose', tones: ['#e9e2d2', '#2f4470', '#22304f', '#2f4470'] },
    crows: { n: [8, 14], span: 1.35, v: 6.5, beat: 2.1, glide: 0.35, form: 'loose', tones: ['#1b1724', '#221c2f', '#15111d', '#1b1724'] },
    bats: { n: [14, 24], span: 0.95, v: 6, beat: 5.5, glide: 0, form: 'loose', wild: 1, tones: ['#2c2033', '#43304e', '#2c2033', '#2c2033'] },
    gulls: { n: [6, 10], span: 1.6, v: 6, beat: 1.5, glide: 0.6, form: 'wide', tones: ['#f4f3ee', '#c3cbd4', '#3a3d46', '#f8f6f0'] },
    ibises: { n: [6, 10], span: 1.8, v: 7.5, beat: 1.8, glide: 0.3, form: 'wedge', tones: ['#f6f1e6', '#f0eadb', '#26242a', '#2c2a30'] },
    eagles: { n: [2, 3], span: 3, v: 8, beat: 0.8, glide: 0.88, form: 'ring', tones: ['#5b412c', '#4a3524', '#2c2019', '#f2ece0'] },
  }, FLOCKS = { forest: [['songbirds', 'geese'], ['crows', 'bats']], village: [['swallows', 'geese'], ['crows', 'bats']], castle: [['geese', 'swallows'], ['crows', 'bats']], manor: [['swallows', 'songbirds'], ['bats', 'crows']], mountain: [['eagles'], ['crows']], harbor: [['gulls'], ['gulls']], temple: [['ibises', 'swallows'], ['bats', 'crows']] };
  class Birds {
    constructor() {
      // Seen from above, facing -z: a body, a tail, and two wings of two parts each. tone: which color
      const P = [], T = [], tri = (t, ...p) => { P.push(...p.flat()); T.push(t, t, t); }, N = this.max = 24;
      const nose = [0, 0.02, -0.46], neck = [[-0.05, 0.03, -0.3], [0.05, 0.03, -0.3], [0, -0.05, -0.3]], hip = [[-0.08, 0.05, 0.02], [0.08, 0.05, 0.02], [0, -0.07, 0.02]], tail = [[-0.1, 0.01, 0.5], [0.1, 0.01, 0.5]];
      for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; tri(3, nose, neck[i], neck[j]); tri(0, neck[i], hip[i], hip[j]); tri(0, neck[i], hip[j], neck[j]); }
      tri(0, hip[0], tail[0], tail[1]); tri(0, hip[0], tail[1], hip[1]); tri(0, hip[0], hip[2], tail[0]); tri(0, hip[1], tail[1], hip[2]); tri(0, hip[2], tail[1], tail[0]);
      for (const s of [-1, 1]) { const a = [s * 0.04, 0.04, -0.24], b = [s * 0.04, 0.04, 0.08], c = [s * 0.46, 0.05, -0.3], d = [s * 0.46, 0.05, 0.04], e = [s * 1, 0.05, -0.1], f = [s * 0.74, 0.05, 0.02]; tri(1, a, b, d); tri(1, a, d, c); tri(1, c, d, f); tri(2, c, f, e); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); this.off = new Float32Array(N * 4); this.own = new Float32Array(N * 2);
      const geo = instanced(g, N, { off: this.off, own: this.own }); geo.setAttribute('tone', new T3.Float32BufferAttribute(T, 1)); geo.instanceCount = 0;
      const U = this.U = shared({ head: { value: V(0, 0, 0) }, way: { value: new T3.Vector4(0, 1, 0, 0) }, kind: { value: new T3.Vector4(1, 2, 0, 0) }, hue: { value: [0, 1, 2, 3].map(() => new T3.Color()) }, f: SKY.uniforms.f });      // way: direction, lean, size. kind: half the span, beats, glide, wild
      this.mesh = shown(geo, new T3.ShaderMaterial({ uniforms: U, side: T3.DoubleSide,
        vertexShader: GLSL + `uniform vec3 head,hue[4];uniform vec4 way,kind;attribute vec4 off;attribute vec2 own;attribute float tone;varying vec3 vC,vAt;
          void main(){ float t=wind.x,a=own.x*6.283,rest=kind.z<=0.?1.:smoothstep(-.25,.25,sin(t*(.5+.35*own.y)+a*3.)+1.-2.*kind.z),ph=t*6.283*kind.y*(.9+.2*own.y)+a,x=abs(position.x);
            vec3 p=position;float up=sin(ph)*rest+.22*(1.-rest),late=sin(ph-.9)*rest+.3*(1.-rest);p.y+=up*.5*max(x-.04,0.)+late*.62*max(x-.46,0.);p.x*=1.-.16*abs(up)*x;p.y-=sin(ph)*rest*.06;
            p*=kind.x*way.w*(.9+.2*own.y);float roll=way.z+.12*sin(t*.9+a),c=cos(roll),s=sin(roll);p.xy=mat2(c,s,-s,c)*p.xy;
            vec3 o=off.xyz+vec3(.5*sin(t*.53+a),.35*sin(t*.71+a*2.),.6*sin(t*.47+a*1.7));o+=kind.w*vec3(1.1*sin(t*2.3+a*5.),.8*sin(t*2.9+a*3.),.9*sin(t*1.9+a*7.));p+=o;
            vec3 f=vec3(way.x,0.,way.y),r=vec3(-way.y,0.,way.x);vAt=head+r*p.x+vec3(0.,p.y,0.)-f*p.z;vC=hue[int(tone+.5)];gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);if(way.w<=.001)gl_Position=vec4(2.,2.,2.,1.); }`,
        fragmentShader: `uniform float f;varying vec3 vC,vAt;
          void main(){ vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt))),d=vAt-cameraPosition;float l=length(d);d/=l;if(dot(n,d)>0.)n=-n;float u=f<0.?smoothstep(-.55,.55,d.z):f,y=max(d.y,0.),b=.72+.26*max(0.,n.y)+.16*dot(n,normalize(vec3(.45,.2,-.6)));
            vec3 c=vC*mix(vec3(1.08,1.02,.94),vec3(.62,.58,.86),u)*b,sky=mix(mix(vec3(1.,.86,.66),vec3(.36,.68,.93),pow(y,.45)),mix(vec3(.42,.36,.55),vec3(.11,.06,.22),pow(y,.5)),u);gl_FragColor=vec4(mix(c,sky,smoothstep(45.,190.,l)*.7),1.); }` }));
      this.now = null; this.wait = 9;
    }
    clear() { this.now = null; this.mesh.visible = false; this.wait = 6 + Math.random() * 14; }
    // Sends a flock on its way. side: 0 over the sunny half of the map, 1 over the moonlit one
    go(world, name, side) {
      const r = Math.random, S = side === undefined ? (r() < 0.5 ? 0 : 1) : side, list = (FLOCKS[world.id] || [])[S]; if (!list) return; const K = BIRDS[name || list[Math.floor(r() * list.length)]], n = K.n[0] + Math.floor(r() * (K.n[1] - K.n[0] + 1)), m = S ? 1 : -1, O = this.off, W = this.own, gap = K.span;
      for (let i = 0; i < n; i++) { const o = i * 4, rank = Math.ceil(i / 2), s = i % 2 ? 1 : -1; let x, y, z;
        if (K.form === 'wedge') { x = s * rank * gap * 0.82; y = rank * 0.12; z = rank * gap * 0.95; } else if (K.form === 'ring') { x = (i - (n - 1) / 2) * 7; y = i * 2.6; z = i * 5 - 4; } else { const k = gap * (K.form === 'wide' ? 2.6 : 1.9) * Math.sqrt(n), a = i * 2.4, q = Math.sqrt((i + 0.5) / n); x = Math.cos(a) * q * k * 0.75; z = Math.sin(a) * q * k; y = (r() - 0.5) * k * 0.45; }
        O[o] = x + (r() - 0.5) * 0.5; O[o + 1] = y; O[o + 2] = z + (r() - 0.5) * 0.5; W[i * 2] = r(); W[i * 2 + 1] = r(); }
      const g = this.mesh.geometry; g.instanceCount = n; g.attributes.off.needsUpdate = g.attributes.own.needsUpdate = true; K.tones.forEach((c, i) => this.U.hue.value[i].set(c).convertLinearToSRGB()); this.U.kind.value.set(K.span / 2, K.beat, K.glide, K.wild || 0);
      const turn = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.7; this.now = { K, t: 0, x: (r() - 0.5) * world.w, y: 22 + r() * 9, z: m * (6 + r() * world.l * 0.55), dx: Math.cos(turn), dz: Math.sin(turn), bend: (r() - 0.5) * 0.006, a: r() * TAU, way: r() < 0.5 ? 1 : -1 }; this.mesh.visible = true;
    }
    update(dt, world) {
      if (!FLOCKS[world.id]) return; const q = this.now, U = this.U; if (!q) { if ((this.wait -= dt) <= 0) this.go(world); return; } q.t += dt; const K = q.K, FAR = 150;
      if (K.form === 'ring') {      // down from high above, a few rounds, and up again
        const T = 46, u = q.t / T; if (u >= 1) { this.end(); return; } const R = 19 + 5 * Math.sin(q.t * 0.17), a = q.a + q.way * q.t * K.v / 21, high = Math.pow(Math.abs(u * 2 - 1), 2.5); U.head.value.set(q.x * 0.3 + Math.cos(a) * R, 27 + high * 75, q.z * 0.8 + Math.sin(a) * R); U.way.value.set(-Math.sin(a) * q.way, Math.cos(a) * q.way, -0.38 * q.way, Math.min(1, (1 - high) * 5)); return;
      }
      const s = q.t * K.v - FAR, side = s * s * q.bend * 0.5, k = s * q.bend, l = Math.hypot(1, k); if (s >= FAR) { this.end(); return; }
      U.head.value.set(q.x + q.dx * s - q.dz * side, q.y + 2.2 * Math.sin(q.t * 0.35), q.z + q.dz * s + q.dx * side); U.way.value.set((q.dx - q.dz * k) / l, (q.dz + q.dx * k) / l, 0, Math.min(1, (FAR - Math.abs(s)) / 30));
    }
    end() { this.now = null; this.mesh.visible = false; this.wait = 22 + Math.random() * 38; }
  }

  class Weather {
    constructor(scene) { this.sky = clouds(); this.leaves = leaves(); this.wisps = new Wisps(); this.birds = new Birds(); this.all = [this.sky, this.leaves, this.wisps.mesh, this.birds.mesh]; scene.add(...this.all); }
    setWorld(world) {
      this.world = world; const open = !(world.ceil > 0), K = LEAVES[world.id] || (world.stage && open ? [40, LEAVES.forest[1], LEAVES.forest[2], 1] : null); WIND.y = open ? 1 : 0; this.dark = open ? (world.id === 'mountain' ? 0.26 : 0.34) : 0;
      this.sky.visible = open; this.leaves.visible = !!K; if (K) { const U = this.leaves.U; this.leaves.geometry.instanceCount = K[0]; U.size.value = 0.1 * K[3]; for (let i = 0; i < 3; i++) { U.day.value[i].set(K[1][i]).convertLinearToSRGB(); U.nig.value[i].set(K[2][i]).convertLinearToSRGB(); } }
      this.wisps.clear(); this.birds.clear();
    }
    update(time, dt, cam, fine, steady) {
      WIND.x = time; CLOUD.set(WIND.z * time * SPEED, WIND.w * time * SPEED, this.dark, 0.07); this.leaves.U.eye.value.set(cam.x, cam.y, cam.z); this.wisps.mesh.visible = fine > 0; if (fine > 0) this.wisps.update(dt, this.world, cam, 1); this.birds.update(dt, this.world);
    }
  }
  Weather.pit = pit; root.Weather = Weather;
})(window);
