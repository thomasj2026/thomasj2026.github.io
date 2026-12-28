// Shared plumbing for every demo: 3D stage, 2D canvas, controls, animation loop.
import * as THREE from './lib/three.module.min.js';
import { studio } from './looks.js';
export { THREE };

export const C = { night: '#06182a', deep: '#0a2a40', sea: '#17607a', foam: '#d9ecef', paper: '#eef3f4',
  sun: '#ffb81c', coral: '#ff6b4a', mint: '#5fd6b4', grey: '#8ba3b0', line: 'rgba(217,236,239,.18)' };
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

// Runs fn(dt, t) only while el is on screen. With reduced motion, waits for the first interaction.
export function loop(el, fn) {
  let on = false, last = 0, t = 0, raf = 0, awake = !still;
  const tick = now => {
    raf = 0; if (!on) return;
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000 || 0)); last = now; t += dt; fn(dt, t);
    if (awake) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  new IntersectionObserver(e => { on = e.at(-1).isIntersecting; go(); }, { rootMargin: '60px' }).observe(el);
  if (!awake) ['pointerdown', 'keydown', 'input'].forEach(k => el.addEventListener(k, () => { awake = true; go(); }));
  return go;
}

export function canvas2d(root, draw) {
  const view = root.querySelector('.demo-view'), cv = document.createElement('canvas'), g = cv.getContext('2d');
  view.append(cv);
  const s = { cv, g, w: 1, h: 1 };
  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1); s.w = view.clientWidth; s.h = view.clientHeight;
    cv.width = s.w * d; cv.height = s.h * d; g.setTransform(d, 0, 0, d, 0, 0); draw?.();
  };
  new ResizeObserver(size).observe(view); size();
  return s;
}

export function pointer(cv, on) { // on(x, y, phase) in css pixels
  const at = (e, p) => { const r = cv.getBoundingClientRect(); return on(e.clientX - r.left, e.clientY - r.top, p, e); };
  let down = false;
  cv.addEventListener('pointerdown', e => { if (at(e, 'down') !== false) { down = true; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => at(e, down ? 'drag' : 'hover'));
  const up = e => { if (down) { down = false; at(e, 'up'); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}

// Orbiting 3D stage. Vertical swipes still scroll the page on touch screens.
export function stage3d(root, { target = [0, 0, 0], dist = 6, az = .7, el = .4, min = 2, max = 30, fov = 38, bg = C.night, fog = 0 } = {}) {
  const view = root.querySelector('.demo-view');
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; view.append(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  if (fog) scene.fog = new THREE.Fog(bg, dist * fog, dist * fog * 3.2);
  const cam = new THREE.PerspectiveCamera(fov, 1, .02, 400);
  const o = { target: new THREE.Vector3(...target), dist, az, el, spin: 0 };
  lights(scene, dist); studio(r, scene);
  const cv = r.domElement; let hold = null;
  const s = { r, scene, cam, o, view, cv, grab: null };
  cv.addEventListener('pointerdown', e => {
    if (s.grab?.(e)) return;
    hold = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (!hold) return;
    o.az -= (e.clientX - hold[0]) * .007; o.el = clamp(o.el + (e.clientY - hold[1]) * .005, -.05, 1.5); hold = [e.clientX, e.clientY];
  });
  ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { hold = null; }));
  // Zoom only with ctrl/pinch so the wheel keeps scrolling the page.
  cv.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); o.dist = clamp(o.dist * Math.exp(e.deltaY * .01), min, max); } }, { passive: false });
  const size = () => { const w = view.clientWidth, h = view.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 1 ? fov * 1.3 : fov; cam.updateProjectionMatrix(); s.render(); };
  s.render = () => {
    const c = Math.cos(o.el);
    cam.position.set(o.target.x + o.dist * c * Math.cos(o.az), o.target.y + o.dist * Math.sin(o.el), o.target.z + o.dist * c * Math.sin(o.az));
    cam.lookAt(o.target); r.render(scene, cam);
  };
  const ray = new THREE.Raycaster(), m = new THREE.Vector2();
  s.ray = e => { const b = cv.getBoundingClientRect(); m.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(m, cam); return ray; };
  new ResizeObserver(size).observe(view); size();
  return s;
}

export function lights(scene, span = 6) {
  scene.add(new THREE.HemisphereLight('#bfe3f2', '#1b3a45', .9));
  const k = new THREE.DirectionalLight('#ffe2b0', 3); k.position.set(span * .8, span * 1.4, span * .6); k.castShadow = true;
  k.shadow.mapSize.setScalar(2048); k.shadow.normalBias = .02;
  Object.assign(k.shadow.camera, { left: -span, right: span, top: span, bottom: -span, far: span * 5 }); scene.add(k);
  const b = new THREE.DirectionalLight('#6fc3e8', 1.4); b.position.set(-span, span * .5, -span); scene.add(b);
  return k;
}

export function line(color, n, opacity = 1) { // growable polyline with a fixed buffer
  const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', a); g.setDrawRange(0, 0);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })); l.frustumCulled = false; l.pts = [];
  l.push = (x, y, z) => { l.pts.push(x, y, z); if (l.pts.length > n * 3) l.pts.splice(0, 3); a.array.set(l.pts); a.needsUpdate = true; g.setDrawRange(0, l.pts.length / 3); };
  l.clear = () => { l.pts = []; g.setDrawRange(0, 0); };
  l.set = p => { l.pts = p; a.array.set(p); a.needsUpdate = true; g.setDrawRange(0, p.length / 3); };
  return l;
}

// ---------- controls ----------
const mk = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
let uid = 0;
export function controls(root) {
  const box = root.querySelector('.demo-controls'), out = root.querySelector('.demo-readouts');
  return {
    slider(label, { min, max, step = 1, value, unit = '', fmt }, on) {
      const f = fmt || (v => `${+v.toFixed(3)}${unit}`), w = mk('div', 'ctl'), id = 'c' + (++uid), l = mk('label', '', label), o = mk('output', '', f(value)), i = mk('input');
      l.htmlFor = i.id = id; Object.assign(i, { type: 'range', min, max, step }); i.value = value;
      const paint = () => { o.textContent = f(+i.value); i.setAttribute('aria-valuetext', o.textContent); i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); }; paint();
      i.addEventListener('input', () => { paint(); on(+i.value); }); w.append(l, o, i); box.append(w);
      return { set(v) { i.value = v; paint(); on(+i.value); }, show(v) { i.value = v; paint(); } };
    },
    choice(label, opts, value, on) {
      const w = mk('div', 'ctl'), l = mk('span', 'lab', label), s = mk('div', 'seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label);
      const set = v => { [...s.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); };
      opts.forEach(([v, t]) => { const b = mk('button', '', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { set(v); on(v); }; s.append(b); });
      set(value); w.append(l, s); box.append(w); return { set };
    },
    buttons(...list) {
      const w = mk('div', 'ctl acts'); const bs = list.map(([t, on, main]) => { const b = mk('button', main ? 'go' : '', t); b.type = 'button'; b.onclick = () => on(b); w.append(b); return b; });
      box.append(w); return bs;
    },
    read(label, tone) {
      const d = mk('div', 'read' + (tone ? ' ' + tone : '')), v = mk('b', '', '–'); d.append(mk('span', '', label), v); out.append(d);
      let old; return (t, bad) => { if (t !== old) v.textContent = old = t; d.classList.toggle('bad', !!bad); };
    },
  };
}
export const text = (g, s, x, y, { size = 13, color = C.foam, align = 'left', weight = 500 } = {}) => { g.font = `${weight} ${size}px Archivo, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
