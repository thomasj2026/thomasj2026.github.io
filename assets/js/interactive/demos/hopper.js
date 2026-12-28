// Spring-loaded inverted pendulum, the textbook running model (Blickhan 1989; Seyfarth et al. 2002). The map shows which
// pairs of leg stiffness (hardware) and landing angle (control) keep running. Not lab code or results.
import { C, canvas2d, pointer, loop, controls, text, clamp, lerp } from '../stage.js';
const m = 80, G = 9.81, L0 = 1, V0 = 5, Y0 = 1, KR = [8, 40], AR = [56, 80], NX = 66, NY = 48, MAX = 12, DT = .008, SLOW = .7, D = Math.PI / 180;

// One step, apex to apex. Returns [height, speed, distance] or null on a fall. rec collects samples every DT: [x, y, on ground, foot x].
export function hop(k, al, y0 = Y0, v0 = V0, rec) {
  const td = L0 * Math.sin(al), foot = L0 * Math.cos(al); if (y0 <= td) return null;
  const tf = Math.sqrt(2 * (y0 - td) / G), fx = v0 * tf, h = .001; let x = -foot, y = td, vx = v0, vy = -G * tf, n = 0;
  if (rec) for (let t = 0; t < tf; t += DT) rec.push([v0 * t - fx, y0 - G * t * t / 2, 0]);
  const acc = (x, y) => { const l = Math.hypot(x, y), f = k * 1000 * (L0 - l) / l / m; return [f * x, f * y - G]; };
  for (;;) {
    let a = acc(x, y); vx += a[0] * h / 2; vy += a[1] * h / 2; x += vx * h; y += vy * h; a = acc(x, y); vx += a[0] * h / 2; vy += a[1] * h / 2;
    if (rec && n % 8 === 0) rec.push([x + foot, y, 1, foot]);
    if (y < .3 || vx < 0 || ++n > 1500) return null; if (Math.hypot(x, y) >= L0 && x * vx + y * vy > 0) break;
  }
  if (vy < 0) return null; const ta = vy / G;
  if (rec) for (let t = 0; t < ta; t += DT) rec.push([x + foot + vx * t, y + vy * t - G * t * t / 2, 0]);
  return [y + vy * vy / 2 / G, vx, x + foot + vx * ta + fx];
}
export const steps = (k, al) => { let s = [Y0, V0], n = 0; while (n < MAX && (s = hop(k, al, s[0], s[1]))) n++; return n; };
export const match = k => { let run = [], best = []; for (let a = AR[0]; a <= AR[1]; a += .5) { if (steps(k, a * D) >= MAX) run.push(a); else { if (run.length > best.length) best = run; run = []; } } if (run.length > best.length) best = run; return best.length ? best[best.length >> 1] : null; }; // middle of the band

export default function (root) {
  const s = canvas2d(root), ui = controls(root), map = document.createElement('canvas'), mg = map.getContext('2d'); map.width = NX; map.height = NY;
  let k = 20, al = 68, st, q, i, X, n, dead, fall, row = 0, trail, feet;
  const next = () => { q = []; i = 0; const r = hop(k, al * D, st[0], st[1], q); if (!r) { dead = true; if (!q.length) q = [[0, st[0], 0], [st[1] * DT, st[0], 0]]; return; } q.adv = r[2]; st = [r[0], r[1]]; };
  const reset = () => { st = [Y0, V0]; X = 0; n = 0; dead = false; fall = null; trail = []; feet = []; next(); };
  const sk = ui.slider('Leg stiffness (hardware)', { min: KR[0], max: KR[1], step: .5, value: k, unit: ' kN/m' }, v => { k = v; reset(); });
  const sa = ui.slider('Landing angle (control)', { min: AR[0], max: AR[1], step: .5, value: al, unit: '°' }, v => { al = v; reset(); });
  ui.buttons(['Find an angle that works', () => { let K = k; while (!match(K)) K += .5; sk.show(K); k = K; sa.set(match(K)); }, 1], ['Run again', reset]);
  const rn = ui.read('Steps taken', 'sun'), rv = ui.read('Forward speed'); reset();

  const M = () => { const w = s.w < 560 ? s.w * .5 : clamp(s.w * .38, 200, 420), h = w * .62; return [s.w - w - 16, 38, w, h]; };
  const inMap = (x, y, pad = 0) => { const [a, b, w, h] = M(); return x >= a - pad && x <= a + w + pad && y >= b - pad && y <= b + h + pad; };
  pointer(s.cv, (x, y, p) => {
    const [a, b, w, h] = M(); s.cv.style.cursor = inMap(x, y) ? 'crosshair' : 'default'; if (p === 'down' && !inMap(x, y, 6)) return false; if (p !== 'down' && p !== 'drag') return;
    const u = clamp((x - a) / w, 0, 1), v = clamp((y - b) / h, 0, 1), K = Math.round((KR[0] + u * (KR[1] - KR[0])) * 2) / 2, A = Math.round((AR[1] - v * (AR[1] - AR[0])) * 2) / 2;
    if (p === 'down' || K !== k || A !== al) { k = K; al = A; sk.show(k); sa.show(al); reset(); }
  });
  s.cv.addEventListener('touchstart', e => { const r = s.cv.getBoundingClientRect(), t = e.touches[0]; if (inMap(t.clientX - r.left, t.clientY - r.top, 6)) e.preventDefault(); }, { passive: false }); // drag on the map, scroll elsewhere

  function advance(dt) { // returns the body and foot in world metres
    dt = Math.max(0, dt); if (!fall) i += dt * SLOW / DT; // the first frame can report a slightly negative time step
    while (!dead && i >= q.length - 1) { const over = i - (q.length - 1); X += q.adv; n++; next(); i = over; }
    if (dead && !fall && i >= q.length - 1) { // out of samples: carry on with the last velocity until the body lands
      const a = q[q.length - 2] || q[0], b = q[q.length - 1]; fall = { x: X + b[0] - q[0][0], y: b[1], vx: (b[0] - a[0]) / DT, vy: (b[1] - a[1]) / DT, foot: b[2] ? X + b[3] - q[0][0] : null, t: 0 };
    }
    if (fall) {
      const h = dt * SLOW; fall.t += dt; fall.vy -= G * h; fall.y += fall.vy * h; if (fall.y < .15) { fall.y = .15; fall.vy *= -.3; fall.vx *= .6; } fall.x += fall.vx * h; if (fall.t > 2.6) reset(); else return { x: fall.x, y: fall.y, foot: fall.foot, down: 1 };
    }
    const j = Math.min(Math.floor(i), q.length - 1), a = q[j], b = q[Math.min(j + 1, q.length - 1)], f = i - j, o = q[0][0];
    return { x: X + lerp(a[0], b[0], f) - o, y: lerp(a[1], b[1], f), foot: a[2] ? X + a[3] - o : null };
  }

  loop(s.cv, dt => {
    for (let z = 0; z < 2 && row < NY; z++, row++) for (let c = 0; c < NX; c++) { const v = steps(KR[0] + (c + .5) / NX * (KR[1] - KR[0]), (AR[1] - (row + .5) / NY * (AR[1] - AR[0])) * D) / MAX; mg.fillStyle = v >= 1 ? C.sun : `rgba(95,166,190,${.08 + v * .6})`; mg.fillRect(c, row, 1, 1); }
    const g = s.g, small = s.w < 560, u = Math.min(s.h * .44, s.w * .34), gy = s.h * .86, p = advance(dt), cx = s.w * (small ? .36 : .3), S = v => cx + (v - p.x) * u, by = gy - p.y * u;
    trail.push([p.x, p.y]); if (trail.length > 260) trail.shift();
    let fx, fy; if (p.foot != null) { fx = S(p.foot); fy = gy; if (feet[feet.length - 1] !== p.foot) feet.push(p.foot); if (feet.length > 12) feet.shift(); } else { const a = al * D, r = Math.min(1, p.down ? p.y / Math.sin(a) : 1); fx = cx + Math.cos(a) * u * r; fy = by + Math.sin(a) * u * r; }
    const reach = Math.hypot(fx - cx, fy - by) / u; if (p.down && reach > 1) { fx = cx + (fx - cx) / reach; fy = by + (fy - by) / reach; }
    g.fillStyle = C.night; g.fillRect(0, 0, s.w, s.h); g.fillStyle = C.deep; g.fillRect(0, gy, s.w, s.h); g.strokeStyle = 'rgba(217,236,239,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, gy); g.lineTo(s.w, gy); g.stroke();
    g.strokeStyle = C.line; for (let a = Math.floor(p.x - 4) ; a < p.x + 8; a += .5) { g.beginPath(); g.moveTo(S(a), gy + 4); g.lineTo(S(a) - 12, gy + 18); g.stroke(); }
    g.fillStyle = 'rgba(255,184,28,.6)'; feet.forEach(f => { g.beginPath(); g.ellipse(S(f), gy + 3, 9, 3, 0, 0, 7); g.fill(); });
    g.lineWidth = 2.5; for (let j = 1; j < trail.length; j++) { g.strokeStyle = `rgba(255,184,28,${j / trail.length * .6})`; g.beginPath(); g.moveTo(S(trail[j - 1][0]), gy - trail[j - 1][1] * u); g.lineTo(S(trail[j][0]), gy - trail[j][1] * u); g.stroke(); }
    // Leg: thicker spring for a stiffer leg
    const len = Math.hypot(fx - cx, fy - by), sp = u * .055; g.save(); g.translate(cx, by); g.rotate(Math.atan2(fy - by, fx - cx)); g.strokeStyle = C.foam; g.lineWidth = lerp(2, 5.5, (k - KR[0]) / (KR[1] - KR[0])) * clamp(u / 200, .7, 1.3); g.lineJoin = g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .28, 0); for (let j = 0; j < 9; j++) g.lineTo(len * (.31 + j * .05), (j % 2 ? 1 : -1) * sp); g.lineTo(len * .74, 0); g.lineTo(len, 0); g.stroke(); g.restore();
    g.fillStyle = p.down ? C.coral : C.sun; g.beginPath(); g.arc(cx, by, u * .15, 0, 7); g.fill(); g.fillStyle = 'rgba(6,24,42,.75)'; g.beginPath(); g.arc(cx, by, u * .035, 0, 7); g.fill(); g.fillStyle = C.foam; g.beginPath(); g.arc(fx, fy - 3, Math.max(4, u * .028), 0, 7); g.fill();
    if (p.down && fall.t > .35) text(g, n ? `It fell after ${n} step${n > 1 ? 's' : ''}` : 'It fell on the first step', small ? 16 : cx, small ? gy + 38 : Math.min(by - u * .26, gy - u * .62), { align: small ? 'left' : 'center', size: small ? 14 : 16, weight: 600 });
    const [a, b, w, h] = M(), t = { size: small ? 12 : 13, color: '#b4c9d3' }; g.imageSmoothingEnabled = false; g.fillStyle = C.deep; g.fillRect(a, b, w, h); g.drawImage(map, a, b, w, h); g.strokeStyle = C.line; g.lineWidth = 1; g.strokeRect(a, b, w, h);
    const mx = a + (k - KR[0]) / (KR[1] - KR[0]) * w, my = b + (AR[1] - al) / (AR[1] - AR[0]) * h; g.lineWidth = 5; g.strokeStyle = C.night; g.beginPath(); g.arc(mx, my, 7, 0, 7); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
    text(g, small ? 'Yellow keeps running' : 'Yellow pairs keep running. Click to try one.', a, b - 12, { ...t, color: C.foam }); text(g, 'softer leg', a, b + h + 18, t); text(g, 'stiffer leg', a + w, b + h + 18, { ...t, align: 'right' }); text(g, 'steep', a - 8, b + 11, { ...t, align: 'right' }); text(g, 'flat', a - 8, b + h - 2, { ...t, align: 'right' });
    rn(n + (dead && fall ? ', then fell' : ''), !!fall); rv(fall ? '–' : st[1].toFixed(1) + ' m/s');
  });
}
