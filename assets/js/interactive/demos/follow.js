// Two cars follow the same lead vehicle: one at a fixed cruise speed, one choosing among 11 accelerations over a 3 s
// horizon by expected uncertainty, speed, effort and gap, like the planner in the project. Simplified to one lane.
import { C, canvas2d, loop, controls, text, gauss, clamp, lerp } from '../stage.js';
const NCAND = 11, H = 3, h = .5, KMH = 3.6, CRUISE = 20 / KMH, VMAX = 30 / KMH, GREEN = 38, RED = 14, KEEP = 60, WARM = 75, RATE = 2;

export const r50 = fog => 25 - 14 * fog; // range at which half the sweeps still detect the lead
const pd = (r, fog) => 1 / (1 + Math.exp((r - r50(fog)) / (2.6 - .8 * fog)));
const sd = (r, fog) => .05 + .0006 * r * r * (1 + fog);

const newCar = active => ({ x: 0, v: 5, a: 0, active, e: 16, ev: 5, P: [1, 0, 1], lost: 0, cand: [], hist: [] });
export const newSim = () => ({ t: 0, sweep: 0, brake: 0, lead: { x: 16, v: 5 }, cars: [newCar(0), newCar(1)] });

function plan(c, fog) {
  let best = null; c.cand = [];
  for (let i = 0; i < NCAND; i++) {
    const a = -4 + i * .6; let g = c.e - c.x, v = c.v, P = c.P[0], J = .04 * a * a;
    for (let q = 0; q < H; q += h) {
      const nv = clamp(v + a * h, 0, VMAX); g += (Math.max(0, c.ev) - (v + nv) / 2) * h; v = nv;
      const r = Math.max(g, 1), safe = 6 + 1.1 * v; P += .4 * h; P = 1 / (1 / P + pd(r, fog) / (sd(r, fog) ** 2 + .04));
      J += 1.3 * Math.min(P, 6) + .03 * (v - 7) ** 2 + (g < safe ? .3 * (safe - g) ** 2 : 0);
    }
    c.cand.push([a, J]); if (!best || J < best[1]) best = [a, J];
  }
  return best[0];
}

export function step(s, dt, fog) {
  s.t += dt; s.brake = Math.max(0, s.brake - dt); s.sweep += dt; const sweep = s.sweep >= .05; if (sweep) s.sweep = 0;
  // The lead varies its speed between about 20 and 30 km/h and stops at a red light now and then.
  const L = s.lead, red = s.t % (GREEN + RED) > GREEN, want = red || s.brake ? 0 : (23.5 + 4 * Math.sin(s.t * .29) + 2 * Math.sin(s.t * .77 + 1)) / KMH;
  L.v = Math.max(0, L.v + clamp(want - L.v, s.brake ? -7 : -2.5, 2) * dt); L.x += L.v * dt;
  for (const c of s.cars) {
    const gap = L.x - c.x, p = c.P;
    c.e += c.ev * dt; c.P = [Math.min(p[0] + 2 * p[1] * dt + p[2] * dt * dt + .02 * dt, 200), p[1] + p[2] * dt, Math.min(p[2] + 1.6 * dt, 12)]; c.lost += dt;
    if (sweep && Math.random() < pd(gap, fog)) {
      if (c.lost > 2.5) { c.e = L.x; c.ev = c.v; c.P = [4, 0, 8]; } // start a new track
      const R = sd(gap, fog) ** 2, q = c.P, S = q[0] + R, k0 = q[0] / S, k1 = q[1] / S, y = L.x + sd(gap, fog) * gauss() - c.e;
      c.e += k0 * y; c.ev += k1 * y; c.P = [q[0] * (1 - k0), q[1] * (1 - k0), q[2] - k1 * q[1]]; c.lost = 0;
    }
    // Speed choice, then a shared safety cap: always able to stop behind the lead even if it brakes hard.
    let a = c.active ? (c.lost > 1.2 ? clamp(VMAX - c.v, -2, 2) : plan(c, fog)) : clamp(CRUISE - c.v, -2, 2);
    const room = Math.max(0, gap - 5), cap = Math.sqrt(4 + 10 * room + L.v * L.v * 5 / 7) - 2; if (c.v + a * .3 > cap) a = Math.min(a, (cap - c.v) / .3);
    c.a = clamp(a, -8, 2); c.v = clamp(c.v + c.a * dt, 0, VMAX); c.x += c.v * dt;
    c.hist.push([s.t, gap, c.lost < .5]); while (c.hist[0][0] < s.t - KEEP) c.hist.shift();
  }
}
export const share = c => c.hist.reduce((n, q) => n + q[2], 0) / c.hist.length;

export default function (root) {
  const s = canvas2d(root), ui = controls(root); let fog = 0, sim;
  const warm = () => { for (let i = 0; i < WARM * 30; i++) step(sim, 1 / 30, fog); }; // so the last-minute figures start filled in
  const reset = () => { sim = newSim(); warm(); }; reset();
  ui.slider('Fog', { min: 0, max: 1, step: .05, value: 0, fmt: v => v ? Math.round(v * 100) + '%' : 'clear' }, v => { fog = v; });
  ui.buttons(['Lead brakes hard', () => { sim.brake = 5; }, 1], ['Restart', reset]);
  const r0 = ui.read('Fixed speed: lead tracked, last minute'), r1 = ui.read('Active planner: lead tracked, last minute', 'sun'), rv = ui.read('Speeds: fixed, active, lead');

  function car(g, x, y, k, c) { // x is the front bumper
    const L = 4.6 * k, W = Math.max(13, 2 * k), r = Math.min(W * .32, L * .2); g.fillStyle = c; g.beginPath(); g.roundRect(x - L, y - W / 2, L, W, r); g.fill();
    g.fillStyle = 'rgba(6,24,42,.62)'; g.beginPath(); g.roundRect(x - L * .42, y - W * .37, L * .15, W * .74, r * .4); g.roundRect(x - L * .88, y - W * .33, L * .1, W * .66, r * .4); g.fill();
    g.fillStyle = 'rgba(6,24,42,.16)'; g.fillRect(x - L * .76, y - W * .37, L * .33, W * .74);
  }
  function lane(g, c, i, y, lh, k, small) {
    const W = s.w, x0 = 16 + 4.6 * k, X = m => x0 + m * k, top = y - lh / 2, gap = sim.lead.x - c.x, on = c.lost < .5, col = i ? C.sun : C.grey, rgb = i ? '255,184,28' : '170,195,206';
    text(g, i ? 'Active speed planner' : 'Fixed speed', 16, top - 10, { color: i ? C.sun : C.foam, size: small ? 14 : 15, weight: 600 });
    text(g, on ? 'tracking the lead' : 'lead lost', W - 16, top - 10, { align: 'right', color: on ? C.mint : C.coral, size: small ? 13 : 14, weight: 600 });
    g.save(); g.beginPath(); g.rect(0, top, W, lh); g.clip(); g.fillStyle = C.deep; g.fillRect(0, top, W, lh);
    g.strokeStyle = 'rgba(217,236,239,.3)'; g.lineWidth = 2; g.setLineDash([2.4 * k, 2.4 * k]); g.lineDashOffset = c.x * k % (4.8 * k); g.beginPath(); g.moveTo(0, top + lh - 5); g.lineTo(W, top + lh - 5); g.stroke(); g.setLineDash([]);
    // Beam: brightness is the chance that a sweep detects a car at that range.
    const reach = 45, b = g.createLinearGradient(x0, 0, X(reach), 0); for (let r = 0; r <= reach; r += 3) b.addColorStop(r / reach, `rgba(${rgb},${.3 * pd(r, fog)})`);
    g.fillStyle = b; g.beginPath(); g.moveTo(x0, y); g.arc(x0, y, reach * k, -.13, .13); g.fill();
    for (let r = (sim.t * 9) % 4; r < reach; r += 4) { g.strokeStyle = `rgba(${rgb},${.5 * pd(r, fog)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(x0, y, r * k, -.13, .13); g.stroke(); }
    if (fog) { const f = g.createLinearGradient(x0, 0, W, 0); f.addColorStop(0, `rgba(165,186,196,${fog * .08})`); f.addColorStop(1, `rgba(165,186,196,${fog * .5})`); g.fillStyle = f; g.fillRect(0, top, W, lh); }
    car(g, x0, y, k, col); const lx = X(gap);
    if (lx < W) { g.globalAlpha = on ? 1 : .45; car(g, lx + 4.6 * k, y, k, C.coral); g.globalAlpha = 1; }
    else { g.font = '600 13px Archivo, sans-serif'; text(g, `lead is ${gap.toFixed(0)} m ahead →`, W - 16, y + 5, { align: 'right', color: C.coral, weight: 600 }); }
    const ex = X(c.e - c.x), sg = clamp(2 * Math.sqrt(c.P[0]) * k, 4, 9 * k); if (c.lost < 2.5 && ex < W + sg) { g.strokeStyle = on ? C.mint : C.coral; g.lineWidth = 2; g.beginPath(); g.ellipse(ex, y, sg, lh * .36, 0, 0, 7); g.stroke(); }
    g.restore();
  }
  function charts(g, y0, y1, small) {
    const W = s.w, bw = Math.min((W - 52) * .42, 270), c = sim.cars[1], hB = y1 - y0 - 40, base = y0 + 18 + hB, t = { size: small ? 12 : 13, color: '#b4c9d3' };
    text(g, small ? 'Planner options' : 'How the planner rates its options', 16, y0 + 6, t);
    if (c.cand.length && c.lost < 1.2) { const J = c.cand.map(q => q[1]), lo = Math.min(...J), hi = Math.max(...J), b = bw / NCAND; c.cand.forEach(([, j], i) => { const f = 1 - Math.sqrt((j - lo) / (hi - lo + 1e-6)), z = 3 + f * (hB - 3); g.fillStyle = j === lo ? C.sun : 'rgba(217,236,239,.28)'; g.fillRect(16 + i * b, base - z, b - 3, z); }); }
    else text(g, small ? 'speeding up to look' : 'lead lost, speeding up to find it', 16, base - hB / 2, { size: small ? 12 : 14, color: C.coral });
    text(g, 'brake', 16, y1 - 4, t); text(g, 'speed up', 13 + bw, y1 - 4, { ...t, align: 'right' });
    const gx = 16 + bw + 36, gw = W - gx - 16, Y = v => base - clamp(v / 65, 0, 1) * hB, X = u => gx + (u - sim.t + KEEP) / KEEP * gw;
    text(g, small ? 'Distance to lead' : 'Distance to lead, last minute', gx, y0 + 6, t); g.fillStyle = 'rgba(95,214,180,.1)'; g.fillRect(gx, Y(r50(fog)), gw, base - Y(r50(fog)));
    sim.cars.forEach((q, i) => { for (const seen of [1, 0]) { g.strokeStyle = i ? C.sun : '#a9c0cb'; g.globalAlpha = seen ? 1 : .55; g.setLineDash(seen ? [] : [2, 4]); g.lineWidth = 2; g.beginPath(); let up = 1; for (let j = 0; j < q.hist.length; j += 3) { const d = q.hist[j]; if (!!d[2] !== !!seen) { up = 1; continue; } up ? g.moveTo(X(d[0]), Y(d[1])) : g.lineTo(X(d[0]), Y(d[1])); up = 0; } g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; });
    text(g, small ? 'dotted: lost' : 'dotted: lead lost', gx, y1 - 4, t); if (gw > 200) text(g, 'green: reliable range', W - 16, y1 - 4, { ...t, align: 'right', color: C.mint });
  }
  let shown = 0;
  loop(s.cv, dt => {
    for (let i = 0; i < RATE; i++) step(sim, dt, fog);
    const g = s.g, W = s.w, Ht = s.h, small = W < 560, k = clamp(W / 58, 6.4, 17), lh = clamp(Ht * .18, 62, 150), a = small ? 36 : 48, y1 = a + lh / 2, y2 = a + lh + (small ? 38 : 50) + lh / 2;
    g.fillStyle = C.night; g.fillRect(0, 0, W, Ht); sim.cars.forEach((c, i) => lane(g, c, i, i ? y2 : y1, lh, k, small)); charts(g, Math.max(y2 + lh / 2 + 28, Ht - 400), Ht - 14, small);
    if ((shown -= dt) < 0) { shown = .25; const p = sim.cars.map(c => Math.round(share(c) * 100)); r0(p[0] + '%', p[0] < 60); r1(p[1] + '%'); rv([sim.cars[0].v, sim.cars[1].v, sim.lead.v].map(v => (v * KMH).toFixed(0)).join(', ') + ' km/h'); }
  });
}
