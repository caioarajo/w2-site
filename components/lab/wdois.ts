import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NOISE, damp, displace, ease, studio, type Model } from './kit';
import { letters, mosaic, tagline } from '@/lib/wdois-paths';

type Make = (renderer: THREE.WebGLRenderer) => Model;
const K = 3 / 1485, CX = 780, CY = 408; // a logo tem 3 unidades de largura
const X = (x: number) => (x - CX) * K, Y = (y: number) => (CY - y) * K;
const FIT: [number, number] = [3.4, 6.9];

const loader = new SVGLoader();
const shapesOf = (d: string) => loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => p.toShapes());
const place = (g: THREE.BufferGeometry, depth = 0) => g.translate(-CX, -CY, -depth / 2).rotateX(Math.PI).scale(K, K, K);
const flat = (d: string) => { // virada para a frente
  const g = place(new THREE.ShapeGeometry(shapesOf(d), 16)), i = g.index!;
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
  return g;
};
const solid = (d: string, depth: number, bevel: number) => toCreasedNormals(place(mergeGeometries(shapesOf(d).map((s) => new THREE.ExtrudeGeometry(s, {
  depth, curveSegments: 20, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.9, bevelSegments: 5,
}))), depth), 0.6);
const rule = (depth: number) => new THREE.BoxGeometry(1487 * K, 9 * K, depth).translate(X(779.5), Y(519.5), 0);
const add = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, parent: THREE.Object3D) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };

const rnd = (i: number, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Quadrados do mosaico, já no espaço 3D. */
const tiles = mosaic.map(([x0, y0, x1, y1, c], i) => ({
  x: X((x0 + x1) / 2), y: Y((y0 + y1) / 2), w: (x1 - x0) * K, h: (y1 - y0) * K, c, i, pale: i < 7,
  z: (i < 7 ? -0.12 : 0.02) + (rnd(i) - 0.5) * 0.16,
}));
const HUES = tiles.filter((q) => !q.pale).map((q) => q.c);
const MID = new THREE.Vector3(X(525), Y(357), 0);

/** Desenha a logo inteira em um canvas (textura ou leitura de pixels). */
function draw(g: CanvasRenderingContext2D, ink: string, tag: string | null) {
  g.fillStyle = ink; for (const [, d] of letters) g.fill(new Path2D(d));
  g.fillRect(36, 515, 1487, 9);
  if (tag) { g.fillStyle = tag; g.fill(new Path2D(tagline)); }
  for (const [x0, y0, x1, y1, c] of mosaic) {
    g.globalAlpha = 0.9; g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    const s = g.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, 'rgba(255,255,255,.42)'); s.addColorStop(0.55, 'rgba(255,255,255,0)');
    g.globalAlpha = 1; g.fillStyle = s; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
}

/** Cubos do mosaico com mola: explodem, giram e voltam ao lugar. */
function swarm(material: (c: string, i: number) => THREE.Material, parent: THREE.Object3D) {
  const list = tiles.map((q) => {
    const o = add(new RoundedBoxGeometry(q.w, q.h, q.w, 4, q.w * 0.07), material(q.c, q.i), parent);
    const a = rnd(q.i, 3) * 6.283, r = 1.2 + rnd(q.i, 4) * 1.6;
    return { q, o, p: new THREE.Vector3(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.8, 0.4 + rnd(q.i, 5) * 2), v: new THREE.Vector3(), r: new THREE.Vector3(rnd(q.i, 6) * 6, rnd(q.i, 7) * 6, rnd(q.i, 8) * 6), w: new THREE.Vector3() };
  });
  let hold = 0.35;
  const to = new THREE.Vector3();
  return {
    list,
    burst(p: THREE.Vector3) {
      hold = 0.75;
      for (const c of list) {
        const d = c.p.clone().sub(p); d.z = 0; const l = Math.max(0.12, d.length()); d.divideScalar(l);
        const a = rnd(c.q.i, 9 + performance.now() % 97) * 6.283, f = 1.8 / (0.6 + l);
        c.v.set(d.x * f + Math.cos(a) * 1.1, d.y * f + Math.sin(a) * 1.1, 1.2 + rnd(c.q.i, 2) * 2.4);
        c.w.set((rnd(c.q.i, 11) - 0.5) * 16, (rnd(c.q.i, 12) - 0.5) * 16, (rnd(c.q.i, 13) - 0.5) * 12);
      }
    },
    step(t: number, dt: number, p: THREE.Vector3, hover: number) {
      hold -= dt;
      for (const c of list) {
        const near = Math.exp(-((c.p.x - p.x) ** 2 + (c.p.y - p.y) ** 2) * 14) * hover;
        if (hold < 0) {
          to.set(c.q.x + (c.q.x - p.x) * near * 0.5, c.q.y + (c.q.y - p.y) * near * 0.5 + Math.sin(t * 0.9 + c.q.i) * 0.006, c.q.z + near * 0.3 + Math.sin(t * 0.7 + c.q.i * 1.7) * 0.02);
          c.v.addScaledVector(to.sub(c.p), 34 * dt).multiplyScalar(Math.exp(-dt * 6.2));
          for (const k of ['x', 'y', 'z'] as const) { // volta à face mais próxima
            const goal = Math.round(c.r[k] / 6.2832) * 6.2832 + (k === 'y' ? near * 0.7 : k === 'x' ? -near * 0.5 : 0);
            c.w[k] = (c.w[k] + (goal - c.r[k]) * 30 * dt) * Math.exp(-dt * 6);
          }
        } else { c.v.multiplyScalar(Math.exp(-dt * 1.5)); }
        c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
        c.o.position.copy(c.p); c.o.rotation.set(c.r.x, c.r.y, c.r.z);
      }
    },
  };
}

/* 1. CUBOS DE VIDRO: refração real e luz colorida projetada na parede */
const glass: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#c9ccd4', [['#ffffff', 7, 6, 2, 0, 6, 3], ['#ffffff', 5, 1.2, 7, -6, 1, 3], ['#ffffff', 4, 1.2, 7, 6, 0, 3], ['#15161c', 1, 9, 3, 0, -5, 4], ['#15161c', 1, 1.4, 8, 3, 0, 7]]);
  const black = new THREE.MeshPhysicalMaterial({ color: '#08080a', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env.texture, envMapIntensity: 0.75 });
  for (const [, d] of letters) add(solid(d, 46, 5), black, root).castShadow = true;
  add(rule(0.05), black, root).castShadow = true;
  add(flat(tagline), new THREE.MeshBasicMaterial({ color: '#77777c' }), root);
  const cubes = swarm((c, i) => new THREE.MeshPhysicalMaterial({
    color: i < 7 ? '#ffffff' : c, transmission: 1, thickness: 0.16, ior: 1.42, dispersion: 4, roughness: i < 7 ? 0.25 : 0.03, attenuationColor: new THREE.Color(c), attenuationDistance: 0.5,
    clearcoat: 1, clearcoatRoughness: 0.02, envMap: env.texture, envMapIntensity: 0.9, iridescence: 0.35,
  }), root);
  const N = tiles.length, WALL = -0.62;
  const U = { box: { value: tiles.map(() => new THREE.Vector4()) }, col: { value: tiles.map((q) => new THREE.Color(q.c)) } };
  const wall = add(new THREE.PlaneGeometry(40, 24), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec4 box[${N}]; uniform vec3 col[${N}]; varying vec2 v;
      void main(){
        vec3 c = vec3(1.02, 1.02, 1.03);
        for (int i = 0; i < ${N}; i++) {
          vec2 d = abs(v - box[i].xy) - box[i].z; float s = box[i].w; float m = smoothstep(s, -s, d.x) * smoothstep(s, -s, d.y);
          c = mix(c, c * mix(vec3(1.), col[i] * 1.25, .72), m * min(1., .05 / s + .2));
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  }), root);
  wall.position.z = WALL;
  const catcher = add(new THREE.PlaneGeometry(9, 6), new THREE.ShadowMaterial({ opacity: 0.2 }), root); catcher.position.z = WALL + 0.01; catcher.receiveShadow = true;
  const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(-1.7, 2.4, 4.2); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 1.6, bottom: -1.6, near: 0.5, far: 9 });
  sun.shadow.mapSize.set(2048, 1024); sun.shadow.radius = 9; root.add(sun);
  return {
    root, background: '#f6f6f7', toneMapping: THREE.NeutralToneMapping, turn: 0.9, fit: FIT,
    update({ t, dt, p, hover }) {
      cubes.step(t, dt, p, hover);
      cubes.list.forEach((c, i) => { const h = c.p.z - WALL; U.box.value[i].set(c.p.x + h * 0.405, c.p.y - h * 0.57, c.q.w * 0.5, 0.012 + h * 0.045); });
    },
    tap: cubes.burst,
    dispose() { env.dispose(); sun.dispose(); },
  };
};

/* 2. PIXELS: milhares de cubos em redemoinho que montam a marca */
const pixels: Make = (renderer) => {
  const root = new THREE.Group(), S = 7.4, C = Math.floor(1500 / S), R = Math.floor(330 / S);
  const env = studio(renderer, '#0b0b14', [['#ffffff', 7, 6, 2, 0, 6, 4], ['#9c7cff', 5, 2, 6, -6, 1, 3], ['#ffb27a', 4, 2, 6, 6, 0, 3]]);
  const cv = document.createElement('canvas'); cv.width = 1565; cv.height = 620;
  const g = cv.getContext('2d', { willReadFrequently: true })!; draw(g, '#f3efe6', null);
  const px = g.getImageData(0, 0, 1565, 620).data;
  type Dot = { x: number; y: number; z: number; c: THREE.Color; h: THREE.Color; a: number; r: number; b: number; v: number; d: number; k: number; lift: number };
  const dots: Dot[] = [];
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const x = 36 + (i + 0.5) * S, y = 206 + (j + 0.5) * S, o = (Math.floor(y) * 1565 + Math.floor(x)) * 4;
    if (px[o + 3] < 128) continue;
    const n = dots.length, inMosaic = tiles.some((q) => Math.abs(X(x) - q.x) < q.w / 2 && Math.abs(Y(y) - q.y) < q.h / 2);
    const u = rnd(n);
    dots.push({
      x: X(x), y: Y(y), z: inMosaic ? 0.05 + rnd(Math.floor(i / 4) * 31 + Math.floor(j / 4)) * 0.1 : 0,
      c: new THREE.Color().setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, THREE.SRGBColorSpace), h: new THREE.Color(HUES[Math.floor(rnd(n, 2) * HUES.length)]),
      a: rnd(n, 3) * 6.283, r: 0.5 + u * u * 2.3, b: (rnd(n, 4) - 0.5) * (0.25 + u * 0.5), v: 2.2 / (0.6 + u * 2), d: rnd(n, 5) * 0.5, k: 0, lift: 0,
    });
  }
  const s = S * K, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(s * 0.9, s * 0.9, s * 3.4), new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.1, clearcoat: 0.7, envMap: env.texture, envMapIntensity: 1.3 }), dots.length);
  inst.frustumCulled = false; root.add(inst);
  const sun = new THREE.DirectionalLight('#ffffff', 2.4); sun.position.set(-1.5, 2, 4); root.add(sun);
  const tag = new THREE.MeshBasicMaterial({ color: '#a9a6a0', transparent: true, opacity: 0 }); add(flat(tagline), tag, root);
  const o = new THREE.Object3D(), col = new THREE.Color(), hit = new THREE.Vector3(-1.5, 0, 0);
  let age = 0, free = 1.1, whirl = 0;
  return {
    root, background: '#07070c', bloom: [0.2, 0.6, 0.95], turn: 1, fit: FIT,
    update({ dt, p, hover }) {
      age += dt; whirl += dt;
      let done = 0;
      dots.forEach((d, i) => {
        const wait = Math.hypot(d.x - hit.x, d.y - hit.y) * 0.32;
        const goal = age < free + wait + d.d && age > wait * 0.5 ? 0 : age > free ? 1 : d.k;
        d.k += (goal - d.k) * damp(goal ? 3.6 : 5, dt); if (d.k > 0.999) d.k = 1;
        const e = ease(d.k), near = Math.max(0, 1 - Math.hypot(d.x - p.x, d.y - p.y) / 0.3) * hover * e;
        d.lift += (near - d.lift) * damp(8, dt); done += e;
        const a = d.a + whirl * d.v, cx = Math.cos(a) * d.r * 1.15, cz = Math.sin(a) * d.r, cy = d.b + Math.sin(a * 2 + d.r) * 0.12 + cx * 0.22;
        o.position.set(cx + (d.x - cx) * e, cy + (d.y - cy) * e, (cz + (d.z - cz) * e) + d.lift * 0.32 + Math.sin(e * Math.PI) * 0.3);
        o.rotation.set((1 - e) * (a * 2) + d.lift * 0.5, (1 - e) * a * 1.5 + d.lift * 0.8, 0); o.updateMatrix();
        inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, col.copy(d.h).lerp(d.c, Math.max(0, e - d.lift * 0.9)));
      });
      tag.opacity = Math.max(0, done / dots.length * 6 - 5);
      inst.instanceMatrix.needsUpdate = true; inst.instanceColor!.needsUpdate = true;
    },
    tap(p) { hit.copy(p); age = 0; free = 1.9; },
    dispose() { env.dispose(); inst.dispose(); },
  };
};

/* 3. PONTO DE VISTA: anamorfose. Peças soltas no espaço que só formam a marca vistas de frente */
const view: Make = () => {
  const root = new THREE.Group();
  const parts: { o: THREE.Object3D; z: number; k: number }[] = [];
  const B = 6, y0 = 238, y1 = 486;
  letters.forEach(([, d], li) => {
    const g = flat(d);
    for (let b = 0; b < B; b++) {
      const top = Y(y0 + (y1 - y0) * b / B), bot = Y(y0 + (y1 - y0) * (b + 1) / B);
      const o = add(g, new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: { lim: { value: new THREE.Vector2(bot - 0.0012, top + 0.0012) } },
        vertexShader: 'varying float y; void main(){ y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec2 lim; varying float y; void main(){ if (y < lim.x || y > lim.y) discard; gl_FragColor = vec4(vec3(.004), 1.); }',
      }), root);
      parts.push({ o, z: (rnd(li * B + b, 21) - 0.5) * 3.2, k: 1 });
    }
  });
  const ink = new THREE.MeshBasicMaterial({ color: '#0a0a0b', side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) parts.push({ o: add(new THREE.PlaneGeometry(1487 * K / 12 + 0.001, 9 * K).translate(X(36 + 1487 * (i + 0.5) / 12), Y(519.5), 0), ink, root), z: (rnd(i, 22) - 0.5) * 3, k: 1 });
  parts.push({ o: add(flat(tagline), new THREE.MeshBasicMaterial({ color: '#8b8b90', side: THREE.DoubleSide }), root), z: 0.5, k: 1 });
  tiles.forEach((q) => {
    const c = new THREE.Color(q.c), shade = (f: number) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(f) });
    const o = new THREE.Mesh(new THREE.BoxGeometry(q.w, q.h, q.w).translate(q.x, q.y, -q.w / 2), [shade(0.5), shade(0.62), shade(1.15), shade(0.38), shade(1), shade(0.5)]);
    root.add(o); parts.push({ o, z: q.pale ? -1.9 - q.i * 0.12 : -1.5 + (q.i - 7) * 0.19, k: 1 });
  });
  // alinhada, espera; depois a câmera passeia e revela o truque
  let clock = 5.2, spread = 0;
  return {
    root, background: '#efeeec', toneMapping: THREE.NoToneMapping, turn: 1, fit: FIT,
    sway: () => { const c = clock % 9, k = ease((c - 3.4) / 1.9) * ease((9 - c) / 1.9), side = Math.floor(clock / 9) % 2 ? -1 : 1; return [k * 0.2, k * 0.72 * side]; },
    update({ dt, cam }) {
      clock += dt; spread += (1 - spread) * damp(1.6, dt);
      for (const q of parts) { const z = q.z * spread, k = (cam - z) / cam; q.o.position.z = z; q.o.scale.set(k, k, k); }
    },
    tap() { clock = Math.floor(clock / 9) * 9 + (clock % 9 < 3.4 || clock % 9 > 8 ? 3.4 + (clock % 9 > 8 ? 9 : 0) : 7.1); },
  };
};

/* 4. NEON: contorno das letras e do mosaico em tubos acesos */
const neon: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#050509', [['#8a94ff', 1.4, 6, 1, 0, 6, 3]]);
  const loop = (pts: THREE.Vector2[], r: number, z = 0) => {
    const path = new THREE.CurvePath<THREE.Vector3>(), v = pts.map((q) => new THREE.Vector3(q.x, q.y, z));
    v.forEach((a, i) => { const b = v[(i + 1) % v.length]; if (a.distanceTo(b) > 1e-5) path.add(new THREE.LineCurve3(a, b)); });
    const n = Math.max(40, Math.round(path.getLength() / 0.012));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.getSpacedPoints(n).slice(0, -1), true, 'centripetal'), n, r, 8, true);
  };
  const lit: { m: THREE.MeshBasicMaterial; f: THREE.MeshBasicMaterial; c: THREE.Color; p: number; at: number; seed: number }[] = [];
  const lamp = (c: string, p: number, at: number) => { const l = { m: new THREE.MeshBasicMaterial(), f: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), c: new THREE.Color(c), p, at, seed: lit.length * 1.9 }; lit.push(l); return l; };
  const toWorld = (pts: THREE.Vector2[]) => pts.map((q) => new THREE.Vector2(X(q.x), Y(q.y)));
  letters.forEach(([, d], i) => {
    const l = lamp('#ffd9ae', 1.15, 0.25 + i * 0.22);
    for (const s of shapesOf(d)) { const e = s.extractPoints(18); for (const c of [e.shape, ...e.holes]) add(loop(toWorld(c), 0.0085), l.m, root); }
    const back = add(flat(d), l.f, root); back.position.z = -0.05; l.f.opacity = 0.05;
  });
  const bar = lamp('#ffd9ae', 1, 1.5); add(new THREE.CapsuleGeometry(0.0085, 1470 * K, 6, 10).rotateZ(Math.PI / 2).translate(X(779.5), Y(519.5), 0), bar.m, root);
  const tag = lamp('#ffd2a0', 0.55, 1.7); add(flat(tagline), tag.m, root);
  tiles.forEach((q) => {
    const l = lamp(q.pale ? '#c8d4ff' : q.c, q.pale ? 0.35 : 1.9, 0.9 + q.i * 0.045), r = q.w * 0.16, h = q.w / 2 - 0.004, hh = q.h / 2 - 0.004;
    if (!q.pale) { const h = l.c.getHSL({ h: 0, s: 0, l: 0 }); l.c.setHSL(h.h, 1, 0.5); l.f.opacity = 0.3; }
    const s = new THREE.Shape(); s.moveTo(-h + r, -hh); s.lineTo(h - r, -hh); s.absarc(h - r, -hh + r, r, -Math.PI / 2, 0, false); s.lineTo(h, hh - r); s.absarc(h - r, hh - r, r, 0, Math.PI / 2, false); s.lineTo(-h + r, hh); s.absarc(-h + r, hh - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-h, -hh + r); s.absarc(-h + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
    const z = 0.03 + q.z * 0.9, a = add(loop(s.getPoints(8), q.pale ? 0.005 : 0.0085), l.m, root), f = add(new THREE.ShapeGeometry(s), l.f, root);
    a.position.set(q.x, q.y, z); f.position.set(q.x, q.y, z - 0.01);
  });
  const wall = add(new THREE.PlaneGeometry(16, 9, 1, 1), new THREE.MeshStandardMaterial({ color: '#4a4a58', roughness: 0.55, metalness: 0.15, envMap: env.texture }), root);
  wall.position.z = -0.28;
  (wall.material as THREE.MeshStandardMaterial).onBeforeCompile = (sh) => { // concreto aparente
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vW;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float con = vnoise(vec3(vW * 2.3, 1.)) * .5 + vnoise(vec3(vW * 9., 4.)) * .3 + vnoise(vec3(vW * 60., 8.)) * .2;
        vec2 jo = abs(fract(vW / vec2(1.5, 1.05) + vec2(.5, .42)) - .5) * vec2(1.5, 1.05); float seam = smoothstep(.002, .008, min(.75 - jo.x, .525 - jo.y));
        diffuseColor.rgb *= (.45 + .8 * con) * mix(.25, 1., seam);`);
  };
  const lights = ([[X(215), 0, '#ffe3c0', 0], [X(790), 0, '#ffe3c0', 1], [X(1080), 0, '#ffe3c0', 2], [X(1400), 0, '#ffe3c0', 4], [X(420), Y(250), '#4a3cff', 13], [X(490), Y(320), '#20c8e8', 16], [X(555), Y(350), '#6cff20', 21], [X(560), Y(420), '#ffa010', 24], [X(640), Y(450), '#ff1a30', 28]] as const).map(([x, y, c, k]) => {
    const l = new THREE.PointLight(c, 0, 4, 1.7); l.position.set(x, y, 0.2); root.add(l); return { l, k, p: k < 5 ? 0.13 : 0.75 };
  });
  let age = 0;
  const flick = (a: number, at: number) => { const x = a - at; return x < 0 ? 0.01 : x > 0.8 ? 1 : Math.sin(x * 47) * Math.sin(x * 91 + at * 9) > 0.05 ? 1 : 0.05; };
  return {
    root, background: '#040407', bloom: [0.42, 0.55, 0.55], toneMapping: THREE.NeutralToneMapping, turn: 0.55, fit: FIT,
    update({ t, dt, p, hover }) {
      age += dt;
      const on = lit.map((l, i) => {
        const wave = i > 6 ? 0.72 + 0.28 * Math.sin(t * 2.2 - i * 0.42) : 1, k = flick(age, l.at) * wave * (i === 2 && Math.sin(t * 1.3) > 0.997 ? 0.3 : 1);
        l.m.color.copy(l.c).multiplyScalar(l.p * k + 0.04); l.f.color.copy(l.c).multiplyScalar(k); return k;
      });
      for (const { l, k, p: pw } of lights) l.intensity = pw * on[k] * (1 + hover * Math.exp(-((l.position.x - p.x) ** 2) * 6) * 0.9);
    },
    tap() { age = 0; },
    dispose: () => env.dispose(),
  };
};

/* 5. LUZ DO MOSAICO: os cubos acesos lançam raios coloridos entre as letras */
const beams: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#030306', [['#ffffff', 5, 7, 0.9, 0, 6, 2], ['#7a5cff', 6, 1, 7, -6, 1, 0], ['#ff5040', 6, 1, 7, 6, 0, 0], ['#ffffff', 1.5, 9, 3.4, 0, 1, 8]]);
  const metal = new THREE.MeshPhysicalMaterial({ color: '#e9e5dc', metalness: 1, roughness: 0.26, envMap: env.texture, envMapIntensity: 1.25 });
  for (const [, d] of letters) add(solid(d, 70, 6), metal, root);
  add(rule(0.12), metal, root);
  add(flat(tagline), new THREE.MeshBasicMaterial({ color: '#8f8b86' }), root).position.z = 0.03;
  const glow: { m: THREE.MeshBasicMaterial; c: THREE.Color; i: number; pale: boolean }[] = [];
  const cubes = swarm((hex, i) => { const m = new THREE.MeshBasicMaterial(), c = new THREE.Color(hex); if (i >= 7) c.offsetHSL(0, 0.15, 0.02); glow.push({ m, c, i, pale: i < 7 }); return m; }, root);
  // faces com brilho diferente dão volume aos cubos acesos
  const lights = ([['#5a30ff', 408, 245], ['#189cff', 450, 290], ['#70e020', 565, 340], ['#ffb400', 545, 410], ['#ff2030', 640, 440]] as const).map(([c, x, y]) => { const l = new THREE.PointLight(c, 0, 4, 1.6); l.position.set(X(x), Y(y), 0.32); root.add(l); return l; });
  for (const g of glow) g.m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN = normalize(normalMatrix * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .35 + .75 * pow(abs(vN.z), 2.) + .5 * max(0., vN.y);');
  };
  const U = { t: { value: 0 }, power: { value: 0 } };
  const halo = add(new THREE.PlaneGeometry(9, 6), new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float t, power; varying vec2 v;
      void main(){
        float k = clamp(.5 + (v.x - v.y) * .55, 0., 1.), d = length(v), smoke = .35 + .9 * vnoise(vec3(v * 1.6, t * .2));
        vec3 c = mix(vec3(.2, .06, 1.), vec3(0., .5, 1.), smoothstep(0., .3, k)); c = mix(c, vec3(.2, .8, .05), smoothstep(.3, .52, k)); c = mix(c, vec3(1., .5, 0.), smoothstep(.52, .72, k)); c = mix(c, vec3(1., .02, .06), smoothstep(.72, 1., k));
        gl_FragColor = vec4(c * exp(-d * 2.1) * .34 * smoke * power, 1.);
      }`,
  }), root);
  halo.position.set(MID.x, MID.y, -1.1);
  const src = MID.clone().setZ(-0.5);
  let age = 0, flash = 0;
  return {
    root, background: '#000000', bloom: [0.3, 0.7, 0.8], toneMapping: THREE.NeutralToneMapping, rays: src, turn: 0.9, fit: FIT,
    update({ t, dt, p, hover }) {
      age += dt; flash *= Math.exp(-dt * 1.6); U.t.value = t; U.power.value = ease(age / 1.6) * (1 + flash * 1.8);
      cubes.step(t, dt, p, hover);
      for (const g of glow) g.m.color.copy(g.c).multiplyScalar((g.pale ? 0.22 : 0.85 + 0.2 * Math.sin(t * 1.6 - g.i * 0.5)) * U.power.value);
      lights.forEach((l, i) => { l.intensity = (1.5 + 0.5 * Math.sin(t * 1.6 - i)) * U.power.value; });
      src.x += ((hover > 0.05 ? MID.x + (p.x - MID.x) * 0.35 : MID.x + Math.sin(t * 0.5) * 0.18) - src.x) * damp(2.5, dt);
      src.y += ((hover > 0.05 ? MID.y + (p.y - MID.y) * 0.35 : MID.y + Math.cos(t * 0.37) * 0.1) - src.y) * damp(2.5, dt);
    },
    tap(p) { flash = 1; cubes.burst(p); },
    dispose: () => env.dispose(),
  };
};

/* 6. BANDEIRA: a marca impressa em tecido, com vento */
const flag: Make = (renderer) => {
  const root = new THREE.Group();
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
  const g = cv.getContext('2d')!; g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, 2048, 1024);
  g.translate(1024, 512); g.scale(1.09, 1.09); g.translate(-CX, -CY); draw(g, '#0a0a0c', '#8d8d90');
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const env = studio(renderer, '#8fa0c8', [['#ffffff', 4, 6, 3, -2, 6, 3], ['#ffffff', 2, 2, 6, -6, 1, 3], ['#2a2f60', 1, 3, 6, 6, -1, 3]]);
  const U = { uT: { value: 0 }, uP: { value: new THREE.Vector3(9, 9, 0) }, uPush: { value: 0 }, uHit: { value: new THREE.Vector3() }, uAge: { value: 9 } };
  const glsl = `uniform float uT, uPush, uAge; uniform vec3 uP, uHit;
    float disp(vec3 p){
      float free = smoothstep(-1.85, .6, p.x) * .85 + .06;
      float n = sin(p.x * 3.1 - uT * 2.5 + p.y * 1.1 + sin(p.y * 2.2 + uT * .6) * .7) * .15 + sin(p.x * 6.3 - uT * 3.7 - p.y * 2.4) * .045;
      n += (vnoise(vec3(p.xy * vec2(3.4, 2.2) - vec2(uT * 1.5, 0.), uT * .35)) - .5) * .13;
      float d = distance(p.xy, uHit.xy); n += sin(d * 11. - uAge * 9.) * .16 * exp(-uAge * 1.3) * smoothstep(uAge * 2. + .3, uAge * 2. - .5, d);
      return n * free - .3 * uPush * exp(-dot(p.xy - uP.xy, p.xy - uP.xy) * 5.);
    }`;
  const cloth = new THREE.MeshPhysicalMaterial({ map, side: THREE.DoubleSide, roughness: 0.62, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffffff'), envMap: env.texture, envMapIntensity: 0.55 });
  const o = add(new THREE.PlaneGeometry(3.7, 1.85, 260, 130), displace(cloth, U, glsl), root); o.frustumCulled = false; o.scale.setScalar(0.86); o.position.y = 0.06;
  const at = new THREE.Vector3();
  const sun = new THREE.DirectionalLight('#fff4e2', 2.5); sun.position.set(-3, 2.2, 2.2); root.add(sun);
  return {
    root, background: '#4a27b8', toneMapping: THREE.NeutralToneMapping, turn: 1, fit: [3.5, 7.2],
    update({ t, dt, p, hover }) { U.uT.value = t; U.uAge.value += dt; U.uPush.value += (hover - U.uPush.value) * damp(4, dt); if (hover > 0.02) U.uP.value.lerp(o.worldToLocal(root.localToWorld(at.copy(p))), damp(7, dt)); },
    tap(p) { U.uHit.value.copy(p).divideScalar(0.86); U.uAge.value = 0; },
    dispose() { map.dispose(); env.dispose(); },
  };
};

export const wdois: Make[] = [glass, pixels, view, neon, beams, flag];
