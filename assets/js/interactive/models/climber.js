import { THREE, C } from '../stage.js';
import { look, rbox } from '../looks.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { M, box, cyl, Q } from './parts.js';
// Collects parts and merges them into one mesh per material, so a detailed model stays cheap to draw.
export function kit() {
  const bins = new Map(), e = new THREE.Euler(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  return {
    add(m, geo, p = [0, 0, 0], r = [0, 0, 0]) { const n = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k in n.attributes) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); n.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), one)); bins.has(m) || bins.set(m, []); bins.get(m).push(n); return this; },
    into(g) { for (const [m, l] of bins) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !m.transparent; o.receiveShadow = true; g.add(o); l.forEach(x => x.dispose()); } bins.clear(); return g; },
  };
}
const slab = (pts, d, holes = [], bevel = .002) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); return new THREE.ExtrudeGeometry(s, { depth: d - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, bevel - d / 2); };
const arcp = (r, a, b, n, x = 0, y = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
const windows = (n, r0, r1, half, turn = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * 4 * Q + turn; return [...arcp(r1, a - half, a + half, 4), ...arcp(r0, a + half * .8, a - half * .8, 3)]; });
const label = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// Magnetic climbing robot, modelled by eye from the photos. Contact plane y = 0, driven wheels at +x, caster at -x, 1 unit is about half a metre.
export function climber() {
  const g = new THREE.Group(), k = kit(), Y = .4, H = .4; g.wheels = []; g.radius = .15;
  const alu = look.aluminium({ color: '#e4e7e8', metalness: .7, roughness: .4 }), steel = look.steel({ color: '#c6cacd', metalness: .85 }), black = look.plastic('#17191c'), anod = look.anodized({ color: '#101316', roughness: .3 }), white = look.printed('#ecebe4', { bumpScale: .12 }), rubber = look.rubber('#17181a'), hub = look.printed('#cfccc2', { roughness: .7 }), bolt = look.steel({ color: '#55595d', roughness: .4 }), green = look.plastic('#2f9a58'), orange = look.plastic('#e0762a'), gold = look.plastic('#f0a81e'), pcb = look.pcb();
  // T-slot extrusion with real slots, so the ends show the cross profile.
  const h = .025, prof = []; for (let i = 0; i < 4; i++) for (const [x, y] of [[-h + .002, h], [-.0075, h], [-.0075, h - .005], [-.0135, h - .0055], [-.009, h - .0145], [.009, h - .0145], [.0135, h - .0055], [.0075, h - .005], [.0075, h], [h - .002, h]]) { const c = Math.cos(-i * Q), s = Math.sin(-i * Q); prof.push([x * c - y * s, x * s + y * c]); }
  const rail = (l, p, r) => k.add(alu, slab(prof, l, [arcp(.005, 0, -4 * Q, 8)], 0), p, r), X = [0, Q, 0], V = [Q, 0, 0];
  for (const z of [-H, H]) rail(.9, [0, Y, z], X); for (const x of [-.475, .475]) rail(.75, [x, Y, 0]);
  for (const z of [-.2, .2]) rail(.9, [0, Y - .001, z], X); rail(.75, [.12, Y - .05, 0]); rail(.35, [-.2, Y, 0]);
  for (const x of [-.475, .475]) for (const z of [-H, H]) rail(.27, [x, Y - .105, z], V); for (const z of [-.2, .2]) rail(.22, [.475, Y - .135, z], V);
  // Black corner brackets
  const gus = slab([[0, 0], [.075, 0], [.075, .014], [.014, .075], [0, .075]], .04);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.add(black, gus, [x * .45, Y - .025, z * H], [0, 0, x > 0 ? 2 * Q : -Q]); k.add(black, gus, [x * .475, Y - .025, z * .375], [0, z > 0 ? Q : -Q, -Q]); k.add(black, rbox(.06, .012, .06), [x * .44, Y + .031, z * .365]); k.add(bolt, cyl(.007, .012, 10), [x * .452, Y + .04, z * .35]); k.add(bolt, cyl(.007, .012, 10), [x * .425, Y + .04, z * .378]); }
  for (const z of [-.2, .2]) k.add(black, gus, [.45, Y - .025, z], [2 * Q, 0, 2 * Q]);
  // Wheels: deep cross tread, printed hub with windows and a ring of magnets under the rim.
  const T = 28, tread = []; for (let i = 0; i < T; i++) for (const [d, r] of [[0, .15], [.6, .15], [.68, .1375], [.93, .1375]]) { const a = (i + d) / T * 4 * Q; tread.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const wk = kit(); wk.add(rubber, slab(tread, .132, [arcp(.116, 0, -4 * Q, 40)], .004)); wk.add(hub, slab(arcp(.117, 0, 4 * Q, 48).slice(0, -1), .112, [...windows(8, .072, .096, .22), ...windows(6, .03, .05, .3, .2)], .002)); wk.add(bolt, cyl(.114, .05, 40), [0, 0, 0], V); wk.add(steel, cyl(.02, .125, 18), [0, 0, 0], V);
  for (let i = 0; i < 22; i++) { const a = i / 22 * 4 * Q; for (const z of [-.0565, .0565]) wk.add(steel, rbox(.011, .02, .004, .001, 1), [Math.cos(a) * .106, Math.sin(a) * .106, z], [0, 0, a]); }
  const proto = wk.into(new THREE.Group());
  for (const [x, z] of [[-.36, 0], [.36, -.305], [.36, .305]]) { const w = new THREE.Group(); w.position.set(x, .15, z); proto.children.forEach(m => { const o = new THREE.Mesh(m.geometry, m.material); o.castShadow = o.receiveShadow = true; w.add(o); }); g.add(w); g.wheels.push(w); }
  // Caster: swing arms on a round swivel plate, bolted to a black mount.
  const arm = slab([...arcp(.032, 1.9 * Q, 3.6 * Q, 8), [.055, .17], [.155, .17], [.155, .125]], .016);
  for (const z of [-.082, .082]) { k.add(white, arm, [-.36, .15, z]); k.add(look.brass({ color: '#a8855a' }), cyl(.019, .024, 20), [-.36, .15, z * 1.05], V); }
  k.add(white, cyl(.098, .032, 36), [-.255, .333, 0]); k.add(steel, cyl(.022, .02, 6), [-.255, .355, 0]); k.add(black, rbox(.16, .014, .39), [-.255, Y - .032, 0]); for (const x of [-.32, -.19]) for (const z of [-.1, .1]) k.add(bolt, cyl(.009, .014, 12), [x, Y - .045, z]);
  // Drive units, one per side: gearbox, hex shaft, coupling, pulley and the printed side plates that carry the wheel.
  const sx = .33, sy = Y + .1, plate = [...arcp(.055, -.1, 2 * Q + .1, 12, sx, sy), [.255, Y - .03], [.325, .13], ...arcp(.035, 2 * Q + .4, 4 * Q - .4, 8, .36, .15), [.43, Y - .06]], hole = arcp(.03, 0, -4 * Q, 14, .345, Y - .09);
  const mlabel = new THREE.MeshPhysicalMaterial({ roughness: .4, map: label(512, 128, (x, w) => { x.fillStyle = '#15171a'; x.fillRect(0, 0, w, 128); for (const o of [30, 290]) { x.fillStyle = '#e8d619'; x.fillRect(o, 16, 190, 96); x.fillStyle = '#1b1b14'; x.beginPath(); x.moveTo(o + 40, 30); x.lineTo(o + 64, 72); x.lineTo(o + 16, 72); x.fill(); for (let i = 0; i < 5; i++) x.fillRect(o + 76, 28 + i * 14, 60 + (i * 37) % 44, 5); x.fillRect(o + 16, 86, 90, 12); } }) });
  for (const o of [-1, 1]) {
    const z = v => o * v; k.add(white, slab(plate, .014, [hole]), [0, 0, z(.436)]); k.add(white, slab(plate, .014, [hole]), [0, 0, z(.228)]);
    k.add(steel, cyl(.0125, .31, 6), [.36, .15, z(.345)], V); k.add(steel, cyl(.0125, .27, 6), [sx, sy, z(.3)], V); // wheel axle, hex drive shaft
    k.add(white, cyl(.05, .036, 32), [sx, sy, z(.245)], V); k.add(bolt, cyl(.026, .04, 24), [sx, sy, z(.245)], V);
    k.add(anod, cyl(.036, .062, 28), [sx, sy, z(.33)], V); k.add(look.plastic('#a3302c'), cyl(.0367, .022, 28), [sx, sy, z(.33)], V); k.add(alu, cyl(.03, .02, 24), [sx, sy, z(.288)], V);
    k.add(white, cyl(.052, .05, 36), [sx, sy, z(.405)], V); k.add(alu, cyl(.034, .014, 28), [sx, sy, z(.448)], V); k.add(alu, cyl(.014, .05, 6), [sx, sy, z(.465)], V);
    for (let i = 0; i < 4; i++) { const a = i * Q + .6; k.add(steel, cyl(.0085, .034, 12), [sx + Math.cos(a) * .023, sy + Math.sin(a) * .023, z(.466)], V); }
    for (const [x, y] of [[.29, Y + .005], [.405, Y - .02], [.36, .235]]) for (const q of [.446, .218]) k.add(bolt, cyl(.0085, .012, 12), [x, y, z(q)], V);
    k.add(black, slab([...arcp(.03, 0, 2 * Q, 8, .36, sy - .01), ...arcp(.026, 2 * Q, 4 * Q, 8, .36, .15)], .018), [0, 0, z(.208)]); // timing belt
    // Gearbox: two silver plates around a dark core, bearing, corner bolts, encoder block
    k.add(anod, rbox(.115, .1, .07, .004), [.31, Y + .1, z(.1)]); for (const q of [.056, .144]) { k.add(alu, slab([[-.066, -.062], [.066, -.062], [.066, .03], [.048, .062], [-.066, .062]], .014, [arcp(.029, 0, -4 * Q, 18)]), [.31, Y + .1, z(q)]); for (const [a, b] of [[-.054, -.05], [.054, -.05], [-.054, .05], [.05, .038]]) k.add(steel, cyl(.0065, .008, 10), [.31 + a, Y + .1 + b, z(q + (q > .1 ? .009 : -.009))], V); }
    k.add(steel, new THREE.TorusGeometry(.024, .006, 8, 28), [sx - .02, sy, z(.152)]); k.add(bolt, cyl(.019, .012, 20), [sx - .02, sy, z(.15)], V); k.add(steel, new THREE.TorusGeometry(.023, .006, 8, 28), [.31, sy, z(.05)]); k.add(bolt, cyl(.02, .01, 20), [.31, sy, z(.052)], V);
    k.add(alu, slab([[-.045, -.05], [.045, -.05], [.045, .05], [-.045, .05]], .012, [arcp(.02, 0, -4 * Q, 16)]), [.382, Y + .098, z(.1)], X); k.add(black, rbox(.026, .05, .056, .004), [.395, Y + .098, z(.1)]); k.add(alu, cyl(.013, .016, 18), [.41, Y + .098, z(.1)], [0, 0, Q]); k.add(white, rbox(.014, .02, .03, .002), [.405, Y + .134, z(.1)]);
    k.add(black, rbox(.17, .02, .15, .003), [.31, Y + .028, z(.1)]);
    // Motor, shaft coupling and its printed clamp
    const my = Y + .085, mz = z(.105); k.add(steel, cyl(.047, .034, 36), [.055, my, mz], [0, 0, Q]); k.add(mlabel, cyl(.0475, .09, 36), [-.006, my, mz], [0, 0, Q]); k.add(steel, cyl(.045, .02, 36), [-.06, my, mz], [0, 0, Q]); k.add(steel, cyl(.011, .16, 16), [.16, my, mz], [0, 0, Q]); k.add(alu, cyl(.022, .055, 24), [.135, my, mz], [0, 0, Q]); for (let i = 0; i < 4; i++) k.add(bolt, cyl(.0235, .0025, 24), [.117 + i * .012, my, mz], [0, 0, Q]);
    k.add(white, slab([...arcp(.062, -.5, 2 * Q + .5, 18), [-.07, -.075], [.07, -.075]], .022, [arcp(.046, 0, -4 * Q, 24)]), [.03, my, mz], X); for (const y of [-.03, .03]) k.add(bolt, cyl(.006, .01, 8), [.073, my + y, mz], [0, 0, Q]);
  }
  // Printed housing over the gearboxes, with its four posts
  k.add(black, rbox(.12, .022, .3, .004), [.3, Y + .176, 0]); k.add(black, rbox(.12, .07, .13, .006), [.3, Y + .215, 0]); for (const x of [-.052, .052]) for (const z of [-.06, .06]) k.add(black, rbox(.022, .055, .024, .003), [.3 + x, Y + .272, z]); k.add(black, rbox(.02, .12, .28, .003), [.24, Y + .11, 0]);
  // Spinning LiDAR on the housing's four posts, midway between the two gearboxes. g.lidar is its optical centre.
  const L0 = [.3, Y + .305, 0], lk = kit(); k.add(black, rbox(.135, .012, .15, .003), L0); for (const x of [-.052, .052]) for (const z of [-.06, .06]) k.add(steel, cyl(.0055, .006, 10), [L0[0] + x, L0[1] + .009, L0[2] + z]); k.add(alu, cyl(.056, .026, 40), [L0[0], L0[1] + .019, L0[2]]); k.add(black, cyl(.007, .05, 10), [L0[0] - .06, L0[1] + .018, L0[2]], [0, 0, Q]);
  lk.add(look.plastic('#0b0d10', { roughness: .08, clearcoat: 1 }), cyl(.0545, .044, 48), [0, 0, 0]); lk.add(alu, cyl(.057, .02, 48), [0, .032, 0]); for (let i = 0; i < 16; i++) lk.add(alu, rbox(.004, .018, .006, .001, 1), [Math.cos(i / 8 * 2 * Q) * .0575, .032, Math.sin(i / 8 * 2 * Q) * .0575], [0, -i / 8 * 2 * Q, 0]); lk.add(new THREE.MeshStandardMaterial({ color: C.mint, emissive: C.mint, emissiveIntensity: .8 }), rbox(.003, .026, .02, .001, 1), [.054, 0, 0]);
  g.lidar = lk.into(new THREE.Group()); g.lidar.position.set(L0[0], L0[1] + .055, L0[2]); g.add(g.lidar);
  // Ribbed rings: a big pair for the electronics tube, a smaller pair ahead of it on the caster side.
  const lathe = (r0, r1, w, n) => { const p = [[r0, -w / 2], [r1 - .004, -w / 2], [r1, -w / 2 + .004]]; for (let i = 1; i < n; i++) { const y = -w / 2 + w * i / n; p.push([r1, y - .009], [r1 - .011, y - .006], [r1 - .011, y + .006], [r1, y + .009]); } p.push([r1, w / 2 - .004], [r1 - .004, w / 2], [r0 + .006, w / 2], [r0, w / 2 - .006], [r0 + .008, w * .3], [r0 + .008, -w * .3], [r0, -w / 2]); return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 72); };
  const bx = .04, by = Y + .335, R1 = .19, lx = -.27, ly = Y + .185, R2 = .142;
  const stand = (r, c, w) => { const a = .62, foot = [[-w, 0], [w, 0], [w, .022], [w * .62, .04], [w * .5, Math.max(.05, c - r - .03)]]; const n = [[Math.cos(a) * (r + .024), -Math.sin(a) * (r + .024)]], L = arcp(r - .004, -a, -2 * Q + a, 18).map(([x, y]) => [x, y + c]); return [...foot, [n[0][0], n[0][1] + c], ...L, [-n[0][0], n[0][1] + c], [-w * .5, Math.max(.05, c - r - .03)], [-w * .62, .04], [-w, .022]]; };
  const sb = slab(stand(R1, by - Y - .025, .1), .05, [[[-.03, .045], [0, .085], [.03, .045]].reverse()], .003), ss = slab(stand(R2, ly - Y - .025, .08), .045, [], .003);
  for (const o of [-1, 1]) {
    k.add(anod, lathe(.156, R1, .125, 4), [bx, by, o * .405], V); k.add(anod, lathe(.115, R2, .095, 3), [lx, ly, o * .395], V); k.add(black, sb, [bx, Y + .025, o * .4]); k.add(black, ss, [lx, Y + .025, o * .395]);
    for (const [cx, cy, r, n] of [[bx, by, .172, 12], [lx, ly, .128, 8]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 4 * Q; k.add(steel, cyl(.0045, .006, 8), [cx + Math.cos(a) * r, cy + Math.sin(a) * r, o * (r > .15 ? .469 : .444)], V); }
    for (const [x, y] of [[bx - .085, .012], [bx + .085, .012], [lx + .07, .012]]) k.add(steel, cyl(.008, .012, 12), [x, Y + .05, o * .4]); for (const a of [-.95, -2.19]) k.add(steel, cyl(.009, .012, 14), [bx + Math.cos(a) * .197, by + Math.sin(a) * .197, o * .428], V);
    // White star plates and the two printed enclosures inside the rings
    const star = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 4 * Q + .2; star.push(...arcp(.158, a - .28, a + .2, 6), ...arcp(.122, a + .27, a + .38, 2)); } k.add(white, slab(star, .014, [...windows(4, .06, .092, .32, .6)]), [bx, by, o * .235]);
    for (let i = 0; i < 4; i++) { const a = i * Q + .75; k.add(look.plastic('#b3262d', { metalness: .6 }), cyl(.006, .05, 10), [bx + Math.cos(a) * .115, by + Math.sin(a) * .115, o * .26], V); }
    k.add(white, rbox(.17, .165, .19, .006), [bx, by, o * .335]);
    const word = o > 0 ? 'STAR' : 'PORT', tag = new THREE.Mesh(new THREE.PlaneGeometry(.16, .155), new THREE.MeshPhysicalMaterial({ color: '#ecebe4', roughness: .6, map: label(256, 256, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.rotate(Q); x.font = '600 74px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#8f8e88'; x.fillText(word, 2, 2); x.fillStyle = '#d3d2ca'; x.fillText(word, 0, 0); }) })); tag.position.set(bx, by, o * .4305); tag.rotation.y = o > 0 ? 0 : 2 * Q; tag.receiveShadow = true; g.add(tag);
    // Screw terminals on the drive side of each enclosure
    const tm = o > 0 ? [[green, .06, .33]] : [[green, .07, .3], [orange, .105, .345]]; for (const [m, y, z] of tm) { k.add(m, rbox(.035, .032, .13, .003), [bx + .092, by + y, o * z]); for (let i = 0; i < 5; i++) { k.add(steel, cyl(.0065, .006, 10), [bx + .092, by + y + .017, o * z + (i - 2) * .025]); k.add(black, rbox(.004, .014, .015, .001, 1), [bx + .109, by + y - .002, o * z + (i - 2) * .025]); } }
  }
  // Slotted rails that join the rings
  const slots = Array.from({ length: 6 }, (_, i) => { const c = -.275 + i * .11; return [...arcp(.007, Q, 3 * Q, 5, c - .035), ...arcp(.007, -Q, Q, 5, c + .035)].reverse(); }), bar = slab([[-.42, -.02], [.42, -.02], [.42, .02], [-.42, .02]], .011, slots);
  for (const a of [.08, 1.75, 2.75, -.8, -2.35]) { const p = [bx + Math.cos(a) * .181, by + Math.sin(a) * .181, 0]; k.add(anod, bar.clone().rotateY(Q).rotateZ(a), p); for (let i = 0; i < 7; i++) k.add(steel, cyl(.0045, .005, 8), [p[0] + Math.cos(a) * .008, p[1] + Math.sin(a) * .008, -.33 + i * .11], [0, 0, a - Q]); }
  // Electronics between the star plates
  const E = (m, geo, x, y, z, r) => k.add(m, geo, [bx + x, by + y, z], r); E(black, rbox(.2, .01, .42, .002), 0, -.075, 0); E(black, rbox(.17, .012, .4, .002), 0, .02, 0); E(anod, rbox(.14, .07, .13, .006), .01, -.035, -.09); E(anod, rbox(.12, .035, .12, .006), .03, .048, -.1); E(gold, rbox(.03, .016, .02, .003), .05, .074, -.075, [0, .5, .2]); E(gold, rbox(.03, .016, .02, .003), .03, .074, -.125, [0, -.3, .2]);
  for (const [x, z] of [[.075, -.03], [.08, -.165]]) { E(steel, cyl(.016, .03, 20), x, .06, z); E(black, cyl(.018, .012, 20), x, .08, z); }
  E(pcb, rbox(.15, .005, .12, .001, 1), .01, .035, .1); E(pcb, rbox(.005, .13, .15, .001, 1), .1, -.05, .1); for (const [x, y, z, a, b, c] of [[.06, .05, .13, .05, .028, .035], [.06, .05, .09, .05, .028, .035], [-.02, .048, .1, .045, .018, .045]]) E(steel, rbox(a, b, c, .002), x, y, z); for (let i = 0; i < 6; i++) E(anod, rbox(.045, .014, .003, .001, 1), -.02, .063, .082 + i * .0075);
  for (const [y, z] of [[-.02, .05], [-.02, .14], [-.09, .06]]) { E(steel, cyl(.011, .02, 14), .113, y, z, [0, 0, Q]); E(green, rbox(.018, .018, .035, .002), .112, y - .035, z + .02); } E(black, rbox(.05, .11, .04, .005), .0, .11, .045); E(black, rbox(.022, .06, .018, .003), .0, .185, .045); E(anod, rbox(.09, .05, .09, .004), -.04, .05, .02);
  for (const z of [-.05, .06, .15]) E(steel, rbox(.03, .025, .025, .002), .07, -.1, z);
  // Wiring: heavy red, black and white loops that arch over the electronics
  let sd = 11; const rnd = (a = 0, b = 1) => { sd = sd * 16807 % 2147483647; return a + (b - a) * sd / 2147483647; }, cable = { r: look.plastic('#bf1d22', { roughness: .32 }), k: look.plastic('#121416', { roughness: .38 }), w: look.plastic('#dcd9d2', { roughness: .4 }), m: look.plastic('#a52a50', { roughness: .4 }), b: look.plastic('#2b54a8', { roughness: .4 }) };
  const wire = (c, r, ...p) => k.add(cable[c], new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), 26, r, 6));
  for (const o of [-1, 1]) for (let i = 0; i < 9; i++) { const c = 'rkrwkrkmk'[i], z0 = o * (.275 + (i % 5) * .025), top = by + rnd(.18, .29), z1 = rnd(-.13, .13), r = i % 3 ? .0055 : .0075; wire(c, r, [bx + .092, by + .08, z0], [bx + .1 + rnd(-.01, .02), by + .15, z0 - o * .005], [bx + rnd(.0, .09), top, z0 - o * rnd(.06, .1)], [bx + rnd(-.05, .06), top - rnd(.02, .07), (z0 + z1) / 2], [bx + rnd(-.05, .07), by + rnd(.07, .1), z1], [bx + rnd(-.03, .05), by + .02, z1 * .8]); }
  for (let i = 0; i < 10; i++) { const z = rnd(-.17, .17), w = rnd(-.12, .12), x = rnd(.1, .15); wire('krkkwrkbkr'[i], i % 2 ? .0045 : .006, [bx + .05, by + rnd(-.02, .06), z], [bx + x, by + rnd(.04, .1), z + w * .4], [bx + x + .02, by - rnd(.04, .12), z + w * .8], [bx + rnd(.02, .08), by - rnd(.12, .2), z + w], [bx + rnd(-.05, .05), by - rnd(.08, .12), z + w * 1.1]); }
  for (let i = 0; i < 5; i++) { const o = i % 2 ? 1 : -1; wire('kkkrk'[i], .0055, [bx + .02, by + .06, o * .1], [bx + .03 - i * .02, by + .24 + i * .01, o * .2], [bx - .03 * i, by + .23, o * .34], [bx - .1 - i * .012, by + .13, o * (.47 + i * .006)], [bx - .16, by - .04, o * .478], [bx - .1, by - .19, o * .44]); }
  wire('k', .006, [.02, by + .19, .045], [.02, by + .27, .05], [-.04, by + .3, .09], [-.1, by + .22, .12], [-.09, by + .08, .1]);
  for (const o of [-1, 1]) { wire('k', .006, [.41, Y + .13, o * .1], [.46, Y + .16, o * .16], [.44, Y + .12, o * .27], [.3, Y + .19, o * .3], [.16, Y + .16, o * .34], [bx + .07, Y + .17, o * .4]); wire('r', .0045, [-.07, Y + .085, o * .11], [-.12, Y + .13, o * .1], [-.09, Y + .2, o * .06], [bx, by - .08, o * .05]); wire('k', .0045, [-.07, Y + .08, o * .1], [-.13, Y + .11, o * .07], [-.1, Y + .2, o * .03], [bx, by - .08, o * .02]); wire('b', .0045, [.2, Y + .05, o * .02], [.1, Y + .04, o * .03], [.02, Y + .16, o * .05], [bx + .03, by - .09, o * .06]); }
  // Camera in its yellow frame, on white printed arms at the caster corner
  const cx = -.4, cy = Y - .03, cz = .505; g.eye = new THREE.Vector3(cx - .03, cy - .06, cz);
  k.add(anod, rbox(.12, .12, .066, .006), [cx, cy, cz]); k.add(gold, rbox(.014, .135, .08, .005), [cx + .064, cy, cz]); k.add(black, rbox(.008, .1, .05, .003), [cx + .07, cy, cz]); k.add(look.plastic('#e9e9e4'), rbox(.002, .035, .018, .0005, 1), [cx + .0745, cy - .012, cz]); for (const y of [-.057, .057]) for (const z of [-.031, .031]) k.add(bolt, cyl(.0055, .006, 10), [cx + .072, cy + y, cz + z], [0, 0, Q]);
  for (const y of [-.069, .069]) k.add(white, rbox(.15, .01, .085, .003), [cx - .005, cy + y, cz]); for (const x of [-.074, .052]) for (const z of [-.04, .04]) k.add(white, rbox(.014, .14, .012, .003), [cx + x, cy, cz + z]); k.add(white, rbox(.05, .03, .08, .004), [cx + .03, Y + .01, .455]);
  const tongs = slab([[0, -.03], [.15, -.018], [.17, 0], [.15, .018], [0, .03]], .014); for (const y of [-.045, .05]) k.add(white, tongs, [cx - .07, cy + y, cz + .01], [Q + (y > 0 ? .12 : -.12), 0, 2 * Q - .5]);
  k.add(bolt, cyl(.024, .012, 24), [cx - .03, cy - .078, cz]); k.add(look.glass('#4a6a86', { opacity: .8 }), cyl(.017, .014, 24), [cx - .03, cy - .08, cz]);
  for (let i = 0; i < 3; i++) wire('k', .0045, [cx - .03, cy + .06, cz], [cx - .1, cy + .11 + i * .015, cz + .03], [cx - .06, cy + .14 + i * .01, cz - .05 - i * .012], [cx + .05, cy + .12, cz - .04], [cx + .06 + i * .015, cy + .1, cz + .03], [cx, cy + .1, cz + .04], [lx - .02, Y + .09, .35]);
  k.add(orange, rbox(.03, .016, .02, .002), [bx + .13, by - .1, .06], [.4, .3, 0]); return k.into(g);
}
