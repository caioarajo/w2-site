import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, damp, displace, ease, studio, type Model } from './kit';
import { contours } from './lp-paths';

type Make = (renderer: THREE.WebGLRenderer) => Model;
const CREAM = '#faf6ef', NAVY = '#182c52', DEEP = '#0c1830', GOLD = '#e0a951', ROSE = '#c98f8a';
const HEIGHT = 1.9, K = HEIGHT / 293; // o monograma tem 1,9 de altura e ~1,38 de largura
const FIT: [number, number] = [2.05, 4.6];
const add = <M extends THREE.Material | THREE.Material[]>(g: THREE.BufferGeometry, m: M, parent: THREE.Object3D) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };
const rnd = (i: number, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const step = (a: number, b: number, x: number) => ease((x - a) / (b - a));

/* ---- Monograma ---- */
const loops = contours.map((s) => s.split(',').map((q) => { const [x, y] = q.split(' ').map(Number); return new THREE.Vector2((x - 106.75) * K, (146.5 - y) * K); }));
const outline = () => {
  const [l, p, hole, foot] = loops.map((v) => new THREE.Shape(v));
  p.holes.push(new THREE.Path(hole.getPoints()));
  return [l, p, foot];
};
const solid = (depth: number, bevel: number) => toCreasedNormals(mergeGeometries(outline().map((s) => new THREE.ExtrudeGeometry(s, {
  depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.9, bevelSegments: 6,
}))).translate(0, 0, -depth / 2), 0.7);

/** Distância até a borda do monograma (positiva dentro), em uma grade que também vira textura. */
const GX = 170, GY = 220, BX = 0.85, BY = 1.1;
let grid: Float32Array | null = null;
function sdfGrid() {
  if (grid) return grid;
  grid = new Float32Array(GX * GY);
  const seg = loops.flatMap((v) => v.map((a, i) => [a, v[(i + 1) % v.length]] as const));
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const x = -BX + ((i + 0.5) / GX) * 2 * BX, y = -BY + ((j + 0.5) / GY) * 2 * BY;
    let best = 9, inside = false;
    for (const [a, b] of seg) {
      const ex = b.x - a.x, ey = b.y - a.y, t = Math.min(1, Math.max(0, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1)));
      const dx = x - a.x - ex * t, dy = y - a.y - ey * t, d = dx * dx + dy * dy;
      if (d < best) best = d;
      if (a.y > y !== b.y > y && x < a.x + (ex * (y - a.y)) / ey) inside = !inside;
    }
    grid[j * GX + i] = Math.sqrt(best) * (inside ? 1 : -1);
  }
  return grid;
}
function sdf(x: number, y: number) {
  const g = sdfGrid(), u = ((x + BX) / (2 * BX)) * GX - 0.5, v = ((y + BY) / (2 * BY)) * GY - 0.5;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= GX - 1 || j >= GY - 1) return -0.2;
  const f = u - i, h = v - j, k = j * GX + i;
  return (g[k] * (1 - f) + g[k + 1] * f) * (1 - h) + (g[k + GX] * (1 - f) + g[k + GX + 1] * f) * h;
}
function sdfTexture() {
  const t = new THREE.DataTexture(Uint16Array.from(sdfGrid(), (v) => THREE.DataUtils.toHalfFloat(v)), GX, GY, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
const SDF_GLSL = `uniform sampler2D uSdf; float logo(vec2 p){ vec2 u = vec2(p.x / ${(2 * BX).toFixed(3)}, p.y / ${(2 * BY).toFixed(3)}) + .5; vec2 c = clamp(u, .01, .99); return texture2D(uSdf, c).r - length(u - c) * 2.; }`;

/** Ouro polido com luz quente. */
const goldStudio = (r: THREE.WebGLRenderer) => studio(r, '#0a0d18', [['#fff4df', 8, 6, 1.6, 0, 6, 3], ['#ffffff', 5, 1.2, 7, -6, 1, 3], ['#ffd9a8', 5, 1.4, 7, 6, 0, 2], ['#ffcf90', 2.4, 6, 2, 0, -6, 3], ['#fff1d8', 2.6, 7, 4, -1, 1.5, 8]]);
const gold = (env: THREE.Texture, o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.2, envMap: env, envMapIntensity: 1.25, ...o });

/** Pétala curva: `len` de comprimento a partir da origem, inclinada por `tilt`. */
function petal(w: number, len: number, tilt: number, cup: number, nu = 4, nv = 5, tip = 0.75) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv, prof = Math.pow(Math.sin(Math.PI * Math.pow(0.06 + v * 0.9, tip)), 0.7);
    const bend = tilt - v * v * 0.5, r = len * v;
    pos.push(u * w * prof, r * Math.cos(bend), r * Math.sin(bend) + cup * u * u * w * prof);
    const s = 0.62 + 0.38 * v; col.push(s, s, s);
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* 1. PÉTALAS: voam em redemoinho e pousam formando o monograma */
const petals: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#5a6484', [['#fff3e2', 5, 6, 3, -1, 6, 3], ['#ffffff', 2.5, 2, 6, -6, 1, 4], ['#ffc9b8', 2.5, 2, 6, 6, 0, 2]]);
  const N = 3000, EXTRA = 170, home = new Float32Array((N + EXTRA) * 4), look = new Float32Array((N + EXTRA) * 4), tint = new Float32Array((N + EXTRA) * 3);
  const tones = [CREAM, '#fff1e6', '#f3cfc6', '#e6aaa2', ROSE, '#f0d3a4'].map((c) => new THREE.Color(c));
  for (let n = 0, i = 0; n < N + EXTRA; i++) {
    const x = (rnd(i, 1) - 0.5) * 1.5, y = (rnd(i, 2) - 0.5) * 2, d = sdf(x, y), free = n >= N;
    if (!free && d < 0.008) continue;
    home.set([x, y, (rnd(i, 3) - 0.3) * 0.08, free ? 0.055 : Math.min(0.062, 0.022 + d * 0.62) * (0.85 + rnd(i, 4) * 0.3)], n * 4);
    look.set([rnd(i, 5) * 6.283, 0.35 + rnd(i, 6) * 1.7, rnd(i, 7), free ? 0 : 1], n * 4);
    tones[Math.floor(Math.pow(rnd(i, 8), 1.3) * tones.length)].toArray(tint, n * 3); n++;
  }
  const base = petal(0.62, 1, 0.35, 0.35, 4, 5, 0.62).translate(0, -0.5, 0), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes = { ...base.attributes }; geo.instanceCount = N + EXTRA;
  geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 4)); geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4)); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  const U = { uT: { value: 0 }, uAge: { value: 0.9 }, uHit: { value: new THREE.Vector2(0, -1) }, uP: { value: new THREE.Vector3(9, 9, 0) }, uOn: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color('#ffe9df'), sheenRoughness: 0.4, envMap: env.texture, envMapIntensity: 0.75 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aHome, aLook; attribute vec3 aTint; varying vec3 vTint; uniform float uT, uAge, uOn; uniform vec2 uHit; uniform vec3 uP;
        mat3 rot(vec3 r){ vec3 s = sin(r), c = cos(r);
          return mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.) * mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y) * mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x); }`)
      .replace('#include <beginnormal_vertex>', `
        float wait = distance(aHome.xy, uHit) * .45;
        float e = (1. - smoothstep(0., .7, uAge - wait * .5) + smoothstep(0., 1.7, uAge - 1.7 - wait - aLook.z * .7)) * aLook.w;
        float near = smoothstep(.34, 0., distance(aHome.xy, uP.xy)) * uOn * e;
        float fall = fract(aLook.z + uT * (.07 + .05 * fract(aLook.x))), a = aLook.x + uT * (.55 + .5 * fract(aLook.x * 3.)) + fall * 3.;
        vec3 air = vec3(cos(a) * aLook.y, mix(1.75, -1.75, fall) + sin(a * 2.) * .1, sin(a) * aLook.y * .75);
        vec3 tum = vec3(a * 1.7, a * 1.1 + aLook.x, a * .6);
        vec3 rest = vec3((fract(aLook.x * 7.) - .5) * .7 + sin(uT * 1.3 + aLook.x * 4.) * .07, (fract(aLook.x * 11.) - .5) * .7, aLook.x);
        mat3 R = rot(mix(tum, rest, e) + near * vec3(1.1, .8, 0.));
        float size = aHome.w * mix(.055 / aHome.w * sin(fall * 3.14159) * 1.15, 1., e);
        vTint = aTint;
        vec3 objectNormal = R * normal;`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = R * position * size + mix(air, aHome.xyz, e);
        transformed.z += near * .22 + sin(e * 3.14159) * .35 * aLook.w; transformed.xy += (aHome.xy - uP.xy) * near * .25;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  const o = add(geo, mat, root); o.frustumCulled = false;
  const sun = new THREE.DirectionalLight('#fff0dc', 2.2); sun.position.set(-2, 2.5, 3.5); root.add(sun);
  return {
    root, background: NAVY, toneMapping: THREE.NeutralToneMapping, turn: 1, fit: FIT,
    update({ t, dt, p, hover }) { U.uT.value = t; U.uAge.value += dt; U.uP.value.copy(p); U.uOn.value = hover; },
    tap(p) { if (U.uAge.value < 4.8) return; U.uHit.value.set(p.x, p.y); U.uAge.value = 0; },
    dispose() { env.dispose(); base.dispose(); },
  };
};

/* 2. JARDIM: o monograma floresce */
const garden: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#b9b4ac', [['#ffffff', 4, 6, 4, -2, 6, 3], ['#fff1df', 2.4, 3, 6, 6, 1, 4], ['#6f7a68', 1, 8, 3, 0, -6, 2]]);
  const rose = mergeGeometries([[3, 0.34, 1.3, 0.3], [4, 0.52, 1.05, 0.38], [5, 0.74, 0.72, 0.46], [6, 0.95, 0.36, 0.52]].flatMap(([n, len, tilt, w], l) =>
    Array.from({ length: n }, (_, i) => petal(w, len, tilt, 0.5, 4, 4, 0.55).rotateZ((i / n) * 6.283 + l * 0.7).translate(0, 0, 0.18 - l * 0.05))));
  const daisy = mergeGeometries([...Array.from({ length: 6 }, (_, i) => petal(0.34, 0.95, 0.28, 0.3, 3, 4, 0.6).rotateZ((i / 6) * 6.283)), new THREE.SphereGeometry(0.2, 10, 8).toNonIndexed().translate(0, 0, 0.1)].map((g) => {
    if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [1, 0.72, 0.3]).flat(), 3));
    g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g;
  }));
  const leaf = petal(0.3, 1, 0.3, 0.55, 2, 5, 0.8);
  type Spot = { x: number; y: number; r: number; d: number; i: number };
  const spots: Spot[] = [];
  for (const [r, tries] of [[0.115, 900], [0.082, 1500], [0.056, 3200], [0.036, 6000], [0.025, 7000]]) for (let i = 0; i < tries; i++) {
    const x = (rnd(i, r * 100) - 0.5) * 1.5, y = (rnd(i, r * 100 + 5) - 0.5) * 2, d = sdf(x, y);
    if (d < r * 0.5 || spots.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (0.7 * (s.r + r)) ** 2)) continue;
    spots.push({ x, y, r, d, i });
  }
  const U = { uAge: { value: 0 }, uHit: { value: new THREE.Vector2(-0.3, -1) }, uT: { value: 0 }, uP: { value: new THREE.Vector3(9, 9, 0) }, uOn: { value: 0 } };
  const grow = <M extends THREE.Material>(m: M, late: number) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, { uLate: { value: late } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aAt; uniform float uAge, uT, uOn, uLate; uniform vec2 uHit; uniform vec3 uP;')
        .replace('#include <begin_vertex>', `
          float born = clamp((uAge - .3 - uLate - distance(aAt.xy, uHit) * .95 - aAt.z * .25) / 1.1, 0., 1.), q = born - 1.;
          float g = 1. + 2.2 * q * q * q + 1.2 * q * q; g *= 1. - smoothstep(0., .25, .28 - uAge) * 1.;
          g *= 1. + .22 * uOn * smoothstep(.3, 0., distance(aAt.xy, uP.xy)) + .025 * sin(uT * 1.6 + aAt.x * 9. + aAt.z * 6.);
          vec3 transformed = position; transformed.xy *= mix(.35, 1., born); transformed.z *= mix(1.7, 1., born); transformed *= max(g, .0001);`);
    };
    m.customProgramCacheKey = () => `jardim${late}`;
    return m;
  };
  const cloth = (o: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.6, sheen: 0.5, sheenRoughness: 0.5, envMap: env.texture, envMapIntensity: 0.62, ...o });
  const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 0, 1), nor = new THREE.Vector3(), c = new THREE.Color();
  const plant = (g: THREE.BufferGeometry, m: THREE.Material, list: Spot[], colors: string[], late: number, leafy = false) => {
    const mesh = new THREE.InstancedMesh(g, m, list.length), at = new Float32Array(list.length * 3);
    list.forEach((s, i) => {
      const e = 0.015, gx = sdf(s.x + e, s.y) - sdf(s.x - e, s.y), gy = sdf(s.x, s.y + e) - sdf(s.x, s.y - e), l = Math.hypot(gx, gy) || 1, out = 1 - Math.min(1, s.d / 0.1);
      nor.set((-gx / l) * out * 0.75, (-gy / l) * out * 0.75, 1).normalize();
      dummy.position.set(s.x, s.y, leafy ? 0.03 : 0.05 + Math.min(0.1, s.d) * 0.9);
      dummy.quaternion.setFromUnitVectors(up, nor); dummy.rotateZ(leafy ? Math.atan2(-gy, -gx) - Math.PI / 2 + (rnd(s.i, 40) - 0.5) * 1.5 : rnd(s.i, 41) * 6.283);
      dummy.scale.setScalar(s.r * (leafy ? 1 : 1.18)); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, c.set(colors[Math.floor(rnd(s.i, 42) * colors.length)]).offsetHSL((rnd(s.i, 43) - 0.5) * 0.02, 0, (rnd(s.i, 44) - 0.5) * 0.06));
      at.set([s.x, s.y, rnd(s.i, 45)], i * 3);
    });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3)); mesh.customDepthMaterial = grow(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), late); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = !leafy; root.add(mesh);
    return mesh;
  };
  const big = spots.filter((s) => s.r > 0.05), small = spots.filter((s) => s.r <= 0.05);
  const meshes = [
    plant(rose, grow(cloth(), 0.35), big, ['#d98f8b', '#e7b3a8', '#fbeee2', '#b9545c', '#f4d3c4', '#fff7ec'], 0.35),
    plant(daisy, grow(cloth(), 0.6), small, ['#fffaf2', '#f6dcc9', '#e9b9ae', '#f1cf8d'], 0.6),
  ];
  const edge: Spot[] = [];
  loops.forEach((v) => { let run = 0; v.forEach((a, i) => { const b = v[(i + 1) % v.length], len = a.distanceTo(b); for (; run < len; run += 0.034) { const n = edge.length; edge.push({ x: a.x + ((b.x - a.x) * run) / len, y: a.y + ((b.y - a.y) * run) / len, r: 0.055 + rnd(n, 50) * 0.045, d: 0, i: n }); } run -= len; }); });
  meshes.push(plant(leaf, grow(cloth({ sheen: 0 }), 0), edge, ['#5f7a55', '#7d9470', '#48644a', '#93a583'], 0, true));
  const moss = add(solid(0.05, 0.02), new THREE.MeshStandardMaterial({ color: '#4c6449', roughness: 0.95, envMap: env.texture, envMapIntensity: 0.5 }), root); moss.receiveShadow = moss.castShadow = true;
  const wall = add(new THREE.PlaneGeometry(14, 10), new THREE.ShadowMaterial({ opacity: 0.17 }), root); wall.position.z = -0.1; wall.receiveShadow = true;
  const sun = new THREE.DirectionalLight('#fff3e0', 2.3); sun.position.set(-2, 2.8, 4); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 6; sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 1, far: 9 }); root.add(sun);
  return {
    root, background: '#f1e7da', toneMapping: THREE.NeutralToneMapping, turn: 1, fit: FIT,
    update({ t, dt, p, hover }) { U.uAge.value += dt; U.uT.value = t; U.uP.value.copy(p); U.uOn.value = hover; },
    tap(p) { U.uHit.value.set(p.x, p.y); U.uAge.value = 0; },
    dispose() { env.dispose(); sun.dispose(); meshes.forEach((m) => m.dispose()); },
  };
};

/* 3. ALIANÇAS: duas alianças entrelaçadas no L */
const rings: Make = (renderer) => {
  const root = new THREE.Group(), env = goldStudio(renderer);
  add(solid(0.13, 0.014), new THREE.MeshPhysicalMaterial({ color: '#f7f0e4', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env.texture, envMapIntensity: 0.85 }), root);
  const lace = new THREE.Group(); lace.position.set(-0.408, 0.63, 0); root.add(lace);
  // perfil de aliança: por fora abaulado, por dentro reto
  const band = (R: number) => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * 6.2832; pts.push(new THREE.Vector2(R + Math.cos(a) * (Math.cos(a) > 0 ? 0.03 : 0.016), Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.7) * 0.047)); } return new THREE.LatheGeometry(pts, 160); };
  const one = new THREE.Group(), two = new THREE.Group(); lace.add(one, two);
  add(band(0.36), gold(env.texture, { roughness: 0.1 }), one);
  add(band(0.33).rotateX(Math.PI / 2), gold(env.texture, { roughness: 0.1, color: '#f0c27a' }), two); two.position.set(0.52, 0.06, 0);
  // solitário: brilhante facetado com garras
  const stone = new THREE.Group(), gem = new THREE.LatheGeometry([[0, -0.085], [0.045, -0.042], [0.088, 0], [0.083, 0.012], [0.05, 0.036], [0, 0.038]].map(([x, y]) => new THREE.Vector2(x, y)), 12).toNonIndexed(); gem.computeVertexNormals();
  add(gem, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, metalness: 0.15, flatShading: true, envMap: env.texture, envMapIntensity: 3.4, iridescence: 1, iridescenceIOR: 1.9, transparent: true, opacity: 0.93 }), stone);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; add(new THREE.CapsuleGeometry(0.0075, 0.1, 4, 8).rotateX(0).translate(Math.cos(a) * 0.082, -0.035, Math.sin(a) * 0.082), gold(env.texture), stone); }
  const spinTwo = new THREE.Group(); two.add(spinTwo); spinTwo.add(stone); stone.position.set(0, 0.43, 0);
  const glint = add(new THREE.PlaneGeometry(0.75, 0.75), new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float k; varying vec2 v; void main(){ vec2 a = abs(v); float s = (.004 / (a.x + .012) * exp(-a.y * 5.) + .004 / (a.y + .012) * exp(-a.x * 5.) + .05 * exp(-dot(v, v) * 40.)); s *= smoothstep(1., .5, max(a.x, a.y)); gl_FragColor = vec4(vec3(1., .93, .8) * s * k * 3., 1.); }',
  }), stone); glint.position.set(0, 0.03, 0.09);
  const N = 420, dust = new Float32Array(N * 3).map((_, i) => (rnd(i, 60) - 0.5) * [4.4, 3.2, 2.4][i % 3]);
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)), new THREE.PointsMaterial({ color: '#ffd596', size: 0.011, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); root.add(motes);
  const sun = new THREE.DirectionalLight('#fff2dc', 1.6); sun.position.set(-2, 3, 4); root.add(sun);
  root.scale.setScalar(0.9); root.position.y = -0.09;
  let kick = 1.6, turn = 0, age = 0;
  return {
    root, background: DEEP, bloom: [0.35, 0.6, 0.95], turn: 1, fit: FIT,
    update({ t, dt, p, hover }) {
      age += dt; kick *= Math.exp(-dt * 0.9); turn += dt * (0.25 + kick * 9);
      const drop = Math.max(0, 1 - age / 1.1), fall = drop * drop * 1.6;
      one.rotation.set(0.3 + Math.sin(t * 0.9) * 0.1 + Math.sin(turn * 1.3) * kick * 0.12, 0, -0.1 + Math.cos(t * 0.7) * 0.07); one.position.y = fall + Math.sin(t * 0.9) * 0.015;
      two.rotation.set(Math.sin(t * 0.8) * 0.1, Math.sin(t * 0.6) * 0.35 + (hover ? (p.x + 0.4) * 0.25 * hover : 0), 0); two.position.y = 0.06 + fall + Math.sin(t * 0.8 + 1) * 0.015;
      spinTwo.rotation.z = -0.35 + Math.sin(t * 0.5) * 0.12 + Math.sin(turn) * Math.min(1, kick) * 1.4;
      stone.children.forEach((c) => { if (c !== glint) c.rotation.y = turn * 0.7; });
      const s = Math.pow(Math.max(0, Math.sin(t * 1.7)), 14) + Math.min(1.5, kick * 1.2);
      (glint.material as THREE.ShaderMaterial).uniforms.k.value = 0.25 + s; glint.rotation.z = -spinTwo.rotation.z;
      motes.rotation.y = t * 0.03;
    },
    tap() { kick = 1.6; },
    dispose: () => env.dispose(),
  };
};

/* 4. VÉU DE SEDA: o tecido marca o monograma e escorrega para revelar o ouro */
const veil: Make = (renderer) => {
  const root = new THREE.Group(), env = goldStudio(renderer), soft = studio(renderer, '#6b6f80', [['#ffffff', 5, 5, 3, -3, 6, 2], ['#ffffff', 2, 1.6, 7, -6, 0, 3], ['#2b3350', 1, 3, 7, 6, -1, 3], ['#ffe2c4', 2, 6, 1.4, 1, -6, 3]]);
  add(solid(0.09, 0.014), gold(env.texture, { envMapIntensity: 2.1, roughness: 0.27 }), root);
  const map = sdfTexture();
  const U = { uT: { value: 0 }, uOff: { value: 0 }, uShift: { value: 0 }, uP: { value: new THREE.Vector3(9, 9, 0) }, uOn: { value: 0 }, uSdf: { value: map } };
  const glsl = `${SDF_GLSL} uniform float uT, uOff, uShift, uOn; uniform vec3 uP;
    float disp(vec3 p){
      vec2 q = p.xy + vec2(0., uShift);
      float body = smoothstep(-.11, .03, logo(q)) * (1. - smoothstep(0., .22, uOff));
      float hang = (1. - body * .75), x = p.x + sin(p.y * 1.4 + uT * .35) * .07;
      float n = sin(x * 9. + vnoise(vec3(p.xy * 1.3, uT * .18)) * 5.) * .035 + (vnoise(vec3(p.x * 6., p.y * 1.6 - uT * .25, uT * .2)) - .5) * .1;
      n += sin(p.y * 5. + uT * 7. + p.x * 2.) * .16 * smoothstep(0., .4, uOff);
      n += (vnoise(vec3(q * 14., 3.)) - .5) * .012 * body;
      return n * hang + body * .15 + .3 * smoothstep(0., .1, uOff) + .06 * uOn * exp(-dot(q - uP.xy, q - uP.xy) * 9.);
    }`;
  const silk = displace(new THREE.MeshPhysicalMaterial({ color: '#f1e6d8', side: THREE.DoubleSide, roughness: 0.36, sheen: 1, sheenRoughness: 0.3, sheenColor: new THREE.Color('#fff6ea'), envMap: soft.texture, envMapIntensity: 1.05 }), U, glsl);
  const cloth = add(new THREE.PlaneGeometry(2.15, 2.5, 230, 270), silk, root); cloth.frustumCulled = false; cloth.position.z = 0.03;
  const sun = new THREE.DirectionalLight('#fff3e2', 1.9); sun.position.set(-3, 1.8, 1.7); root.add(sun);
  root.scale.setScalar(0.92);
  let covered = true, k = 0, wait = 2.6;
  return {
    root, background: NAVY, bloom: [0.18, 0.6, 1], toneMapping: THREE.NeutralToneMapping, turn: 1, fit: [2.6, 5],
    update({ t, dt, p, hover }) {
      wait -= dt; if (wait < 0) { covered = !covered; wait = covered ? 4 : 6; }
      const goal = covered ? 0 : 1; k += Math.sign(goal - k) * Math.min(Math.abs(goal - k), dt / (covered ? 1.7 : 1.3));
      U.uT.value = t; U.uOff.value = k; U.uP.value.copy(p); U.uOn.value = hover;
      // sai caindo; volta descendo de cima
      const fall = covered ? Math.pow(k, 2) * 4.4 : -Math.pow(k, 2) * 4.4;
      cloth.position.y = fall; U.uShift.value = fall; cloth.visible = k < 0.995; cloth.rotation.z = k * (covered ? 0.12 : -0.18);
    },
    tap() { covered = !covered; wait = 6; },
    dispose() { env.dispose(); soft.dispose(); map.dispose(); },
  };
};

/* 5. LACRE DE CERA: o sinete carimba o convite */
const seal: Make = (renderer) => {
  const root = new THREE.Group(), env = studio(renderer, '#6f675d', [['#ffffff', 7, 5, 1.6, -2, 6, 3], ['#fff0da', 4, 1.4, 6, -6, 1, 4], ['#ffffff', 2, 1.2, 6, 6, 1, 3], ['#1a1511', 1, 8, 3, 0, -6, 3]]);
  const M = 210, S = 480, R0 = 0.76, sc = 0.6, h0: number[] = [], h1: number[] = [], xy: number[] = [], mask: number[] = [], idx: number[] = [];
  for (let i = 0; i <= M; i++) for (let j = 0; j <= S; j++) {
    const a = (j / S) * 6.283185, rn = i / M, R = 1.0 + 0.045 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 5 + 2.4) + 0.018 * Math.sin(a * 9);
    const r = rn * R, x = Math.cos(a) * r, y = Math.sin(a) * r;
    const edge = rn > 0.8 ? Math.sqrt(Math.max(0, 1 - ((rn - 0.8) / 0.2) ** 2)) : 1, lump = (Math.sin(a * 7 + r * 9) * 0.008 + Math.sin(a * 4 - 1) * 0.012) * step(0.15, 0.75, r);
    const relief = step(-0.004, 0.014, sdf(x / sc, y / sc) * sc), line = Math.exp(-(((r - 0.7) / 0.011) ** 2));
    xy.push(x, y); mask.push(Math.max(relief, line * 0.9) * (r < R0 ? 1 : 0));
    h0.push(0.17 * edge * (0.92 + 0.1 * (1 - rn * rn)) + lump * edge);
    h1.push(r < R0 - 0.03 ? 0.07 + relief * 0.05 + line * 0.02 : (0.07 + (0.13 + lump) * step(R0 - 0.03, R0 + 0.02, r)) * edge);
    if (i < M && j < S) { const p = i * (S + 1) + j, q = p + S + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const make = (h: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(h.flatMap((z, i) => [xy[i * 2], xy[i * 2 + 1], z]), 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const ga = make(h0), gb = make(h1);
  ga.setAttribute('aPos', gb.attributes.position); ga.setAttribute('aNor', gb.attributes.normal); ga.setAttribute('aGold', new THREE.Float32BufferAttribute(mask, 1)); gb.dispose();
  const U = { uK: { value: 0 } };
  const wax = new THREE.MeshPhysicalMaterial({ color: '#1d3566', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.22, envMap: env.texture, envMapIntensity: 0.95 });
  wax.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPos, aNor; attribute float aGold; uniform float uK; varying float vG;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, aNor, uK)); vG = aGold * uK;').replace('#include <begin_vertex>', 'vec3 transformed = mix(position, aPos, uK);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat au = smoothstep(.55, .9, vG); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .56, .2), au);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., au);');
  };
  const blob = add(ga, wax, root); blob.castShadow = blob.receiveShadow = true; blob.position.z = 0.02;
  // envelope
  const paper = (c: string) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, envMap: env.texture, envMapIntensity: 0.75 }); m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ;\n${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .93 + .1 * vnoise(vec3(vQ * vec2(60., 220.), 1.)) + .05 * vnoise(vec3(vQ * 5., 2.));');
  }; return m; };
  const back = add(new THREE.PlaneGeometry(16, 11), paper('#efe5d6'), root); back.position.z = -0.09; back.receiveShadow = true;
  const flap = (pts: [number, number][], z: number, c: string) => {
    const v = pts.map(([x, y]) => new THREE.Vector2(x, y)), s = new THREE.Shape(); s.moveTo(v[0].x, v[0].y);
    const [a, b, d] = v; const p = b.clone().lerp(a, 0.05), q = b.clone().lerp(d, 0.05); s.lineTo(p.x, p.y); s.quadraticCurveTo(b.x, b.y, q.x, q.y); s.lineTo(d.x, d.y);
    const o = add(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 20 }), paper(c), root); o.position.z = z; o.castShadow = o.receiveShadow = true;
  };
  flap([[-7, -4.6], [0, 0.2], [7, -4.6]], -0.075, '#f1e8da'); flap([[-7, 4.3], [0, -0.42], [7, 4.3]], -0.03, '#f6eee2');
  // sinete: latão e madeira
  const stamp = new THREE.Group(), lathe = (p: number[][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 72).rotateX(Math.PI / 2);
  add(lathe([[0, 0], [0.73, 0], [0.75, 0.03], [0.75, 0.16], [0.7, 0.22], [0.3, 0.3], [0.22, 0.42], [0.24, 0.5]]), gold(env.texture, { roughness: 0.25, side: THREE.DoubleSide }), stamp).castShadow = true;
  add(lathe([[0.24, 0.5], [0.3, 0.56], [0.27, 0.7], [0.2, 0.95], [0.26, 1.25], [0.3, 1.45], [0.22, 1.62], [0, 1.68]]), new THREE.MeshPhysicalMaterial({ color: '#4a2413', roughness: 0.35, clearcoat: 0.8, envMap: env.texture }), stamp).castShadow = true;
  root.add(stamp);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(-2.6, 2.6, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 7; sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 12 }); root.add(sun);
  let age = 0;
  return {
    root, background: '#efe5d6', toneMapping: THREE.NeutralToneMapping, turn: 0.75, fit: [2.35, 5],
    update({ dt }) {
      age += dt;
      const melt = 1 - step(0, 0.55, age), down = step(0.5, 1.15, age), up = step(1.55, 2.5, age);
      U.uK.value = age < 1.15 ? melt * (age < 0.55 ? 1 : 0) : step(1.15, 1.4, age);
      const far = age < 1.4 ? 1 - down : up;
      stamp.visible = age > 0.45 && far < 0.995;
      stamp.position.set(far * far * 2.6, far * far * 2.4, 0.11 + far * 2.1 - (age > 1.15 && age < 1.55 ? 0.03 : 0)); stamp.rotation.set(-far * 0.7, far * 0.8, age < 1.6 ? 0 : up * 0.6);
      const squash = Math.sin(Math.min(1, Math.max(0, (age - 1.1) / 0.45)) * Math.PI) * 0.035; blob.scale.set(1 + squash, 1 + squash, 1 - squash * 2);
    },
    tap() { if (age > 2.4) age = 0; },
    dispose() { env.dispose(); sun.dispose(); },
  };
};

/* 6. VITRAL: rosácea de igreja com luz atravessando os vidros */
const window_: Make = (renderer) => {
  const root = new THREE.Group(), env = studio(renderer, '#0b0c12', [['#ffd9a0', 4, 5, 1, 0, 6, 3], ['#8fb0ff', 3, 1, 6, -6, 1, 3], ['#ffc27a', 3, 1, 6, 6, 0, 3]]);
  const map = sdfTexture(), s = 0.74, L = new THREE.Vector3(0.2, 0.3, -1.2);
  const U = { uSdf: { value: map }, uL: { value: new THREE.Vector2() }, uT: { value: 0 }, uPow: { value: 0 }, uHit: { value: new THREE.Vector3(0, 0, 9) } };
  add(new THREE.CircleGeometry(1.32, 128), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}\n${SDF_GLSL} uniform vec2 uL; uniform float uT, uPow; uniform vec3 uHit; varying vec2 v;
      vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
      vec3 pick(float k){ k = fract(k) * 6.; return k < 1. ? vec3(.03, .13, .62) : k < 2. ? vec3(.02, .32, .62) : k < 3. ? vec3(.62, .04, .1) : k < 4. ? vec3(.95, .5, .07) : k < 5. ? vec3(.03, .4, .24) : vec3(.38, .06, .42); }
      void main(){
        float r = length(v), a = atan(v.y, v.x) / 6.28318; vec3 c; float lead = 1.;
        if (r < .82) { // centro: cacos azuis e o monograma em vidro claro
          float d = logo(v / ${s}) * ${s};
          vec2 g = v * 5.2, i = floor(g), best = vec2(9.), id = vec2(0.);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), q = o + h2(i + o) * .8 + .1 - fract(g); float m = dot(q, q); if (m < best.x) { best.y = best.x; best.x = m; id = i + o; } else if (m < best.y) best.y = m; }
          float k = h2(id).x; c = mix(vec3(.015, .07, .42), vec3(.03, .26, .7), k); c = mix(c, vec3(.2, .06, .46), step(.86, k));
          lead = smoothstep(.05, .1, sqrt(best.y) - sqrt(best.x));
          vec3 warm = mix(vec3(1., .68, .28), vec3(1., .9, .66), vnoise(vec3(v * 3., 2.)));
          float cut = smoothstep(.008, .016, abs(fract(v.y * 2.1 + v.x * .35) - .5) * .48);
          if (d > 0.) { c = warm * 1.25; lead = mix(1., cut, step(.03, d)); }
          lead *= smoothstep(.008, .016, abs(d));
        } else if (r < 1.13) { // doze pétalas
          float f = fract(a * 12.) - .5, w = .43 * sin(clamp((r - .82) / .31, 0., 1.) * 3.14159), k = floor(a * 12.);
          float e = (abs(f) - w) * r * .52; c = e < 0. ? mix(pick(mod(k, 2.) < .5 ? .4 : .58), vec3(1., .8, .4), smoothstep(.12, 0., abs(r - .97)) * .4) : pick(.25);
          lead = smoothstep(.006, .014, abs(e));
          float core = length(vec2(f * r * .52, r - .97)); if (core < .045) c = vec3(1., .8, .4); lead *= smoothstep(.006, .013, abs(core - .045));
        } else { float f = fract(a * 36.); c = pick(.17 * floor(a * 36.)); lead = smoothstep(.02, .06, min(f, 1. - f)); }
        float grain = .62 + .55 * vnoise(vec3(v * 7., 1.)) + .2 * (vnoise(vec3(v * 38., 4.)) - .5);
        float light = .34 + .62 * exp(-dot(v - uL, v - uL) * 1.7) + uHit.z * smoothstep(.16, 0., abs(length(v - uHit.xy) - (1. - uHit.z) * 2.6));
        gl_FragColor = vec4(c * grain * light * lead * uPow + vec3(.004), 1.);
      }`,
  }), root);
  const iron = new THREE.MeshStandardMaterial({ color: '#3a3a42', metalness: 0.9, roughness: 0.42, envMap: env.texture }), brass = gold(env.texture, { roughness: 0.3 });
  for (const [R, w] of [[0.82, 0.02], [1.13, 0.02]]) add(new THREE.TorusGeometry(R, w, 12, 160), iron, root);
  add(new THREE.TorusGeometry(1.35, 0.055, 16, 200), brass, root);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; add(new THREE.CylinderGeometry(0.012, 0.012, 0.31, 8).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 0.975, Math.sin(a) * 0.975, 0), iron, root); }
  for (const v of loops) { // contorno do monograma em latão
    const path = new THREE.CurvePath<THREE.Vector3>(); v.forEach((a, i) => { const b = v[(i + 1) % v.length]; if (a.distanceTo(b) > 1e-5) path.add(new THREE.LineCurve3(new THREE.Vector3(a.x * s, a.y * s, 0.012), new THREE.Vector3(b.x * s, b.y * s, 0.012))); });
    const n = Math.round(path.getLength() / 0.012); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.getSpacedPoints(n).slice(0, -1), true, 'centripetal'), n, 0.011, 8, true), brass, root);
  }
  const stone = new THREE.Shape(); stone.moveTo(-9, -6); stone.lineTo(9, -6); stone.lineTo(9, 6); stone.lineTo(-9, 6); stone.holes.push(new THREE.Path().absarc(0, 0, 1.37, 0, 6.2832, true));
  const wall = add(new THREE.ShapeGeometry(stone, 96), new THREE.MeshStandardMaterial({ color: '#23222a', roughness: 0.95 }), root); wall.position.z = -0.02;
  const lamp = new THREE.PointLight('#ffcf90', 1.4, 6, 1.6); lamp.position.set(0, 0, 1.1); root.add(lamp);
  root.scale.setScalar(0.9);
  let age = 0;
  return {
    root, background: '#050509', bloom: [0.2, 0.6, 0.85], toneMapping: THREE.NeutralToneMapping, rays: L, rayGain: 0.5, turn: 0.8, fit: [2.9, 5.6],
    update({ t, dt, p, hover }) {
      age += dt; U.uT.value = t; U.uPow.value = step(0.1, 2, age); U.uHit.value.z *= Math.exp(-dt * 1.3);
      const x = hover > 0.05 ? p.x : Math.sin(t * 0.35) * 0.75, y = hover > 0.05 ? p.y : 0.25 + Math.sin(t * 0.5) * 0.35;
      L.x += (x - L.x) * damp(2.2, dt); L.y += (y - L.y) * damp(2.2, dt); U.uL.value.set(L.x, L.y);
    },
    tap(p) { U.uHit.value.set(p.x, p.y, 1); },
    dispose() { env.dispose(); map.dispose(); },
  };
};

/* 7. LUZES DE FESTA: lampadinhas acendem o monograma */
const lights: Make = (renderer) => {
  const root = new THREE.Group(), env = goldStudio(renderer);
  const spots: [number, number][] = [], gap = 0.056;
  loops.forEach((v) => { let run = 0; v.forEach((a, i) => { const b = v[(i + 1) % v.length], len = a.distanceTo(b); for (; run < len; run += gap) { const x = a.x + ((b.x - a.x) * run) / len, y = a.y + ((b.y - a.y) * run) / len, e = 0.012, gx = sdf(x + e, y) - sdf(x - e, y), gy = sdf(x, y + e) - sdf(x, y - e), l = Math.hypot(gx, gy) || 1, q: [number, number] = [x + (gx / l) * 0.026, y + (gy / l) * 0.026]; if (sdf(...q) > 0.012 && !spots.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < gap * 0.72)) spots.push(q); } run -= len; }); });
  for (let j = -20; j <= 20; j++) for (let i = -16; i <= 16; i++) { const x = (i + (j & 1) / 2) * gap * 1.04, y = j * gap * 0.9; if (sdf(x, y) > 0.055 && !spots.some((o) => Math.hypot(o[0] - x, o[1] - y) < gap * 0.8)) spots.push([x, y]); }
  add(solid(0.06, 0.012), new THREE.MeshPhysicalMaterial({ color: '#8a5f2c', metalness: 1, roughness: 0.38, envMap: env.texture, envMapIntensity: 0.7 }), root).position.z = -0.05;
  const n = spots.length, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0155, 14, 10), new THREE.MeshBasicMaterial(), n), caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.014, 0.03, 10).rotateX(Math.PI / 2), gold(env.texture), n);
  const M = new THREE.Matrix4(), c = new THREE.Color(), warm = new THREE.Color('#ffb452'), hot = new THREE.Color('#ffe9bd');
  spots.forEach(([x, y], i) => { bulbs.setMatrixAt(i, M.makeTranslation(x, y, 0.035)); caps.setMatrixAt(i, M.makeTranslation(x, y, 0.01)); bulbs.setColorAt(i, c.set('#000')); }); root.add(bulbs, caps);
  // desfoque de fundo, como nas fotos de festa
  const B = 90, pos = new Float32Array(B * 3), info = new Float32Array(B * 4);
  const tones = ['#ffb765', '#ffd79a', '#f2948a', '#7f9bff', '#ffc27a'].map((q) => new THREE.Color(q));
  for (let i = 0; i < B; i++) { pos.set([(rnd(i, 71) - 0.5) * 9, (rnd(i, 72) - 0.5) * 6, -1.2 - rnd(i, 73) * 3], i * 3); const q = tones[Math.floor(rnd(i, 74) * tones.length)]; info.set([q.r, q.g, q.b, 0.14 + rnd(i, 75) * 0.34], i * 4); }
  const U = { t: { value: 0 }, px: { value: 1 } };
  const bg = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('info', new THREE.BufferAttribute(info, 4)), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 info; uniform float t, px; varying vec4 vI; void main(){ vI = vec4(info.rgb, .55 + .45 * sin(t * .8 + position.x * 9.)); vec3 p = position; p.y += sin(t * .2 + position.x * 3.) * .15; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = info.a * px / -m.z; }',
    fragmentShader: 'varying vec4 vI; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .93, d) * (.55 + .45 * smoothstep(.5, 1., d)); if (a < .01) discard; gl_FragColor = vec4(vI.rgb * vI.a * a * .2, 1.); }',
  })); bg.frustumCulled = false; root.add(bg);
  const glow = new THREE.PointLight('#ffb25a', 0, 5, 1.6); glow.position.set(0, 0, 1.6); root.add(glow);
  const wall = add(new THREE.PlaneGeometry(18, 12), new THREE.MeshBasicMaterial({ color: '#070d1c' }), root); wall.position.z = -5;
  let age = 0; const hit = new THREE.Vector2(-0.45, 1), size = new THREE.Vector2();
  return {
    root, background: '#070d1c', bloom: [0.6, 0.5, 0.5], toneMapping: THREE.NeutralToneMapping, turn: 1, fit: FIT,
    update({ t, dt, p, hover }) {
      age += dt; U.t.value = t; U.px.value = renderer.getDrawingBufferSize(size).y / (2 * Math.tan(THREE.MathUtils.degToRad(14)));
      let sum = 0;
      spots.forEach(([x, y], i) => {
        const d = Math.hypot(x - hit.x, y - hit.y), on = step(d * 0.75, d * 0.75 + 0.25, age - 0.15), wave = Math.exp(-(((age - 0.15 - d * 0.75) * 5) ** 2));
        const tw = 0.72 + 0.28 * Math.sin(t * (1.5 + rnd(i, 80) * 2.4) + rnd(i, 81) * 6.3), near = Math.max(0, 1 - Math.hypot(x - p.x, y - p.y) / 0.4) * hover;
        const b = on * tw * 1.25 + wave * 2 + near * 1.2; sum += on;
        bulbs.setColorAt(i, c.copy(warm).lerp(hot, Math.min(1, near * 0.6 + wave * 0.7 + 0.1)).multiplyScalar(0.05 + b));
      });
      bulbs.instanceColor!.needsUpdate = true; glow.intensity = (sum / n) * 1.1;
    },
    tap(p) { hit.set(p.x, p.y); age = 0; },
    dispose() { env.dispose(); bulbs.dispose(); caps.dispose(); },
  };
};

export const lp: Make[] = [petals, garden, rings, veil, seal, window_, lights];
