// Surfaces: physically based materials. Each kind has a baked texture holding bumps, colour variation and roughness,
// made on the graphics chip when the page opens and projected from three sides, so no model needs unwrapping.
import * as THREE from 'three';

//            tile (m), bump, metal
const KINDS = {
  plaster: [.07, .5, 0], skin: [.05, .1, 0], cloth: [.013, .2, 0], hair: [.03, .9, 0], fur: [.015, .5, 0], wood: [.045, .65, 0], thatch: [.04, 1.3, 0], clay: [.045, .5, 0],
  stone: [.05, .9, 0], metal: [.05, .1, .85], leaf: [.03, .7, 0], grass: [.09, 1, 0], sand: [.16, .8, 0], paper: [.05, .25, 0], tiles: [.036, 1.3, 0], bark: [.045, 1.4, 0],
  cobble: [.11, 1.2, 0], planks: [.15, .8, 0], snow: [.14, .45, 0], feather: [.017, .55, 0], rock: [.2, 1.5, 0], wicker: [.022, 1.2, 0], gloss: [.05, .08, 0], brick: [.05, 1, 0], water: [.12, 1, 0], rug: [.02, .7, 0], soil: [.12, 1.1, 0],
};
export const KIND = Object.fromEntries(Object.keys(KINDS).map((k, i) => [k, i]));
const N = Object.keys(KINDS).length, SIZE = 512, list = i => Object.values(KINDS).map(k => k[i].toFixed(4)).join(',');
export const TIME = { value: 0 };
const P = { tP: { value: null }, uTime: TIME };

const BAKE = `precision highp float; varying vec2 vUv; uniform int K;
float h1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec2 h2(vec2 p){ return vec2(h1(p + 1.7), h1(p + 9.2)); }
float vn(vec2 p, vec2 f){ p *= f; vec2 i = floor(p), u = fract(p); u = u*u*(3.-2.*u); return mix(mix(h1(mod(i, f)), h1(mod(i + vec2(1,0), f)), u.x), mix(h1(mod(i + vec2(0,1), f)), h1(mod(i + 1., f)), u.x), u.y); }
float fb(vec2 p, vec2 f){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p + float(i) * .37, f); f *= 2.; a *= .5; } return s / .97; }
float rg(vec2 p, vec2 f){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * (1. - abs(2. * vn(p + float(i) * .37, f) - 1.)); f *= 2.; a *= .5; } return s / .97; }
vec3 vor(vec2 p, vec2 f){ p *= f; vec2 i = floor(p), u = fract(p); float a = 9., b = 9.; vec2 id; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), c = mod(i + g, f), o = g + .15 + .7 * h2(c) - u; float d = dot(o, o); if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), h1(id + 3.1)); }
// returns height, colour variation, roughness
vec3 S(vec2 p){ p = fract(p); float f1 = fb(p, vec2(4.)), f2 = fb(p + .3, vec2(9.)), g = vn(p, vec2(170.));
  if (K == 0) return vec3(.6 * f2 + .1 * g + .25 * f1, .8 + .35 * f1, .82 + .15 * f2);
  if (K == 1) return vec3(.5 * vn(p, vec2(110.)) + .4 * f2, .93 + .13 * f1, .5 + .16 * f2);
  if (K == 2) { vec2 u = p * 60.; float c = mod(floor(u.x) + floor(u.y), 2.), a = abs(sin(3.14159 * u.x)), b = abs(sin(3.14159 * u.y)); float w = c > .5 ? pow(a, .6) * (.55 + .45 * b) : pow(b, .6) * (.55 + .45 * a); return vec3(.35 * w + .8 * f1, .86 + .1 * w + .16 * f1, .88 + .1 * g); }
  if (K == 3) { float s = vn(p, vec2(80., 3.)) * .6 + vn(p, vec2(150., 5.)) * .4; return vec3(s + .3 * f1, .6 + .75 * s, .36 + .25 * s); }
  if (K == 4) { float s = vn(p + vec2(0., .05 * f1), vec2(56., 11.)) * .6 + vn(p, vec2(120., 22.)) * .4; return vec3(s + .3 * f2, .8 + .26 * s + .1 * f1, .88); }
  if (K == 5) { float w = p.x + .05 * f1 + .012 * sin(p.y * 6.28318); float r = abs(fract(w * 9.) - .5) * 2., l = vn(vec2(w, p.y), vec2(130., 4.)); return vec3(.35 * r + .5 * l, .62 + .3 * r + .28 * l, .58 + .25 * l); }
  if (K == 6) { float y = p.y * 5. + .35 * vn(p, vec2(34., 5.)), s = fract(y), l = vn(p, vec2(90., 5.)) * .6 + vn(p, vec2(170., 9.)) * .4; return vec3(l * .8 + .55 * (1. - s), .5 + .6 * l + .22 * s, .95); }
  if (K == 7) { float r = vn(p, vec2(2., 46.)); return vec3(.45 * r + .3 * f2 + .15 * g, .84 + .16 * r + .16 * f1, .72 + .2 * f2); }
  if (K == 8) { float c = rg(p, vec2(5.)); return vec3(.7 * f2 + .5 * c + .15 * g, .66 + .3 * f2 + .25 * c, .88); }
  if (K == 9) { vec3 v = vor(p, vec2(16.)); return vec3(v.x * .8 + .15 * vn(p, vec2(6., 150.)), .86 + .2 * f1, .24 + .2 * f2); }
  if (K == 10) { float m = abs(fract(p.x * 6.) - .5), v = abs(fract(p.y * 24. + m * 5.) - .5); return vec3(.5 * smoothstep(0., .12, m) + .25 * v + .3 * f2, .78 + .3 * f2 + .12 * v, .5 + .2 * f2); }
  if (K == 11) { float s = vn(p, vec2(110., 40.)), c = vor(p, vec2(26.)).x; return vec3(.5 * f2 + .35 * s + .3 * c, .55 + .45 * f2 + .3 * s, .94); }
  if (K == 12) { float r = .5 + .5 * sin(6.28318 * (p.y * 13. + 1.1 * fb(p, vec2(3.)))); return vec3(.42 * r + .3 * f1 + .14 * g, .84 + .12 * r + .14 * g, .92); }
  if (K == 13) return vec3(.5 * rg(p, vec2(30.)) + .3 * f2, .9 + .13 * f2, .88);
  if (K == 14) { float y = p.y * 7., r = floor(y), s = fract(y), x = p.x * 8. + mod(r, 2.) * .5, c = fract(x) - .5, t = sqrt(max(0., 1. - 4. * c * c)); float id = h1(vec2(mod(floor(x), 8.), r)); return vec3(.75 * t + .7 * (1. - s) + .1 * f2, (.62 + .4 * id + .16 * f2) * (.55 + .45 * smoothstep(0., .25, t)), .78); }
  if (K == 15) { float r = rg(p + vec2(.04 * f1, 0.), vec2(12., 3.)); return vec3(r + .25 * f2, .45 + .7 * r, .95); }
  if (K == 16) { vec3 v = vor(p, vec2(9.)); float e = smoothstep(.02, .3, v.y - v.x); return vec3(e * .9 + .2 * f2, (.6 + .4 * v.z) * (.45 + .55 * e) + .14 * f2, .8); }
  if (K == 17) { float x = p.x * 5., i = floor(x), c = fract(x), e = smoothstep(0., .035, min(c, 1. - c)), l = vn(p + vec2(0., h1(vec2(i))), vec2(100., 4.)), b = smoothstep(0., .006, abs(fract(p.y + h1(vec2(i, 4.))) - .5)); return vec3(.7 * e * b + .3 * l, (.62 + .28 * h1(vec2(i, 2.)) + .24 * l) * (.4 + .6 * e * b), .5 + .25 * l); }
  if (K == 18) return vec3(.8 * f1 + .1 * g, .94 + .08 * f1, .7);
  if (K == 19) { float y = p.y * 9., r = floor(y), x = p.x * 7. + mod(r, 2.) * .5, d = length(vec2(fract(x) - .5, fract(y) * .8)); return vec3(.9 * smoothstep(.62, .1, d) + .2 * vn(p, vec2(140., 20.)), .68 + .45 * smoothstep(.62, .2, d), .62); }
  if (K == 20) { float r = rg(p, vec2(3.)), s = vn(p + .06 * f1, vec2(3., 22.)); return vec3(r + .3 * s + .15 * f2, .55 + .4 * r + .22 * s, .92); }
  if (K == 21) { vec2 u = p * 14.; float c = mod(floor(u.x) + floor(u.y), 2.), a = abs(sin(3.14159 * u.x)), b = abs(sin(3.14159 * u.y)), w = c > .5 ? sqrt(b) * (.5 + .5 * a) : sqrt(a) * (.5 + .5 * b); return vec3(w, .45 + .65 * w, .8); }
  if (K == 22) return vec3(.3 * f2, .95 + .06 * f1, .24 + .1 * f2);
  if (K == 23) { float y = p.y * 12., r = floor(y), x = p.x * 6. + mod(r, 2.) * .5, a = fract(x), b = fract(y), e = smoothstep(0., .05, min(a, 1. - a)) * smoothstep(0., .1, min(b, 1. - b)); return vec3(.8 * e + .25 * f2, mix(1.05, .62 + .4 * h1(vec2(mod(floor(x), 6.), r)), e), .88); }
  if (K == 24) return vec3(.6 * fb(p, vec2(5., 9.)) + .5 * rg(p + .4, vec2(6., 11.)), 1., .06);
  if (K == 26) { vec3 v = vor(p, vec2(30.)); float e = v.z > .72 ? smoothstep(.42, .1, v.x) : 0.; return vec3(.6 * f2 + .5 * e + .12 * g, .66 + .4 * f2 + .16 * e, .94); }
  float s = vn(p, vec2(90.)); return vec3(s, .7 + .4 * s, .96); }
void main(){ float e = 1. / ${SIZE}.; vec3 a = S(vUv); float x = S(vUv + vec2(e, 0.)).x - S(vUv - vec2(e, 0.)).x, y = S(vUv + vec2(0., e)).x - S(vUv - vec2(0., e)).x;
  gl_FragColor = vec4(clamp(.5 - vec2(x, y) * 2.2, 0., 1.), a.y / 1.4, a.z); }`;

export function bake(r) {   // draw every surface once and keep them as layers of one texture
  const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false }), all = new Uint8Array(SIZE * SIZE * 4 * N), one = new Uint8Array(SIZE * SIZE * 4), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const m = new THREE.ShaderMaterial({ uniforms: { K: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); s.add(q);
  for (let i = 0; i < N; i++) { m.uniforms.K.value = i; r.setRenderTarget(rt); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, one); all.set(one, i * one.length); }
  r.setRenderTarget(null); rt.dispose(); m.dispose(); q.geometry.dispose();
  const t = new THREE.DataArrayTexture(all, SIZE, SIZE, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; P.tP.value = t;
}

const HEAD = `uniform highp sampler2DArray tP; uniform float uTime, uKind, uKind2, uBump; uniform mat4 modelViewMatrix; varying vec3 vOP, vON; varying float vMix;
const float TILE[${N}] = float[${N}](${list(0)}); const float BUMP[${N}] = float[${N}](${list(1)}); const float METAL[${N}] = float[${N}](${list(2)});
vec3 gD = vec3(0.); vec2 gS = vec2(1., .8); float gM = 0.;
void surface(int k, vec3 p, vec3 n, out vec3 d, out vec2 s){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z + 1e-5; float q = 1. / TILE[k], l = float(k);
  vec4 a = texture(tP, vec3(p.zy * q, l)), b = texture(tP, vec3(p.xz * q, l)), c = texture(tP, vec3(p.xy * q, l)); vec2 A = a.xy * 2. - 1., B = b.xy * 2. - 1., C = c.xy * 2. - 1.;
  d = (w.x * vec3(0., A.y, A.x) + w.y * vec3(B.x, 0., B.y) + w.z * vec3(C.x, C.y, 0.)) * BUMP[k]; s = a.zw * w.x + b.zw * w.y + c.zw * w.z; s.x *= 1.4; }`;

// kind: the surface. o: { color, vertex (colours per point), kind2 (blended in by the aMix attribute), world, sway, glow, side, relief:{map,normal,kinds,glowMap} }
const made = new Map();
export function mat(kind, o = {}) {
  const key = o.relief || o.own ? '' : JSON.stringify([kind, o]); if (key && made.has(key)) return made.get(key);
  const R = o.relief, m = new THREE.MeshStandardMaterial({ color: o.color || '#ffffff', vertexColors: !!o.vertex, roughness: 1, metalness: 1, side: o.side || THREE.FrontSide, envMapIntensity: o.env ?? 1 });
  if (R) { m.map = R.map; m.alphaTest = .5; m.alphaToCoverage = true; if (R.glowMap) { m.emissiveMap = R.glowMap; m.emissive.set('#ffffff'); m.emissiveIntensity = o.glow ?? 1.6; } }
  const own = { uKind: { value: KIND[kind] ?? 0 }, uKind2: { value: KIND[o.kind2] ?? 0 }, uBump: { value: o.bump ?? 1 }, uGlowLit: { value: 1 }, uSway: { value: o.sway || 0 }, ...(R ? { tN: { value: R.normal }, tK: { value: R.kinds } } : {}) };
  m.userData = { u: own, keep: !!key };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, P, own);
    s.vertexShader = `varying vec3 vOP, vON; varying float vMix; uniform float uTime, uSway; ${o.kind2 ? 'attribute float aMix;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMix = ${o.kind2 ? 'aMix' : '0.'}; vec3 q0 = vec3(0.), nn = objectNormal;
      #ifdef USE_INSTANCING
        q0 = instanceMatrix[3].xyz; nn = normalize(mat3(instanceMatrix) * nn);
      #endif
      vON = nn;`).replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vOP = (instanceMatrix * vec4(transformed, 1.)).xyz;
        ${o.sway ? 'transformed.x += uSway * position.y * position.y * (sin(uTime * 1.7 + q0.x * 40. + q0.z * 25.) + .5 * sin(uTime * 3.9 + q0.x * 90.));' : ''}
      #else
        vOP = transformed;
      #endif
      #include <project_vertex>`);
    s.fragmentShader = HEAD + (R ? 'uniform sampler2D tN; uniform sampler2D tK; uniform mat3 normalMatrix;' : '') + 'uniform float uGlowLit;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { ${R ? 'vec4 rn = texture2D(tN, vMapUv); vec3 on = normalize(rn.xyz * 2. - 1.); int k = int(texture2D(tK, vMapUv).r * 255. + .5);' : 'vec3 on = normalize(vON); int k = int(uKind + .5);'}
          surface(k, vOP, on, gD, gS); gM = METAL[k];
          ${o.kind2 ? 'vec3 d2; vec2 s2; int j = int(uKind2 + .5); surface(j, vOP, on, d2, s2); float mx = smoothstep(.25, .75, vMix + (s2.x - gS.x) * .35); gD = mix(gD, d2, mx); gS = mix(gS, s2, mx);' : ''}
          diffuseColor.rgb *= gS.x ${R ? '* mix(.45, 1., rn.a)' : ''}; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gS.y, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { ${R ? 'normal = normalize(normalMatrix * normalize(texture2D(tN, vMapUv).xyz * 2. - 1.));' : ''}
          vec3 dv = mat3(modelViewMatrix) * gD; float big = length(modelViewMatrix[0].xyz); normal = normalize(normal + dv / max(big, 1e-4) * uBump); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= uGlowLit;');
  };
  m.customProgramCacheKey = () => ['pbr', !!R, !!(R && R.glowMap), !!o.kind2, !!o.sway].join();
  if (key) made.set(key, m); return m;
}

// Water: a dark mirror of the sky with two sets of ripples sliding over each other
export function water(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .09, metalness: .0, envMapIntensity: o.env ?? 1.5 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, P);
    s.vertexShader = 'varying vec3 vWP; uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.z += .0011 * sin(position.x * 95. + uTime * 1.6) * sin(position.y * 60. - uTime * 1.1) + .0008 * sin(position.x * 180. - uTime * 2.3 + position.y * 40.);').replace('#include <fog_vertex>', '#include <fog_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = `uniform highp sampler2DArray tP; uniform float uTime; varying vec3 vWP;\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 p = vWP.xz; float l = ${KIND.water}.;
        vec2 a = texture(tP, vec3(p * vec2(6., 11.) + vec2(uTime * .035, uTime * .02), l)).xy + texture(tP, vec3(p * vec2(14., 23.) - vec2(uTime * .05, -uTime * .03), l)).xy - 1.; float far = 1. / (1. + .9 * vViewPosition.z);
        normal = normalize(normal + (viewMatrix * vec4(a.x, 0., a.y, 0.)).xyz * ${(o.chop ?? .55).toFixed(2)} * far); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { float f = texture(tP, vec3(vWP.xz * vec2(9., 15.) + uTime * .012, ${KIND.water}.)).x; diffuseColor.rgb *= .8 + .5 * f; }`); };
  m.customProgramCacheKey = () => 'water' + (o.chop ?? ''); return m;
}

// The sky: colour from top to horizon, stars, and soft clouds that drift
export function sky(stops, o = {}) {
  const c = i => new THREE.Color(stops[i][1]);
  return new THREE.ShaderMaterial({ depthWrite: false, fog: false, uniforms: { uTime: TIME, c0: { value: c(0) }, c1: { value: c(1) }, c2: { value: stops.length > 3 ? c(2) : c(1).lerp(c(2), .5) }, c3: { value: c(stops.length - 1) }, cover: { value: o.cover ?? .4 }, stars: { value: o.stars ? 1 : 0 }, lit: { value: new THREE.Color(o.lit || '#ffffff') }, gain: { value: o.gain ?? 1 }, sun: { value: new THREE.Vector2(...(o.sun || [0, .1])) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uTime, cover, stars, gain; uniform vec3 c0, c1, c2, c3, lit; uniform vec2 sun;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), u = fract(p); u = u*u*(3.-2.*u); return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+1.), u.x), u.y); }
      float f(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main(){ float y = clamp(1. - (vP.y + .02) / .66, 0., 1.); vec3 c = y < .4 ? mix(c0, c1, y / .4) : y < .74 ? mix(c1, c2, (y - .4) / .34) : mix(c2, c3, (y - .74) / .26);
        if (stars > 0.) { vec2 g = vP * 95.; vec2 i = floor(g); float s = h(i + 4.); vec2 o = fract(g) - .5 - (vec2(h(i), h(i + 2.)) - .5) * .7; c += stars * step(.9, s) * smoothstep(.09, .0, length(o)) * (.35 + 1.2 * h(i + 7.)) * smoothstep(.0, .2, vP.y) * (.8 + .2 * sin(uTime * 2. + s * 90.)); }
        vec2 q = vec2(vP.x * 3.2 + uTime * .006, vP.y * 8.); float d = f(q + f(q * .7) * .6), m = smoothstep(1. - cover, 1.35 - cover, d + .12) * smoothstep(-.02, .1, vP.y), e = clamp((d - f(q + normalize(sun - vP + 1e-4) * .16)) * 3. + .55, 0., 1.);
        c = mix(c, mix(mix(c1, c2, .4) * .82, lit, e), m * .85); gl_FragColor = vec4(c * gain, 1.); }` });
}

// Light from the whole sky, for reflections and soft shade
const envs = new Map();
export function surroundings(r, stops, ground, key) {
  if (envs.has(key)) return envs.get(key); const g = new THREE.PMREMGenerator(r), s = new THREE.Scene(), c = i => ({ value: new THREE.Color(stops[i][1]) });
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: c(0), b: c(1), d: c(stops.length - 1), e: { value: new THREE.Color(ground) } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 p; uniform vec3 a, b, d, e; void main(){ vec3 n = normalize(p); float y = n.y; vec3 c = y > 0. ? mix(mix(d, b, smoothstep(0., .35, y)), a, smoothstep(.3, .9, y)) : mix(d, e, smoothstep(0., .12, -y)); c += vec3(2.5, 2.2, 1.8) * smoothstep(.86, .98, dot(n, normalize(vec3(-.55, .7, .5)))) * d; gl_FragColor = vec4(c, 1.); }' });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), m)); const t = g.fromScene(s, .02).texture; g.dispose(); envs.set(key, t); return t;
}
