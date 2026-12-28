// Thin elastic ring on a Winkler foundation, solved with a 150-term Fourier series (ME 671 report):
// EI/R^4 (u'''' + 2u'' + u) + k u = q. As in the report, one correction factor per load case matches the model to COMSOL.
// Here it gives the baseline wheel the COMSOL contact-patch average, 2.4 mm at 3000 Pa.
import { C, canvas2d, loop, controls, text, lerp, clamp } from '../stage.js';
const E = 1.5e6, R = .06, b = .04, hs = .04, Ls = .045, AL = 14 * Math.PI / 180, MAG = .62, TERMS = 150, N = 240, TAU = 2 * Math.PI, base = { N: 9, bs: 5, t: 5, q: 3000, mag: 0 };
export function solve({ N, bs, t, q, mag = 0 }) { // inward deflection u(th) in metres; mag = magnet load / weight load
  const EI = E * b * (t / 1000) ** 3 / 12, k = N / (TAU * R) * 12 * E / Ls ** 3 * hs * (bs / 1000) ** 3 / 12, U = [q * b * AL / Math.PI / k * (1 - 2 * mag)];
  for (let n = 1; n <= TERMS; n++) U.push(2 * q * b / (n * Math.PI) * Math.sin(n * AL) * (1 - 2 * mag * Math.cos(n * MAG)) * R ** 4 / (EI * (n * n - 1) ** 2 + k * R ** 4));
  return th => U.reduce((s, u, n) => s + u * Math.cos(n * th), 0);
}
export const patch = f => { let s = 0; for (let i = 0; i <= 40; i++) s += f(AL * i / 40); return s / 41; };
export default function (root) {
  let ready = false; const s = canvas2d(root, () => ready && draw()), ui = controls(root), g = s.g, p = { ...base }, K = { 0: .0024 / patch(solve(base)), .5: .0024 / patch(solve({ ...base, mag: .5 })) };
  const cur = new Float32Array(N + 1), want = new Float32Array(N + 1), ref = new Float32Array(N + 1); let mean = 0, mean0 = 0, spin = 0, vel = .3, drag = null, touched = false;
  const re = () => { const c = K[p.mag], f = solve(p), h = solve({ ...base, q: p.q, mag: p.mag }); for (let i = 0; i <= N; i++) { want[i] = c * f(i / N * TAU); ref[i] = c * h(i / N * TAU); } mean = c * patch(f) * 1000; mean0 = c * patch(h) * 1000; }; re();
  ui.slider('Load on the contact patch', { min: 0, max: 3000, step: 50, value: p.q, unit: ' Pa' }, v => { p.q = v; re(); }); ui.slider('Spokes', { min: 6, max: 16, value: p.N }, v => { p.N = v; re(); }); ui.slider('Spoke width', { min: 3.5, max: 8, step: .1, value: p.bs, unit: ' mm' }, v => { p.bs = v; re(); }); ui.slider('Rim thickness', { min: 3.5, max: 8, step: .1, value: p.t, unit: ' mm' }, v => { p.t = v; re(); });
  ui.choice('Loads', [['0', 'Robot weight'], ['.5', 'Weight and magnets']], '0', v => { p.mag = +v; re(); });
  const rd = ui.read('Average deflection at the ground', 'sun'), rc = ui.read('Compared with the baseline wheel');
  s.cv.addEventListener('pointerdown', e => { drag = e.clientX; vel = 0; touched = true; s.cv.setPointerCapture(e.pointerId); }); s.cv.addEventListener('pointermove', e => { if (!e.buttons) drag = null; if (drag == null) return; const d = (e.clientX - drag) / (R * V.k); spin += d; vel = d * 40; drag = e.clientX; }); ['pointerup', 'pointercancel'].forEach(k => s.cv.addEventListener(k, () => { drag = null; }));
  const V = { k: 1, cx: 0, cy: 0, ex: 3 }, val = (a, th) => { const j = ((th / TAU % 1 + 1) % 1) * N, i = Math.floor(j); return a[i] + (a[Math.min(N, i + 1)] - a[i]) * (j - i); };
  const rad = (th, r0) => r0 - val(cur, th) * V.ex, PX = (th, r) => V.cx + Math.sin(th) * r * V.k, PY = (th, r) => V.cy + Math.cos(th) * r * V.k; // th = 0 points at the ground
  const arrow = (x, y0, y1, c, label, side) => { const d = Math.sign(y1 - y0); g.strokeStyle = g.fillStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1 - d * 8); g.stroke(); g.beginPath(); g.moveTo(x, y1); g.lineTo(x - 7, y1 - d * 11); g.lineTo(x + 7, y1 - d * 11); g.fill(); if (label) text(g, label, x + side * 13, Math.max(y0, y1) + (d < 0 ? 8 : 4), { size: 13, color: c, align: side > 0 ? 'left' : 'right' }); };
  const rim = () => { g.beginPath(); for (let i = 0; i <= N; i++) { const th = i / N * TAU, r = rad(th, R); g[i ? 'lineTo' : 'moveTo'](PX(th, r), PY(th, r)); } };
  const draw = () => {
    if (s.w < 160 || s.h < 160) return; // mid-resize
    const wide = s.w > 760, top = Math.max(...cur.map(Math.abs)); V.ex = top > 0 ? Math.min(3, .0105 / top) : 3; V.k = Math.min(s.w * (wide ? .56 : .84) / 2, (s.h - 96) / 2) / (R + .004); V.cx = wide ? s.w * .34 : s.w / 2; V.cy = 22 + (R + .004) * V.k; const k = V.k, half = p.t / 2000;
    let gy = 0; for (let i = -30; i <= 30; i++) { const th = i / N * TAU; gy = Math.max(gy, PY(th, rad(th, R) + half)); }
    g.fillStyle = C.night; g.fillRect(0, 0, s.w, s.h); g.fillStyle = '#5b6d77'; g.fillRect(0, gy, s.w, 10); g.fillStyle = C.deep; g.fillRect(0, gy + 10, s.w, s.h); g.strokeStyle = 'rgba(6,24,42,.55)'; g.lineWidth = 2; const gap = .02 * k, o = ((V.cx + spin * R * k) % gap + gap) % gap; g.beginPath(); for (let x = o - gap; x < s.w + gap; x += gap) { g.moveTo(x + 5, gy + 1); g.lineTo(x - 5, gy + 9); } g.stroke();
    g.setLineDash([5, 6]); g.strokeStyle = 'rgba(217,236,239,.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(V.cx, V.cy, (R + half) * k, Math.PI / 2 - 1.5, Math.PI / 2 + 1.5); g.stroke(); g.setLineDash([]);
    // Spokes: when the rim moves in they bow sideways by about the arc length they lose.
    const h = R - Ls; g.lineCap = 'butt'; g.lineWidth = p.bs / 1000 * k; for (let i = 0; i < p.N; i++) {
      const th = Math.atan2(Math.sin((i + .5) / p.N * TAU + spin), Math.cos((i + .5) / p.N * TAU + spin)), r = rad(th, R), d = Math.max(0, R - r), bow = .4 * Math.sqrt(Ls * d) * .64 * clamp(th * 6, -1, 1), m = (h + r) / 2, sn = Math.sin(th), cs = Math.cos(th), a = clamp(d / .0125, 0, 1);
      g.strokeStyle = `rgb(${lerp(47, 236, a * .8)},${lerp(134, 170, a * .8)},${lerp(201, 70, a * .8)})`; g.beginPath(); g.moveTo(PX(th, h * .9), PY(th, h * .9)); g.quadraticCurveTo(PX(th, m) + cs * bow * 1.6 * k, PY(th, m) - sn * bow * 1.6 * k, PX(th, r), PY(th, r)); g.stroke();
    }
    g.lineJoin = 'round'; g.lineWidth = p.t / 1000 * k; const heat = g.createConicGradient(Math.PI / 2, V.cx, V.cy); for (let i = 0; i <= 60; i++) { const a = clamp(Math.abs(cur[N - i * 4]) / .0024, 0, 1); heat.addColorStop(i / 60, `rgb(${lerp(60, 255, a)},${lerp(150, 184, a)},${lerp(215, 28, a)})`); } g.strokeStyle = heat; rim(); g.closePath(); g.stroke();
    g.fillStyle = '#2f86c9'; g.beginPath(); g.arc(V.cx, V.cy, h * k, 0, TAU); g.fill(); g.fillStyle = C.night; g.beginPath(); g.arc(V.cx, V.cy, h * k * .4, 0, TAU); g.fill(); g.fillStyle = '#9fd0f2'; for (let i = 0; i < 3; i++) { const th = spin + i / 3 * TAU; g.beginPath(); g.arc(PX(th, h * .7), PY(th, h * .7), .0014 * k, 0, TAU); g.fill(); }
    const q = p.q / 3000; if (q > 0) { arrow(V.cx, gy + 14 + 34 * q, gy + 13, C.sun, 'Weight', 1); if (p.mag) for (const d of [-1, 1]) { const th = d * MAG, y = PY(th, rad(th, R)); arrow(PX(th, rad(th, R)), y + 6, y + 14 + 34 * q, C.mint, d > 0 || wide ? 'Magnets' : '', d); } }
    if (wide) { // unrolled rim: same axes as the COMSOL line graph, baseline wheel dashed
      const x0 = s.w * .69, x1 = s.w - 30, y0 = gy - 46, y1 = 70, span = 90, lo = -2, hi = Math.max(4, Math.ceil(Math.max(cur[0], ref[0]) * 1000 + .5)), xx = d => lerp(x0, x1, (d + span) / (2 * span)), yy = v => lerp(y0, y1, (v - lo) / (hi - lo)); text(g, 'Deflection along the rim, mm', x0 - 24, y1 - 24, { size: 14, weight: 600 }); g.lineWidth = 1;
      for (let v = lo; v <= hi; v += 2) { g.strokeStyle = v ? 'rgba(217,236,239,.13)' : 'rgba(217,236,239,.45)'; g.beginPath(); g.moveTo(x0, yy(v)); g.lineTo(x1, yy(v)); g.stroke(); text(g, String(v), x0 - 10, yy(v) + 4, { size: 12.5, align: 'right', color: C.grey }); }
      for (const d of [-90, 0, 90]) text(g, d ? d + '°' : 'ground', xx(d), y0 + 20, { size: 12.5, align: d < 0 ? 'left' : d ? 'right' : 'center', color: C.grey }); const plot = (a, c, dash) => { g.setLineDash(dash); g.strokeStyle = c; g.lineWidth = dash.length ? 1.5 : 3; g.beginPath(); for (let d = -span; d <= span; d += 2) g[d > -span ? 'lineTo' : 'moveTo'](xx(d), yy(val(a, d / 360 * TAU) * 1000)); g.stroke(); g.setLineDash([]); }; plot(ref, C.foam, [5, 5]); plot(cur, C.sun, []);
    }
    const cap = `Shape change drawn ${V.ex.toFixed(1).replace('.0', '')}× larger`; text(g, s.w < 560 ? cap : cap + '. Dashed: unloaded wheel' + (wide ? ', and baseline wheel in the chart' : ''), s.w / 2, s.h - 12, { align: 'center', size: 13 }); if (!touched) text(g, 'Drag sideways to roll', wide ? V.cx : s.w - 14, wide ? 16 : 18, { align: wide ? 'center' : 'right', size: 13, color: C.grey });
    rd(mean.toFixed(2) + ' mm' + (cur[0] > .006 ? ', too soft for this model' : ''), cur[0] > .006); rc(p.q ? (mean / mean0).toFixed(2) + '×' : '–');
  };
  cur.set(want); ready = true; draw(); loop(s.cv, dt => { if (drag == null) { vel = lerp(vel, touched ? 0 : .3, Math.min(1, dt * 2)); spin += vel * dt; } for (let i = 0; i <= N; i++) cur[i] = lerp(cur[i], want[i], Math.min(1, dt * 8)); draw(); });
}
