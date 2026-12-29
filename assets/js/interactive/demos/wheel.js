// Pull-off test of a printed magnetic wheel. The rim is the ring on an elastic foundation from the ME 671 report,
// EI/R^4 (u'''' + 2u'' + u) + k u = q, solved with 150 Fourier terms, with the load reversed: the hub is pulled up while the magnets hold
// the contact patch flat on the plate. Forces are scaled to a lab test of a 95A TPU wheel: three runs lowered at 1.5 mm/min onto a steel plate.
import { THREE, C, stage3d, loop, controls, clamp, lerp, still } from '../stage.js';
import { tester } from '../models/tester.js';
const E = 1.5e6, R = .06, b = .04, hs = .04, Ls = .045, AL = 14 * Math.PI / 180, MAG = .62, TERMS = 150, TAU = 2 * Math.PI, m = 13, AREA = b * R * 2 * AL;
export const N = 240, base = { N: 9, bs: 5, t: 5, q: 384.8 / AREA, mag: 0 };
// From the test, averaged over the runs. HELD: [mm the hub is below the snap-on height, N] with the magnets on the plate. PULL: [mm above it, share of the peak] before they touch.
// The peak at snap-on was 379, 387 and 389 N. The test never pulled the wheel off, so letting go at that same force is an assumption.
const PEAK = 384.8, KTEST = (384.8 - 182.3) / .0038;
const HELD = [[0, 384.8], [.05, 343.9], [.2, 324.5], [.5, 304.6], [.75, 291.9], [1, 278.7], [1.5, 258.6], [2, 236.3], [2.5, 220.4], [3, 204.8], [3.5, 190.5], [3.8, 182.3]];
const PULL = [[0, .383], [.02, .342], [.05, .295], [.1, .259], [.2, .221], [.3, .196], [.5, .164], [.75, .137], [1, .116], [1.5, .0863], [2, .0647], [2.5, .0489], [3, .0359], [3.5, .0252], [4, .0138], [4.6, .002], [5, 0]];
const share = d => { d = clamp(d * 1000, 0, 5); const i = Math.max(1, PULL.findIndex(q => q[0] >= d)), [a, f] = PULL[i - 1], [e, g] = PULL[i]; return lerp(f, g, (d - a) / (e - a)); };
const TH = Array.from({ length: m }, (_, i) => AL * (2 * i / (m - 1) - 1)), SIDE = [-1, 1].flatMap(s => TH.map(t => s * MAG + t)), sum = (a, f) => a.reduce((s, x, i) => s + f(x, i), 0);
// Outward rim movement at angle d from a 1 N radial pull.
export function green({ N: n, bs, t }) {
  const EI = E * b * (t / 1000) ** 3 / 12, k = n / (TAU * R) * 12 * E / Ls ** 3 * hs * (bs / 1000) ** 3 / 12, U = [1 / (TAU * R * k)]; for (let i = 1; i <= TERMS; i++) U.push(R ** 3 / Math.PI / (EI * (i * i - 1) ** 2 + k * R ** 4));
  const T = new Float64Array(1441); for (let j = 0; j <= 1440; j++) T[j] = sum(U, (u, i) => u * Math.cos(i * j / 1440 * TAU)); // table every quarter degree
  return d => { const j = ((d / TAU % 1) + 1) % 1 * 1440, i = Math.floor(j); return T[i] + (T[Math.min(1440, i + 1)] - T[i]) * (j - i); };
}
function solver(A) { // Cholesky; A is symmetric positive definite
  const L = A.map(r => [...r]); for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j]; }
  return v => { const x = [...v]; for (let i = 0; i < m; i++) { for (let k = 0; k < i; k++) x[i] -= L[i][k] * x[k]; x[i] /= L[i][i]; } for (let i = m - 1; i >= 0; i--) { for (let k = i + 1; k < m; k++) x[i] -= L[k][i] * x[k]; x[i] /= L[i][i]; } return x; };
}
const cos = TH.map(Math.cos), sec = cos.map(c => 1 / c), dot = (a, c) => sum(a, (x, i) => x * c[i]), stiff = G => dot(solver(TH.map(a => TH.map(c => G(a - c))))(sec), sec); // a rim point on the plate moves out 1/cos as the hub rises 1
const K = stiff(green(base)) / KTEST;
// Everything one wheel needs: held(z) and free(z) give the rim shape (metres outward, N + 1 samples from the ground up) and the load-cell force.
export function build(p) {
  const g0 = green(p), G = d => K * g0(d), inv = solver(TH.map(a => TH.map(c => G(a - c)))), top = p.q * AREA, side = p.mag * top, S = TH.map(a => sum(SIDE, c => G(a - c)) / m * side), sv = sum(SIDE, c => Math.cos(c)) / m * side;
  const k = stiff(G), zpk = (top + sv) / k, ex = Math.min(4, .014 / Math.max(zpk, 1e-6));
  // With nothing on the load cell the magnets already flatten the patch a little, up to fully flat for strong ones. dip = hub drop that goes with it, in drawn metres.
  const flat = TH.map((a, i) => R * (sec[i] - 1) / ex), full = dot(inv(flat), sec) / k * ex, phi = Math.min(1, .4 * zpk * ex / full), off = (dot(inv(S), sec) - sv) / k, dip = phi * full - off * ex;
  const load = z => inv(TH.map((a, i) => phi * flat[i] + (z - dip / ex) * sec[i] - S[i]));
  const shape = (f, s) => Float32Array.from({ length: N + 1 }, (_, i) => { const th = i / N * TAU; return sum(TH, (a, j) => f[j] * G(th - a)) + (s ? sum(SIDE, a => G(th - a)) / m * s : 0); });
  const hub = z => R - dip + ex * z;
  return { p, k, zpk, ex, top, hub, G, peak: top + sv, side, gap: z => z - zpk,
    held: z => { const f = load(z); return { w: shape(f, side), F: dot(f, sec) + sv, patch: dot(f, sec), f }; },
    free: z => { const a = share(z - zpk); return { w: shape(TH.map(() => a * top / m), a * side), F: a * (top + sv), g: z - zpk }; } };
}
export default async function (root) {
  const s = stage3d(root, { dist: 6.6, az: .6, el: .13, target: [0, 1.16, .05], min: 2.2, max: 11, fov: 34, bg: '#0a0f14' }), ui = controls(root), phone = s.view.clientWidth < 560; if (phone) { s.o.dist = 6.4; s.o.target.y = 1.2; s.o.target.x = 0; }
  const { tester, printedWheel, drape } = await import('../models/tester.js'), T = tester(), W = printedWheel(); T.head.add(W); s.scene.add(T, drape(T.floor));
  const key = s.scene.children.find(o => o.castShadow && o.isLight); key.position.set(5, 7.5, 7); key.intensity = 2.4; s.scene.environmentIntensity = 1.15; const fill = new THREE.DirectionalLight('#e8f0f5', 1.5); fill.position.set(8, 2.2, 1.5); const front = new THREE.DirectionalLight('#f4ead8', 1.3); front.position.set(-3, 5, 8); s.scene.add(fill, front);
  const p = { ...base }; let c, c0, z = 0, run = null, dem = !still, on = true, F = 0, live, D = new Float32Array(N + 1), osc = null, tr = [], wait = 0; const cur = new Float32Array(N + 1);
  const span = () => c.zpk * 1.6 + .001; // travel shown on the slider and chart
  const re = () => { const old = c && Float32Array.from(cur); c = build(p); c0 = build({ ...base, q: p.q, mag: p.mag }); tr = []; if (!on && z < c.zpk) on = true; if (old) { z = Math.min(z, span()); if (on && z > c.zpk) z = c.zpk * .999; settle(old, 0); } };
  // Blend from the shape it had to the shape it should have. f > 0 rings at f hertz, f = 0 just eases.
  const settle = (old, f) => { live = on ? c.held(z) : c.free(z); for (let i = 0; i <= N; i++) D[i] = old[i] - live.w[i]; osc = { t: 0, f, F: f ? F - live.F : 0 }; };
  const go = v => { z = clamp(v, 0, span()); if (on && z >= c.zpk) { live = c.held(c.zpk); F = live.F; tr.push([c.zpk, F]); on = false; settle(Float32Array.from(cur), 5); } else if (!on && c.gap(z) <= 0) { on = true; settle(Float32Array.from(cur), 0); } };
  const slide = f => { const v = clamp(z / span(), 0, 1); sz.show(Math.round(v * 200) / 200); };
  ui.slider('Load on the contact patch', { min: 0, max: 400, step: 1, value: Math.round(p.q / 1000), unit: ' kPa' }, v => { p.q = v * 1000; re(); slide(); }); ui.slider('Spokes', { min: 6, max: 16, value: p.N }, v => { p.N = v; re(); slide(); }); ui.slider('Spoke width', { min: 3.5, max: 8, step: .1, value: p.bs, unit: ' mm' }, v => { p.bs = v; re(); slide(); }); ui.slider('Rim thickness', { min: 3.5, max: 8, step: .1, value: p.t, unit: ' mm' }, v => { p.t = v; re(); slide(); });
  ui.choice('Loads', [['0', 'Robot weight'], ['.5', 'Weight and magnets']], '0', v => { p.mag = +v; re(); slide(); }); re();
  const sz = ui.slider('Crosshead travel', { min: 0, max: 1, step: .005, value: 0, fmt: v => (v * span() * 1000).toFixed(1) + ' mm' }, v => { stop(); go(v * span()); });
  const start = () => { run = 'up'; tr = []; if (!on) { on = true; settle(Float32Array.from(cur), 0); } z = 0; wait = .25; B[0].textContent = 'Hold here'; }, stop = () => { run = null; dem = false; B[0].textContent = 'Run a pull test'; };
  const B = ui.buttons(['Run a pull test', () => { dem = false; run ? stop() : start(); }, 1]);
  const rf = ui.read('Pull on the load cell', 'sun'), rz = ui.read('Wheel stretch at the plate'), rp = ui.read('Pull when it lets go'), rc = ui.read('Stretch compared with the baseline wheel');

  // Force against crosshead travel, as the tester would plot it
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.style.cssText = 'pointer-events:none;background:rgba(6,16,26,.78);border-radius:8px;z-index:1'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Simulated force against crosshead travel, with the lab test as dots'); s.view.append(cv);
  let cw = 0, ch = 0; const fit = () => { const w = s.view.clientWidth, small = w < 560; cw = small ? 176 : Math.min(300, w * .34); ch = small ? 128 : 196; const d = Math.min(2, devicePixelRatio || 1); cv.width = cw * d; cv.height = ch * d; Object.assign(cv.style, { position: 'absolute', inset: '12px auto auto 12px' }); cv.style.setProperty('width', cw + 'px', 'important'); cv.style.setProperty('height', ch + 'px', 'important'); x.setTransform(d, 0, 0, d, 0, 0); }; fit(); new ResizeObserver(() => { fit(); chart(); }).observe(s.view);
  const chart = () => {
    const small = cw < 200, x0 = small ? 30 : 38, x1 = cw - 12, y0 = ch - (small ? 26 : 32), y1 = small ? 30 : 38, X = span() * 1000, top = Math.max(c.peak, .2) * 1.12, PX = v => lerp(x0, x1, clamp(v * 1000 / X, 0, 1)), PY = f => lerp(y0, y1, f / top), say = (t, a, b, o = {}) => { x.font = `${o.w || 500} ${o.s || (small ? 11.5 : 12.5)}px Archivo,sans-serif`; x.fillStyle = o.c || C.grey; x.textAlign = o.a || 'left'; x.fillText(t, a, b); }, nice = v => { const e = 10 ** Math.floor(Math.log10(v)), k = v / e; return (k > 5 ? 5 : k > 2 ? 2 : 1) * e; };
    x.clearRect(0, 0, cw, ch); say(small ? 'Force, N' : 'Force on the load cell, N', 12, small ? 18 : 22, { c: C.foam, w: 600, s: small ? 12 : 13.5 }); x.lineWidth = 1;
    const fs = nice(top / 1.9), zs = nice(X / 1.9); for (let v = 0; v <= top; v += fs) { x.strokeStyle = v ? 'rgba(217,236,239,.12)' : 'rgba(217,236,239,.45)'; x.beginPath(); x.moveTo(x0, PY(v)); x.lineTo(x1, PY(v)); x.stroke(); say(String(+v.toFixed(2)), x0 - 6, PY(v) + 4, { a: 'right' }); } for (let v = zs; v <= X * .82; v += zs) say(String(+v.toFixed(2)), PX(v / 1000), y0 + 16, { a: 'center' }); say('mm', x1, y0 + 16, { a: 'right' });
    x.fillStyle = 'rgba(217,236,239,.8)'; const z0 = PEAK / KTEST * 1000; for (const [d, f] of [...HELD.map(([a, f]) => [z0 - a, f]), ...PULL.map(([a, s]) => [z0 + a, s * PEAK])]) if (d < X && f < top) { x.beginPath(); x.arc(PX(d / 1000), PY(f), small ? 1.6 : 2, 0, TAU); x.fill(); }
    if (!small) say('dots: lab test', x1, y1 + 2, { a: 'right', s: 11.5 });
    x.strokeStyle = C.sun; x.lineWidth = 2.6; x.lineJoin = 'round'; x.beginPath(); tr.forEach(([a, f], i) => x[i ? 'lineTo' : 'moveTo'](PX(a), PY(f))); x.stroke(); x.fillStyle = C.sun; x.beginPath(); x.arc(PX(z), PY(F), 4.5, 0, TAU); x.fill();
  };
  const cap = document.createElement('div'); cap.style.cssText = 'position:absolute;left:12px;bottom:10px;font:500 13px Archivo,sans-serif;color:#d9ecef;background:rgba(6,16,26,.78);padding:4px 9px;border-radius:6px;pointer-events:none'; s.view.append(cap);

  const draw = () => {
    live = on ? c.held(z) : c.free(z); let a = 0; if (osc) { a = osc.f ? Math.exp(-osc.t * 3.4) * Math.cos(TAU * osc.f * osc.t) : Math.exp(-osc.t * 9); if (osc.t > 2.2) osc = null; } for (let i = 0; i <= N; i++) cur[i] = live.w[i] + D[i] * (osc ? a : 0); F = Math.max(0, live.F + (osc ? osc.F * (osc.f ? Math.exp(-osc.t * 40) : 0) : 0));
    const val = th => { const j = ((th / TAU % 1 + 1) % 1) * N, i = Math.floor(j); return cur[i] + (cur[Math.min(N, i + 1)] - cur[i]) * (j - i); };
    W.shape(th => .6 + val(th) * c.ex * 10, th => clamp(val(th) / .009 * c.ex / 3, 0, 1), p.N, p.bs / 100, p.t / 100, p.mag > 0);
    T.head.position.y = c.hub(z) * 10 + p.t / 200;
    const cx = Math.cos(s.o.az), ox = s.o.dist * Math.cos(s.o.el); T.sides.forEach((k, i) => { const sg = i ? 1 : -1; k.visible = !(sg * cx > .9 && ox > 2.6); }); // open the near side when a column would block the view
    rf(F.toFixed(0) + ' N'); rz(on ? (z * 1000).toFixed(2) + ' mm' + (z > .0095 ? ', past the tested range' : '') : 'let go', on && z > .0095); rp(c.peak.toFixed(0) + ' N'); rc((c0.k / c.k).toFixed(2) + '×'); cap.textContent = `Shape change drawn at ${c.ex.toFixed(1).replace('.0', '')}×. Orange: spokes in tension`; if (run !== 'back') { const e = tr.at(-1); if (!e || z >= e[0]) tr.push([z, F]); if (tr.length > 900) tr.splice(1, 1); } chart(); s.render();
  };
  const step = dt => {
    if (osc) osc.t += dt; if (dem && !run) start();
    if (run) { const v = Math.max(c.zpk, .0004) / 2.7; if ((wait -= dt) > 0) { } else if (run === 'up') { go(z + v * dt); if (z >= span() * .985) { run = 'back'; wait = .7; } } else { go(z - v * 2.2 * dt); if (z <= 0) { run = null; B[0].textContent = 'Run a pull test'; wait = 0; if (dem) start(), wait = .8; } } slide(); }
  };
  z = c.zpk * .8; tr = [[0, 0], [z, z * c.k]]; if (!still) { z = 0; tr = []; } slide(); draw(); loop(root, dt => { step(dt); draw(); });
}
