import * as THREE from 'three';
import { logo300 } from '@/lib/logo-paths';
import { COBALT, CREAM, INK, NOISE, ORANGE, damp, displace, ease, flat, solid, strokes, studio, tube, type Model } from './kit';

type Make = (renderer: THREE.WebGLRenderer) => Model;
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };

/* 1. VIDRO: refração, dispersão e iridescência sobre cores em movimento */
const glass: Make = (renderer) => {
  const root = new THREE.Group(), letters = new THREE.Group();
  root.add(letters);
  const env = studio(renderer, '#05060c', [['#ffffff', 9, 6, 1.4, 0, 6, 3], ['#ffffff', 6, 1, 7, -6, 1, 3], ['#9fb0ff', 6, 1, 7, 6, 0, 3], ['#ffb38a', 4, 5, 1, 0, -6, 3]]);
  const s = strokes(12);
  const base = {
    envMap: env.texture, transmission: 1, roughness: 0.02, ior: 1.5, thickness: 0.5, dispersion: 9,
    iridescence: 0.9, iridescenceIOR: 1.35, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7,
  };
  mesh(tube(s.w, 0.115, 320, 40), new THREE.MeshPhysicalMaterial(base), letters);
  mesh(tube(s.two, 0.115, 320, 40), new THREE.MeshPhysicalMaterial({ ...base, attenuationColor: new THREE.Color('#4a68ff'), attenuationDistance: 0.6 }), letters);

  const U = { t: { value: 0 }, hit: { value: 0 }, p: { value: new THREE.Vector2() } };
  const back = mesh(new THREE.PlaneGeometry(16, 10), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float t, hit; uniform vec2 p; varying vec2 v;
      void main(){
        vec2 q = v * .8 + .35 * vec2(vnoise(vec3(v, t * .15)), vnoise(vec3(v + 7., t * .15)));
        float d = length(v - p);
        q += normalize(v - p + 1e-4) * sin(d * 7. - (1. - hit) * 14.) * .14 * hit;
        float a = vnoise(vec3(q * .75, t * .14)), b = vnoise(vec3(q * .7 + 9., t * .12 + 4.));
        float side = smoothstep(-1.5, 1.5, v.x + (a - .5) * 2.2);
        vec3 c = mix(vec3(1., .22, .04), vec3(.035, .08, .95), side);
        c = mix(c, vec3(1., .62, .36), smoothstep(.5, .85, b) * (1. - side) * .8);
        // halo atrás das letras, escuro nas bordas: é o que dá leitura ao vidro
        float halo = exp(-dot(v * vec2(.62, 1.15), v * vec2(.62, 1.15)) * 1.15);
        gl_FragColor = vec4(c * (.012 + halo * (.42 + .4 * a)), 1.);
      }`,
  }), root);
  back.position.z = -1.1;
  return {
    root, background: '#030306', bloom: [0.25, 0.6, 1], turn: 1,
    update({ t, dt, p }) { U.t.value = t; U.hit.value *= Math.exp(-dt * 1.4); if (U.hit.value < 0.02) U.p.value.set(p.x, p.y); letters.position.y = Math.sin(t * 0.8) * 0.03; },
    tap(p) { U.p.value.set(p.x, p.y); U.hit.value = 1; },
    dispose: () => env.dispose(),
  };
};

/* 2. METAL LÍQUIDO: mercúrio que ondula e reage ao toque */
const liquid: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#020205', [['#ffffff', 8, 7, 1.6, 0, 6, 2], ['#ffffff', 5, 0.8, 8, -6, 0, 3], ['#2f50ff', 6, 1.6, 8, 6, 0, 1], ['#ff6a2a', 9, 6, 1.4, -1, -6, 2], ['#ffffff', 2.2, 4, 3, 1, 1, 8], ['#8d9cff', 0.8, 6, 6, 0, 0, -8]]);
  const U = { uT: { value: 0 }, uHit: { value: new THREE.Vector3() }, uAge: { value: 9 }, uP: { value: new THREE.Vector3(9, 9, 0) } };
  const glsl = `uniform float uT, uAge; uniform vec3 uHit, uP;
    float disp(vec3 p){
      float n = (vnoise(p * 3.2 + vec3(0., -uT * .55, uT * .3)) - .5) * .085 + (vnoise(p * 7. + vec3(uT * .5, 0., 0.)) - .5) * .022;
      float d = distance(p, uHit);
      n += sin(d * 20. - uAge * 11.) * .055 * exp(-uAge * 1.5) * smoothstep(uAge * 1.6 + .12, uAge * 1.6 - .25, d);
      return n + .035 * smoothstep(.45, 0., distance(p.xy, uP.xy));
    }`;
  const metal = (color: string) => displace(new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.045, envMap: env.texture, envMapIntensity: 1.25 }), U, glsl);
  const s = strokes(9);
  const silver = metal('#f2f1f5'), blue = metal('#5d78ff');
  mesh(tube(s.w, 0.1, 420, 56), silver, root);
  mesh(tube(s.two, 0.1, 420, 56), blue, root);
  const drops = Array.from({ length: 16 }, (_, i) => {
    const o = mesh(new THREE.SphereGeometry(0.02 + ((i * 7) % 5) * 0.011, 40, 28), i % 3 ? silver : blue, root);
    return { o, a: i * 2.4, r: 0.75 + (i % 4) * 0.17, v: 0.16 + (i % 5) * 0.045, k: 0 };
  });
  return {
    root, background: '#050508', bloom: [0.22, 0.7, 1], turn: 1,
    update({ t, dt, p }) {
      U.uT.value = t; U.uAge.value += dt; U.uP.value.lerp(p, damp(6, dt));
      for (const d of drops) {
        d.k *= Math.exp(-dt * 1.6);
        const a = d.a + t * d.v, r = d.r + d.k;
        d.o.position.set(Math.cos(a) * r * 1.35, Math.sin(a * 1.3) * r * 0.62, Math.sin(a) * 0.55);
      }
    },
    tap(p) { U.uHit.value.copy(p); U.uAge.value = 0; drops.forEach((d, i) => { d.k = 0.35 + (i % 4) * 0.14; }); },
    dispose: () => env.dispose(),
  };
};

/* 3. NEON: a fachada acesa, com lâmpadas correndo e chão molhado */
const neon: Make = (renderer) => {
  const root = new THREE.Group(), sign = new THREE.Group();
  const env = studio(renderer, '#040408', [['#8090ff', 1.5, 6, 1, 0, 6, 3], ['#ffffff', 1, 1, 6, -6, 1, 4]]);
  const s = strokes(2);
  const wMat = new THREE.MeshBasicMaterial(), twoMat = new THREE.MeshBasicMaterial(), bulbMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  mesh(tube(s.w, 0.024, 300, 14), wMat, sign);
  mesh(tube(s.two, 0.024, 300, 14), twoMat, sign);
  const steel = new THREE.MeshStandardMaterial({ color: '#777a88', metalness: 1, roughness: 0.35, envMap: env.texture });
  for (const path of [s.w, s.two]) for (const u of [0.06, 0.36, 0.64, 0.94]) {
    const q = path.getPointAt(u);
    mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 10).rotateX(Math.PI / 2).translate(q.x, q.y, -0.1), steel, sign);
  }
  // moldura de lâmpadas, como nos letreiros de teatro
  const N = 84, hw = 1.36, hh = 0.78, R = 0.2;
  const frame = new THREE.Shape();
  frame.moveTo(-hw + R, -hh); frame.lineTo(hw - R, -hh); frame.absarc(hw - R, -hh + R, R, -Math.PI / 2, 0, false);
  frame.lineTo(hw, hh - R); frame.absarc(hw - R, hh - R, R, 0, Math.PI / 2, false);
  frame.lineTo(-hw + R, hh); frame.absarc(-hw + R, hh - R, R, Math.PI / 2, Math.PI, false);
  frame.lineTo(-hw, -hh + R); frame.absarc(-hw + R, -hh + R, R, Math.PI, Math.PI * 1.5, false);
  const spots = frame.getSpacedPoints(N);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.021, 14, 10), bulbMat, N);
  const M = new THREE.Matrix4(), col = new THREE.Color(), on = new THREE.Color(ORANGE).multiplyScalar(3.4), off = new THREE.Color('#3a1408');
  for (let i = 0; i < N; i++) { bulbs.setMatrixAt(i, M.makeTranslation(spots[i].x, spots[i].y, -0.08)); bulbs.setColorAt(i, off); }
  sign.add(bulbs);

  const wall = new THREE.MeshStandardMaterial({ color: '#26262f', roughness: 0.62, metalness: 0.2 });
  const lw: THREE.PointLight[] = [], l2: THREE.PointLight[] = [];
  for (const [x, list, c] of [[-0.78, lw, '#ffe2bd'], [-0.25, lw, '#ffe2bd'], [0.45, l2, COBALT], [0.85, l2, COBALT]] as const) {
    const l = new THREE.PointLight(c, 0, 5, 1.8); l.position.set(x, 0, 0.16); sign.add(l); list.push(l);
  }
  const amb = new THREE.PointLight(ORANGE, 0.5, 5, 1.8); amb.position.set(0, -0.75, 0.4); sign.add(amb);
  // parede de tijolos (instanciada)
  const bw = 0.34, bh = 0.115, cols = 34, rows = 34;
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(bw - 0.014, bh - 0.014, 0.06), wall, cols * rows);
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
    bricks.setMatrixAt(i, M.makeTranslation((x - cols / 2 + (y % 2) / 2) * bw, -1.12 + bh / 2 + y * bh, -0.26 + Math.sin(i * 12.9) * 0.009));
    bricks.setColorAt(i, col.setScalar(0.72 + (Math.sin(i * 78.2) * 0.5 + 0.5) * 0.42));
  }
  root.add(sign, bricks);
  // reflexo: a cena espelhada sob um piso translúcido
  const mirror = sign.clone(true);
  mirror.traverse((o) => { if ((o as THREE.Light).isLight) o.visible = false; });
  mirror.scale.y = -1; mirror.position.y = -2.24; root.add(mirror);
  const floor = mesh(new THREE.PlaneGeometry(14, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0a0a10', roughness: 0.6, metalness: 0.2, transparent: true, opacity: 0.94 }), root);
  floor.position.set(0, -1.12, 14.7);

  let age = 0, run = 0;
  const flick = (a: number, at: number) => { const x = a - at; if (x < 0) return 0.02; if (x > 0.9) return 1; return Math.sin(x * 47) * Math.sin(x * 91 + at) > 0.05 ? 1 : 0.06; };
  return {
    root, background: '#040407', bloom: [0.6, 0.7, 0.85], turn: 0.32,
    update({ t, dt }) {
      age += dt; run += dt * (age < 2.4 ? 26 : 9);
      const a = flick(age, 0.25), b = flick(age, 0.75) * (Math.sin(t * 1.7) > 0.996 ? 0.4 : 1);
      wMat.color.set('#ffdcb0').multiplyScalar(3.1 * a + 0.05); twoMat.color.set('#2a4dff').multiplyScalar(3.4 * b + 0.05);
      lw.forEach((l) => { l.intensity = 0.62 * a; }); l2.forEach((l) => { l.intensity = 2.6 * b; });
      for (let i = 0; i < N; i++) bulbs.setColorAt(i, (i + Math.floor(run)) % 4 < 2 ? on : off);
      bulbs.instanceColor!.needsUpdate = true;
      const m = mirror.children.find((o) => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh;
      m.instanceColor = bulbs.instanceColor;
    },
    tap() { age = 0; },
    dispose: () => env.dispose(),
  };
};

/* 4. PAINEL: mídia exterior feita de milhares de peças que viram */
const board: Make = (renderer) => {
  const C = 78, R = 38, size = 0.036, n = C * R;
  const root = new THREE.Group();
  const env = studio(renderer, '#0a0a12', [['#ffffff', 7, 6, 2, 0, 6, 4], ['#8fa0ff', 4, 2, 6, 6, 1, 3], ['#ffffff', 3, 1, 6, -6, 0, 3]]);
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif';
  const paint = (draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = C * 4; c.height = R * 4;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.scale(4, 4); draw(g);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    return Array.from({ length: n }, (_, i) => {
      const o = ((Math.floor(i / C) * 4 + 2) * C * 4 + (i % C) * 4 + 2) * 4;
      return d[o + 3] > 90 ? new THREE.Color(`rgb(${d[o]},${d[o + 1]},${d[o + 2]})`) : null;
    });
  };
  const word = (text: string, color: string, dot = ORANGE) => paint((g) => {
    g.textBaseline = 'middle'; let px = 24; const fit = () => { g.font = `600 ${px}px ${font}`; return g.measureText(`${text}.`).width; };
    while (fit() > C - 8) px--;
    const x = (C - fit()) / 2; g.fillStyle = color; g.fillText(text, x, R / 2 + 1); g.fillStyle = dot; g.fillText('.', x + g.measureText(text).width, R / 2 + 1);
  });
  const logo = paint((g) => {
    const k = (C - 10) / logo300.width; g.translate(5, (R - logo300.height * k) / 2); g.scale(k, k);
    g.lineWidth = 3.4; g.lineJoin = 'round';
    for (const [d, c] of [[logo300.w, CREAM], [logo300.two, COBALT]] as const) { const p = new Path2D(d); g.fillStyle = g.strokeStyle = c; g.fill(p); g.stroke(p); }
  });
  const screens = [logo, word('ideia', CREAM), word('mídia', ORANGE, CREAM), word('valor', COBALT)];
  const idle = new THREE.Color('#1b1b26');
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(size * 0.9, size * 0.9, size * 0.22), new THREE.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.15, clearcoat: 0.8, envMap: env.texture, envMapIntensity: 1.7 }), n);
  const sun = new THREE.DirectionalLight('#ffffff', 2.6); sun.position.set(-1.5, 2, 4); root.add(sun);
  tiles.frustumCulled = false; root.add(tiles);
  const back = mesh(new THREE.BoxGeometry(C * size + 0.16, R * size + 0.16, 0.08), new THREE.MeshStandardMaterial({ color: '#0d0d13', metalness: 0.8, roughness: 0.4, envMap: env.texture }), root);
  back.position.z = -0.09;
  const rim = mesh(new THREE.BoxGeometry(C * size + 0.2, 0.025, 0.14), new THREE.MeshStandardMaterial({ color: '#8d90a0', metalness: 1, roughness: 0.3, envMap: env.texture }), root);
  rim.position.set(0, R * size / 2 + 0.09, -0.05);
  const rim2 = rim.clone(); rim2.position.y *= -1; root.add(rim2);

  const cur = new Array<THREE.Color>(n).fill(idle), next = new Array<THREE.Color>(n).fill(idle);
  const start = new Float32Array(n).fill(-9), lift = new Float32Array(n);
  let at = -1, clock = 0, now = 0;
  const show = (i: number, ox: number, oy: number) => {
    at = i; clock = 0;
    for (let k = 0; k < n; k++) {
      const x = (k % C - C / 2 + 0.5) * size, y = (R / 2 - 0.5 - Math.floor(k / C)) * size;
      cur[k] = next[k]; next[k] = screens[i][k] ?? idle;
      start[k] = now + Math.hypot(x - ox, y - oy) * 0.62 + Math.random() * 0.08;
    }
  };
  const o = new THREE.Object3D();
  return {
    root, background: '#07070b', bloom: [0.18, 0.6, 1], turn: 0.7,
    update({ dt, p, hover }) {
      now += dt; clock += dt;
      if (at < 0) show(0, -1.5, 0);
      else if (clock > (at === 0 ? 6 : 3)) show((at + 1) % screens.length, 1.5 * (at % 2 ? 1 : -1), 0);
      for (let k = 0; k < n; k++) {
        const x = (k % C - C / 2 + 0.5) * size, y = (R / 2 - 0.5 - Math.floor(k / C)) * size;
        const f = ease((now - start[k]) / 0.55), near = Math.max(0, 1 - Math.hypot(x - p.x, y - p.y) / 0.34) * hover;
        lift[k] += (near - lift[k]) * damp(8, dt);
        o.position.set(x, y, Math.sin(f * Math.PI) * 0.07 + lift[k] * 0.16);
        o.rotation.set(f * Math.PI, lift[k] * 0.9, 0); o.updateMatrix();
        tiles.setMatrixAt(k, o.matrix); tiles.setColorAt(k, f < 0.5 ? cur[k] : next[k]);
      }
      tiles.instanceMatrix.needsUpdate = true; tiles.instanceColor!.needsUpdate = true;
    },
    tap(p) { show((at + 1) % screens.length, p.x, p.y); },
    dispose: () => env.dispose(),
  };
};

/* 5. CMYK: as chapas de impressão que se alinham até formar a marca */
const print: Make = () => {
  const root = new THREE.Group();
  const W = flat(logo300.w), T = flat(logo300.two);
  const inks: [string, boolean, number][] = [['#3bc8ff', true, 0.26], ['#ff74ff', true, 1.31], ['#ffe600', false, 0], ['#2b2830', false, 0.785]];
  const layers = inks.map(([ink, both, angle], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ink: { value: new THREE.Color(ink) }, a: { value: angle }, k: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
      vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 ink; uniform float a, k; varying vec2 v;
        void main(){
          vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * v * 46.; float d = length(fract(q) - .5);
          float cover = mix(.86, .3, k * smoothstep(-.42, .42, v.y)); float w = fwidth(d);
          gl_FragColor = vec4(mix(vec3(1.), ink, smoothstep(cover + w, cover - w, d)), 1.);
        }`,
    });
    const g = new THREE.Group();
    mesh(W, mat, g); if (both) mesh(T, mat, g);
    // marca de registro de cada chapa
    for (const [x, y] of [[-1.28, 0.72], [1.28, 0.72], [-1.28, -0.72], [1.28, -0.72]]) {
      const cross = mat.clone(); cross.uniforms = { ink: { value: new THREE.Color(ink) }, a: { value: 0 }, k: { value: 0 } };
      mesh(new THREE.PlaneGeometry(0.17, 0.006).translate(x, y, 0), cross, g); mesh(new THREE.PlaneGeometry(0.006, 0.17).translate(x, y, 0), cross, g);
      mesh(new THREE.RingGeometry(0.043, 0.049, 48).translate(x, y, 0), cross, g);
    }
    g.renderOrder = i; root.add(g);
    return { g, mat, i };
  });
  let kick = 1;
  return {
    root, background: CREAM, toneMapping: THREE.NoToneMapping, turn: 0.9,
    update({ t, dt, p, hover }) {
      kick *= Math.exp(-dt * 0.9);
      const open = Math.min(1.3, ease(Math.sin(t * 0.55) * 0.9 - 0.15) + kick * 1.1);
      for (const { g, mat, i } of layers) {
        const k = i - 1.5, a = i * 1.7 + t * 0.25, z = k * 0.42 * open;
        g.position.lerp(new THREE.Vector3(Math.cos(a) * 0.1 * open + p.x * k * 0.05 * hover, Math.sin(a) * 0.085 * open + p.y * k * 0.05 * hover, z), damp(5, dt));
        g.rotation.z += (k * 0.035 * open - g.rotation.z) * damp(5, dt);
        mat.uniforms.k.value += (Math.min(1, open) - mat.uniforms.k.value) * damp(4, dt);
      }
    },
    tap() { kick = 1; },
  };
};

/* 6. BALÃO: letras infladas de festa, com física e confete */
const balloon: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#ff9a66', [['#ffffff', 10, 5, 2, -1, 6, 3], ['#ffffff', 7, 1.4, 5, -6, 1, 4], ['#fff0e0', 4, 3, 5, 6, 1, 3], ['#c23a00', 1, 8, 4, 0, -6, 2]]);
  const glsl = `uniform float uT;
    float disp(vec3 p){
      float seam = smoothstep(.06, 0., abs(p.z));
      return .0045 * seam * sin(p.x * 60. + p.y * 45.) * vnoise(p * 6.) + (vnoise(p * 5.) - .5) * .02;
    }`;
  const U = { uT: { value: 0 } };
  const foil = (color: string, o: THREE.MeshPhysicalMaterialParameters = {}) => displace(new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.17, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env.texture, envMapIntensity: 1.05, ...o }), U, glsl);
  const s = strokes(16);
  const cut = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); const x = (g.boundingBox!.min.x + g.boundingBox!.max.x) / 2; return { g: g.translate(-x, 0, 0), x }; };
  const letters = ([[s.w, foil('#fff4e4', { metalness: 0.6 })], [s.two, foil('#2347ff')]] as const).map(([path, m], i) => {
    const { g, x } = cut(tube(path, 0.128, 420, 44)); const o = mesh(g, m, root);
    return { o, x, y: 0, vy: 0, dx: 0, vx: 0, r: 0, vr: 0, seed: i * 2.1 };
  });
  const N = 170, colors = [CREAM, COBALT, '#ffd24a', INK, '#ffffff'].map((c) => new THREE.Color(c));
  const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 0.028), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, envMap: env.texture }), N);
  bits.frustumCulled = false; root.add(bits);
  const bit = Array.from({ length: N }, (_, i) => { bits.setColorAt(i, colors[i % colors.length]); return { p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), s: Math.random() * 9 }; });
  const obj = new THREE.Object3D();
  const pop = (p: THREE.Vector3) => {
    for (const b of bit) { b.p.set(p.x, p.y, 0.2); const a = Math.random() * 6.283, f = 0.7 + Math.random() * 2.3; b.v.set(Math.cos(a) * f, Math.sin(a) * f + 1.4, (Math.random() - 0.3) * 2); }
    for (const l of letters) { const d = l.x - p.x, k = Math.exp(-Math.abs(d) * 0.8); l.vy += 1.7 * k; l.vx += Math.sign(d) * 0.9 * k; l.vr -= Math.sign(d) * 3.2 * k; }
  };
  let first = true;
  return {
    root, background: '#ff6a2b', toneMapping: THREE.ACESFilmicToneMapping, turn: 1,
    update({ t, dt, p, hover }) {
      if (first) { first = false; pop(new THREE.Vector3(0, -0.5, 0)); }
      for (const l of letters) {
        const near = Math.exp(-Math.pow(p.x - l.x, 2) * 5) * hover;
        l.vy += ((Math.sin(t * 1.1 + l.seed) * 0.05 + near * 0.08 - l.y) * 26 - l.vy * 2.6) * dt;
        l.vx += (-l.dx * 24 - l.vx * 2.8) * dt; l.vr += ((Math.sin(t * 0.8 + l.seed) * 0.07 - near * p.x * 0.1 - l.r) * 22 - l.vr * 2.1) * dt;
        l.y += l.vy * dt; l.dx += l.vx * dt; l.r += l.vr * dt;
        l.o.position.set(l.x + l.dx, l.y, 0); l.o.rotation.set(l.vy * 0.12, l.dx * 1.4, l.r);
        const q = 1 + l.vy * 0.045; l.o.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
      }
      bit.forEach((b, i) => {
        b.v.y -= 2.3 * dt; b.v.multiplyScalar(Math.exp(-dt * 1.15)); b.p.addScaledVector(b.v, dt);
        obj.position.copy(b.p); obj.position.x += Math.sin(t * 3 + b.s) * 0.03; obj.rotation.set(t * 4 + b.s, t * 3 + b.s * 2, b.s); obj.updateMatrix(); bits.setMatrixAt(i, obj.matrix);
      });
      bits.instanceMatrix.needsUpdate = true;
    },
    tap: pop,
    dispose: () => env.dispose(),
  };
};

/* 7. ESTREIA: raios de luz atravessando a marca */
const premiere: Make = (renderer) => {
  const root = new THREE.Group();
  const env = studio(renderer, '#010103', [['#4a66ff', 7, 1, 7, 6, 1, -1], ['#ff8a4d', 7, 1, 7, -6, 1, -1], ['#ffffff', 5, 6, 0.9, 0, 6, 1.5], ['#8fa0ff', 0.7, 6, 3, 0, 0, 8]]);
  const mat = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.24, envMap: env.texture, envMapIntensity: 1.3 });
  mesh(solid(logo300.w, 16, 2), mat('#bdb9b0'), root); mesh(solid(logo300.two, 16, 2), mat('#3250f5'), root);
  const light = new THREE.Vector3(0, 0.1, -1.4), U = { t: { value: 0 }, power: { value: 0 } };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: U, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float t, power; varying vec2 v;
      void main(){
        float d = length(v); float smoke = .55 + .75 * vnoise(vec3(v * 1.7, t * .22));
        vec3 warm = vec3(1., .5, .2), cool = vec3(.1, .2, 1.);
        vec3 c = vec3(1., .9, .75) * exp(-d * d * 16.) * 1.5 + mix(warm, cool, smoothstep(.1, 1.3, d + v.x * .25)) * exp(-d * 2.1) * .5 * smoke;
        gl_FragColor = vec4(c * power, 1.);
      }`,
  }));
  const holder = new THREE.Group(); holder.add(root, glow);
  const N = 700, dust = new Float32Array(N * 3).map((_, i) => (Math.random() - 0.5) * [5, 3, 3][i % 3]);
  const dg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const motes = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#ffd9b0', size: 0.009, transparent: true, opacity: 0.55, depthWrite: false })); holder.add(motes);
  let flash = 0, age = 0;
  return {
    root: holder, background: '#000000', bloom: [0.12, 0.6, 1], rays: light, turn: 0.8,
    update({ t, dt, p, hover }) {
      age += dt; U.t.value = t; flash *= Math.exp(-dt * 1.8);
      U.power.value = ease(age / 1.8) * (1 + flash * 1.6);
      const tx = hover > 0.05 ? p.x * 1.05 : Math.sin(t * 0.42) * 0.95, ty = hover > 0.05 ? p.y * 1.05 : 0.08 + Math.sin(t * 0.63) * 0.2;
      light.x += (tx - light.x) * damp(2.4, dt); light.y += (ty - light.y) * damp(2.4, dt);
      glow.position.copy(light); motes.rotation.y = t * 0.025; motes.position.y = Math.sin(t * 0.15) * 0.15;
    },
    tap() { flash = 1; },
    dispose: () => env.dispose(),
  };
};

export const makers: Make[] = [glass, liquid, neon, board, print, balloon, premiere];
