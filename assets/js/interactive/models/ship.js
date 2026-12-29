import { THREE, lerp, clamp } from '../stage.js';
import { look, rbox, tex } from '../looks.js';
import { cyl, box, Q } from './parts.js';
import { kit } from './climber.js';
// Small steel ship, bow toward +z, port and starboard mirrored about x = W. A generic hull drawn for this page, not a real vessel.
// s is the distance around the near half of the midship section: deck centerline, rounded sheer, side shell, bilge, bottom centerline.
const W = 3.6, RS = .8, SIDE = 2, RB = 1.2, TOP = SIDE / 2 + RS, BOT = -SIDE / 2 - RB, s1 = W - RS, s2 = s1 + RS * Q, s3 = s2 + SIDE, s4 = s3 + RB * Q, LEN = s4 + W - RB, Z0 = 3.4, Z1 = 10, ZA = -3.4, ZB = -7.6, CAP = 1.15, WATER = -.38;
export const section = { W, TOP, BOT, LEN, s3, WATER,
  at(s) { // point, surface angle (0 deck, 90 deg side, 180 deg bottom) and curvature
    if (s < s1) return { x: W - s, y: TOP, a: 0, k: 0 }; if (s < s2) { const a = (s - s1) / RS; return { x: RS - Math.sin(a) * RS, y: TOP - RS + Math.cos(a) * RS, a, k: 1 / RS }; }
    if (s < s3) return { x: 0, y: SIDE / 2 - (s - s2), a: Q, k: 0 }; if (s < s4) { const a = Q + (s - s3) / RB; return { x: RB - Math.sin(a) * RB, y: BOT + RB + Math.cos(a) * RB, a, k: 1 / RB }; } return { x: RB + s - s4, y: BOT, a: 2 * Q, k: 0 };
  },
  near(x, y) { // the reverse of at(): distance around the hull s, and height h above the plating
    const t = TOP - RS, b = BOT + RB; if (y > SIDE / 2) { if (x >= RS) return { s: W - x, h: y - TOP }; return { s: s1 + Math.atan2(RS - x, y - t) * RS, h: Math.hypot(RS - x, y - t) - RS }; }
    if (y >= -SIDE / 2) return { s: s2 + SIDE / 2 - y, h: -x }; if (x >= RB) return { s: s4 + x - RB, h: BOT - y }; return { s: s3 + Math.atan2(b - y, RB - x) * RB, h: Math.hypot(RB - x, b - y) - RB };
  },
  sOf(d) { return d <= 0 ? s1 - .85 : d < 90 ? s1 + RS * d * Q / 90 : d === 90 ? s2 + SIDE * .52 : d < 180 ? s3 + RB * (d - 90) * Q / 90 : s4 + .85; } };
const P = (z, s) => { const { x, y } = section.at(s), n = (y - BOT) / (TOP - BOT); let b = W - x, Y = y, Z = z;
  if (z > Z0) { const t = (z - Z0) / (Z1 - Z0); b *= 1 - t ** lerp(1.75, 3.1, n); Z = Z0 + t * (9 + 1.7 * n * n - Z0); Y += .95 * n * n * t * t + .7 * (1 - n) ** 3 * t ** 7; }
  if (z < ZA) { const t = (ZA - z) / (ZA - ZB); b *= 1 - .22 * t * t * (2 - n); Y += (1 - n) ** 1.4 * 1.5 * t * t; } return new THREE.Vector3(W - b, Y, Z); };
// Rounded stern: the last section swings round to the centreline. f runs from 0 (the side) to a quarter turn (the middle).
const stern = (f, s) => { const v = P(ZB, s), top = clamp((v.y + 1) / 2.6, 0, 1); return new THREE.Vector3(W - (W - v.x) * Math.cos(f), v.y + .06 * Math.sin(f) * top, ZB - CAP * lerp(.3, 1, top) * Math.sin(f)); };
// Simulated inspection targets, [s, z, kind]: every place the robot can drive has some within reach.
export const spots = [[1.75, -1.15, 'rust'], [2.2, .7, 'weld'], [2.75, -.35, 'rust'], [3.35, 1.0, 'rust'], [3.7, -1.3, 'rust'], [4.3, .2, 'weld'], [4.75, -1.45, 'rust'], [5.0, 1.2, 'weld'], [4.95, -.75, 'rust'], [5.95, .75, 'weld'], [6.35, -1.05, 'rust'], [6.85, .45, 'rust'], [7.4, -.7, 'weld'], [7.7, 1.15, 'rust'], [8.35, -1.2, 'rust'], [8.75, .75, 'weld'], [9.0, 1.3, 'rust']];
const seams = [2.2, 4.3, 5.95, 7.4, 8.75], butts = [[0, 2.2, .7], [2.2, 4.3, -.55], [4.3, 5.95, 1.2], [5.95, 7.4, 0], [7.4, 8.75, -.7], [8.75, LEN, .9]];
function coat(za, zb, w, h, flip) { // paint, weld lines, draught marks and rust for one stretch of hull
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), ux = w / (zb - za), uy = h / LEN, X = z => (z - za) * ux, Y = s => s * uy, sy = y => s2 + SIDE / 2 - y, wl = sy(WATER);
  let sd = 9; const rnd = (a = 0, b = 1) => { sd = sd * 16807 % 2147483647; return a + (b - a) * sd / 2147483647; }, fill = (col, a, b) => { g.fillStyle = col; g.fillRect(0, Y(a), w, Y(b) - Y(a) + 1); };
  const blot = (z, s, r, col, al, sq = 1) => { if (z + r < za || z - r > zb) return; g.save(); g.translate(X(z), Y(s)); g.scale(ux, uy * sq); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(.55, `rgba(${col},${al * .55})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  const drip = (z, s, l, wd, al, col = '96,48,20') => { const x = X(z), a = Y(s), b = Y(s + l), q = g.createLinearGradient(0, a, 0, b); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(.3, `rgba(${col},${al * .6})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.moveTo(x - wd * ux / 2, a); g.lineTo(x + wd * ux / 2, a); g.lineTo(x + wd * ux * .2, b); g.lineTo(x - wd * ux * .2, b); g.fill(); };
  fill('#59645f', 0, s1 + .1); fill('#7f8c93', s1 + .1, wl); fill('#8c3226', wl, LEN); fill('#e4e2d8', wl - .1, wl - .03); fill('#20262a', wl - .03, wl + .03);
  // Uneven paint, repaired patches and slime at the waterline
  for (let i = 0; i < 260; i++) { const s = rnd(0, LEN), z = rnd(ZB, Z1), d = rnd() < .5; blot(z, s, rnd(.2, .9), s > wl ? (d ? '60,18,14' : '176,88,66') : (d ? '48,60,68' : '176,188,192'), rnd(.08, .24), rnd(.5, 1.5)); }
  for (let i = 0; i < 70; i++) { const s = rnd(wl + .2, LEN), z = rnd(ZB, Z1), a = rnd(.25, .9), b = rnd(.2, .5); g.fillStyle = rnd() < .5 ? 'rgba(122,44,32,.5)' : 'rgba(158,74,56,.4)'; g.fillRect(X(z), Y(s), a * ux, b * uy); }
  for (let i = 0; i < 420; i++) blot(rnd(ZB, Z1), wl + .05 + rnd() ** 2 * .7, rnd(.04, .22), '58,66,44', rnd(.12, .4), rnd(.6, 2));
  for (let i = 0; i < 900; i++) { const z = rnd(ZB, Z1), s = rnd(s1, LEN); g.strokeStyle = `rgba(${s > wl ? '205,150,130' : '215,222,224'},${rnd(.06, .22)})`; g.lineWidth = rnd(.5, 2); g.beginPath(); g.moveTo(X(z), Y(s)); g.lineTo(X(z + rnd(-.35, .35)), Y(s + rnd(-.04, .04))); g.stroke(); }
  // Rust: runs from the deck edge and seams, plus blooms in the bottom paint
  for (let i = 0; i < 46; i++) { const z = rnd(ZB, Z1), a = rnd(s1 + .15, s1 + .9); for (let j = rnd(1, 6); j > 0; j--) drip(z + rnd(-.07, .07), a + rnd(0, .1), rnd(.2, 1.7), rnd(.006, .026), rnd(.12, .5), rnd() < .3 ? '58,48,42' : '104,56,26'); } for (const s of seams) for (let i = 0; i < 26; i++) { const z = rnd(ZB, Z1); drip(z, s, rnd(.1, .7), rnd(.02, .07), rnd(.2, .55)); blot(z, s, rnd(.03, .1), '88,42,18', .7, .5); }
  const rust = (z, s, r) => { blot(z, s, r * 1.15, '120,66,34', .5); for (let i = 0; i < 150; i++) { const a = rnd(0, 6.3), d = rnd() ** .75 * r * (1 + .35 * Math.sin(a * 3 + z * 9)); blot(z + Math.cos(a) * d, s + Math.sin(a) * d * .85, rnd(.04, .2) * r * (1.25 - d / r * .6), ['84,40,18', '132,68,30', '46,25,16', '158,92,48', '70,34,18'][i % 5], rnd(.5, .95) * (1.1 - .75 * d / r / 1.35), rnd(.6, 1.2)); } if (s > s1 && s < s3) for (let i = 0; i < 7; i++) drip(z + rnd(-.6, .6) * r, s + r * .3, rnd(.2, .9), rnd(.008, .03), rnd(.25, .55)); };
  for (let i = 0; i < 26; i++) rust(rnd() < .5 ? rnd(ZB, -2.4) : rnd(2.4, Z1), rnd(s1, LEN), rnd(.04, .16)); for (const [s, z, k] of spots) if (k === 'rust') rust(z, s, .13);
  // Weld lines
  const seam = (z0, a, z1, b) => { for (const [lw, col] of [[.075, 'rgba(30,26,24,.22)'], [.03, 'rgba(24,20,18,.35)']]) { g.strokeStyle = col; g.lineWidth = lw * ux; g.beginPath(); g.moveTo(X(z0), Y(a)); g.lineTo(X(z1), Y(b)); g.stroke(); } };
  for (const s of seams) seam(ZB, s, Z1, s); for (const [a, b, o] of butts) for (let z = o - 9.6; z < Z1; z += 2.4) seam(z, a, z, b);
  for (const [s, z, k] of spots) if (k === 'weld') { g.strokeStyle = '#140c08'; g.lineWidth = .012 * ux; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo(X(z - .13 + i * .0186), Y(s + rnd(-.014, .014))); g.stroke(); blot(z, s, .2, '110,54,22', .75, .35); if (s > s1 && s < s3) drip(z, s, .5, .07, .5); }
  // Draught marks, load line mark and frame numbers
  g.fillStyle = '#eceae0'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const txt = (t, z, s, hgt) => { g.save(); g.translate(X(z), Y(s)); g.scale((flip ? -1 : 1) * ux / 100, uy / 100); g.font = `700 ${hgt * 138}px Archivo, Arial, sans-serif`; g.fillText(t, 0, 0); g.restore(); };
  for (const z of [2.75, 7.1]) for (let i = 0; i < 8; i++) { const s = s2 + .2 + i * .3; txt(String(22 - i * 2), z, s, .15); g.fillRect(X(z - .14), Y(s) - .02 * uy, .09 * ux, .02 * uy); }
  g.strokeStyle = '#eceae0'; g.lineWidth = .025 * ux; g.beginPath(); g.ellipse(X(-2.75), Y(wl - .42), .15 * ux, .15 * uy, 0, 0, 7); g.stroke(); g.fillRect(X(-3), Y(wl - .43), .5 * ux, .025 * uy); for (let i = -3; i < 5; i++) txt('FR ' + (24 + i), i * 1.2 + .15, s2 + .02, .055);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set((ZB - Z1) / (za - zb), 1); t.offset.set((ZB - za) / (zb - za), 0); return t;
}
export function ship(quality = 1, flip = false) { // flip letters the starboard side the right way round
  const g = new THREE.Group(), regions = [[ZA, Z0, 2048, 2048], [Z0, Z1, 1536, 1536], [ZB, ZA, 1024, 1024]], ns = 72, uz = z => (z - ZB) / (Z1 - ZB);
  const shell = (rows, col, f = P) => { const p = [], u = [], ix = [], m = col.length; for (const z of rows) for (const s of col) { const v = f(z, s); p.push(v.x, v.y, v.z); u.push(uz(z), 1 - s / LEN); } for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; ix.push(a, a + 1, b, b, a + 1, b + 1); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); return q; };
  const cols = Array.from({ length: ns + 1 }, (_, i) => i / ns * LEN); for (const s of [s1, s2, s3, s4]) cols.push(s); cols.sort((a, b) => a - b);
  const zs = []; for (let i = 0; i <= 26; i++) zs.push(ZB + (ZA - ZB) * i / 26); for (let i = 1; i <= 6; i++) zs.push(ZA + (Z0 - ZA) * i / 6); for (let i = 1; i <= 60; i++) zs.push(Z0 + (Z1 - Z0) * i / 60);
  const hull = shell(zs, cols), per = (cols.length - 1) * 6, rows = [[26, 32], [32, 92], [0, 26]], mats = regions.map(([a, b, w, h]) => new THREE.MeshStandardMaterial({ map: coat(a, b, w * quality, h * quality, flip), roughness: .8, metalness: .05, roughnessMap: tex('worn', 9, 5), bumpMap: tex('worn', 14, 8), bumpScale: .8 }));
  rows.forEach(([a, b], i) => hull.addGroup(a * per, (b - a) * per, i));
  const near = new THREE.Mesh(hull, mats); near.castShadow = near.receiveShadow = true; const far = near.clone(); far.scale.x = -1; far.position.x = 2 * W; g.add(near, far);
  { const n = 14, m = cols.length, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) for (const s of cols) { const v = stern((n - i) / n * Q, s); p.push(v.x, v.y, v.z); u.push(uz(2 * ZB - v.z), 1 - s / LEN); if (i < n && s !== cols[m - 1]) { const a = u.length / 2 - 1, b = a + m; ix.push(a, a + 1, b, b, a + 1, b + 1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); const a = new THREE.Mesh(q, mats[2]); a.castShadow = a.receiveShadow = true; const b = a.clone(); b.scale.x = -1; b.position.x = 2 * W; g.add(a, b); g.solid = [near, far, a, b]; }
  // Weld beads, raised and painted over like the plates around them
  const k = kit(), bead = (fn, n, r, m) => { const q = [], c = []; for (let i = 0; i <= n; i++) { const [z, s] = fn(i / n); c.push([z, s]); q.push(P(z, s)); } const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), n, r, 6), u = t.attributes.uv; for (let i = 0; i < u.count; i++) { const e = c[Math.floor(i / 7)]; u.setXY(i, uz(e[0]), 1 - e[1] / LEN); } k.add(m, t); };
  regions.forEach(([a, b], i) => { for (const s of seams) bead(t => [lerp(a, b, t), s], i ? 30 : 110, .013, mats[i]); for (const [c, d, o] of butts) for (let z = o - 9.6; z < b - .4; z += 2.4) if (z > a) bead(t => [z, lerp(c, d, t)], 26, .011, mats[i]); });
  const dark = look.paint('#39464d'), white = look.paint('#d9dcd8'), steel = look.steel({ color: '#7f868a', roughness: .5 }), glass = look.plastic('#0d1a22', { roughness: .12, metalness: .4 }), rail = look.paint('#e3e1d6'), rusty = look.plate({ color: '#5b4a40' }), lamp = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  // Bulwarks round the bow and the stern: plating in hull paint, stays on the inside and a capping rail on top
  const edge = (z, side) => { const v = P(z, s1 + RS * .55); if (side) v.x = 2 * W - v.x; return v; }, skin = look.paint('#828f96', { side: THREE.DoubleSide }), flip2 = v => new THREE.Vector3(2 * W - v.x, v.y, v.z);
  const wall = (half, lean, H) => { // half: points from the open end to the centreline
    const pts = half.concat(half.slice(0, -1).reverse().map(flip2)), n = pts.length, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1])); const all = len[n - 1], up = pts.map((v, i) => { const e = Math.min(len[i], all - len[i]), t = clamp(e / .9, 0, 1), h = H(Math.min(1, 2 * e / all)) * t * t * (3 - 2 * t); return new THREE.Vector3(v.x + Math.sign(v.x - W) * lean * h, v.y + h, v.z); });
    const p = [], u = [], ix = []; pts.forEach((v, i) => { p.push(v.x, v.y - .03, v.z, up[i].x, up[i].y, up[i].z); u.push(len[i], 0, len[i], .6); if (i < n - 1) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix); q.computeVertexNormals(); k.add(skin, q); k.add(rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(up), n * 2, .035, 8));
    for (let d = .9; d < all - .8; d += .62) { const i = len.findIndex(v => v > d), a = pts[i], b = up[i], h = b.y - a.y; if (Math.abs(a.x - W) < .25) continue; const s = Math.sign(W - a.x); const t = new THREE.BufferGeometry().setFromPoints([a, b, new THREE.Vector3(a.x + s * .24, a.y + .04, a.z)]); t.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2)); t.computeVertexNormals(); k.add(skin, t); }
  };
  { const bow = [], aft = []; for (let i = 0; i <= 44; i++) bow.push(edge(lerp(3.7, Z1 - .01, i / 44), 0)); for (let i = 0; i < 8; i++) aft.push(edge(lerp(-5.4, ZB, i / 8), 0)); for (let i = 0; i <= 14; i++) aft.push(stern(i / 14 * Q, s1 + RS * .55)); wall(bow, .12, t => lerp(.5, .72, t)); wall(aft, .02, () => .46); }
  // Stem bar down the front of the bow
  k.add(skin, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 20 }, (_, i) => { const v = P(Z1, lerp(s1 * .98, s4 + .6, i / 19)); v.x = W; return v; })), 40, .055, 10));
  // Rudder, propeller and shaft
  const bronze = look.brass({ color: '#a5814a' }), red = look.paint('#7f3024'); k.add(red, rbox(.09, 1.18, .62, .03), [W, -1.46, ZB - .52]); k.add(red, cyl(.05, .6, 14), [W, -.75, ZB - .3]); k.add(red, rbox(.16, .14, 2.9, .03), [W, BOT + .08, ZB + .72]); k.add(steel, cyl(.05, 2, 16), [W, -1.45, ZB + 1.1], [Q, 0, 0]); k.add(bronze, new THREE.SphereGeometry(.1, 20, 12).scale(1, 1, 1.5), [W, -1.45, ZB + .08]);
  for (let i = 0; i < 4; i++) { const b = new THREE.SphereGeometry(1, 20, 10).scale(.15, .24, .016).rotateY(.6).translate(0, .29, 0).rotateZ(i * Q + .4); k.add(bronze, b, [W, -1.45, ZB + .1]); }
  for (const side of [0, 1]) {
    const run = r2 => { const z = Array.from({ length: 12 }, (_, i) => lerp(r2[0], r2[1], i / 11)); for (const h of [.28, .55]) k.add(rail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(z.map(q => edge(q, side).add(new THREE.Vector3(side ? -.06 : .06, h, 0)))), 24, .014, 6)); for (const q of z) { const v = edge(q, side); k.add(rail, cyl(.014, .6, 6), [v.x + (side ? -.06 : .06), v.y + .25, v.z]); } }; run([-5.2, -2.5]); if (side) run([-2.5, 3.9]); else run([2.3, 3.9]); }
  // Anchor in its hawse pipe
  const hz = 6.7, hs = s2 + .25, hp = P(hz, hs), hn = P(hz + .05, hs).sub(hp).cross(P(hz, hs + .05).sub(hp)).normalize(); if (hn.x > 0) hn.negate(); const A = kit(), ag = new THREE.Group(); A.add(steel, new THREE.TorusGeometry(.17, .045, 10, 28)); A.add(rusty, cyl(.035, .5, 12), [0, -.16, .08]); A.add(rusty, rbox(.42, .1, .12, .02), [0, -.42, .08]); for (const o of [-1, 1]) A.add(rusty, new THREE.ConeGeometry(.07, .34, 4), [o * .2, -.3, .13], [.25, 0, o * -.12]); A.add(dark, cyl(.14, .02, 24), [0, 0, 0], [Q, 0, 0]); A.into(ag); ag.position.copy(hp).addScaledVector(hn, .03); ag.lookAt(ag.position.clone().add(new THREE.Vector3(hn.x, 0, hn.z))); g.add(ag);
  // Wheelhouse, funnel, mast and deck gear
  const D = TOP, H = (w, h, l, x, y, z, m = white, r = .05) => k.add(m, rbox(w, h, l, r), [W + x, D + y, z]);
  H(2, 1.15, 4.6, 0, .57, -.9); H(2.2, .07, 4.8, 0, 1.17, -.9, dark, .02); H(1.8, 1, 2.2, 0, 1.68, .2); H(2.1, .08, 2.7, 0, 2.22, .25, dark, .03); for (const y of [.03]) H(2.04, .1, 4.64, 0, y, -.9, dark, .02);
  for (const o of [-1, 1]) { for (let i = 0; i < 4; i++) k.add(glass, rbox(.03, .42, .4, .01), [W + o * .9, D + 1.78, -.57 + i * .5]); for (let i = 0; i < 4; i++) { k.add(steel, new THREE.TorusGeometry(.12, .02, 8, 24), [W + o * 1.005, D + .68, -2.7 + i * .8], [0, Q, 0]); k.add(glass, cyl(.115, .02, 24), [W + o * 1.003, D + .68, -2.7 + i * .8], [0, 0, Q]); } k.add(dark, rbox(.03, .85, .42, .01), [W + o * 1.0, D + .5, .75]); k.add(lamp, new THREE.SphereGeometry(.035, 12, 8), [W + o * 1.03, D + 1.02, .3]); }
  for (let i = 0; i < 4; i++) k.add(glass, rbox(.36, .42, .03, .01), [W - .63 + i * .42, D + 1.78, 1.3]); k.add(dark, cyl(.36, .9, 28, .42), [W, D + 1.6, -2.1]); k.add(look.paint('#b9492f'), cyl(.385, .22, 28), [W, D + 1.72, -2.1]);
  k.add(rail, cyl(.04, 1.9, 12), [W, D + 3.1, -.3]); k.add(rail, cyl(.02, 1, 8), [W, D + 3.55, -.3], [0, 0, Q]); k.add(white, rbox(.9, .06, .1, .02), [W, D + 3.2, -.12]); k.add(lamp, new THREE.SphereGeometry(.05, 12, 8), [W, D + 4.05, -.3]);
  H(1.5, .3, 1.5, 0, .15, 3.1, dark, .04); H(1.6, .07, 1.6, 0, .33, 3.1, dark, .03); for (const x of [-.6, .6]) k.add(steel, cyl(.17, .5, 20), [W + x * .5, D + .5, 5.7], [0, 0, Q]); H(1, .3, .5, 0, .25, 5.7, dark, .04);
  for (const [x, z] of [[-1.9, 3.1], [-1.9, -2.9], [1.9, 3.1], [1.9, -2.9]]) for (const o of [-.16, .16]) { k.add(dark, cyl(.07, .3, 18), [W + x, D + .15, z + o]); k.add(dark, cyl(.09, .04, 18), [W + x, D + .3, z + o]); }
  k.into(g); g.P = P; g.mats = mats; return g;
}

// Things bolted or welded to the hull that the robot has to drive around: [s, z, kind]. Between the columns at z = -2.3, 0 and 2.3 the plating is clear.
export const snags = [[2.85, -2.3, 1], [4.6, -2.3, 0], [6.4, -2.3, 2], [8.15, -2.3, 1], [2.68, 0, 2], [5.74, 0, 1], [7.56, 0, 0], [9.29, 0, 2], [2.85, 2.3, 0], [4.6, 2.3, 2], [6.4, 2.3, 1], [8.15, 2.3, 0]];
export function fittings() {
  const g = new THREE.Group(), yel = look.paint('#dba322'), grey = look.paint('#8d989c'), steel = look.steel({ color: '#8b9195', roughness: .45 }), dark = look.plastic('#0c0f11'), zinc = look.steel({ color: '#b9bfc0', roughness: .7 }), rust = look.plate({ color: '#6b4a35' });
  for (const [s, z, kind] of snags) {
    const q = section.at(s), o = new THREE.Group(), k = kit(); o.position.set(q.x, q.y, z); o.rotation.z = q.a;
    if (kind === 0) { k.add(grey, cyl(.17, .03, 36), [0, .005, 0]); k.add(yel, cyl(.095, .27, 32), [0, .14, 0]); k.add(yel, cyl(.15, .035, 36), [0, .27, 0]); k.add(dark, cyl(.072, .004, 28), [0, .29, 0]); for (let i = 0; i < 8; i++) { const a = i * Q / 2; k.add(steel, cyl(.014, .02, 6), [Math.cos(a) * .123, .295, Math.sin(a) * .123]); } k.add(rust, new THREE.TorusGeometry(.1, .012, 8, 30), [0, .024, 0], [Q, 0, 0]); } // overboard discharge
    if (kind === 1) { const p = new THREE.Shape(); p.moveTo(-.17, 0); p.lineTo(-.1, .2); p.absarc(0, .2, .1, 2 * Q, 0, true); p.lineTo(.17, 0); p.closePath(); const h = new THREE.Path(); h.absarc(0, .2, .045, 0, 4 * Q); p.holes.push(h); k.add(grey, rbox(.24, .03, .36, .01), [0, .01, 0]); k.add(yel, new THREE.ExtrudeGeometry(p, { depth: .05, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -.025).rotateY(Q), [0, .015, 0]); for (const e of [-1, 1]) k.add(yel, rbox(.08, .14, .03, .006), [e * .055, .09, 0]); k.add(steel, new THREE.TorusGeometry(.075, .016, 10, 28), [0, .245, 0], [0, 0, .5]); } // lifting lug with a ring
    if (kind === 2) { k.add(grey, rbox(.28, .03, .34, .01), [0, .01, 0]); k.add(yel, rbox(.21, .2, .27, .025), [0, .12, 0]); k.add(zinc, rbox(.16, .02, .22, .006), [0, .225, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(steel, cyl(.012, .014, 6), [a * .062, .238, b * .09]); for (const b of [-1, 1]) k.add(steel, cyl(.022, .1, 14), [0, .1, b * .155], [Q, 0, 0]); } // sensor box
    k.into(o); g.add(o);
  }
  return g;
}
