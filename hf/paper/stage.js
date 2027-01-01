// Adapted from Lemo-Opuscar demo code (MIT, see LICENSE-lemo-opuscar.txt)
// Lightbox stage: scene + top LED key light (casting shadows downward) + ambient light + backlight uniforms + camera
import * as THREE from 'three';
import { vnoise } from './lib.js';

export function stage(o = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(o.bg || '#000');
  const U = {
    uLight: { value: new THREE.Vector3(...(o.light || [0, .05, -.12])) }, uLightR: { value: o.lightR ?? .14 },
    uLightCol: { value: new THREE.Color(o.lightCol || '#ffe0a8') }, uLit: { value: 1 },
    uFloor: { value: o.floor ?? .22 }, uBeamO: { value: new THREE.Vector3(0, 0, 0) }, uBeamD: { value: new THREE.Vector3(0, .05, .3) }, uBeamCol: { value: new THREE.Color(o.beamCol || '#ffcf86') },
  };
  const cam = new THREE.PerspectiveCamera(o.fov ?? 26, o.aspect || 9 / 16, .01, 30);
  // Top LED: shines from above the front of the box toward the lower back, so shadows fall on the paper layers behind
  const key = new THREE.SpotLight(o.keyCol || '#ffeedd', o.key ?? 2.2, 0, o.keyAngle ?? .75, 1, 0);
  key.position.set(...(o.keyPos || [0, .34, .3])); key.target.position.set(...(o.keyTarget || [0, -.04, -.08]));
  key.castShadow = true; key.shadow.mapSize.set(o.shadowMap || 2048, o.shadowMap || 2048); key.shadow.bias = -.0008; key.shadow.normalBias = 0;
  key.shadow.radius = o.shadowR ?? 10; key.shadow.blurSamples = 20; key.shadow.camera.near = .05; key.shadow.camera.far = 3;
  scene.add(key, key.target);
  const amb = new THREE.AmbientLight(o.ambCol || '#9fb0d8', o.amb ?? .5); scene.add(amb);
  const layers = [];
  return {
    scene, U, cam, key, amb, layers, base: { key: o.key ?? 2.2, amb: o.amb ?? .5 },
    add(...ms) { for (const m of ms) { scene.add(m); if (m.material?.userData?.u) layers.push(m); } return ms[0]; },
  };
}

// Camera: position / look-at point + handheld micro-motion
export function aim(cam, p, t, o = {}) {
  const h = o.hand ?? .0006, f = o.handF ?? .35;
  cam.position.set(p[0] + (vnoise(t * f + 3) - .5) * h, p[1] + (vnoise(t * f + 17) - .5) * h, p[2]);
  cam.lookAt(p[3] + (vnoise(t * f * .8 + 40) - .5) * h * .6, p[4] + (vnoise(t * f * .8 + 55) - .5) * h * .6, p[5]);
  if (o.roll) cam.rotateZ(o.roll);
  if (o.fov && cam.fov !== o.fov) { cam.fov = o.fov; cam.updateProjectionMatrix(); }
}
export const dist = (cam, z) => cam.position.z - z;

// Daylight, dusk or moonlight: a sun that casts shadows, light from the sky, and a rim from behind
export function daylight(o) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, o.aspect, .02, 12), wide = o.aspect > 1, L = o.L; scene.background = new THREE.Color(L.fog); scene.fog = new THREE.Fog(L.fog, .8, L.far); scene.environment = o.env; scene.environmentIntensity = L.env * .88;
  const U = { uLight: { value: new THREE.Vector3(0, .02, -.14) }, uLightR: { value: .3 }, uLightCol: { value: new THREE.Color('#ffffff') }, uLit: { value: .3 }, uFloor: { value: .4 }, uBeamO: { value: new THREE.Vector3() }, uBeamD: { value: new THREE.Vector3(0, .05, .3) }, uBeamCol: { value: new THREE.Color('#ffcf86') } };
  const key = new THREE.DirectionalLight(L.key, L.k * 1.12), S = wide ? .5 : .36; key.position.set(...L.from).normalize().multiplyScalar(1.6).add(key.target.position.set(0, -.03, -.1)); key.castShadow = true; key.shadow.mapSize.set(o.shadowMap, o.shadowMap); key.shadow.bias = -.0006; key.shadow.normalBias = .0012; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: .3, far: 3 });
  const amb = new THREE.HemisphereLight(L.up, L.down, L.a * .8), rim = new THREE.DirectionalLight(L.rim, L.r); rim.position.set(L.from[0] > 0 ? -.6 : .6, .5, -.7); scene.add(key, key.target, amb, rim);
  return { scene, U, cam, key, amb };
}

// Release the GPU resources in the scene
export function dispose(scene) {
  scene.traverse(o => {
    if (o.userData.kept) { o.material.dispose(); if (o.userData.flex) o.geometry.dispose(); return; }
    if (o.isInstancedMesh) { o.dispose(); if (o.geometry.userData.kept) return; }
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) { if (m.userData.keep) continue; for (const k of ['map', 'emissiveMap', 'alphaMap', 'bumpMap']) m[k]?.dispose?.(); m.dispose(); }
    if (o.customDepthMaterial) o.customDepthMaterial.dispose();
  });
}
