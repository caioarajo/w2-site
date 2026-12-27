import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

/**
 * Nuvens de pontos do palco 3D. Cada forma cabe em um raio ~1 e devolve vec4:
 * xyz = posição, w = cor (0 creme, 1 cobalto, 2 tangerina).
 */
export type Cloud = Float32Array;
const TAU = Math.PI * 2;
const CREAM = 0, COBALT = 1, ORANGE = 2;

type Part = { geo: THREE.BufferGeometry; color: number; share: number };

function sample(parts: Part[], count: number, jitter = 0.004): Cloud {
  const out = new Float32Array(count * 4);
  const total = parts.reduce((s, p) => s + p.share, 0);
  const v = new THREE.Vector3();
  let i = 0;
  parts.forEach((part, k) => {
    const end = k === parts.length - 1 ? count : Math.min(count, i + Math.round((part.share / total) * count));
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(part.geo)).build();
    for (; i < end; i++) {
      sampler.sample(v);
      out[i * 4] = v.x + (Math.random() - 0.5) * jitter;
      out[i * 4 + 1] = v.y + (Math.random() - 0.5) * jitter;
      out[i * 4 + 2] = v.z + (Math.random() - 0.5) * jitter;
      out[i * 4 + 3] = part.color;
    }
    part.geo.dispose();
  });
  return shuffle(out);
}

/** Embaralha para que cada partícula viaje entre pontos sem relação (transição orgânica). */
function shuffle(a: Cloud): Cloud {
  for (let i = a.length / 4 - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    for (let k = 0; k < 4; k++) {
      const t = a[i * 4 + k];
      a[i * 4 + k] = a[j * 4 + k];
      a[j * 4 + k] = t;
    }
  }
  return a;
}

const torus = (r: number, tube: number, rx = 0, ry = 0, x = 0) =>
  new THREE.TorusGeometry(r, tube, 10, 160).rotateX(rx).rotateY(ry).translate(x, 0, 0);
const ball = (r: number, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, 24, 16).translate(x, y, z);
const tubeOf = (pts: THREE.Vector3[], r: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, r, 8);
const v3 = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

export function logoCloud(w: THREE.BufferGeometry, two: THREE.BufferGeometry, count: number) {
  return sample([{ geo: w.clone(), color: CREAM, share: 1 }, { geo: two.clone(), color: COBALT, share: 1 }], count, 0);
}

/** Manifesto: superfície ampla; a ondulação é feita no shader. */
export function fieldCloud(count: number): Cloud {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    out[i * 4] = (Math.random() - 0.5) * 3.4;
    out[i * 4 + 1] = 0;
    out[i * 4 + 2] = -2.6 + Math.random() * 3;
    const c = Math.random();
    out[i * 4 + 3] = c > 0.985 ? ORANGE : c > 0.6 ? COBALT : CREAM;
  }
  return out;
}

/** Estratégia: giroscópio, a direção que se mantém. */
const strategy = (n: number) => sample([
  { geo: torus(0.98, 0.012, 0.1, 0), color: CREAM, share: 3 },
  { geo: torus(0.78, 0.012, 1.25, 0.35), color: CREAM, share: 2.4 },
  { geo: torus(0.58, 0.014, 0.4, 1.0), color: COBALT, share: 2.2 },
  { geo: new THREE.ConeGeometry(0.1, 0.42, 4, 1).translate(0, 0.21, 0).rotateZ(-0.6), color: ORANGE, share: 1.2 },
  { geo: new THREE.ConeGeometry(0.1, 0.42, 4, 1).rotateX(Math.PI).translate(0, -0.21, 0).rotateZ(-0.6), color: CREAM, share: 1.2 },
], n);

/** Criação: a lâmpada acesa, o instante em que a ideia aparece. */
const creation = (n: number) => {
  const cy = 0.14, r = 0.55;
  // perfil do vidro: esfera que afina suavemente até o soquete
  const glass: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * 2.25;
    glass.push(new THREE.Vector2(Math.sin(a) * r, cy + Math.cos(a) * r));
  }
  const last = glass[glass.length - 1];
  const neck = new THREE.CubicBezierCurve(last, new THREE.Vector2(last.x - 0.13, last.y - 0.12), new THREE.Vector2(0.23, -0.4), new THREE.Vector2(0.22, -0.52));
  glass.push(...neck.getPoints(16).slice(1));

  const rays = [-1.75, -1.17, -0.585, 0, 0.585, 1.17, 1.75].map((a) =>
    new THREE.CapsuleGeometry(0.02, 0.17, 4, 10).translate(0, 0.83, 0).rotateZ(a).translate(0, cy, 0));
  const filament = tubeOf([
    v3(-0.1, -0.5), v3(-0.13, -0.15), v3(-0.21, 0.12), v3(-0.11, 0.27), v3(-0.04, 0.1),
    v3(0.04, 0.1), v3(0.11, 0.27), v3(0.21, 0.12), v3(0.13, -0.15), v3(0.1, -0.5),
  ], 0.02);
  const thread = [-0.58, -0.68, -0.78].map((y, i) =>
    new THREE.TorusGeometry(0.215 - i * 0.012, 0.034, 10, 80).rotateX(Math.PI / 2).translate(0, y, 0));

  return sample([
    { geo: new THREE.LatheGeometry(glass, 96), color: COBALT, share: 5 },
    { geo: filament, color: ORANGE, share: 2 },
    ...thread.map((geo) => ({ geo, color: CREAM, share: 0.75 })),
    { geo: new THREE.SphereGeometry(0.12, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2).translate(0, -0.83, 0), color: CREAM, share: 0.4 },
    ...rays.map((geo) => ({ geo, color: CREAM, share: 0.22 })),
  ], n);
};

/** Mídia: o sinal que se propaga a partir de um ponto. */
const media = (count: number): Cloud => {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const core = i < count * 0.05;
    const ring = Math.floor(Math.random() * 9);
    const r = core ? 0 : 0.16 + ring * 0.105 + (Math.random() - 0.5) * 0.02;
    const t = Math.random() * TAU;
    const u = Math.random() * TAU, s = Math.sqrt(Math.random()) * 0.075;
    const x = core ? Math.cos(u) * s : Math.cos(t) * r;
    const z = core ? Math.sin(u) * s : Math.sin(t) * r;
    const y = core ? 0.42 + (Math.random() - 0.5) * 0.1 : Math.cos(r * 9) * 0.2 * (1.15 - r);
    const tilt = 0.75;
    out.set([x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt),
      core ? ORANGE : ring % 3 === 0 ? COBALT : CREAM], i * 4);
  }
  return shuffle(out);
};

/** Digital: barras em crescimento e a curva de resultado. */
const digital = (n: number) => {
  const hs = [0.32, 0.5, 0.44, 0.78, 1.02, 1.4];
  const parts: Part[] = hs.map((h, i) => ({
    geo: new THREE.BoxGeometry(0.2, h, 0.2, 2, 8, 2).translate(-0.8 + i * 0.32, -0.8 + h / 2, 0),
    color: i === hs.length - 1 ? COBALT : CREAM, share: 0.5 + h,
  }));
  const line = hs.map((h, i) => v3(-0.8 + i * 0.32, -0.8 + h + 0.2, 0));
  parts.push({ geo: tubeOf(line, 0.012), color: ORANGE, share: 0.9 });
  parts.push({ geo: ball(0.05, line[5].x, line[5].y), color: ORANGE, share: 0.4 });
  return sample(parts, n);
};

/** Conteúdo: o play dentro da tela vertical. */
const content = (n: number) => {
  const rounded = (w: number, h: number, r: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0);
    s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2);
    s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    return s;
  };
  const frame = rounded(0.56, 0.98, 0.16);
  frame.holes.push(rounded(0.52, 0.94, 0.13));
  const play = new THREE.Shape([[-0.2, -0.3], [0.34, 0], [-0.2, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  const ex = (s: THREE.Shape, depth: number, bevel: number) =>
    new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 16 }).translate(0, 0, -depth / 2);
  return sample([
    { geo: ex(frame, 0.12, 0), color: CREAM, share: 4 },
    { geo: ex(play, 0.16, 0.03), color: COBALT, share: 3.4 },
    { geo: tubeOf([v3(-0.36, -0.76), v3(0, -0.76), v3(0.36, -0.76)], 0.008), color: CREAM, share: 0.4 },
    { geo: tubeOf([v3(-0.36, -0.76), v3(-0.2, -0.76), v3(-0.06, -0.76)], 0.016), color: ORANGE, share: 0.5 },
  ], n);
};

/** Relações: dois elos que se sustentam. */
const relations = (n: number) => sample([
  { geo: torus(0.52, 0.12, 0.35, 0, -0.33), color: CREAM, share: 1 },
  { geo: torus(0.52, 0.12, 0.35 + Math.PI / 2, 0, 0.33), color: COBALT, share: 1 },
], n);

/** Mesma ordem de `hubs` em lib/content.ts. */
export const hubClouds = [strategy, creation, media, digital, content, relations];
