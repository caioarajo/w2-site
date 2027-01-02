import * as THREE from 'three';
import { PALETTE, createPixelLogo } from './pixels';
import { fieldCloud, hubClouds } from './shapes';

/**
 * Palco 3D da home. Uma única linha do tempo, guiada pela rolagem:
 *   0      logo WDOIS em pixels (abertura)
 *   1      campo de partículas (manifesto)
 *   2 a 7  um símbolo para cada hub de serviço
 */
const FOV = 28;
const CAM_Z = 10;
const CREAM = '#f3efe6', COBALT = '#3b5bff', ORANGE = '#ff7a3d';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Estúdio fotográfico: softboxes em sala escura, para reflexos longos e limpos. */
function studio(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#07070c');
  const geo = new THREE.PlaneGeometry(1, 1);
  const box = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box('#fff6ea', 9, 7, 2.4, 0, 7, 3);
  box('#ffffff', 6, 1.4, 8, -7, 1, 4);
  box('#5b76ff', 7, 2, 8, 7, 0, 1);
  box('#ff9a63', 4, 5, 1, 2, -6, 4);
  box('#ffffff', 2.2, 5, 5, 0, 1, 9);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(s, 0.03);
  pmrem.dispose(); geo.dispose();
  return target;
}

export function createScene(canvas: HTMLCanvasElement, root: HTMLElement): () => void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0, 0);

  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env.texture;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  camera.position.z = CAM_Z;

  /* ---- Logo em pixels ---- */
  const logo = createPixelLogo(CREAM);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(-1.5, 2, 4);
  scene.add(sun);

  /* ---- Partículas ---- */
  const small = window.innerWidth < 700;
  const COUNT = small ? 9000 : 20000;
  const clouds = [logo.cloud(COUNT), fieldCloud(COUNT), ...hubClouds.map((f) => f(COUNT))];
  const pGeo = new THREE.BufferGeometry();
  clouds.forEach((c, i) => pGeo.setAttribute(`t${i}`, new THREE.BufferAttribute(c, 4)));
  pGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
  pGeo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: COUNT }, Math.random), 1));
  const pick = clouds.map((_, i) => `if (i < ${i}.5) return t${i};`).join(' ');
  const U = {
    uStage: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: 1 }, uMouse: { value: new THREE.Vector3(9, 9, 0) }, uPush: { value: 0 }, uBurst: { value: 0 },
    uC0: { value: new THREE.Color(CREAM) }, uC1: { value: new THREE.Color(COBALT) }, uC2: { value: new THREE.Color(ORANGE) },
    uPal: { value: PALETTE.map((c) => new THREE.Color(c)) },
  };
  const pMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 ${clouds.map((_, i) => `t${i}`).join(', ')};
      attribute float seed;
      uniform float uStage, uTime, uSize, uPush, uBurst; uniform vec3 uMouse, uC0, uC1, uC2, uPal[${PALETTE.length}];
      varying vec3 vColor; varying float vFade;
      vec4 pickT(float i){ ${pick} return t${clouds.length - 1}; }
      vec3 tone(float c){ return c < .5 ? uC0 : c < 1.5 ? uC1 : c < 2.5 ? uC2 : uPal[int(c - 2.5)]; }
      vec3 wave(vec3 p, float on){
        float y = sin(p.x * 3.1 + uTime * .5) * .09 + sin(p.z * 4.2 - uTime * .4 + p.x * 1.7) * .08;
        return p + vec3(0., (y - .42) * on, 0.);
      }
      void main(){
        float i = floor(uStage), f = fract(uStage);
        f = clamp(f * 1.7 - seed * .7, 0., 1.); f = f * f * (3. - 2. * f);
        vec4 a = pickT(i), b = pickT(min(i + 1., ${clouds.length - 1}.));
        float fa = step(.5, i) * step(i, 1.5), fb = step(i, .5);
        vec3 p = mix(wave(a.xyz, fa), wave(b.xyz, fb), f);
        float air = sin(f * 3.14159);
        float ang = seed * 40. + uTime * .3;
        p += air * .28 * vec3(cos(ang), sin(ang * 1.3), sin(ang * .7)) * (.4 + seed);
        p += .006 * vec3(sin(uTime + seed * 60.), cos(uTime * .9 + seed * 80.), 0.);
        vec4 w = modelMatrix * vec4(p, 1.);
        vec2 away = w.xy - uMouse.xy; float d = length(away);
        vec2 dir = normalize(away + 1e-4);
        w.xy += dir * .16 * uPush * smoothstep(.6, 0., d);
        // toque: onda que abre a forma a partir do dedo e volta
        w.xyz += vec3(dir * (.35 + seed * .5), (seed - .5) * 1.2) * uBurst * smoothstep(1.7, 0., d);
        vec4 mv = viewMatrix * w;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * (.65 + seed * .8) * (${CAM_Z}. / -mv.z);
        vColor = mix(tone(a.w), tone(b.w), f);
        vFade = smoothstep(-${CAM_Z}. - 2.6, -${CAM_Z}. + .9, mv.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha; varying vec3 vColor; varying float vFade;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .28, d) * uAlpha * (.12 + .88 * vFade);
        if (a < .01) discard;
        gl_FragColor = vec4(vColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;

  const actor = new THREE.Group();
  actor.add(logo.group, points);
  scene.add(actor);

  /* ---- Medidas da página ---- */
  const heroSlot = root.querySelector<HTMLElement>('[data-slot="hero"]')!;
  const hubSlot = root.querySelector<HTMLElement>('[data-slot="hub"]')!;
  const hubsEl = root.querySelector<HTMLElement>('.hubs')!;
  let W = 1, H = 1, unit = 1, dpr = Math.min(window.devicePixelRatio, 1.75);
  const viewH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;

  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    unit = viewH / H;
    camera.aspect = W / H; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    U.uSize.value = (small ? 2 : 2.5) * dpr;
  };

  const place = (el: HTMLElement) => {
    const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    return {
      x: (r.left + r.width / 2 - W / 2) * unit,
      y: -(r.top - c.top + r.height / 2 - H / 2) * unit,
      s: (Math.min(r.width, r.height) / 2) * unit,
      half: (r.width / 2) * unit,
    };
  };

  /** Layout de uma coluna (mesmo corte do CSS): a logo fica acima do texto. */
  const stacked = () => W <= 960;

  const targetStage = () => {
    const vh = window.innerHeight, r = hubsEl.getBoundingClientRect();
    const [from, to] = stacked() ? [0, 0.42] : [0.12, 0.95];
    if (r.top > 0) {
      const enter = smooth(vh * 0.75, vh * 0.05, r.top);
      // somadas: em telas altas os hubs começam a entrar antes de a logo terminar de se desfazer
      return smooth(vh * from, vh * to, window.scrollY) + enter;
    }
    const n = hubClouds.length;
    const q = clamp(-r.top / Math.max(1, r.height - vh)) * n - 0.5;
    const x = clamp(q, 0, n - 1);
    const i = Math.floor(x);
    return 2 + Math.min(n - 1, i + smooth(0.28, 0.72, x - i));
  };

  /* ---- Ciclo ---- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let push = 0, pushTo = 0, burst = 0;
  const aim = (clientX: number, clientY: number) => {
    const c = canvas.getBoundingClientRect();
    mouse.tx = ((clientX - c.left) / W) * 2 - 1;
    mouse.ty = ((clientY - c.top) / H) * 2 - 1;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    aim(e.clientX, e.clientY);
    pushTo = 1;
  };

  // Toque: arrastar gira o objeto (com inércia); tocar nele abre a forma. Os eventos são
  // passivos e continuam chegando durante a rolagem, que nunca é bloqueada.
  const spin = { yaw: 0, pitch: 0, vx: 0, vy: 0 };
  const touch = { on: false, x: 0, y: 0, x0: 0, y0: 0, t0: 0, tappable: false };
  const onTouchStart = (e: TouchEvent) => {
    if (!onScreen || e.touches.length > 1) return;
    const t = e.touches[0];
    aim(t.clientX, t.clientY);
    mouse.x = mouse.tx; mouse.y = mouse.ty;
    pushTo = 1;
    Object.assign(touch, {
      on: true, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: performance.now(),
      tappable: !(e.target as Element).closest('a, button, input, textarea, label, header'),
    });
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!touch.on) return;
    const t = e.touches[0];
    aim(t.clientX, t.clientY);
    spin.vx = clamp((t.clientX - touch.x) * 0.55, -9, 9);
    // na vertical a página rola: o objeto só inclina de leve
    spin.vy = clamp((t.clientY - touch.y) * 0.08, -1.5, 1.5);
    touch.x = t.clientX; touch.y = t.clientY;
  };
  const onTouchEnd = () => {
    if (!touch.on) return;
    touch.on = false;
    pushTo = 0;
    const still = Math.hypot(touch.x - touch.x0, touch.y - touch.y0) < 12 && performance.now() - touch.t0 < 450;
    if (!still || !touch.tappable) return;
    tap(touch.x, touch.y);
  };
  const tap = (px: number, py: number) => {
    const c = canvas.getBoundingClientRect();
    const dx = (px - c.left - W / 2) * unit - actor.position.x;
    const dy = -(py - c.top - H / 2) * unit - actor.position.y;
    if (Math.hypot(dx, dy) > actor.scale.x * 1.35) return;
    if (stage < 0.3) { toLogo(); logo.burst(local.x, local.y); return; }
    burst = 1;
    spin.vx += dx >= 0 ? 7 : -7;
  };
  const onClick = (e: MouseEvent) => {
    if (!onScreen || performance.now() - touch.t0 < 900 || (e.target as Element).closest('a, button, input, textarea, label, header')) return;
    aim(e.clientX, e.clientY); mouse.x = mouse.tx; mouse.y = mouse.ty;
    tap(e.clientX, e.clientY);
  };
  // ponteiro no plano da logo, já no espaço girado
  const local = new THREE.Vector3(9, 9, 0), ray = new THREE.Raycaster(), inv = new THREE.Matrix4();
  const front = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
  const toLogo = () => {
    actor.updateMatrixWorld();
    ray.setFromCamera(ndc.set(mouse.x, -mouse.y), camera);
    ray.ray.applyMatrix4(inv.copy(actor.matrixWorld).invert()).intersectPlane(front, local);
  };
  let raf = 0, last = 0, time = 0, stage = targetStage(), onScreen = true, slow = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const raw = last ? (now - last) / 1000 : 0.016;
    const dt = Math.min(0.05, raw);
    last = now; time += dt;
    // Em GPUs fracas, baixa a resolução em vez de engasgar
    slow = raw > 0.03 && raw < 0.3 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.75); slow = 0; resize(); }

    stage += (targetStage() - stage) * (1 - Math.exp(-dt * 7));
    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 4));
    mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 4));

    push += (pushTo - push) * (1 - Math.exp(-dt * 5));
    burst *= Math.exp(-dt * 2.6);
    // gira com inércia e volta devagar para a posição de leitura
    spin.yaw += spin.vx * dt; spin.pitch += spin.vy * dt;
    const drag = Math.exp(-dt * 3.2), home = touch.on ? 1 : Math.exp(-dt * 1.4);
    spin.vx *= drag; spin.vy *= drag; spin.yaw *= home; spin.pitch = clamp(spin.pitch * home, -0.6, 0.6);

    const a = place(heroSlot), b = place(hubSlot);
    // no celular a logo sairia da tela antes de se desfazer: ela sobe mais devagar que o texto
    if (stacked()) a.y -= window.scrollY * unit * 0.4;
    const fs = (W / 2) * unit;
    const field = { x: 0, y: 0.42 * fs - 0.36 * viewH, s: fs }; // onda no terço de baixo da tela
    const toField = smooth(0.25, 1, stage), toHub = smooth(1, 2, stage);
    actor.position.set(
      mix(mix(a.x, field.x, toField), b.x, toHub),
      mix(mix(a.y, field.y, toField), b.y, toHub), 0);
    actor.scale.setScalar(mix(mix(a.half * (stacked() ? 0.96 : 1.04), field.s, toField), b.s * 0.92, toHub));

    const isField = toField * (1 - toHub);
    actor.rotation.y = (Math.sin(time * 0.45) * mix(0.2, 0.3, toHub) - 0.12 + mouse.x * mix(0.25, 0.4, toHub) + spin.yaw) * (1 - isField);
    actor.rotation.x = (0.1 + Math.sin(time * 0.33) * 0.05 + mouse.y * 0.22 + spin.pitch) * (1 - isField) + isField * 0.12;

    scene.environmentRotation.y = Math.sin(time * 0.25) * 0.5 + mouse.x * 0.6;
    if (stage < 0.6) toLogo();
    logo.update(dt, smooth(0.06, 0.5, stage), push, local.x, local.y);

    U.uTime.value = time;
    U.uStage.value = stage < 1 ? clamp((stage - 0.2) / 0.8) : Math.min(stage, clouds.length - 1);
    U.uAlpha.value = smooth(0.04, 0.3, stage) * mix(1, 0.62, isField)
      * (stacked() ? 1 - 0.6 * smooth(0.45, 0.65, stage) * (1 - smooth(0.9, 1, stage)) : 1); // não disputa com o título
    points.visible = U.uAlpha.value > 0.01;
    U.uPush.value = push;
    U.uBurst.value = burst * (1 - isField * 0.5);
    U.uMouse.value.set(mouse.x * W * unit / 2, -mouse.y * viewH / 2, 0);

    renderer.render(scene, camera);
  };

  const toggle = () => {
    cancelAnimationFrame(raf); raf = 0; last = 0;
    if (onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; toggle(); });
  const ro = new ResizeObserver(resize);
  resize();
  io.observe(canvas); ro.observe(canvas);
  document.addEventListener('visibilitychange', toggle);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('click', onClick);
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect(); ro.disconnect();
    document.removeEventListener('visibilitychange', toggle);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('click', onClick);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('touchcancel', onTouchEnd);
    logo.dispose();
    [pGeo, pMat, env].forEach((x) => x.dispose());
    renderer.dispose();
  };
}
