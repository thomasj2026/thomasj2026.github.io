// Two-column tensile tester holding a printed magnetic wheel, modelled from the lab photos. 1 unit = 100 mm, y up, plate top at y = 0,
// x along the plate and the wheel's axle. head moves with the crosshead; its origin is the axle.
import { THREE } from '../stage.js';
import { look, rbox, tex } from '../looks.js';
import { part, cyl, Q } from './parts.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const shape = p => new THREE.Shape(p.map(q => V2(...q)));
// Closed outline with rounded corners: [x, y, radius].
const round = pts => { const s = new THREE.Shape(), n = pts.length; pts.forEach(([x, y, r = 0], i) => { const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y), k = Math.min(r, la / 2.05, lb / 2.05); const p = [x + (ax - x) / la * k, y + (ay - y) / la * k], q = [x + (bx - x) / lb * k, y + (by - y) / lb * k]; i ? s.lineTo(...p) : s.moveTo(...p); if (k) s.quadraticCurveTo(x, y, ...q); }); s.closePath(); return s; };
const slab = (s, d, bev = .02, seg = 2) => { const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - 2 * bev), bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: 10 }).translate(0, 0, -d / 2 + bev); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .8, u.getY(i) * .8); return g; };
const thread = (r, l, pitch = .03) => { const p = [V2(0, -l / 2)], n = Math.round(l / pitch); for (let i = 0; i < n; i++) { const y = -l / 2 + i * pitch; p.push(V2(r * .9, y), V2(r, y + pitch * .35), V2(r, y + pitch * .6), V2(r * .9, y + pitch * .95)); } p.push(V2(0, l / 2)); return new THREE.LatheGeometry(p, 20); };
const lathe = (p, n = 40) => new THREE.LatheGeometry(p.map(q => V2(...q)), n), hexa = (r, h) => new THREE.CylinderGeometry(r, r, h, 6), at = (g, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Object3D(); o.position.set(...p); o.rotation.set(...r); o.updateMatrix(); return (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(o.matrix); }, merge = a => mergeGeometries(a.map(g => { const c = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k); return c; }));
const tube = (r, ...p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V3(...q))), 40, r, 10);
const sign = (w, h, draw, px = 256) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); draw(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Merge everything that does not move on its own into one mesh per material. keep: child groups that stay separate.
export function bake(root, keep = []) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), walk = o => { if (keep.includes(o)) return; if (o.isMesh) { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); by.has(o.material) ? by.get(o.material).push(g) : by.set(o.material, [g]); } o.children.forEach(walk); };
  root.children.forEach(walk); root.children.filter(o => !keep.includes(o)).forEach(o => root.remove(o)); for (const [m, a] of by) root.add(part(merge(a), m)); return root;
}

// Cast wedge grip, jaws opening downward, top face at y = 0.
function grip(M) {
  const g = new THREE.Group(), D = .78;
  const half = [[.5, -.01, .14], [.78, -.46, .18], [.38, -1.02, .07], [.18, -1.02, .02], [.18, -.9, .02], [.36, -.86, .08], [.4, -.74, .1], [.38, -.62, .07], [.3, -.56, .04], [.4, -.27, .1], [.33, -.17, .1]], body = round([...half, ...half.map(([x, y, r]) => [-x, y, r]).reverse()]);
  g.add(part(slab(body, D, .045, 4), M.cast));
  const jaw = shape([[.045, -.98], [.17, -.98], [.33, -.36], [.27, -.29], [.045, -.29], [.045, -.335], [.2, -.335], [.2, -.395], [.045, -.395]]), jaws = slab(jaw, .56, .008, 1), both = merge([at(jaws), at(jaws.clone().scale(-1, 1, 1))]);
  // A mirrored copy has its faces turned around, so draw both sides.
  g.add(part(both, M.jaw), part(cyl(.13, .035, 28), M.steel, [0, -.365, 0]), part(cyl(.045, .2, 16), M.steel, [0, -.28, 0]), part(rbox(.34, .05, .6, .01), M.dark, [0, -.255, 0]));
  const bolts = [], nuts = [], keeps = [], sock = lathe([[0, -.05], [.075, -.05], [.075, .035], [.068, .045], [.042, .045], [.038, .01], [0, .01]], 24), keep = slab(round([[.13, -.87, .02], [.24, -.83, .02], [.3, -.72, .03], [.24, -.62, .02], [.17, -.62, .02]]), .035, .005, 1);
  for (const z of [1, -1]) for (const s of [1, -1]) { const f = z * .3; bolts.push(at(sock, [s * .3, -.74, f + z * .06], [z * Q, 0, 0])); keeps.push(at(s > 0 ? keep : keep.clone().rotateY(Math.PI), [0, 0, f + z * .005])); for (const [x, y] of [[.2, -.66], [.185, -.82]]) nuts.push(at(hexa(.043, .04), [s * x, y, f + z * .04], [Q, 0, 0]), at(cyl(.022, .02, 12), [s * x, y, f + z * .066], [Q, 0, 0])); }
  g.add(part(merge(bolts), M.dark), part(merge(keeps), M.dark), part(merge(nuts), M.steel));
  const st = part(new THREE.PlaneGeometry(.72, .062), new THREE.MeshStandardMaterial({ map: sign(.72, .062, (x, w, h) => { x.fillStyle = '#c9c3a8'; x.fillRect(0, 0, w, h); x.fillStyle = '#23231f'; x.font = `600 ${h * .62}px Archivo,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Be careful not to pinch your finger', w / 2, h * .54); }, 768), roughness: .5 }), [0, -.105, D / 2 + .002]); g.add(st);
  // collar and threaded adapter above
  g.add(part(lathe([[0, 0], [.235, 0], [.245, .012], [.245, .13], [.235, .142], [.2, .142]]), M.bright, [0, 0, 0]), part(thread(.17, .32, .032), M.steel, [0, .29, 0]));
  return g;
}
const threadCap = M => part(lathe([[.16, 0], [.29, 0], [.3, .012], [.3, .2], [.27, .22], [.27, .27], [.3, .29], [.3, .36], [0, .36]], 48), M.steel, [0, .4, 0]);

export function tester() {
  const g = new THREE.Group(), head = new THREE.Group(); g.add(head); g.head = head;
  const M = { cast: look.cast({ color: '#b5aa9b', roughness: .4, bumpScale: .25, side: THREE.DoubleSide }), jaw: look.steel({ color: '#a9a69e', roughness: .34, side: THREE.DoubleSide }), steel: look.steel(), bright: look.steel({ color: '#c4c5c2', roughness: .22 }), dark: look.anodized(), zinc: look.steel({ color: '#c8ccce', roughness: .28 }), white: look.printed('#cfd3d1', { roughness: .42, clearcoat: .25, bumpScale: .8 }), brass: look.brass(), plate: look.plate({ color: '#6d5a4c', roughness: .42, bumpScale: .5 }), rust: look.plate({ color: '#7d5b40', roughness: .6 }), clamp: look.cast({ color: '#b9bdbd', roughness: .38 }), body: look.paint('#979d9d'), trim: look.paint('#6f6b5c'), shade: look.paint('#3a4148'), yellow: look.plastic('#e9b400', { roughness: .35 }), blue: look.plastic('#1f56b8') };

  // Moving side: fork, grip, load cell, crosshead
  const LEG = .3, fork = round([[-LEG - .06, -.17, .05], [-LEG + .06, -.17, .02], [-LEG + .06, .79, .06], [LEG - .06, .79, .06], [LEG - .06, -.17, .02], [LEG + .06, -.17, .05], [LEG + .06, .93, .05], [.16, .97, .1], [.15, 1.2, .02], [-.15, 1.2, .02], [-.16, .97, .1], [-LEG - .06, .93, .05]]);
  const f = slab(fork, .34, .018, 2); head.add(part(f, M.white), part(rbox(.09, .75, .3, .01), M.white, [0, 1.5, 0]));
  head.add(part(cyl(.04, 1.02, 28), M.bright, [.03, 0, 0], [0, 0, Q]), part(lathe([[.04, -.075], [.062, -.075], [.062, -.012], [.085, -.012], [.085, .012], [.075, .018], [.04, .018]], 32), M.brass, [LEG + .072, 0, 0], [0, 0, -Q]), part(lathe([[.04, -.075], [.062, -.075], [.062, -.012], [.085, -.012], [.085, .012], [.075, .018], [.04, .018]], 32), M.brass, [-LEG - .072, 0, 0], [0, 0, Q]));
  head.add(part(thread(.032, .62, .016), M.zinc, [.07, 1.09, 0], [0, 0, Q]), part(merge([at(cyl(.085, .014, 28), [.158, 1.09, 0], [0, 0, Q]), at(hexa(.062, .055), [.195, 1.09, 0], [0, 0, Q]), at(cyl(.085, .014, 28), [-.158, 1.09, 0], [0, 0, Q]), at(hexa(.062, .045), [-.19, 1.09, 0], [0, 0, Q])]), M.zinc));
  const up = grip(M), GY = 2.26; up.position.y = GY; up.add(threadCap(M)); head.add(up);
  const CY = GY + .76; head.add(part(lathe([[0, 0], [.42, 0], [.44, .02], [.44, .34], [.42, .36], [.3, .36], [.3, .42], [.5, .42], [.5, .5], [0, .5]], 56), M.steel, [0, CY, 0]));
  const holes = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; holes.push(at(cyl(.05, .02, 16), [Math.cos(a) * .435, CY + .18, Math.sin(a) * .435], [0, -a, Q])); } head.add(part(merge(holes), M.dark));
  const skirt = slab(round([[-1.25, .9, .05], [-.62, 0, .05], [.62, 0, .05], [1.25, .9, .05]]), 1.7, .02); head.add(part(skirt, M.dark, [0, CY + .5, 0]));
  const beam = part(rbox(6.3, 1.5, 2.5, .12, 4), M.body, [0, CY + 2.1, .1]); head.add(beam, part(rbox(6.32, .1, 2.52, .03), M.dark, [0, CY + 1.42, .1]));
  const name = sign(1.5, .3, (x, w, h) => { x.fillStyle = '#b4b9b8'; x.fillRect(0, 0, w, h); x.fillStyle = '#22303a'; x.font = `650 ${h * .66}px Archivo,sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText('AGX-V2', w / 2, h * .54); }, 512);
  head.add(part(new THREE.PlaneGeometry(1.5, .3), new THREE.MeshStandardMaterial({ map: name, roughness: .4 }), [0, CY + 2.15, 1.352]));
  const hoses = (y, s) => { const a = new THREE.Group(); for (const z of [-.13, .02]) { a.add(part(tube(.034, [.72, y, z - .1], [1.15, y + .04 * s, z - .2], [2, y + .3 * s, z - .55], [2.9, y + .2 * s, z - 1.2], [3.7, y - .5, z - 1.9], [4, y - 3.2, z - 2.2], [4.1, y - 7, z - 2.4]), M.yellow), part(cyl(.05, .11, 14), M.blue, [.78, y, z - .11], [0, .24, Q]), part(cyl(.036, .12, 14), M.zinc, [.68, y, z - .1], [0, .24, Q])); } return a; };
  head.add(hoses(GY - .5, 1));

  // Fixed side: plates, welded web, clamps, lower grip, base, columns
  const T = .075, pl = rbox(2.9, T, 1.02, .008); g.add(part(pl, M.plate, [0, -T / 2, 0]), part(pl, M.rust, [.02, -T * 1.5 - .002, .012]));
  g.add(part(rbox(.08, .92, .5, .008), M.rust, [0, -T * 2 - .46, 0])); const bead = []; for (let i = 0; i < 16; i++) for (const s of [-1, 1]) bead.push(at(new THREE.SphereGeometry(.03, 8, 6), [s * .046, -T * 2 - .012, -.23 + i * .031])); g.add(part(merge(bead), M.steel));
  const low = grip(M), LY = -T * 2 - 1.22; low.position.y = LY; low.rotation.z = Math.PI; low.add(threadCap(M)); g.add(low, hoses(LY + .5, -1));
  const cs = round([[1.12, .035, .03], [1.14, .12, .05], [1.42, .2, .08], [1.74, .12, .14], [1.78, -.9, .1], [1.14, -.93, .03], [1.14, -.76, .03], [1.58, -.74, .08], [1.6, -.06, .06], [1.42, .02, .05], [1.24, .008, .02]]), cc = slab(cs, .15, .03, 3), rib = slab(round([[1.62, .02, .02], [1.7, .02, .02], [1.72, -.8, .02], [1.62, -.8, .02]]), .24, .02);
  for (const [s, z] of [[1, .12], [-1, .05]]) { const c = new THREE.Group(); c.add(part(cc, M.clamp), part(rib, M.clamp), part(cyl(.1, .24, 20), M.clamp, [1.2, -.845, 0]), part(cyl(.095, .03, 20), M.clamp, [1.2, .017, 0]), part(thread(.052, 1.02, .026), M.steel, [1.2, -.7, 0]), part(cyl(.085, .05, 20), M.zinc, [1.2, -T * 2 - .03, 0]), part(cyl(.06, .16, 16), M.steel, [1.2, -1.26, 0]), part(cyl(.02, .62, 12), M.steel, [1.2, -1.28, 0], [Q, 0, .4]), part(merge([-1, 1].map(k => at(new THREE.SphereGeometry(.032, 12, 8), [1.2, -1.28, k * .31]))), M.steel)); if (s < 0) c.rotation.y = Math.PI; c.position.z = z; g.add(c); }
  const BY = LY - .76; g.add(part(lathe([[0, 0], [.62, 0], [.62, .06], [.42, .1], [.42, .26], [0, .26]], 48), M.steel, [0, BY - .25, 0]), part(rbox(2.4, .22, 1.9, .03), M.dark, [0, BY - .36, 0]), part(rbox(9.6, 1.7, 6.2, .14, 4), M.body, [0, BY - 1.32, -.4]), part(rbox(9.62, .09, 6.22, .03), M.dark, [0, BY - 1.9, -.4]));
  g.sides = [-1, 1].map(s => { const c = new THREE.Group(), H = 11, y0 = BY - .47, pleat = [[.0, 0]], n = 78; for (let i = 0; i < n; i++) pleat.push([.3, (i + .32) * H / n], [.3, (i + .5) * H / n], [.2, (i + .82) * H / n]); pleat.push([0, H]); const bel = new THREE.ExtrudeGeometry(shape(pleat), { depth: 1.04, bevelEnabled: false }).rotateY(-Q).translate(.52, 0, 0); c.add(part(bel, look.rubber('#121416', { roughness: .55 }), [0, y0, .42]), part(rbox(1.3, H, 1.05, .08), M.shade, [0, y0 + H / 2, -.2]), part(rbox(.1, H, .36, .03), M.trim, [-.6, y0 + H / 2, .5]), part(rbox(.1, H, .36, .03), M.trim, [.6, y0 + H / 2, .5])); c.position.x = s * 3.85; g.add(c); return c; });
  g.add(part(rbox(9.4, .9, 2.1, .12, 4), M.body, [0, BY + 10.8, -.1]));
  // Control panel on the right of the base
  const panel = new THREE.Group(), scr = sign(1.1, .72, (x, w, h) => { x.fillStyle = '#0c1c28'; x.fillRect(0, 0, w, h); x.strokeStyle = '#33566a'; x.lineWidth = 2; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(30, h * i / 6); x.lineTo(w - 20, h * i / 6); x.stroke(); } x.strokeStyle = '#ffb81c'; x.lineWidth = 5; x.beginPath(); x.moveTo(34, h * .82); x.lineTo(w * .62, h * .25); x.lineTo(w * .63, h * .7); x.lineTo(w * .92, h * .79); x.stroke(); });
  panel.add(part(rbox(1.3, .92, .12, .05), M.dark), part(new THREE.PlaneGeometry(1.1, .72), new THREE.MeshStandardMaterial({ map: scr, emissive: '#fff', emissiveMap: scr, emissiveIntensity: .7, roughness: .2 }), [0, 0, .062]), part(cyl(.05, 1.2, 14), M.dark, [0, -.7, -.12])); panel.position.set(3.9, BY + .75, 1.9); panel.rotation.set(-.2, -.12, 0); g.add(panel);
  g.sides.forEach(c => bake(c)); bake(head); bake(g, [head, ...g.sides]); g.floor = BY - 2.16; return g;
}

// The wheel: rim, spokes and magnet pockets share one buffer that follows the solved rim shape. b, R in units; ground at angle 0.
export function printedWheel() {
  const SEG = 144, SP = 12, MAXN = 16, w2 = .2, PROF = [[1, -1, 1, 0], [1, 1, 0, 1], [-1, 1, -1, 0], [-1, -1, 0, -1]]; // quad faces around a rectangular section: normal axis, width axis
  const POCK = 6, ARC = 40, quads = SEG + MAXN * SP + ARC + POCK * 2, V = (SEG + 1 + MAXN * (SP + 1) + ARC + 1 + POCK * 3) * 8, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), uv = new Float32Array(V * 2), col = new Float32Array(V * 3), idx = []; let q = 0;
  const strips = [SEG, ...Array(MAXN).fill(SP), ARC, ...Array(POCK).fill(2)], first = []; for (const n of strips) { first.push(q); for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const a = q + i * 8 + f * 2, b = a + 8; idx.push(a, a + 1, b, b, a + 1, b + 1); } q += (n + 1) * 8; }
  const geo = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) geo.setAttribute(k, new THREE.BufferAttribute(a, n)); geo.setIndex(idx);
  const tpu = look.printed('#ffffff', { roughness: .36, vertexColors: true, clearcoat: .35, clearcoatRoughness: .4, bumpMap: tex('layers', .5, .5), bumpScale: .6 }), mesh = part(geo, tpu); mesh.castShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh, part(lathe([[.045, -.2], [.143, -.2], [.15, -.193], [.15, .193], [.143, .2], [.045, .2]], 48).rotateZ(Q), look.printed('#17191b', { roughness: .4, clearcoat: .3 })));
  const nickel = look.steel({ color: '#ddd3bd', roughness: .3, metalness: .75 }), mark = sign(1, 1, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = '#15120f'; x.lineWidth = w * .07; x.lineCap = 'round'; x.beginPath(); x.moveTo(w * .22, w * .55); x.lineTo(w * .76, w * .5); x.moveTo(w * .55, w * .28); x.lineTo(w * .78, w * .5); x.lineTo(w * .58, w * .72); x.stroke(); }, 96);
  g.mags = [0, -1, 1, -2, 2].map((k, i) => { const o = new THREE.Group(); o.add(part(rbox(.408, .1, .1, .008), nickel)); for (const s of [1, -1]) o.add(part(new THREE.PlaneGeometry(.075, .075), new THREE.MeshStandardMaterial({ map: mark, transparent: true, roughness: .6 }), [s * .2052, 0, 0], [0, s * Q, (k + 4) * Q])); g.add(o); o.k = k; return o; });
  // Rectangular section swept along points (y, z) with in-plane normal; half thickness h.
  const put = (strip, i, y, z, ny, nz, h, len, hot) => { const o = first[strip] + i * 8; for (let f = 0; f < 4; f++) { const [a1, b1, na, nb] = PROF[f], [a2, b2] = PROF[(f + 1) % 4]; [[a1, b1], [a2, b2]].forEach(([a, b], e) => { const v = o + f * 2 + e, j = v * 3; pos[j] = b * w2; pos[j + 1] = y + ny * h * a; pos[j + 2] = z + nz * h * a; nor[j] = nb; nor[j + 1] = ny * na; nor[j + 2] = nz * na; if (f % 2) { uv[v * 2] = len; uv[v * 2 + 1] = a * h * 2; } else { uv[v * 2] = len; uv[v * 2 + 1] = b * .8; } col[j] = .0085 + .42 * hot; col[j + 1] = .0095 + .11 * hot; col[j + 2] = .011 + .008 * hot; }); } };
  // r(th) = drawn rim radius, strain(th) = 0..1 tint, N spokes of width bs and rim t, all in units
  g.shape = (r, strain, N, bs, t, five) => {
    const P = (th, d = 0) => { const a = r(th) + d; return [-Math.cos(th) * a, Math.sin(th) * a]; };
    const rib = (s, n, a0, a1, d, h) => { for (let i = 0; i <= n; i++) { const th = a0 + (a1 - a0) * i / n, [y, z] = P(th, d), e = .012, [y1, z1] = P(th - e, d), [y2, z2] = P(th + e, d), l = Math.hypot(y2 - y1, z2 - z1); put(s, i, y, z, -(z2 - z1) / l, (y2 - y1) / l, h, th * .6 * 2, strain(th) * .25); } };
    rib(0, SEG, -Math.PI, Math.PI, 0, t / 2);
    for (let k = 0; k < MAXN; k++) { if (k >= N) { for (let i = 0; i <= SP; i++) put(1 + k, i, 0, 0, 1, 0, 0, 0, 0); continue; }
      let th = (k + .5) / N * TAU; if (th > Math.PI) th -= TAU; const R1 = r(th) - t * .3, R0 = .13, d = .6 - r(th), bow = d > 0 ? .3 * Math.sqrt(.45 * d) * Math.sign(th || 1) : 0, s = Math.sin(th), co = Math.cos(th), hot = strain(th);
      for (let i = 0; i <= SP; i++) { const u = i / SP, a = R0 + (R1 - R0) * u, off = bow * Math.sin(Math.PI * u), root = 1 + .5 * Math.exp(-u * 14) + .35 * Math.exp(-(1 - u) * 16); put(1 + k, i, -co * a + s * off, s * a + co * off, -s, -co, bs / 2 * root, a * 2, hot); } }
    const top = -t / 2 - .115, half = (five ? 2.5 : 1.5) * .206 + .012; rib(MAXN + 1, ARC, -half, half, top, .008);
    for (let k = 0; k < POCK; k++) { const n = five ? 5 : 3, th = k <= n ? (k - n / 2) * .206 : 0, s = Math.sin(th), co = Math.cos(th); for (let i = 0; i <= 2; i++) { const a = r(th) - t / 2 + .01 + (top + t / 2 - .01) * i / 2; put(MAXN + 2 + k, i, -co * a, s * a, -s, -co, k <= n ? .008 : 0, a, 0); } }
    for (const o of g.mags) { const th = o.k * .206, on = five || Math.abs(o.k) < 2; o.visible = on; const [y, z] = P(th, -t / 2 - .057), [y1, z1] = P(th - .05, 0), [y2, z2] = P(th + .05, 0); o.position.set(0, y, z); o.rotation.x = -Math.atan2(y2 - y1, z2 - z1); }
    for (const k of ['position', 'normal', 'uv', 'color']) geo.attributes[k].needsUpdate = true;
  };
  return g;
}

// Dark cloth hung behind the machine.
export function drape(y) {
  const g = new THREE.Group(), n = 260, geo = new THREE.PlaneGeometry(1, 16, n, 1), p = geo.attributes.position, u = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const a = u.getX(i) * 5.2 - .9 + Math.PI * .5, r = 10 + .16 * Math.sin(a * 46) + .1 * Math.sin(a * 19 + 1); p.setXYZ(i, Math.cos(a) * r, p.getY(i) + 8 + y, Math.sin(a) * r); } geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#191d21', roughness: .95, side: THREE.DoubleSide }))); const f = part(new THREE.CircleGeometry(14, 48), look.plastic('#101417', { roughness: .8 }), [0, y, 0], [-Q, 0, 0]); g.add(f); g.traverse(o => { o.castShadow = false; }); return g;
}
