import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { logo300 } from '@/lib/logo-paths';

export const CREAM = '#f3efe6', COBALT = '#3b5bff', ORANGE = '#ff7a3d', INK = '#0b0b10';
const K = 2 / logo300.width; // a logo tem 2 unidades de largura

/** Estado compartilhado a cada quadro. `p` = ponteiro no plano da logo. */
export type Frame = { t: number; dt: number; p: THREE.Vector3; hover: number; cam: number };
export type Model = {
  root: THREE.Object3D;
  background: string;
  toneMapping?: THREE.ToneMapping;
  bloom?: [strength: number, radius: number, threshold: number];
  rays?: THREE.Vector3;
  rayGain?: number;
  /** Fração do giro ao arrastar (cenários com parede giram menos). */
  turn?: number;
  /** Largura mínima visível: sozinha e ao lado do texto. */
  fit?: [number, number];
  /** Balanço próprio, no lugar do padrão. */
  sway?(): [x: number, y: number];
  update(f: Frame): void;
  tap(p: THREE.Vector3): void;
  dispose?(): void;
};

export const shapes = (d: string) =>
  new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap((p) => p.toShapes());

const place = (g: THREE.BufferGeometry, depth = 0) =>
  g.translate(-logo300.width / 2, -logo300.height / 2, -depth / 2).rotateX(Math.PI).scale(K, K, K);

export const flat = (d: string) => place(new THREE.ShapeGeometry(shapes(d), 24));

export const solid = (d: string, depth: number, bevel: number) => toCreasedNormals(place(mergeGeometries(
  shapes(d).map((s) => new THREE.ExtrudeGeometry(s, {
    depth, curveSegments: 24, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.85, bevelSegments: 8,
  }))), depth), 0.6);

/* ---- Linha central das letras: permite tubos de qualquer espessura ---- */
const W: [number, number][] = [[4.7, 21], [28.2, 72], [52, 24], [76, 72], [99.6, 21]];
const TWO: [number, number][] = [[109.3, 26.5], [112.5, 16.5], [121, 8.5], [139, 4], [156, 8], [165.2, 23.5], [160, 36], [147.5, 46.5], [106.5, 72.3], [171, 72.3]];

function line(pts: [number, number][], corners: number[], fillet: number, dx: number) {
  const v = pts.map(([x, y]) => new THREE.Vector3((x + dx - logo300.width / 2) * K, -(y - logo300.height / 2) * K, 0));
  const path = new THREE.CurvePath<THREE.Vector3>();
  let from = v[0], run = [v[0]];
  for (let i = 1; i < v.length; i++) {
    if (!corners.includes(i)) { run.push(v[i]); continue; }
    const a = v[i].clone().lerp(v[i - 1], Math.min(0.45, fillet / v[i].distanceTo(v[i - 1])));
    const b = v[i].clone().lerp(v[i + 1], Math.min(0.45, fillet / v[i].distanceTo(v[i + 1])));
    run.push(a);
    path.add(run.length > 2 ? new THREE.CatmullRomCurve3(run) : new THREE.LineCurve3(from, a));
    path.add(new THREE.QuadraticBezierCurve3(a, v[i], b));
    from = b; run = [b];
  }
  if (run.length > 1) path.add(run.length > 2 ? new THREE.CatmullRomCurve3(run) : new THREE.LineCurve3(from, run[1]));
  return path;
}

export const strokes = (gap = 0) => ({
  w: line(W, [1, 2, 3], 0.09, -gap / 2),
  two: line(TWO, [8], 0.07, gap / 2),
});

/** Tubo com pontas arredondadas. */
export function tube(path: THREE.CurvePath<THREE.Vector3>, r: number, along = 360, around = 32) {
  const dense = new THREE.CatmullRomCurve3(path.getSpacedPoints(120));
  const a = dense.getPoint(0), b = dense.getPoint(1);
  const cap = (p: THREE.Vector3) => new THREE.SphereGeometry(r, around, around / 2).translate(p.x, p.y, p.z);
  return mergeGeometries([new THREE.TubeGeometry(dense, along, r, around), cap(a), cap(b)]);
}

/** Estúdio com painéis de luz: [cor, potência, largura, altura, x, y, z]. */
export type Panel = [string, number, number, number, number, number, number];
export function studio(renderer: THREE.WebGLRenderer, ambient: string, panels: Panel[]) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(ambient);
  const geo = new THREE.PlaneGeometry(1, 1);
  for (const [c, power, w, h, x, y, z] of panels) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(power), side: THREE.DoubleSide }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(s, 0.02);
  pmrem.dispose(); geo.dispose();
  return rt;
}

export const NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;

/** Deforma a superfície com uma função GLSL `float disp(vec3 p)` e corrige as normais. */
export function displace<T extends THREE.Material>(m: T, uniforms: Record<string, THREE.IUniform>, glsl: string): T {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${glsl}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float d0 = disp(position); float e = .012;
        vec3 grad = vec3(disp(position + vec3(e,0,0)), disp(position + vec3(0,e,0)), disp(position + vec3(0,0,e))) - d0; grad /= e;
        objectNormal = normalize(objectNormal - (grad - dot(grad, objectNormal) * objectNormal));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * d0;');
  };
  m.customProgramCacheKey = () => glsl;
  return m;
}

export const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
