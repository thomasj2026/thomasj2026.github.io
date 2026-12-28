// Two original cars, a silver sedan and a red hatchback: +x forward, y up, wheels on y = 0, origin mid-length. No real make is copied.
// The body is a lofted surface; windows, lamps and seams are painted in metres on side, top, front and rear views.
import { THREE } from '../stage.js';
import { look, rbox } from '../looks.js';
import { part, cyl, Q } from './parts.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
const { min, max, abs, sin, cos, sqrt, PI, hypot } = Math, mix = (a, b, t) => a + (b - a) * t, ramp = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Smooth curve through [x, y] points, sorted by x, without overshoot.
const curve = pts => {
  const p = [...pts].sort((a, b) => a[0] - b[0]), n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, u = 1 - t; return (1 + 2 * t) * u * u * p[i][1] + t * u * u * h * m[i] + t * t * (3 - 2 * t) * p[i + 1][1] - t * t * u * h * m[i + 1]; };
};
const SPEC = {
  sedan: { L: 4.7, W: .925, r: .34, ax: [1.47, -1.4], bow: [.27, .2], paint: '#b9bec2', mid: .56, glassRear: .62,
    deck: [[-2.35, 1.0], [-2.2, 1.06], [-1.9, 1.07], [-1.4, 1.04], [0, 1], [1, .98], [1.4, .93], [1.8, .85], [2.15, .74], [2.35, .66]], side: [[-2.35, .93], [-1.9, .975], [-1, .955], [0, .93], [1, .895], [1.6, .82], [2.1, .71], [2.35, .62]],
    wide: [[-2.35, .84], [-1.9, .895], [-1.2, .925], [0, .92], [1, .92], [1.7, .905], [2.35, .84]], low: [[-2.35, .3], [-1.9, .21], [-1.4, .17], [1.5, .17], [2, .19], [2.35, .24]],
    roof: [[-2.02, 1.03], [-1.75, 1.12], [-1.35, 1.265], [-.95, 1.375], [-.5, 1.435], [-.1, 1.44], [.2, 1.4], [.55, 1.26], [.9, 1.08], [1.14, .955]], cab: [[-2.02, .6], [-1.4, .74], [-.6, .84], [.3, .84], [.8, .8], [1.14, .74]] },
  hatch: { L: 3.85, W: .84, r: .31, ax: [1.17, -1.24], bow: [.24, .13], paint: '#b8321f', mid: .56, glassRear: .9,
    deck: [[-1.925, .98], [-1.7, 1], [0, 1], [.95, .99], [1.3, .92], [1.6, .82], [1.925, .68]], side: [[-1.925, .93], [-1, .95], [0, .94], [.95, .9], [1.4, .8], [1.925, .64]],
    wide: [[-1.925, .79], [-1.5, .83], [-.8, .84], [.8, .835], [1.4, .815], [1.925, .75]], low: [[-1.925, .3], [-1.4, .2], [1.2, .18], [1.925, .24]],
    roof: [[-1.88, .97], [-1.8, 1.12], [-1.69, 1.29], [-1.58, 1.405], [-1.4, 1.475], [-.9, 1.525], [-.35, 1.54], [.1, 1.5], [.45, 1.38], [.85, 1.16], [1.2, .935]], cab: [[-1.88, .74], [-1.4, .77], [-.6, .775], [.4, .765], [.85, .73], [1.2, .67]] },
};
for (const s of Object.values(SPEC)) for (const k of ['deck', 'side', 'wide', 'low', 'roof', 'cab']) s[k] = curve(s[k]);
const CR = .035, lean = .4; // roof crown and tumblehome
const cabin = (s, x) => { const yB = s.side(x) - .03, h = max(.004, s.roof(x) - yB), c = min(.09, h * .4), cr = min(CR, h * .2), hs = h - c - cr, zb = s.cab(x), zt = zb - lean * hs; return { yB, h, c, cr, hs, zb, zt }; };

// Grid of stations along x, each a half cross-section from the bottom edge to the centre line, mirrored.
function loft(rows, nz) {
  const v = [], idx = [], w = 2 * nz - 1; for (const row of rows) for (let i = 0; i < w; i++) { const p = row[i < nz ? i : 2 * nz - 2 - i]; v.push(p[0], p[1], i < nz ? p[2] : -p[2]); }
  for (let a = 0; a < rows.length - 1; a++) for (let i = 0; i < w - 1; i++) { const p = a * w + i, q = p + w; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const sample = (pts, n) => { // even samples along a smooth curve through pts
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal').getSpacedPoints(n); return c.map(p => [p.x, p.y, p.z]);
};
function lower(s, far) { // [painted skin, dark underside with wheel wells]
  const NS = far ? 6 : 15, NT = far ? 4 : 9, xs = [], half = s.L / 2, cap = .13, R = s.r + .055, e = far ? 13 : 34, na = far ? 8 : 18, ne = far ? 5 : 9, flat = far ? [.3, .02] : [.42, .32, .22, .12, .02]; // stations bunch up at the arches and at both ends
  for (let i = 0; i <= e; i++) xs.push(mix(-half + cap, half - cap, i / e));
  for (const cx of s.ax) { const dy = s.low(cx) - s.r, a0 = Math.asin(max(-1, dy / R)); for (let i = 0; i <= na; i++) xs.push(cx + R * cos(mix(a0, PI - a0, i / na))); const w = R * cos(a0); xs.push(cx - w - .004, cx + w + .004); }
  const st = xs.sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > .003).map(x => [x, 1]); for (let i = 1; i < ne + flat.length; i++) { const t = min(1, i / ne) * Q, k = i >= ne ? flat[i - ne] : cos(t) ** .42; st.push([half - cap + cap * sin(t), k]); st.unshift([-half + cap - cap * sin(t), k]); }
  const bend = (x, Z) => { const a = x > 0 ? s.ax[0] + R + .02 : s.ax[1] - R - .02; return x + (x > 0 ? -1 : 1) * s.bow[x > 0 ? 0 : 1] * (abs(Z) / s.W) ** 2.6 * ramp(abs(a), half, abs(x)); };
  const under = [], rows = st.map(([x, k]) => {
    const yb = s.low(x), ys = s.side(x), yd = s.deck(x), fl = s.ax.reduce((a, c) => a + .014 * Math.exp(-(((x - c) / .42) ** 4)), 0), w = s.wide(x) + fl, H = ys - yb;
    let c = sample([[x, yb, w * .93], [x, yb + .1 * H, w * .972], [x, yb + .36 * H, w * .985], [x, yb + .62 * H, w * .99], [x, ys - .13 * H, w * .998], [x, ys - .025, w * .972], [x, ys + .3 * (yd - ys), w * .9], [x, yd - .02, w * .6], [x, yd, 0]], 90);
    let cut = yb; for (const cx of s.ax) { const d = R * R - (x - cx) ** 2; if (d > 0) cut = max(cut, s.r + sqrt(d)); }
    let i0 = 0; while (c[i0 + 1][1] < cut) i0++; const f = min(1, max(0, (cut - c[i0][1]) / (c[i0 + 1][1] - c[i0][1]))), at = u => { const i = min(89, u | 0), t = u - i; return [x, mix(c[i][1], c[i + 1][1], t), mix(c[i][2], c[i + 1][2], t)]; };
    let is = i0; while (c[is][1] < ys - .025 && is < 60) is++; const out = []; for (let j = 0; j < NS; j++) out.push(at(mix(i0 + f, is, j / (NS - 1)))); for (let j = 1; j <= NT; j++) out.push(at(mix(is, 90, j / NT)));
    const [, y0, z0] = out[0], zi = cut > yb ? s.W - .4 : z0 - .06; out.unshift([x, y0, k < 1 ? 0 : z0 - .05]); if (k === 1) under.push([[x, yb, 0], [x, yb, zi], [x, y0, zi], [x, y0, z0 - .04]].reverse().map(([a, b, c]) => [bend(a, c), b, c])); const yc = s.mid * .9;
    return out.map(([, y, z]) => { return [bend(x, z * k), k < 1 ? yc + (y - yc) * k : y, z * k]; });
  });
  return [loft(rows, NS + NT + 1), loft(under, 4)];
}
function upper(s, far) {
  const rows = [], x0 = s === SPEC.sedan ? -2.02 : -1.88, x1 = s === SPEC.sedan ? 1.14 : 1.2; const n = far ? 20 : 52; for (let i = 0; i <= n; i++) {
    const x = mix(x0, x1, i / n), { yB, h, c, cr, hs, zb, zt } = cabin(s, x), y1 = yB + hs, o = []; for (let j = 0; j < 7; j++) o.push([x, mix(yB, y1, j / 6), mix(zb, zt, j / 6)]);
    for (let j = 1; j <= 5; j++) { const a = j / 5 * Q, w = min(.13, zt * .3); o.push([x, y1 + c * sin(a), zt - w * (1 - cos(a))]); } const ze = zt - min(.13, zt * .3); for (let j = 1; j <= 7; j++) { const u = 1 - j / 7; o.push([x, y1 + c + cr * (1 - u * u), ze * u]); } rows.push(o);
  } return loft(rows, 19);
}

// ---- painted skin ----
const S = 426, AW = 2048, AH = 1760, Y1 = 1.6; // pixels per metre; side view on top, then half the top view, then half front and rear
const at = { side: (s, x, y) => [(x + s.L / 2 + .05) * S, (Y1 - y) * S], top: (s, x, y, z) => [(x + s.L / 2 + .05) * S, 684 + z * S], front: (s, x, y, z) => [z * S + 8, 1096 + (Y1 - y) * S], rear: (s, x, y, z) => [z * S + 470, 1096 + (Y1 - y) * S] };
function skin(s, kind, paint) {
  const mk = () => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; return c; }, cv = [mk(), mk(), mk()], g = cv.map(c => c.getContext('2d')), se = kind === 'sedan';
  const PAINT = [paint, .36, .45, 0], GLASS = ['#070b0f', .06, .1, 0], TRIM = ['#0d0f11', .55, .1, 0], SEAM = ['#15181a', .8, 0, 0], RED = ['#8f0a0c', .15, 0, '#ff1408'], DIMRED = ['#6d0a0c', .15, 0, '#5a0603'], LAMP = ['#dfe8ee', .08, .3, '#fff1d8'], CHROME = ['#d5dadd', .2, 1, 0], AMBER = ['#a8480c', .2, 0, 0];
  const ink = m => [m[0], `rgb(0,${m[1] * 255 | 0},${m[2] * 255 | 0})`, m[3] || '#000'];
  g.forEach((x, i) => { x.fillStyle = ink(PAINT)[i]; x.fillRect(0, 0, AW, AH); x.lineJoin = x.lineCap = 'round'; });
  const draw = (view, pts, m, { r = .03, w = 0, open = 0 } = {}) => { // rounded polygon or line in metres; [x, y] on the side, [x, z] on top, [z, y] at the ends
    const P = pts.map(p => view === 'side' ? at.side(s, p[0], p[1]) : view === 'top' ? at.top(s, p[0], 0, p[1]) : at[view](s, 0, p[1], p[0])), n = P.length;
    g.forEach((x, i) => { x.beginPath(); if (open) P.forEach((p, j) => j ? x.lineTo(...p) : x.moveTo(...p)); else { x.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); P.forEach((p, j) => x.arcTo(...p, ...P[(j + 1) % n], min(r * S, hypot(p[0] - P[(j + 1) % n][0], p[1] - P[(j + 1) % n][1]) * .45, hypot(p[0] - P[(j + n - 1) % n][0], p[1] - P[(j + n - 1) % n][1]) * .45))); x.closePath(); }
      const c = ink(m)[i]; if (w) { x.strokeStyle = c; x.lineWidth = w * S; x.stroke(); } else { x.fillStyle = c; x.fill(); } });
  }, seam = (v, p) => { draw(v, p.map(([a, b]) => [a + .004, b - .004]), [se ? '#cbd0d4' : '#c5432e', .3, .4, 0], { w: .003, open: 1 }); draw(v, p, SEAM, { w: .008, open: 1 }); };
  const range = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(mix(a, b, i / n))), sill = x => cabin(s, x).yB + .05, head = x => { const c = cabin(s, x); return c.yB + c.hs + .012; }, corner = (x, d) => { const c = cabin(s, x); return max(.02, c.zt - d); };
  // Side: sill, window line, doors, handles, lamps
  const h = s.L / 2; draw('side', [[-h, .1], [h, .1], [h, s.low(1) + .06], [s.ax[0], s.low(1) + .075], [s.ax[1], s.low(1) + .075], [-h, s.low(1) + .1]], TRIM, { r: .01 });
  const [wa, wb] = se ? [-1.42, .72] : [-1.5, .74], win = (a, b) => [...range(a, b, 14, x => [x, head(x)]), ...range(b, a, 10, x => [x, sill(x)])].filter(p => 1), glassy = (a, b) => { const p = win(a, b); draw('side', p, TRIM, { r: .02, w: .03 }); draw('side', p, GLASS, { r: .02 }); };
  glassy(wa, wb); draw('side', win(wa, wb), se ? CHROME : TRIM, { r: .02, w: .008 }); const pil = se ? [[-.29, -.19], [-1.13, -1.1]] : [[-.36, -.25], [-1.06, -1.02]]; for (const [a, b] of pil) draw('side', [[a, sill(a)], [a - .01, head(a)], [b - .01, head(b)], [b, sill(b)]], ['#121417', .35, .1, 0], { r: .004 });
  const lo = s.low(0) + .09, f0 = se ? .84 : .8, m0 = se ? -.24 : -.3, r0 = se ? -1.16 : -1.12; seam('side', [[f0 - .02, sill(f0)], [f0, .8], [f0 - .02, .42], [f0 - .1, lo], [m0, lo]]); seam('side', [[m0, sill(m0)], [m0, lo], [s.ax[1] + s.r + .14, lo], [s.ax[1] + s.r + .1, .42], [r0 + .02, .74], [r0 - .05, sill(r0)]]);
  for (const x of [m0 + .13, r0 + .14]) { draw('side', [[x, .815], [x + .2, .82], [x + .2, .848], [x, .843]], SEAM, { r: .012 }); draw('side', [[x + .006, .822], [x + .194, .827], [x + .194, .848], [x + .006, .843]], PAINT, { r: .01 }); }
  seam('side', [[s.ax[0] + .25, .72], [f0 + .06, s.side(f0) - .02]]); draw('side', [[-h + .1, .5], [s.ax[1] - s.r - .1, .5]], SEAM, { w: .006, open: 1 }); draw('side', [[h - .1, .47], [s.ax[0] + s.r + .1, .47]], SEAM, { w: .006, open: 1 }); draw('side', [[-h + .22, .66], [-h + .34, .665], [-h + .34, .69], [-h + .22, .69]], DIMRED, { r: .006 }); draw('side', [[h - .3, .56], [h - .42, .565], [h - .42, .585], [h - .3, .585]], AMBER, { r: .006 });
  // Top: windscreen, roof, rear glass, bonnet and boot lines
  const scr = (a, b, d) => [...range(a, b, 10, x => [x, corner(x, d)]), [b, -.1], [a, -.1]], [s0, s1] = se ? [.24, 1.04] : [.2, 1.1];
  const [g0, g1] = se ? [-.14, -.72] : [0, -.95]; draw('top', scr(s0, s1, .035), GLASS, { r: .03 }); if (se) draw('top', scr(g1, g0, .06), GLASS, { r: .05 });
  if (se) { draw('top', scr(-1.86, -.86, .05), GLASS, { r: .05 }); for (let i = 0; i < 9; i++) { const x = -1.7 + i * .07; draw('top', [[x, -.1], [x, corner(x, .16)]], ['#2a1c14', .4, .2, 0], { w: .003, open: 1 }); } } else draw('top', scr(-1.5, -1.42, .1), TRIM, { r: .01 });
  draw('top', [[s1 + .01, -.1], [s1 + .05, corner(s1, -.02)]], TRIM, { w: .045, open: 1 }); draw('top', [[s1 - .03, .05], [s1 - .1, .52]], TRIM, { w: .014, open: 1 });
  const hw = x => s.wide(x) * .83; seam('top', range(f0 + .2, h - .32, 8, x => [x, hw(x)])); seam('top', [[h - .32, hw(h - .32)], [h - .2, .5], [h - .15, 0]]); seam('top', range(f0 + .5, h - .3, 6, x => [x, mix(.42, .3, (x - f0) / 1.4)])); if (se) { seam('top', [[-2.0, .74], [-2.3, .72]]); seam('top', [[-2.03, 0], [-1.98, .7]]); }
  // Front: slim lamps, lower intake, fog lamps
  const u = se ? 0 : -.01, fw = se ? .8 : .72; draw('front', [[.46, .605 + u], [fw + .08, .665 + u], [fw + .08, .585 + u], [.5, .555 + u]], TRIM, { r: .02 }); draw('front', [[.49, .597 + u], [fw + .06, .65 + u], [fw + .06, .6 + u], [.52, .565 + u]], LAMP, { r: .015 }); draw('side', [[h - .27, .59 + u], [h, .5], [h, .66 + u], [h - .4, .7 + u]], TRIM, { r: .03 }); draw('side', [[h - .25, .605 + u], [h, .55], [h, .65 + u], [h - .34, .68 + u]], LAMP, { r: .02 });
  draw('front', [[-.1, .4], [.5, .4], [.56, .3], [.5, .25], [-.1, .25]], TRIM, { r: .03 }); for (let i = 0; i < 4; i++) draw('front', [[-.1, .275 + i * .033], [.5, .275 + i * .033]], ['#25292c', .3, .7, 0], { w: .006, open: 1 }); draw('front', [[-.1, .245], [.85, .25], [.85, .1], [-.1, .1]], TRIM, { r: .01 }); draw('front', [[.62, .4], [.74, .41], [.72, .34], [.62, .33]], TRIM, { r: .02 }); if (!se) draw('front', [[-.1, .6], [.3, .6], [.26, .5], [-.1, .49]], TRIM, { r: .02 }); seam('front', [[0, .665], [.44, .655]]);
  // Rear: lamps, plate recess, boot line, diffuser
  const lampRear = se ? [[.4, .87], [.8, .92], [.9, .87], [.9, .77], [.68, .8], [.42, .835]] : [[.54, .9], [.86, .9], [.86, .7], [.62, .7]]; draw('rear', lampRear, TRIM, { r: .025, w: .012 }); draw('rear', lampRear, RED, { r: .025 }); if (se) { draw('rear', [[.6, .845], [.88, .835], [.88, .815], [.64, .828]], ['#c8c0bd', .15, 0, '#201010'], { r: .008 }); draw('side', [[-h, .93], [-h + .3, .905], [-h + .22, .86], [-h, .77]], RED, { r: .02 }); } else { draw('rear', [[.66, .82], [.86, .82], [.86, .78], [.66, .78]], ['#cfc4bc', .15, 0, '#201410'], { r: .01 }); draw('side', [[-h - .1, .9], [-h + .2, .9], [-h + .14, .7], [-h - .1, .7]], RED, { r: .02 }); }
  draw('rear', [[-.1, se ? .76 : .78], [.3, se ? .76 : .78], [.28, se ? .6 : .62], [-.1, se ? .6 : .62]], ['#1a1c1e', .6, .1, 0], { r: .02 }); seam('rear', [[0, .52], [.62, .52], [.66, .56], [.66, se ? .78 : .7]]); draw('rear', [[-.1, .34], [.62, .34], [.7, .28], [.9, .3], [.9, .1], [-.1, .1]], TRIM, { r: .03 }); draw('rear', [[.6, .42], [.76, .42], [.76, .395], [.6, .395]], DIMRED, { r: .008 });
  if (!se) { const rx = y => { let a = -1.88, b = -1.4; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; s.roof(m) < y ? a = m : b = m; } return a; }, ys = [1.03, 1.1, 1.18, 1.26, 1.34, 1.4], p = ys.map(y => [corner(rx(y), .05), y]); draw('rear', [[-.1, 1.03], ...p, [-.1, 1.4]], GLASS, { r: .04 }); draw('rear', [[-.1, 1.085], [.3, 1.055]], TRIM, { w: .016, open: 1 }); draw('rear', [[-.1, 1.445], [.16, 1.445]], RED, { w: .02, open: 1 }); }
  return cv.map((c, i) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (i !== 1) t.colorSpace = THREE.SRGBColorSpace; return t; });
}
const flat = (s, v) => { const p = at.side(s, 0, v === 'paint' ? .56 : .11); return [p[0] / AW, 1 - p[1] / AH]; };
function unwrap(s, geo) { // each triangle takes the view it faces; rear triangles go last so the brake lamps get their own material
  const n = geo.toNonIndexed(), p = n.attributes.position.array, N = n.attributes.normal.array, out = [[], []], A = new THREE.Vector3(), B = new THREE.Vector3(), c = new THREE.Vector3(), dark = flat(s, 'trim');
  for (let i = 0; i < p.length; i += 9) {
    A.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]); B.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]); c.crossVectors(A, B); if (c.lengthSq() < 1e-14) continue; c.normalize();
    const v = abs(c.x) > .6 ? (c.x > 0 ? 'front' : 'rear') : c.y > abs(c.z) * .9 ? 'top' : 'side', o = out[p[i] < -s.L / 2 + .75 ? 1 : 0]; for (let j = i; j < i + 9; j += 3) { const [a, b] = at[v](s, p[j], p[j + 1], abs(p[j + 2])); o.push(p[j], p[j + 1], p[j + 2], N[j], N[j + 1], N[j + 2], ...(c.y < -.6 ? dark : [a / AW, 1 - b / AH])); }
  } return out;
}
const cache = {}, skins = {};
export function body(kind, far = 0) { // { geo with groups [front, rear], mats }, shared by every car of one kind; far: a lighter mesh for traffic
  const key = kind + far; if (cache[key]) return cache[key]; const s = SPEC[kind], out = [[], []], add = (geo, uv, z = 0) => { const n = geo.index ? geo.toNonIndexed() : geo, p = n.attributes.position.array, N = n.attributes.normal.array; for (let j = 0; j < p.length; j += 3) out[z].push(p[j], p[j + 1], p[j + 2], N[j], N[j + 1], N[j + 2], ...uv); };
  const [skinGeo, under] = lower(s, far); for (const g of [skinGeo, upper(s, far)]) unwrap(s, g).forEach((a, i) => { for (let j = 0; j < a.length; j++) out[i].push(a[j]); });
  const P = flat(s, 'paint'), T = flat(s, 'trim'), mx = kind === 'sedan' ? .78 : .8;
  for (const z of [-1, 1]) { const m = new THREE.SphereGeometry(1, far ? 8 : 18, far ? 6 : 12); m.scale(.075, .062, .1); m.translate(mx, s.side(mx) + .085, z * (s.W + .05)); add(m, P); add(rbox(.05, .03, .14, .01).translate(mx, s.side(mx) + .035, z * (s.W - .06)), T); } // mirrors
  add(under, T);
  if (kind === 'hatch') add(rbox(.2, .025, 1.0, .012).rotateZ(.12).translate(-1.63, 1.41, 0), P, 1);
  const geo = new THREE.BufferGeometry(), a = new Float32Array(out[0].concat(out[1])), ib = new THREE.InterleavedBuffer(a, 8); geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 3)); geo.setAttribute('uv', new THREE.InterleavedBufferAttribute(ib, 2, 6)); geo.addGroup(0, out[0].length / 8, 0); geo.addGroup(out[0].length / 8, out[1].length / 8, 1);
  const [map, orm, em] = skins[kind] ||= skin(s, kind, s.paint), mat = () => new THREE.MeshPhysicalMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: em, emissive: '#fff', emissiveIntensity: 1, clearcoat: 1, clearcoatRoughness: .06, side: THREE.DoubleSide });
  return cache[key] = { geo, mats: [mat(), mat()], s };
}
let whl; function wheelGeo() { // unit radius, axis z, outside face +z
  if (whl) return whl; const V = (x, y) => new THREE.Vector2(x, y), tyre = new THREE.LatheGeometry([V(.68, -.3), V(.72, -.33), V(.86, -.335), V(.95, -.3), V(.995, -.22), V(1, -.1), V(.985, -.095), V(.985, -.075), V(1, -.07), V(1, .07), V(.985, .075), V(.985, .095), V(1, .1), V(.995, .22), V(.95, .3), V(.86, .335), V(.72, .33), V(.68, .3)], 48).rotateX(Q), bits = [new THREE.LatheGeometry([V(.7, -.3), V(.62, -.2), V(.6, .15), V(.655, .25), V(.7, .315), V(.72, .315), V(.7, .28)], 48).rotateX(Q)];
  for (let i = 0; i < 10; i++) { const a = floor(i / 2) * PI * .4 + (i % 2 ? .13 : -.13), b = rbox(.6, .075, .09, .02, 1); const p = b.attributes.position; for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) * mix(1.25, .8, p.getX(j) + .5)); b.translate(.36, 0, .19).rotateY(-.1).rotateZ(a); bits.push(b); }
  bits.push(cyl(.17, .1, 24).rotateX(Q).translate(0, 0, .2), cyl(.075, .13, 16).rotateX(Q).translate(0, 0, .205)); for (let i = 0; i < 5; i++) { const a = i * PI * .4 + .6; bits.push(cyl(.02, .12, 8).rotateX(Q).translate(.115 * cos(a), .115 * sin(a), .2)); }
  const plain = g => { const n = g.index ? g.toNonIndexed() : g; return n; }; return whl = { tyre, rim: mergeGeometries(bits.map(plain)), disc: cyl(.46, .05, 32).rotateX(Q).translate(0, 0, .05), back: cyl(.6, .02, 28).rotateX(Q).translate(0, 0, -.05) };
}
function floor(v) { return Math.floor(v); }
const plateTex = t => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 256; c.height = 128; x.fillStyle = '#e9ece9'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#33424c'; x.lineWidth = 5; x.strokeRect(7, 7, 242, 114); x.fillStyle = '#1f2d38'; x.font = '700 74px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 128, 70); const k = new THREE.CanvasTexture(c); k.colorSpace = THREE.SRGBColorSpace; k.anisotropy = 8; return k; };
let blob; const shade = () => { if (blob) return blob; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; const d = x.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) { const u = abs((i % 128) / 63.5 - 1), v = abs((i >> 7) / 63.5 - 1); d.data[i * 4 + 3] = 235 * (1 - ramp(.62, 1, u)) * (1 - ramp(.5, 1, v)); } x.putImageData(d, 0, 0); return blob = new THREE.CanvasTexture(c); };
export function contact(kind) { const s = SPEC[kind], m = part(new THREE.PlaneGeometry(s.L * 1.16, s.W * 2.5).rotateX(-Q), new THREE.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false, color: '#000' }), [0, .012, 0]); m.castShadow = m.receiveShadow = false; m.renderOrder = 1; return m; }

export function car(kind = 'sedan', { lidar = false, plate = 'EGO' } = {}) {
  const { geo, mats, s } = body(kind), g = new THREE.Group(), front = mats[0], rear = mats[1].clone(), skinMesh = part(geo, [front, rear]); g.add(skinMesh, contact(kind));
  const w = wheelGeo(), mats4 = [[w.tyre, look.rubber('#16181a')], [w.rim, look.aluminium({ color: '#a9afb3', roughness: .3, roughnessMap: null })], [w.disc, look.steel({ color: '#777d80' })], [w.back, new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 1 })]].map(([a, b]) => { const m = new THREE.InstancedMesh(a, b, 4); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; });
  const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; const spin = a => { let i = 0; for (const x of s.ax) for (const z of [1, -1]) { o.position.set(x, s.r, z * (s.W - .125)); o.rotation.set(0, z > 0 ? 0 : PI, z > 0 ? -a / s.r : a / s.r); o.scale.setScalar(s.r); o.updateMatrix(); mats4.forEach(m => m.setMatrixAt(i, o.matrix)); i++; } mats4.forEach(m => { m.instanceMatrix.needsUpdate = true; }); }; spin(0);
  g.add(part(new THREE.PlaneGeometry(.38, .15).rotateY(-Q), new THREE.MeshStandardMaterial({ map: plateTex(plate), roughness: .5 }), [-s.L / 2 - .012, kind === 'sedan' ? .68 : .7, 0]));
  let head; if (lidar) { // roof rack, sensor base and spinning head
    const y = s.roof(-.3), black = look.anodized(), alu = look.aluminium(), rack = new THREE.Group(); g.add(rack); for (const x of [.02, -.72]) rack.add(part(rbox(.045, .03, 1.16, .012), black, [x, y + .05, 0])); for (const z of [-.54, .54]) for (const x of [.02, -.72]) rack.add(part(rbox(.09, .1, .035, .012), black, [x, y - .01, z]));
    rack.add(part(rbox(.8, .018, .34, .006), alu, [-.35, y + .074, 0]), part(cyl(.115, .05, 40, .125), black, [-.35, y + .108, 0]), part(cyl(.016, .3, 10), black, [-.62, y + .09, .06], [0, 0, Q]), part(rbox(.16, .05, .12, .01), black, [-.64, y + .105, -.07]));
    head = new THREE.Group(); head.position.set(-.35, y + .2, 0); g.add(head); head.add(part(cyl(.108, .13, 40), look.steel({ color: '#5b6266', roughness: .35 })), part(cyl(.1, .02, 40, .108), black, [0, .075, 0])); for (const a of [0, PI]) head.add(part(new THREE.CylinderGeometry(.1105, .1105, .1, 20, 1, true, a - .5, 1), new THREE.MeshPhysicalMaterial({ color: '#0a0d12', roughness: .05, clearcoat: 1 })));
  }
  return { g, spec: s, spin, head, brake: b => { rear.emissiveIntensity = .35 + 1.9 * b; }, lamp: v => { front.emissiveIntensity = v; } };
}
