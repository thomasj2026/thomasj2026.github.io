import { THREE, C } from '../stage.js';
import { look, rbox } from '../looks.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
const Q = Math.PI / 2, R = .36; // motors sit at (±R, ±R)
// Collects parts by material and merges them, so a whole airframe is a handful of draw calls.
export function bag() {
  const by = new Map(), o = new THREE.Object3D();
  return { add(geo, m, p = [0, 0, 0], r = [0, 0, 0]) { o.position.set(...p); o.rotation.set(...r); o.updateMatrix(); const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(o.matrix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); by.has(m) ? by.get(m).push(g) : by.set(m, [g]); },
    into(g) { for (const [m, l] of by) { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = q.receiveShadow = true; g.add(q); } return g; } };
}
// One see-through copy of a loaded quad, in a single draw call.
export function ghost(q, m) {
  const l = []; q.updateMatrixWorld(true); const inv = q.matrixWorld.clone().invert(); q.traverse(o => { if (o.isMesh && o.visible) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); l.push(g.applyMatrix4(inv.clone().multiply(o.matrixWorld))); } }); return new THREE.Mesh(mergeGeometries(l), m);
}
// A spinning propeller seen by eye or camera: a faint disc with two smeared blades in it.
let blurTex; function blur() {
  if (blurTex) return blurTex; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, v = (j + .5) / n * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), k = (j * n + i) * 4; if (r > 1) continue; const lobe = Math.pow(Math.abs(Math.cos(a)), 5), body = Math.min(1, Math.max(0, (r - .1) * 8)) * Math.min(1, (1 - r) * 22), rim = Math.exp(-(((r - .94) / .035) ** 2)); d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; d.data[k + 3] = 255 * body * (.17 + .34 * lobe * (1.1 - .5 * r) + .16 * rim); }
  x.putImageData(d, 0, 0); return blurTex = new THREE.CanvasTexture(c);
}
const disc = (r, color) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Q), new THREE.MeshBasicMaterial({ color, map: blur(), transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; return m; };
function rotor(g, x, z, y, blade, r, tint) { const q = new THREE.Group(), d = disc(r, tint); q.position.set(x, y, z); d.visible = false; q.add(blade, d); q.dir = Math.sign(x * z); q.blade = blade; q.disc = d; g.add(q); g.rotors.push(q); return q; }

// Default: the carbon-fibre quadrotor in Thomas's photo, with its Raspberry Pi and motion-capture markers. frame 'carbon': a generic one. accent is a small marking.
export function quad(accent = C.sun, { frame = 'photo' } = {}) {
  const g = new THREE.Group(); g.rotors = []; let on = false;
  g.spin = d => { if (!on && d) { on = true; g.rotors.forEach(r => { r.blade.visible = false; r.disc.visible = true; }); } g.rotors.forEach(r => { r.rotation.y += r.dir * d * 17; }); };
  (frame === 'carbon' ? carbon : photo)(g, accent); g.ready = Promise.resolve(g); return g;
}
let weave; function twill() { // 2x2 twill, drawn as light and dark tows
  if (weave) return weave; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const w = (i + j) % 4 < 2, l = w ? x.createLinearGradient(i * 8, 0, i * 8 + 8, 0) : x.createLinearGradient(0, j * 8, 0, j * 8 + 8); l.addColorStop(0, w ? '#2b2f33' : '#0c0e10'); l.addColorStop(.5, w ? '#43494e' : '#1a1d20'); l.addColorStop(1, w ? '#2b2f33' : '#0c0e10'); x.fillStyle = l; x.fillRect(i * 8, j * 8, 8, 8); }
  weave = new THREE.CanvasTexture(c); weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(9, 9); weave.colorSpace = THREE.SRGBColorSpace; weave.anisotropy = 8; return weave;
}
const plate = (shape, h, holes = []) => { holes.forEach(([x, y, r]) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, 7); shape.holes.push(p); }); return new THREE.ExtrudeGeometry(shape, { depth: h - .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 1, curveSegments: 14 }).rotateX(-Q); };
const round = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
function propBlade(r) { // two twisted, tapered blades and a hub
  const N = 14, P = [], I = []; for (const s of [1, -1]) for (let i = 0; i <= N; i++) { const t = i / N, x = (.1 + .9 * t) * r, w = r * (.1 + .16 * Math.sin(Math.min(1, t * 1.25 + .12) * Math.PI) ** .8) * (t > .93 ? 1 - (t - .93) * 8 : 1), a = .62 - .45 * t; for (const e of [-.42, 0, .58]) P.push(s * x, s * 0 + -e * w * Math.sin(a) + (e ? 0 : .006), s * e * w * Math.cos(a)); }
  for (let b = 0; b < 2; b++) for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const a = (b * (N + 1) + i) * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function carbon(g, accent) {
  const b = bag(), cfm = new THREE.MeshPhysicalMaterial({ map: twill(), roughness: .38, clearcoat: .7, clearcoatRoughness: .25 }), alu = look.anodized({ color: '#30363b', roughness: .32 }), steel = look.steel(), bell = look.anodized({ color: '#1d2023', roughness: .26, metalness: .8 }), copper = look.brass({ color: '#b5653a', roughness: .4 }), black = look.plastic('#17191c'), tpu = look.printed('#23282c', { roughness: .7 }), board = look.pcb({ color: '#12211c' }), wrap = look.plastic('#2d3338', { roughness: .34, clearcoat: .5 }), pale = look.plastic('#a9b1b4'), xt = look.plastic('#d8a62a'), rub = look.rubber(), red = look.rubber('#9d2a20'), mark = new THREE.MeshStandardMaterial({ color: accent, roughness: .6, emissive: accent, emissiveIntensity: .16 }), V = a => new THREE.Vector3(...a), wire = (p, r = .006) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(V)), 14, r, 6);
  const holes = []; for (const x of [-.17, 0, .17]) for (const y of [-.055, .055]) holes.push([x, y, .008]);
  b.add(plate(round(.44, .19, .05), .02, holes), cfm, [0, 0, 0]); const top = round(.46, .15, .04); for (const x of [-.09, .09]) { const h = new THREE.Path(), s = round(.11, .035, .017); h.setFromPoints(s.getPoints(6).map(p => p.set(p.x + x, p.y))); top.holes.push(h); } b.add(plate(top, .016, holes), cfm, [0, .142, 0]);
  for (const [x, y] of holes) { b.add(new THREE.CylinderGeometry(.011, .011, .124, 6), alu, [x, .08, -y]); b.add(new THREE.CylinderGeometry(.013, .013, .012, 12), steel, [x, .163, -y]); }
  for (const x of [1, -1]) for (const z of [1, -1]) {
    const a = Math.atan2(-z, x), L = R * Math.SQRT2, s = new THREE.Shape(); s.moveTo(.06, -.04); s.lineTo(L - .1, -.026); s.quadraticCurveTo(L - .06, -.028, L - .045, -.042); s.absarc(L, 0, .06, -2.3, 2.3); s.quadraticCurveTo(L - .06, .028, L - .1, .026); s.lineTo(.06, .04); const X = x * R, Z = z * R, at = (d, y, o = 0) => [Math.cos(a) * d + Math.sin(a) * o, y, -Math.sin(a) * d + Math.cos(a) * o];
    b.add(plate(s, .026, [[L, 0, .014], [L + .036, 0, .006], [L - .036, 0, .006]]), cfm, [0, -.022, 0], [0, a, 0]);
    // Motor: stator with copper windings under a slotted bell.
    b.add(new THREE.CylinderGeometry(.05, .054, .012, 28), alu, [X, .012, Z]); b.add(new THREE.CylinderGeometry(.04, .04, .03, 20), copper, [X, .032, Z]); for (let i = 0; i < 9; i++) { const q = i / 9 * 2 * Math.PI; b.add(rbox(.02, .032, .013, .003), copper, [X + .042 * Math.cos(q), .033, Z + .042 * Math.sin(q)], [0, -q, 0]); }
    b.add(new THREE.LatheGeometry([[.056, .03], [.059, .032], [.059, .066], [.055, .072], [.055, .03]].map(p => new THREE.Vector2(...p)), 32), bell, [X, 0, Z]); for (let i = 0; i < 6; i++) b.add(rbox(.05, .009, .014, .003), bell, [X + .03 * Math.cos(i * Math.PI / 3), .072, Z + .03 * Math.sin(i * Math.PI / 3)], [0, -i * Math.PI / 3, 0]); b.add(new THREE.CylinderGeometry(.017, .02, .02, 18), bell, [X, .078, Z]);
    b.add(new THREE.CylinderGeometry(.0085, .0085, .06, 12), steel, [X, .105, Z]); b.add(new THREE.CylinderGeometry(.016, .018, .018, 6), mark, [X, .124, Z]);
    for (const o of [-.012, 0, .012]) b.add(wire([at(.1, .035, o * 1.4), at(.17, .012, o), at(L - .1, .009, o), at(L - .052, .018, o)]), rub); b.add(rbox(.02, .012, .064, .003), black, at(L * .6, .002), [0, a, 0]);
    // Printed landing leg.
    b.add(new THREE.CylinderGeometry(.021, .012, .15, 14), tpu, [X, -.094, Z]); b.add(new THREE.SphereGeometry(.017, 14, 8), rub, [X, -.17, Z]);
    rotor(g, X, Z, .108, (() => { const m = new THREE.Mesh(propBlade(.27), look.plastic('#30373d', { roughness: .3, side: THREE.DoubleSide })); m.castShadow = true; return m; })(), .27, '#cdd6dd');
  }
  // Flight controller stack between the plates.
  b.add(rbox(.15, .009, .15, .003), board, [0, .04, 0]); b.add(rbox(.15, .009, .15, .003), board, [0, .085, 0]); for (const [x, z, w, d, h] of [[.02, .015, .05, .05, .01], [-.045, -.03, .03, .035, .009], [.05, -.045, .02, .028, .008], [-.04, .045, .035, .018, .012], [.055, .05, .016, .016, .01]]) { b.add(rbox(w, h, d, .002), black, [x, .094, z]); b.add(rbox(w, h, d, .002), black, [z, .049, x]); } for (const x of [-.063, .063]) for (const z of [-.063, .063]) b.add(new THREE.CylinderGeometry(.01, .01, .1, 10), rub, [x, .06, z]);
  // Battery on top with a strap, leads and connector.
  b.add(rbox(.34, .1, .15, .014, 3), wrap, [-.005, .212, 0]); b.add(rbox(.2, .102, .152, .012, 3), pale, [.03, .212, 0]); b.add(rbox(.14, .104, .154, .012, 3), wrap, [.03, .212, 0]); b.add(rbox(.05, .112, .164, .012, 3), mark, [-.075, .21, 0]); b.add(rbox(.026, .02, .04, .004), alu, [-.075, .268, .03]);
  for (const [z, m] of [[.022, red], [-.022, rub]]) b.add(wire([[-.17, .23, z], [-.225, .235, z], [-.26, .19, z * .7], [-.262, .13, z * .5]], .0095), m); b.add(rbox(.04, .055, .045, .006), xt, [-.262, .105, 0]); for (const [z, m] of [[.012, red], [-.012, rub]]) b.add(wire([[-.262, .08, z], [-.25, .055, z], [-.18, .05, z], [-.075, .05, z * 2]], .0085), m);
  // Nose: printed camera mount, lens; tail: two antennas in tubes.
  b.add(rbox(.05, .085, .1, .012), tpu, [.225, .08, 0]); b.add(new THREE.CylinderGeometry(.026, .03, .035, 24), black, [.262, .085, 0], [0, 0, -Q]); b.add(new THREE.CylinderGeometry(.017, .017, .003, 20), look.glass('#28303c', { opacity: .95 }), [.281, .085, 0], [0, 0, -Q]); b.add(rbox(.012, .012, .1, .003), mark, [.246, .13, 0]);
  for (const s of [1, -1]) { b.add(new THREE.CylinderGeometry(.005, .005, .26, 8), rub, [-.29, .2, s * .11], [s * .55, 0, .5]); b.add(new THREE.CylinderGeometry(.0085, .0085, .04, 8), tpu, [-.232, .11, s * .05], [s * .55, 0, .5]); }
  const body = b.into(new THREE.Group()); g.add(body); g.body = body;
}
let speck; const beads = () => { if (speck) return speck; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#b9bec1'; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 2600; i++) { const v = 150 + Math.random() * 100 | 0; x.fillStyle = `rgba(${v},${v + 3},${v + 5},.55)`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6); } speck = new THREE.CanvasTexture(c); speck.colorSpace = THREE.SRGBColorSpace; return speck; };
function photo(g, accent) { // nose at +x. 1 unit is the photo's motor spacing divided by .72.
  const b = bag(), V = a => new THREE.Vector3(...a), cfm = new THREE.MeshPhysicalMaterial({ color: '#8d9196', map: twill(), roughness: .4, clearcoat: .6, clearcoatRoughness: .3 }), bell = look.anodized({ color: '#121416', roughness: .24, metalness: .75 }), black = look.plastic('#121416', { roughness: .45 }), steel = look.steel({ color: '#b9bec2' }), copper = look.brass({ color: '#a8623c', roughness: .4 }), pcb = look.pcb({ color: '#1c7a4a' }), silver = look.steel({ color: '#c9cdd0', roughness: .35 }), red = look.rubber('#c02a20', { roughness: .5 }), blk = look.rubber('#16181a', { roughness: .5 }), wht = look.rubber('#e8e6e0', { roughness: .5 }), cap = look.plastic('#33251f', { roughness: .2, clearcoat: 1 }), wrap = look.glass('#d8dde0', { opacity: .28 }), xt = look.plastic('#e8a81c'), ivory = look.plastic('#ecebe4'), felt = look.rubber('#1b1c1f'), ball = new THREE.MeshStandardMaterial({ map: beads(), roughness: .75, metalness: .15 }), mark = new THREE.MeshStandardMaterial({ color: accent, roughness: .55, emissive: accent, emissiveIntensity: .3 });
  const tube = (p, r, n = 18) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(V)), n, r, 6), Y1 = .098, HX = .215, HZ = .088;
  // Top plate: rounded front bay, small rear bay, two nose slots, side slots and the ring of wedge cut-outs.
  const s = new THREE.Shape(); s.moveTo(-HX + .012, -HZ); s.lineTo(HX - .012, -HZ); s.lineTo(HX, -HZ + .012); s.lineTo(HX, -.055); s.absarc(HX + .004, 0, .05, -Q - .1, -3 * Q + .1, true); s.lineTo(HX, HZ - .012); s.lineTo(HX - .012, HZ); s.lineTo(-HX + .012, HZ); s.lineTo(-HX, HZ - .012); s.lineTo(-HX, .024); s.lineTo(-HX + .03, .02); s.lineTo(-HX + .03, -.02); s.lineTo(-HX, -.024); s.lineTo(-HX, -HZ + .012); s.lineTo(-HX + .012, -HZ);
  const cut = pts => { const h = new THREE.Path(); h.setFromPoints(pts.map(p => new THREE.Vector2(...p))); s.holes.push(h); }, slot = (x, y, l, w) => cut([[x - l, y - w], [x - l, y + w], [x + l, y + w], [x + l, y - w]]);
  for (const y of [-.018, .018]) slot(HX - .07, y, .011, .0035); for (const y of [-1, 1]) { slot(.075, y * .066, .034, .0048); slot(-.075, y * .066, .046, .0048); }
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, P = (r, d) => [-.01 + Math.cos(a + d) * r * 1.12, Math.sin(a + d) * r]; cut([P(.022, 0), P(.056, .3), P(.06, 0), P(.056, -.3)]); }
  b.add(plate(s, .012), cfm, [0, Y1, 0]); b.add(plate(round(.4, .17, .03), .014), cfm, [0, -.012, 0]);
  for (const x of [-.19, .185]) for (const z of [-.07, .07]) { b.add(new THREE.CylinderGeometry(.0085, .0085, .1, 6), black, [x, .05, z]); b.add(new THREE.CylinderGeometry(.009, .009, .007, 12), steel, [x, Y1 + .014, z]); }
  // Raspberry Pi under the plate: it shows through the cut-outs and along one edge.
  b.add(rbox(.3, .006, .185, .003), pcb, [-.02, .07, .012]); for (const [x, z, w, h, d, m] of [[.03, .0, .05, .012, .05, silver], [-.05, .02, .045, .01, .045, black], [.09, .04, .035, .01, .03, black], [-.15, .07, .055, .024, .05, silver], [-.15, .01, .055, .024, .045, silver], [.02, .092, .03, .014, .02, silver], [.08, .092, .024, .01, .018, silver], [-.02, -.06, .15, .014, .014, black]]) b.add(rbox(w, h, d, .002), m, [x, .073 + h / 2, z]); for (let i = 0; i < 20; i++) b.add(new THREE.BoxGeometry(.0025, .012, .0025), xt, [-.085 + i * .0068, .09, -.06]);
  b.add(rbox(.13, .008, .13, .003), black, [0, .03, 0]); b.add(rbox(.05, .012, .05, .002), black, [.02, .04, .01]);
  // Four markers at the corners of the plate; the front left one stands taller.
  for (const [x, z, h] of [[HX - .012, -HZ + .01, .085], [HX - .004, HZ - .012, .034], [-HX + .014, -HZ + .006, .034], [-HX + .01, HZ - .008, .034]]) { b.add(new THREE.CylinderGeometry(.0075, .0075, h, 6), silver, [x, Y1 + .01 + h / 2, z]); b.add(new THREE.SphereGeometry(.033, 20, 14), ball, [x, Y1 + .01 + h + .022, z]); }
  for (const x of [1, -1]) for (const z of [1, -1]) {
    const a = Math.atan2(-z, x), L = R * Math.SQRT2, X = x * R, Z = z * R, at = (d, y, o = 0) => [Math.cos(a) * d + Math.sin(a) * o, y, -Math.sin(a) * d + Math.cos(a) * o], arm = new THREE.Shape(); arm.moveTo(.1, -.034); arm.lineTo(L - .13, -.021); arm.quadraticCurveTo(L - .075, -.024, L - .05, -.045); arm.absarc(L, 0, .062, -2.35, -.35); arm.lineTo(L + .088, -.024); arm.absarc(L + .088, 0, .024, -Q, Q); arm.lineTo(L + .058, .022); arm.absarc(L, 0, .062, .35, 2.35); arm.quadraticCurveTo(L - .075, .024, L - .13, .021); arm.lineTo(.1, .034);
    b.add(plate(arm, .024), cfm, [0, .002, 0], [0, a, 0]); if (x > 0) b.add(rbox(.03, .003, .046, .001), mark, at(L - .16, .0275), [0, a, 0]);
    // Motor: black slotted bell over copper windings, threaded shaft, lock nut.
    b.add(new THREE.CylinderGeometry(.052, .055, .012, 30), bell, [X, .032, Z]); b.add(new THREE.CylinderGeometry(.043, .043, .026, 20), copper, [X, .049, Z]);
    b.add(new THREE.LatheGeometry([[.058, .052], [.063, .054], [.063, .088], [.06, .094], [.03, .101], [.024, .101]].map(p => new THREE.Vector2(...p)), 30), bell, [X, 0, Z]); for (let i = 0; i < 12; i++) { const q = i / 12 * 4 * Q; b.add(new THREE.BoxGeometry(.007, .02, .02), bell, [X + .059 * Math.cos(q), .048, Z + .059 * Math.sin(q)], [0, -q, 0]); } for (let i = 0; i < 4; i++) { const q = i * Q + .5; b.add(new THREE.CylinderGeometry(.0048, .0048, .005, 8), steel, [X + .037 * Math.cos(q), .1, Z + .037 * Math.sin(q)]); }
    b.add(new THREE.CylinderGeometry(.016, .024, .02, 20), bell, [X, .108, Z]); b.add(new THREE.CylinderGeometry(.0085, .0085, .07, 12), steel, [X, .135, Z]); b.add(new THREE.CylinderGeometry(.018, .02, .014, 24), bell, [X, .144, Z]); b.add(new THREE.CylinderGeometry(.0165, .0165, .016, 6), bell, [X, .158, Z]); b.add(new THREE.TorusGeometry(.0105, .004, 8, 18).rotateX(Q), steel, [X, .167, Z]);
    // Capacitor in clear shrink wrap, and the twisted red, black and white leads to the body.
    const c0 = L - .165, r = [0, a, Q]; b.add(new THREE.CylinderGeometry(.019, .019, .078, 20), cap, at(c0 - (x > 0 ? .055 : 0), .049), r); b.add(new THREE.CylinderGeometry(.0185, .0185, .004, 20), silver, at(c0 - .041 - (x > 0 ? .055 : 0), .049), r); b.add(new THREE.CylinderGeometry(.0225, .0225, .105, 20, 1, true), wrap, at(c0 - (x > 0 ? .055 : 0), .048), r);
    const d0 = .13, d1 = c0 - .05 - (x > 0 ? .055 : 0); [red, blk, wht].forEach((m, k) => { const p = []; for (let i = 0; i <= 12; i++) { const u = i / 12, w = u * 9 + k * 4 * Q / 3, d = d0 + (d1 - d0) * u; p.push(at(d, .044 + .008 * Math.sin(w), .008 * Math.cos(w) + .004)); } b.add(tube(p, .0062, 28), m); b.add(tube([at(d1 + .1, .03, (k - 1) * .013), at(L - .07, .029, (k - 1) * .013), at(L - .05, .036, (k - 1) * .01)], .0055, 8), blk); });
    b.add(new THREE.CylinderGeometry(.02, .017, .018, 16), felt, [X, -.008, Z]);
    rotor(g, X, Z, .152, (() => { const m = new THREE.Mesh(propBlade(.26), look.plastic('#2c3237', { roughness: .3, side: THREE.DoubleSide })); m.castShadow = true; return m; })(), .26, '#cdd6dd');
  }
  // Battery strapped underneath, its thick leads looping out to the yellow connector, and the white balance plug.
  b.add(rbox(.31, .075, .13, .012, 3), black, [0, -.052, 0]); b.add(rbox(.045, .083, .138, .008, 2), mark, [.07, -.052, 0]); b.add(rbox(.03, .09, .19, .006), felt, [-.045, -.03, 0]);
  const zl = -.085; [[red, 0], [blk, .02]].forEach(([m, o]) => { b.add(tube([[-.01 + o, .02, zl + .02], [0 + o, .03, zl - .05], [-.02 + o, .028, zl - .11], [-.07, .02, zl - .13 + o * .4], [-.1, .014, zl - .12 + o * .4]], .0105, 24), m); b.add(tube([[-.17, .012, zl - .112 + o * .4], [-.22, .004, zl - .09 + o * .4], [-.235, -.02, zl - .03 + o * .3], [-.2, -.04, zl + .04 + o * .3], [-.14, -.045, zl + .06 + o]], .0105, 24), m); });
  b.add(rbox(.034, .034, .044, .004), felt, [-.108, .014, zl - .117], [0, -.12, 0]); b.add(rbox(.05, .032, .05, .005), xt, [-.147, .013, zl - .112], [0, -.12, 0]); b.add(rbox(.034, .018, .044, .003), ivory, [-.29, -.03, .015]); for (let i = 0; i < 4; i++) b.add(tube([[-.15, -.045, -.012 + i * .008], [-.22, -.03, -.004 + i * .009], [-.275, -.03, i * .01]], .0035, 10), i === 3 ? red : blk);
  b.add(rbox(.02, .014, .03, .002), ivory, [-HX + .02, Y1 - .004, 0]);
  const body = b.into(new THREE.Group()); g.add(body); g.body = body;
}
