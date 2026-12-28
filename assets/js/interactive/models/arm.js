import { THREE } from '../stage.js';
import { look, rbox } from '../looks.js';
import { part, cyl, Q } from './parts.js';
import { loadCad } from '../cad.js';
// Canvas texture helper and a plank top, shared by the two arm demos.
export const paintOn = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const rng = (a = 11) => () => (a = a * 16807 % 2147483647) / 2147483647;
export const wood = (hue = 27, light = 48) => paintOn(1024, 1024, (g, w, h) => { const r = rng(); for (let i = 0; i < 6; i++) { const y = i * h / 6, l = light - 2 + r() * 8; g.fillStyle = `hsl(${hue + r() * 4} 38% ${l}%)`; g.fillRect(0, y, w, h / 6); for (let k = 0; k < 90; k++) { const a = y + r() * h / 6, b = 3 + r() * 9; g.strokeStyle = `hsla(${hue - 2},45%,${l - 14 + r() * 12}%,.22)`; g.lineWidth = .6 + r() * 1.8; g.beginPath(); for (let x = 0; x <= w; x += 64) g.lineTo(x, Math.min(y + h / 6 - 1, Math.max(y + 1, a + b * Math.sin(x / 190 + k)))); g.stroke(); } g.fillStyle = 'rgba(30,14,4,.5)'; g.fillRect(0, y, w, 1.6); } });
// CAD meshes carry no texture coordinates: project them from the side each triangle faces.
export function boxUV(g, k) { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { let a = 0, b = 0, c = 0; for (let j = i; j < i + 3; j++) { a += Math.abs(n.getX(j)); b += Math.abs(n.getY(j)); c += Math.abs(n.getZ(j)); } for (let j = i; j < i + 3; j++) { u[j * 2] = (a > b && a > c ? p.getZ(j) : p.getX(j)) * k; u[j * 2 + 1] = (b > a && b > c ? p.getZ(j) : p.getY(j)) * k; } } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
// A flexible run of three servo wires (black, red, yellow) in one mesh. set() bends it through new points without allocating.
export function wires(n = 40, r = .0085, gapw = .0165, sides = 5) {
  const g = new THREE.BufferGeometry(), V = n * sides * 3, P = new Float32Array(V * 3), N = new Float32Array(V * 3), K = new Float32Array(V * 3), I = [], col = ['#15171a', '#a3201c', '#d9a21b'].map(c => new THREE.Color(c));
  for (let w = 0; w < 3; w++) for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const v = (w * n + i) * sides + j; col[w].toArray(K, v * 3); if (i < n - 1) { const a = v, b = (w * n + i) * sides + (j + 1) % sides, c = a + sides, d = b + sides; I.push(a, b, c, b, d, c); } }
  g.setIndex(I); for (const [k, a] of [['position', P], ['normal', N], ['color', K]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); const m = part(g, look.plastic('#ffffff', { vertexColors: true, roughness: .45, bumpMap: null })); m.frustumCulled = false;
  const curve = new THREE.CatmullRomCurve3([], false, 'centripetal'), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), side = new THREE.Vector3();
  m.set = pts => {
    curve.points = pts; side.set(0, 0, 0);
    for (let i = 0; i < n; i++) { const f = i / (n - 1); curve.getPoint(f, a); curve.getPoint(Math.min(1, f + .01), b); curve.getPoint(Math.max(0, f - .01), t); t.subVectors(b, t).normalize(); if (!i) side.crossVectors(t, u.set(Math.abs(t.y) > .9 ? 1 : 0, Math.abs(t.y) > .9 ? 0 : 1, 0)); s.copy(side).addScaledVector(t, -side.dot(t)).normalize(); side.copy(s); u.crossVectors(s, t);
      for (let w = 0; w < 3; w++) for (let j = 0; j < sides; j++) { const q = j / sides * 6.2832, c = Math.cos(q), e = Math.sin(q), v = ((w * n + i) * sides + j) * 3, o = (w - 1) * gapw; for (const [x, k] of [['x', 0], ['y', 1], ['z', 2]]) { const d = s[x] * c + u[x] * e; N[v + k] = d; P[v + k] = a[x] + s[x] * o + d * r; } } }
    for (const k of ['position', 'normal']) g.attributes[k].needsUpdate = true;
  }; return m;
}
const screws = (list, r = .017, h = .014) => { const g = new THREE.LatheGeometry([[0, h * .45], [r * .5, h * .45], [r * .5, h], [r * .85, h], [r, h * .75], [r, 0]].map(p => new THREE.Vector2(...p)), 14), m = new THREE.InstancedMesh(g, look.steel({ color: '#767c80' }), list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, rx = 0], i) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; return m; };

// Lynxmotion AL5A: L1 93, L2 107, L3 85 mm. pose(base, shoulder, elbowDrop): angles as in the site's kinematics figure.
export function arm() {
  const g = new THREE.Group(), yaw = new THREE.Group(), sh = new THREE.Group(), el = new THREE.Group(), wr = new THREE.Group(), S = 10; // 1 unit = 100 mm
  const L = [.093 * S, .107 * S, .085 * S]; g.L = L; g.shoulder = .72;
  sh.position.y = g.shoulder; el.position.x = L[0]; wr.position.x = L[1]; g.add(yaw); yaw.add(sh); sh.add(el); el.add(wr);
  g.fingers = [-1, 1].map(() => { const f = new THREE.Group(); wr.add(f); return f; });
  // Each CAD group is named "joint:material" and is stored in that joint's own frame.
  const at = { yaw, sh, el, wr, f0: g.fingers[0], f1: g.fingers[1] }, F = {
    alu: look.aluminium({ color: '#dde1e3', metalness: .55, roughness: .48 }), servo: look.plastic('#1b1e21', { roughness: .42 }), horn: look.plastic('#e4e3dd', { roughness: .4 }), grip: look.anodized({ color: '#1d2023', roughness: .46 }) };
  g.ready = loadCad('al5a-arm.bin').then(parts => { for (const { name, geometry } of parts) { const [j, m] = name.split(':'); if (!at[j]) continue; const o = part(boxUV(geometry, 14), F[m]); o.scale.setScalar(S); at[j].add(o); } }).catch(e => console.warn('Arm model did not load', e));
  // Rotating base: moulded housing on a flange, a bearing race under the turntable, screws and rubber feet.
  const turn = p => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), 72), ring = (n, r, y, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n; return [r * Math.cos(a), y, r * Math.sin(a)]; }), shell = look.plastic('#23272b', { roughness: .48 });
  g.add(part(turn([[0, .025], [.6, .025], [.618, .032], [.625, .045], [.625, .082], [.615, .094], [.6, .098], [.535, .098], [.518, .106], [.512, .122], [.505, .215], [.497, .228], [.482, .232], [.3, .232]]), shell), part(turn([[.3, .23], [.455, .23], [.455, .268], [.44, .272], [.44, .299], [.3, .299]]), look.steel({ color: '#8b9194', roughness: .35 })));
  g.add(screws(ring(6, .57, .097, .3))); const feet = new THREE.InstancedMesh(cyl(.07, .03, 20), look.rubber(), 4), M4 = new THREE.Matrix4(); ring(4, .48, .015, .78).forEach((p, i) => feet.setMatrixAt(i, M4.makeTranslation(...p))); g.add(feet, part(rbox(.09, .07, .13, .012), shell, [-.535, .15, 0]));
  yaw.add(screws(ring(4, .4, .312, .78), .02));
  // Screws that hold the brackets to the servo horns, and the pivot on the far side.
  const joint = x => [[x, 0], [x + .08, 0], [x - .08, 0], [x, .08], [x, -.08]].map(([a, b]) => [a, b, -.26, -Q]).concat([[x, 0, .26, Q]]);
  sh.add(screws([...joint(0), ...joint(L[0])])); wr.add(screws(joint(0)));
  // Servo wires: gripper and wrist servos run back along the arm, the shoulder servo joins at the base.
  const run = [wires(72), wires(56), wires(30)], v = [], pt = (i, k, o, x, y, z) => { const p = (v[i] ||= [])[k] ||= new THREE.Vector3(); return o.localToWorld(p.set(x, y, z)); }, inv = new THREE.Matrix4(); g.add(...run);
  const route = [
    [[wr, .46, 0, .15], [wr, .4, .02, .3], [wr, .14, .1, .36], [el, .92, .2, .3], [el, .74, .16, .13], [el, .5, .12, .09], [el, .2, .2, .22], [el, 0, .1, .35], [sh, .62, .1, .33], [sh, .4, .13, .3], [sh, .16, .12, .33], [yaw, -.16, .66, .33], [yaw, -.24, .45, .2], [yaw, -.38, .335, .06], [g, -.6, .24, .03], [g, -.575, .16, .03]],
    [[el, .2, -.02, .17], [el, .24, .1, .25], [el, .1, .16, .32], [el, -.06, .06, .39], [sh, .62, .04, .37], [sh, .4, .06, .34], [sh, .14, .05, .37], [yaw, -.2, .62, .36], [yaw, -.28, .43, .16], [yaw, -.4, .335, 0], [g, -.61, .24, -.02], [g, -.575, .15, -.02]],
    [[yaw, -.09, .5, .06], [yaw, -.2, .46, .02], [yaw, -.32, .36, -.06], [yaw, -.42, .33, -.06], [g, -.6, .22, -.05], [g, -.575, .14, -.05]]];
  const lay = () => { g.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert(); route.forEach((r, i) => { r.forEach(([o, x, y, z], k) => pt(i, k, o, x, y, z).applyMatrix4(inv)); run[i].set(v[i]); }); };
  g.pose = (t1, t2, t3, pitch = -Q) => { yaw.rotation.y = t1; sh.rotation.z = t2; el.rotation.z = -t3; wr.rotation.z = pitch - (t2 - t3); lay(); };
  g.grip = w => g.fingers.forEach((f, i) => { f.position.y = (i ? 1 : -1) * (w * .13 - .01); }); // 0 closes on a 24 mm block, 1 is fully open
  g.tip = v => { wr.updateWorldMatrix(true, false); return v.set(L[2], 0, 0).applyMatrix4(wr.matrixWorld); };
  // Closed-form IK for the wrist, r and z above the shoulder. Returns null when out of reach.
  g.ik = (x, y, z) => { // x forward, y left, z up in model units
    const r = Math.hypot(x, y), c = (r * r + z * z - L[0] ** 2 - L[1] ** 2) / (2 * L[0] * L[1]); if (Math.abs(c) > 1) return null;
    const t3 = Math.acos(c), t2 = Math.atan2(z, r) + Math.atan2(L[1] * Math.sin(t3), L[0] + L[1] * Math.cos(t3)); return [Math.atan2(y, r === 0 ? 1 : x), t2, t3];
  };
  g.pose(.4, 1.1, 1.3); return g;
}
// Microcontroller board in the Arduino Uno layout, 68.6 x 53.4 mm, long side along x.
export function board() {
  const g = new THREE.Group(), blk = look.plastic('#121416', { roughness: .5 }), tin = look.steel({ color: '#b9bec1', roughness: .28 }), n = 32, pins = new THREE.InstancedMesh(rbox(.0135, .004, .0135, .001), look.anodized({ color: '#050606' }), n), m = new THREE.Matrix4();
  g.add(part(rbox(.686, .016, .534, .004), look.pcb({ color: '#0f5f6d' }), [0, .05, 0]), part(rbox(.165, .108, .12, .006), tin, [-.32, .112, -.115]), part(rbox(.14, .11, .09, .01), blk, [-.29, .113, .185]), part(rbox(.353, .032, .075, .004), blk, [.06, .078, .06]), part(rbox(.1, .012, .1, .003), blk, [-.12, .064, -.06]), part(rbox(.46, .085, .025, .003), blk, [.09, .1, -.24]), part(rbox(.36, .085, .025, .003), blk, [.15, .1, .24]), part(cyl(.032, .055, 24), tin, [-.17, .086, .12]), part(cyl(.032, .055, 24), tin, [-.09, .086, .17]), part(rbox(.06, .02, .06, .004), tin, [-.27, .068, -.225]));
  for (let i = 0; i < n; i++) { const a = i < 18; pins.setMatrixAt(i, m.makeTranslation(a ? -.126 + i * .0254 : -.015 + (i - 18) * .0254, .1435, a ? -.24 : .24)); } g.add(pins); const led = part(rbox(.016, .012, .01, .002), new THREE.MeshBasicMaterial({ color: '#7dff9a' }), [.27, .064, -.07]); led.castShadow = false; g.add(led);
  const hole = new THREE.InstancedMesh(cyl(.02, .05, 16), look.steel(), 4); [[-.2, -.215], [-.19, .225], [.31, -.07], [.31, .12]].forEach(([x, z], i) => hole.setMatrixAt(i, m.makeTranslation(x, .027, z))); g.add(hole); return g;
}
