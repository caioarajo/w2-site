import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { damp, type Model } from './kit';

/** Raios de luz: desfoque radial a partir da fonte, em espaço de tela. */
const Rays = {
  uniforms: { tDiffuse: { value: null }, light: { value: new THREE.Vector2(0.5, 0.5) }, gain: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 light; uniform float gain; varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv); const int N = 44; vec2 stepv = (vUv - light) * .92 / float(N);
      vec2 q = vUv - stepv * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5); float w = 1.; vec3 s = vec3(0.);
      for (int i = 0; i < N; i++) { q -= stepv; s += min(texture2D(tDiffuse, q).rgb, vec3(1.4)) * w; w *= .962; }
      gl_FragColor = vec4(base.rgb + s * .021 * gain, 1.);
    }`,
};

export function createLab(holder: HTMLElement, makers: ((renderer: THREE.WebGLRenderer) => Model)[]) {
  const canvas = document.createElement('canvas');
  holder.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60), pivot = new THREE.Group();
  scene.add(pivot);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const rays = new ShaderPass(Rays), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0, 0, 1);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(rays); composer.addPass(bloom); composer.addPass(new OutputPass());

  let model: Model | null = null, W = 1, H = 1, dpr = Math.min(devicePixelRatio, 1.6), site = false, shift = 0;
  const drag = { on: false, x: 0, y: 0, x0: 0, y0: 0, t0: 0, yaw: 0, pitch: 0, vx: 0, vy: 0 };
  const ptr = new THREE.Vector2(9, 9), world = new THREE.Vector3(9, 9, 0), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let hover = 0, hoverTo = 0;

  const resize = () => {
    W = holder.clientWidth; H = holder.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    composer.setPixelRatio(dpr); composer.setSize(W, H);
    camera.aspect = W / H;
  };
  const toLocal = () => { // ponteiro no plano da logo, já no espaço girado
    ray.setFromCamera(ptr, camera);
    pivot.updateMatrixWorld();
    const inv = pivot.matrixWorld.clone().invert(), r = ray.ray.clone().applyMatrix4(inv);
    return r.intersectPlane(plane, world) ?? world;
  };
  const clearModel = () => {
    if (!model) return;
    pivot.remove(model.root); model.dispose?.();
    model.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); ([] as THREE.Material[]).concat(m.material ?? []).forEach((x) => x.dispose()); });
    model = null;
  };
  const select = (i: number) => {
    clearModel();
    model = makers[i](renderer);
    pivot.add(model.root);
    scene.background = new THREE.Color(model.background);
    renderer.toneMapping = model.toneMapping ?? THREE.ACESFilmicToneMapping;
    bloom.enabled = !!model.bloom; if (model.bloom) [bloom.strength, bloom.radius, bloom.threshold] = model.bloom;
    rays.enabled = !!model.rays; rays.uniforms.gain.value = model.rayGain ?? 1;
    drag.yaw = drag.pitch = drag.vx = drag.vy = 0; hover = hoverTo = 0; slow = 0;
  };

  const aim = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / W) * 2 - 1, 1 - ((e.clientY - r.top) / H) * 2); };
  const down = (e: PointerEvent) => { aim(e); hoverTo = 1; Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() }); canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    aim(e); hoverTo = 1;
    if (!drag.on) return;
    drag.vx = THREE.MathUtils.clamp((e.clientX - drag.x) * 0.45, -8, 8); drag.vy = THREE.MathUtils.clamp((e.clientY - drag.y) * 0.3, -5, 5);
    drag.x = e.clientX; drag.y = e.clientY;
  };
  const up = (e: PointerEvent) => {
    if (drag.on && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) < 10 && performance.now() - drag.t0 < 450) model?.tap(toLocal().clone());
    drag.on = false; if (e.pointerType !== 'mouse') hoverTo = 0;
  };
  const leave = () => { hoverTo = 0; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', leave);

  let raf = 0, last = 0, t = 0, slow = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(0.04, raw); last = now; t += dt;
    slow = raw > 0.028 && raw < 0.3 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 30 && dpr > 0.7) { dpr = Math.max(0.7, dpr * 0.8); slow = 0; resize(); }
    if (!model) return;
    hover += (hoverTo - hover) * damp(5, dt);
    drag.yaw += drag.vx * dt; drag.pitch = THREE.MathUtils.clamp(drag.pitch + drag.vy * dt, -0.7, 0.7);
    const f = Math.exp(-dt * 3.4), home = drag.on ? 1 : Math.exp(-dt * 1.2);
    drag.vx *= f; drag.vy *= f; drag.yaw *= home; drag.pitch *= home;
    const k = model.turn ?? 1;
    const [sx, sy] = model.sway?.() ?? [Math.sin(t * 0.5) * 0.05, Math.sin(t * 0.42) * 0.26];
    pivot.rotation.set((sx + drag.pitch) * k, (sy + drag.yaw) * k, 0);

    // enquadra a logo; em "ver no site" ela divide a tela com o texto
    const wide = W > 960, fit = (model.fit ?? [3.3, 5.6])[site && wide ? 1 : 0];
    const z = Math.max(W > 960 ? 6.3 : 5.4, fit / (2 * Math.tan(THREE.MathUtils.degToRad(14)) * camera.aspect));
    camera.position.z += (z - camera.position.z) * (last ? damp(6, dt) : 1);
    shift += ((site && wide ? 1 : 0) - shift) * damp(6, dt);
    const lift = W > 960 ? 0.085 : 0.1;
    camera.setViewOffset(W, H, -shift * W * 0.235, H * lift, W, H);
    camera.updateProjectionMatrix();

    model.update({ t, dt, p: toLocal(), hover, cam: camera.position.z });
    if (model.rays) { pivot.updateMatrixWorld(); const l = model.rays.clone().applyMatrix4(pivot.matrixWorld).project(camera); (rays.uniforms.light.value as THREE.Vector2).set(l.x * 0.5 + 0.5, l.y * 0.5 + 0.5); }
    composer.render(dt);
  };
  const vis = () => { cancelAnimationFrame(raf); last = 0; if (!document.hidden) raf = requestAnimationFrame(frame); };
  const ro = new ResizeObserver(resize); ro.observe(holder); resize();
  camera.position.z = 7; document.addEventListener('visibilitychange', vis); vis();

  return {
    select,
    onSite(v: boolean) { site = v; },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', vis);
      clearModel(); composer.dispose(); bloom.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
