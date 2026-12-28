// Safety light curtain, plan view. ISO 13855 separation distance S = K T + C with the standard's K = 1600 mm/s and
// C = 850 mm for coarse curtains. T = 0.5 s reproduces the project's 1.65 m; that T is inferred, not measured.
// x = 0 is the edge of the danger zone. The curtain sees the body, so an outstretched arm (C) gets past it first.
import { C, canvas2d, loop, controls, text, clamp, lerp } from '../stage.js';
const K = 1.6, REACH = .85, L1 = .46, L2 = .36, SH = [-1.02, 0], TAU = 2 * Math.PI;
export const need = T => K * T + REACH;
export default function (root) {
  let ready = false; const s = canvas2d(root, () => ready && draw()), ui = controls(root), g = s.g;
  let S = 1.65, T = .5, px = s.w < 560 ? 2.75 : 3.15, goal = null, off = 0, trip = false, ts = 0, brake = 1, ph = .6, hit = '', done = false, dragged = false, drag = false;
  const reset = () => { px = s.w < 560 ? Math.max(2.75, S + .25) : Math.max(3.15, S + .55); goal = null; trip = done = false; brake = 1; hit = ''; };
  const sd = ui.slider('Curtain distance', { min: .4, max: 2.6, step: .05, value: S, unit: ' m' }, v => { S = v; reset(); }), sT = ui.slider('Time the robot takes to stop', { min: .1, max: 1, step: .05, value: T, unit: ' s' }, v => { T = v; reset(); });
  ui.buttons(['Walk in', () => { reset(); dragged = true; goal = REACH; }, 1], ['Use the ISO distance', () => sd.set(Math.round(need(T) * 20) / 20)]);
  const rn = ui.read('Required distance', 'sun'), rs = ui.read('Robot'), rr = ui.read('Result');

  // Metres to pixels. Narrow screens crop the left wall and drop to a tighter margin.
  const V = { u: 1, x0: 0, y0: 0, small: false }, X = v => V.x0 + v * V.u, Y = v => V.y0 + v * V.u;
  const fit = () => { V.small = s.w < 560; const a = V.small ? -1.5 : -2.3, b = V.small ? 3.1 : 3.6; V.u = Math.min(s.w / (b - a), (s.h - 78) / 3.05); V.x0 = s.w / 2 - (a + b) / 2 * V.u; V.y0 = (s.h - 78) / 2 + .02 * V.u; };
  const at = e => { const r = s.cv.getBoundingClientRect(); return [(e.clientX - r.left - V.x0) / V.u, (e.clientY - r.top - V.y0) / V.u]; }, over = ([x, y]) => x > px - REACH - .15 && x < px + .45 && Math.abs(y) < .55;
  s.cv.addEventListener('pointerdown', e => { const p = at(e); if (!over(p)) return; drag = dragged = true; off = px - p[0]; goal = px; hit = done ? '' : hit; s.cv.setPointerCapture(e.pointerId); });
  s.cv.addEventListener('touchstart', e => { if (drag) e.preventDefault(); }, { passive: false });
  s.cv.addEventListener('pointermove', e => { const p = at(e); if (drag && !e.buttons) { drag = false; goal = null; } if (drag) goal = clamp(p[0] + off, REACH, 3.2); else s.cv.style.cursor = over(p) ? 'grab' : 'default'; });
  ['pointerup', 'pointercancel'].forEach(k => s.cv.addEventListener(k, () => { if (drag) { drag = false; goal = null; } }));

  const step = dt => {
    const was = px; if (goal != null) px = goal < px ? Math.max(goal, px - K * dt) : Math.min(goal, px + 3 * dt); // nobody walks in faster than the standard's 1.6 m/s
    if (px < S && !trip) { trip = true; ts = was > S ? (S - px) / K : 0; } else if (trip) ts += dt;
    if (px > S + .05 && trip) { trip = done = false; hit = ''; }
    brake = trip ? clamp(1 - ts / T, 0, 1) : Math.min(1, brake + dt * 1.5);
    if (px <= REACH + 1e-9 && !done) { done = true; const late = K * dt > was - px ? dt - (was - px) / K : 0; hit = trip && ts - late >= T - 1e-6 ? 'Stopped in time' : 'Reached it while moving'; goal = drag ? goal : null; }
    ph += dt * 1.25 * brake;
  };
  const cap = (x1, y1, r1, x2, y2, r2, fill, edge) => { const a = Math.atan2(y2 - y1, x2 - x1), q = Math.PI / 2; g.beginPath(); g.arc(x1, y1, r1, a + q, a - q); g.arc(x2, y2, r2, a - q, a + q); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke(); };
  const disc = (x, y, r, fill, edge) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke(); } };
  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(X(x), Y(y), w * V.u, h * V.u, r * V.u); g.fillStyle = fill; g.fill(); };
  const draw = () => {
    if (s.w < 160 || s.h < 160) return; // mid-resize
    fit(); const u = V.u, req = need(T), short = S < req - 1e-6, cut = trip, top = -1.3, bot = 1.3, moving = brake > .001; g.lineCap = 'round'; g.setLineDash([]);
    g.fillStyle = C.night; g.fillRect(0, 0, s.w, s.h); g.fillStyle = '#0b2b41'; g.fillRect(X(-2.05), Y(top), (S + 2.05) * u, (bot - top) * u);
    // walls on two sides, as in the lab layout
    g.strokeStyle = '#4d6a79'; g.lineWidth = 1; g.beginPath(); for (let x = -2.05; x < 3.6; x += .14) { g.moveTo(X(x), Y(top)); g.lineTo(X(x + .09), Y(top - .09)); } for (let y = top; y < bot + .1; y += .14) { g.moveTo(X(-2.05), Y(y)); g.lineTo(X(-2.14), Y(y + .09)); } g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(X(-2.05), Y(bot)); g.lineTo(X(-2.05), Y(top)); g.lineTo(X(3.6), Y(top)); g.stroke();
    // optical table and danger zone
    box(-1.95, -.88, 1.95, 1.76, .04, '#2a3a44'); g.fillStyle = 'rgba(217,236,239,.13)'; for (let x = -1.86; x < -.04; x += .13) for (let y = -.78; y < .84; y += .13) g.fillRect(X(x), Y(y), 1.5, 1.5);
    g.fillStyle = `rgba(255,107,74,${.05 + .1 * brake})`; g.fillRect(X(-1.95), Y(-.88), 1.95 * u, 1.76 * u); g.strokeStyle = C.coral; g.setLineDash([7, 6]); g.lineWidth = 1.5; g.strokeRect(X(-1.95), Y(-.88), 1.95 * u, 1.76 * u); g.setLineDash([]); text(g, 'Danger zone', X(0), Y(-.88) - 8, { align: 'right', size: 13, color: '#ff917a' });
    // SR7150 from above: white column on its black base, two rounded links, end effector
    const a1 = .95 * Math.sin(ph), a2 = a1 + 1.15 * Math.sin(ph * 1.6 + 1.2), sx = X(SH[0]), sy = Y(SH[1]), ex = sx + Math.cos(a1) * L1 * u, ey = sy + Math.sin(a1) * L1 * u, wx = ex + Math.cos(a2) * L2 * u, wy = ey + Math.sin(a2) * L2 * u, cream = '#ece9dc', edge = '#a9a795';
    box(-1.86, -.4, .66, .8, .03, '#14191d'); box(-1.8, -.29, .5, .58, .03, '#e8ebe8'); g.fillStyle = '#9aa3a5'; for (const y of [-.17, .15]) g.fillRect(X(-1.34), Y(y), .025 * u, .04 * u); box(-1.32, -.13, .3, .26, .03, '#d8d9cf');
    cap(sx, sy, .15 * u, ex, ey, .12 * u, cream, edge); disc(sx, sy, .085 * u, '#dedbcd', edge); disc(ex, ey, .135 * u, '#b7bdbd', edge); cap(ex, ey, .115 * u, wx, wy, .09 * u, cream, edge); disc(ex, ey, .06 * u, '#dedbcd', edge);
    g.save(); g.translate((sx + ex) / 2, (sy + ey) / 2); g.rotate(a1); g.fillStyle = '#2b66b0'; g.fillRect(-.045 * u, .045 * u, .09 * u, .04 * u); g.restore();
    disc(wx, wy, .075 * u, '#b7bdbd', edge); g.strokeStyle = moving ? C.sun : C.coral; g.lineWidth = .035 * u; const c2 = Math.cos(a2), n2 = Math.sin(a2); g.beginPath(); for (const k of [-.05, .05]) { g.moveTo(wx + (c2 * .07 - n2 * k) * u, wy + (n2 * .07 + c2 * k) * u); g.lineTo(wx + (c2 * .2 - n2 * k) * u, wy + (n2 * .2 + c2 * k) * u); } g.stroke();
    if (trip) { g.lineWidth = 4; g.strokeStyle = 'rgba(217,236,239,.25)'; g.beginPath(); g.arc(sx, sy, .24 * u, 0, TAU); g.stroke(); g.strokeStyle = moving ? C.sun : C.mint; g.beginPath(); g.arc(sx, sy, .24 * u, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - brake)); g.stroke(); }
    // curtain on the approach side, second beam along the front, three weighted stands
    const beam = cut ? C.coral : C.mint; g.strokeStyle = beam; g.globalAlpha = .16; g.lineWidth = .1 * u; g.beginPath(); g.moveTo(X(S), Y(top + .12)); g.lineTo(X(S), Y(bot - .1)); g.stroke(); g.globalAlpha = .55; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(-1.93), Y(bot)); g.lineTo(X(S), Y(bot)); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(S), Y(top + .12)); g.lineTo(X(S), Y(bot)); g.stroke();
    for (const [x, y] of [[S, top + .12], [S, bot], [-1.93, bot]]) { disc(X(x), Y(y), .11 * u, '#c4cfd3', '#7b8b92'); g.fillStyle = '#14191d'; g.fillRect(X(x) - .035 * u, Y(y) - .035 * u, .07 * u, .07 * u); }
    // person, arm outstretched
    const bx = X(px), by = Y(0), hx = X(px - REACH); g.strokeStyle = '#f0c9a0'; g.lineWidth = .075 * u; g.beginPath(); g.moveTo(bx, by - .19 * u); g.lineTo(lerp(bx, hx, .5), by - .12 * u); g.lineTo(hx + .05 * u, by); g.stroke(); disc(hx + .05 * u, by, .05 * u, '#f0c9a0'); g.fillStyle = C.sun; g.beginPath(); g.ellipse(bx, by, .13 * u, .25 * u, 0, 0, TAU); g.fill(); disc(bx - .02 * u, by, .1 * u, '#2a1c12'); if (!dragged) text(g, 'Drag me in', Math.min(bx, s.w - 46), by - .25 * u - 12, { align: 'center', size: 14, weight: 600 });
    // ruler: how the required distance is built up from the edge of the danger zone
    const ry = Y(bot) + 24, bh = 12; g.fillStyle = 'rgba(217,236,239,.55)'; g.fillRect(X(0), ry, REACH * u, bh); g.fillStyle = C.sun; g.fillRect(X(REACH), ry, K * T * u, bh); if (trip && !done) { g.fillStyle = C.night; g.globalAlpha = .5; g.fillRect(X(Math.max(px, REACH)), ry, Math.max(0, Math.min(S, req) - Math.max(px, REACH)) * u, bh); g.globalAlpha = 1; }
    g.strokeStyle = short ? C.coral : C.mint; g.lineWidth = 2; g.beginPath(); g.moveTo(X(S), Y(bot) + .13 * u); g.lineTo(X(S), ry + bh + 4); g.stroke(); g.setLineDash([3, 5]); g.strokeStyle = 'rgba(255,107,74,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Y(.88)); g.lineTo(X(0), ry + bh + 4); g.stroke(); g.setLineDash([]);
    const ty = ry + bh + 21, fs = V.small ? 12.5 : 14, lx = V.small ? 14 : X(0); let tx = lx; const key = (c, t, y) => { g.fillStyle = c; g.fillRect(tx, y - 9, 10, 10); text(g, t, tx + 16, y, { size: fs }); tx += 16 + g.measureText(t).width + 22; };
    key('rgba(217,236,239,.55)', `${REACH} m reach`, ty); key(C.sun, `${(K * T).toFixed(2)} m walked in ${T.toFixed(2)} s`, ty);
    text(g, `Curtain at ${S.toFixed(2)} m`, X(S) + (S > (V.small ? 1.55 : 2.1) ? -12 : 12), Y(top) + .27 * u + 8, { align: S > (V.small ? 1.55 : 2.1) ? 'right' : 'left', size: 13, color: beam }); // beside the stand
    rn(req.toFixed(2) + ' m', short); rs(!moving ? 'stopped' : trip ? 'stopping' : 'running'); rr(hit || (short ? 'Curtain too close' : 'Distance is safe'), hit ? hit[0] === 'R' : short);
  };
  ready = true; draw(); loop(s.cv, dt => { step(dt); draw(); });
}
