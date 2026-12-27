import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { letters, mosaic, tagline } from '@/lib/wdois-paths';

/**
 * Logo oficial WDOIS feita de cubinhos. Eles giram em redemoinho, montam a marca e,
 * a cada toque, se soltam e montam de novo. Todo o movimento roda na placa de vídeo.
 */
const CELL = 8, X0 = 36, Y0 = 206, WIDTH = 1487; // medidas do desenho em lib/wdois-paths
const K = 2 / WIDTH, CX = X0 + WIDTH / 2, CY = 408; // a logo tem 2 unidades de largura
const FREE = 1.5; // segundos em redemoinho antes de montar
export const READY = 4.1; // até aqui a montagem ainda não terminou

/** Cores fortes do mosaico (sem os quadrados cinza). */
export const PALETTE = mosaic.slice(7).map((m) => m[4]);
const NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}`;
const hash = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

type Dot = { x: number; y: number; z: number; tile: number };

function readDots(): Dot[] {
  const g = document.createElement('canvas').getContext('2d')!;
  const paths = letters.map(([, d]) => new Path2D(d));
  const dots: Dot[] = [];
  for (let y = Y0 + CELL / 2; y < 526; y += CELL) for (let x = X0 + CELL / 2; x < X0 + WIDTH; x += CELL) {
    let tile = -1;
    mosaic.forEach(([a, b, c, d], i) => { if (x > a && x < c && y > b && y < d) tile = i; });
    if (tile < 0 && !(y > 515 && y < 524) && !paths.some((p) => g.isPointInPath(p, x, y))) continue;
    dots.push({ x: (x - CX) * K, y: (CY - y) * K, z: tile < 0 ? 0 : 0.03 + hash(tile, 9) * 0.06, tile });
  }
  return dots;
}

export function createPixelLogo(ink: string) {
  const dots = readDots(), n = dots.length, s = CELL * K;
  const home = new Float32Array(n * 3), hue = new Float32Array(n * 3), tint = new Float32Array(n * 3), orb = new Float32Array(n * 4);
  const c = new THREE.Color();
  dots.forEach((d, i) => {
    home.set([d.x, d.y, d.z], i * 3);
    c.set(PALETTE[Math.floor(hash(i, 2) * PALETTE.length)]).toArray(hue, i * 3);
    if (d.tile < 0) c.set(ink); else {
      const [x0, y0, x1, y1, color] = mosaic[d.tile]; // brilho no canto superior esquerdo, como na logo
      const u = (d.x / K + CX - x0) / (x1 - x0) + (CY - d.y / K - y0) / (y1 - y0);
      c.set(color).lerp(new THREE.Color('#ffffff'), Math.max(0, 0.3 - u * 0.3));
    }
    c.toArray(tint, i * 3);
    const u = hash(i, 1);
    orb.set([hash(i, 3) * 6.283, 0.33 + u * u * 1.45, (hash(i, 4) - 0.5) * (0.17 + u * 0.34), hash(i, 5)], i * 4);
  });

  const box = new THREE.BoxGeometry(s * 0.9, s * 0.9, s * 3.2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index; geo.attributes = { ...box.attributes }; geo.instanceCount = n;
  geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(home, 3));
  geo.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geo.setAttribute('aOrb', new THREE.InstancedBufferAttribute(orb, 4));

  const U = {
    uAge: { value: 0.95 }, uWhirl: { value: 0 }, uOut: { value: 0 }, uPush: { value: 0 },
    uHit: { value: new THREE.Vector2(-0.3, 0) }, uPtr: { value: new THREE.Vector2(9, 9) },
  };
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.1, clearcoat: 0.7, envMapIntensity: 0.95 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aHome, aHue, aTint; attribute vec4 aOrb; varying vec3 vTint; varying float vHot;
        uniform float uAge, uWhirl, uOut, uPush; uniform vec2 uHit, uPtr;
        mat3 turnXY(vec2 r){ float a = sin(r.x), b = cos(r.x), c = sin(r.y), d = cos(r.y); return mat3(d, 0., -c, a * c, b, a * d, b * c, -a, b * d); }
        ${NOISE}`)
      .replace('#include <beginnormal_vertex>', `
        float wait = distance(aHome.xy, uHit) * .48;
        float e = 1. - smoothstep(0., .45, uAge - wait * .5) + smoothstep(0., 1.1, uAge - ${FREE.toFixed(2)} - wait - aOrb.w * .5);
        // ao rolar, a logo se desmancha em manchas com borda em brasa e dá lugar às partículas
        float dn = vnoise(aHome * 9.) * .65 + vnoise(aHome * 34.) * .35, cut = uOut * 1.1 - .05;
        float gone = 1. - step(cut, dn);
        vHot = (1. - smoothstep(cut, cut + .06, dn)) * step(.001, uOut);
        float lift = smoothstep(.24, 0., distance(aHome.xy, uPtr)) * uPush * e;
        float a = aOrb.x + uWhirl * 2.2 / (.6 + (aOrb.y - .33) * 1.4);
        vec3 orbit = vec3(cos(a) * aOrb.y * 1.15, 0., sin(a) * aOrb.y);
        orbit.y = aOrb.z + sin(a * 2. + aOrb.y) * .08 + orbit.x * .22;
        mat3 spin = turnXY(vec2((1. - e) * a * 2. + lift * .5, (1. - e) * a * 1.5 + lift * .8));
        vTint = mix(aHue, aTint, clamp(e - lift * .9, 0., 1.));
        vec3 objectNormal = spin * normal;`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = spin * position * (1. - gone) + mix(orbit, aHome, e);
        transformed.z += lift * .2 + sin(e * 3.14159) * .2;
`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vHot;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1., .3, .08) * 2.2 * vHot;');
  };
  const cubes = new THREE.Mesh(geo, mat);
  cubes.frustumCulled = false;

  const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${tagline}"/></svg>`).paths.flatMap((p) => p.toShapes());
  const tagGeo = new THREE.ShapeGeometry(shapes, 8).translate(-CX, -CY, 0).rotateX(Math.PI).scale(K, K, K);
  const tagMat = new THREE.MeshBasicMaterial({ color: '#b5b1a9', side: THREE.DoubleSide, transparent: true, opacity: 0 });
  const group = new THREE.Group();
  group.add(cubes, new THREE.Mesh(tagGeo, tagMat));

  return {
    group,
    /** Nuvem com o mesmo desenho, para a passagem ao manifesto. Cor 0 = letra; 3 em diante = paleta. */
    cloud(count: number) {
      const out = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const d = dots[Math.floor(Math.random() * n)];
        out.set([d.x + (Math.random() - 0.5) * s, d.y + (Math.random() - 0.5) * s, d.z + (Math.random() - 0.5) * s * 3, d.tile < 7 ? 0 : 3 + d.tile - 7], i * 4);
      }
      return out;
    },
    /** Solta os cubos a partir de um ponto. */
    burst(x: number, y: number) {
      if (U.uAge.value < READY) return;
      U.uHit.value.set(x, y); U.uAge.value = 0;
    },
    update(dt: number, out: number, push: number, x: number, y: number) {
      U.uAge.value = Math.min(60, U.uAge.value + dt); U.uWhirl.value += dt;
      U.uOut.value = out; U.uPush.value = push; U.uPtr.value.set(x, y);
      const age = U.uAge.value;
      const shown = age < FREE ? 1 - age / 0.25 : (age - READY + 1.4) / 0.8;
      tagMat.opacity = Math.min(1, Math.max(0, shown)) * Math.max(0, 1 - out * 3);
      if (U.uWhirl.value < READY - 1 && age < FREE) tagMat.opacity = 0; // primeira montagem
      group.visible = out < 0.995;
    },
    dispose() { box.dispose(); geo.dispose(); mat.dispose(); tagGeo.dispose(); tagMat.dispose(); },
  };
}
