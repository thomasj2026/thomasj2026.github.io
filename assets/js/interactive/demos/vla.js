// A UR5e carrying out LIBERO instructions. A scripted waypoint controller, modelled on the repo's ScriptedPickPlace, sends the
// same 7-number action a VLA policy would send, 20 times a second. No neural network runs here.
// Everything is in the robot's frame: metres, x forward, y left, z up from the table top.
import { THREE, C, stage3d, loop, controls, clamp, lerp, still } from '../stage.js';
import { look, rbox, tex } from '../looks.js';
import { part } from '../models/parts.js';
import { paintOn, rng, wood } from '../models/arm.js';
import { ur5e, ik, gap, driver, drop, tipBelow } from '../models/ur5e.js';

const Q = Math.PI / 2, HOME = [.47, 0, .25], HZ = 20, STEP = .021; // STEP: metres moved per control step at action 1
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// r: radius kept clear on the table, h: height, w: width between the fingers (null means a rim grasp)
const KIND = {
  bowl: { r: .058, h: .055 }, plate: { r: .098, h: .02, on: .0065 }, ramekin: { r: .043, h: .042 }, cookies: { r: .098, h: .04, on: .04, box: [.165, .105] },
  cheese: { r: .046, h: .03, box: [.08, .046], w: .046 }, pudding: { r: .054, h: .034, box: [.09, .062], w: .062 }, butter: { r: .05, h: .032, box: [.088, .04], w: .04 }, basket: { r: .142, h: .085, on: .006, box: [.235, .165] },
};
export const TASKS = [
  { text: 'pick up the black bowl between the plate and the ramekin and place it on the plate', scene: 'spatial', pick: 'bowl1', put: 'plate' },
  { text: 'pick up the black bowl on the cookie box and place it on the plate', scene: 'spatial', pick: 'bowl2', put: 'plate' },
  { text: 'put the cream cheese in the bowl', scene: 'goal', pick: 'cheese', put: 'bowl1' },
  { text: 'put the bowl on the plate', scene: 'goal', pick: 'bowl1', put: 'plate' },
  { text: 'pick up the chocolate pudding and place it in the basket', scene: 'object', pick: 'pudding', put: 'basket' },
];
const FIRST = { // the opening layout of each scene: id, kind, x, y, yaw
  spatial: [['plate', 'plate', .56, .2], ['bowl1', 'bowl', .55, .005], ['ramekin', 'ramekin', .54, -.135], ['cookies', 'cookies', .47, -.31, .35], ['bowl2', 'bowl', .47, -.31]],
  goal: [['plate', 'plate', .5, .2], ['bowl1', 'bowl', .62, -.03], ['cheese', 'cheese', .47, -.2, .5]],
  object: [['basket', 'basket', .55, .22, Q], ['pudding', 'pudding', .5, -.12, -.4], ['cheese', 'cheese', .64, -.22, .9], ['butter', 'butter', .43, -.29, .2]],
};
const STAGES = ['Move above it', 'Line up', 'Lower slowly', 'Close the gripper', 'Lift', 'Carry', 'Lower', 'Open the gripper', 'Back away', 'Done'];
export const inside = ([x, y]) => { x = clamp(x, .4, .7); const m = Math.sqrt(.7 * .7 - x * x); return [x, clamp(y, -Math.min(.36, m), Math.min(.36, m))]; };

// ---------- the simulated table and controller, no graphics ----------
export function world(rand = Math.random) {
  const s = { task: TASKS[0], obj: [], tcp: [...HOME], psi: Q, vel: [0, 0, 0, 0], finger: 0, act: [0, 0, 0, 0, 0, 0, -1], idx: 9, steps: 0, held: null, ok: false };
  const get = s.get = id => s.obj.find(o => o.id === id);
  const make = ([id, kind, x, y, yaw = 0]) => ({ id, ...KIND[kind], kind, x, y, z: 0, yaw, vz: 0, under: null });
  // What an object rests on: the highest surface under its centre.
  const rest = o => { let z = 0, u = null; for (const b of s.obj) { if (b === o || b === s.held || b.under === o) continue; const d = Math.hypot(b.x - o.x, b.y - o.y); let t = -1; if (b.kind === 'bowl' && o.r < .05 && d < .045) t = b.z + .021; else if (b.on && d < (b.box ? Math.min(...b.box) / 2 : b.r * .62)) t = b.z + b.on; if (t > z && t <= o.z + .012) { z = t; u = b; } } o.under = u; return z; };
  s.settle = () => { for (let k = 0; k < 2; k++) s.obj.forEach(o => { o.z += .3; o.z = rest(o); o.vz = 0; }); };
  const spaced = (a, m = .022) => s.obj.every(b => b === a || b.under === a || a.under === b || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + m);
  s.load = list => { s.obj = list.map(make); s.held = null; s.settle(); s.idx = 9; s.ok = false; };
  s.shuffle = () => {
    const at = (x, y) => inside([x, y]), any = () => at(lerp(.4, .7, rand()), lerp(-.36, .36, rand()));
    for (let n = 0; n < 4000; n++) {
      const L = FIRST[s.task.scene].map(a => [...a]), put = (id, p) => { const o = L.find(a => a[0] === id); o[2] = p[0]; o[3] = p[1]; };
      L.forEach(o => { [o[2], o[3]] = any(); o[4] = o[1] === 'basket' ? Q : (rand() - .5) * 2; });
      if (s.task.scene === 'spatial') { // keep "between" and "on the cookie box" true
        const p = L.find(a => a[0] === 'plate'), a = rand() * 6.283, d = lerp(.185, .205, rand()), e = d + lerp(.135, .15, rand()), c = L.find(a => a[0] === 'cookies'), raw = k => [p[2] + k * Math.cos(a), p[3] + k * Math.sin(a)];
        if ([raw(d), raw(e)].some(v => Math.hypot(...v.map((q, i) => q - inside(v)[i])) > 1e-9)) continue; put('bowl1', raw(d)); put('ramekin', raw(e)); put('bowl2', [c[2], c[3]]);
      }
      s.load(L); if (s.obj.every(o => spaced(o)) && s.grasp().room > .006) return true;
    }
    s.load(FIRST[s.task.scene]); return false;
  };
  // Where to hold the target: small things across their narrow side, bowls by the rim, on the side with most room.
  s.grasp = () => {
    const o = get(s.task.pick), t = get(s.task.put), c = []; let best = null;
    if (o.w) for (const k of [0, 1]) c.push([0, 0, o.yaw + Q + k * Math.PI]); else for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, d = o.r - .0055; for (const f of [0, Math.PI]) c.push([d * Math.cos(a), d * Math.sin(a), a + f]); }
    const w = o.w || .0125, q = driver(w), deep = o.w ? Math.min(.034, o.h - .004) : .03; // fingertips this far below the object's top
    for (const [dx, dy, a] of c) {
      let room = .05; const tip = o.z + o.h - deep;
      for (const [px, py, pz, me] of [[o.x, o.y, tip, o], [t.x, t.y, t.z + t.h + .015 + o.h - deep, t]]) for (const b of s.obj) { if (b === o || b === t && me === t || b.z + b.h < pz - .004) continue; if (b === t && me === o && t.under === o) continue; for (const f of [-1, 1]) { const g = f * .062, d = Math.hypot(px + dx + g * Math.cos(a) - b.x, py + dy + g * Math.sin(a) - b.y) - b.r - .02; room = Math.min(room, d); } }
      const far = Math.max(Math.hypot(o.x + dx, o.y + dy), Math.hypot(t.x + dx, t.y + dy)) - .755, near = .34 - Math.min(o.x + dx, t.x + dx), turn = Math.abs(wrap(a - s.psi)), cost = turn * .4 + Math.max(0, .012 - room) * 400 + Math.max(0, far) * 300 + Math.max(0, near) * 300;
      if (!best || cost < best.cost) best = { cost, dx, dy, a, room, q, deep };
    }
    return best;
  };
  s.start = () => { s.idx = 0; s.k = 0; s.steps = 0; s.ok = false; s.held = null; s.plan = null; };
  // One 20 Hz control step: find the current waypoint, turn the error into a clipped action, move.
  s.step = () => {
    const o = get(s.task.pick), t = get(s.task.put); let goal = HOME, a = Q, speed = .7, tol = .01, min = 0, shut = false;
    if (s.idx < 9) {
      if (s.idx < 3 && !s.held) { const key = s.obj.map(b => b.x + ',' + b.y).join(); if (s.key !== key || !s.plan) { s.key = key; s.plan = s.grasp(); if (s.idx) { s.idx = 0; s.k = 0; } } }
      const p = s.plan, base = tipBelow(p.q) - p.deep, pick = [o.x + p.dx, o.y + p.dy], top = Math.max(s.held ? 0 : o.z + o.h, t.z + t.h, .06) + o.h + .12;
      const zg = s.zg = s.idx < 4 ? o.z + o.h + base : s.zg, put = [t.x + p.dx, t.y + p.dy], zp = t.z + t.h + .015 + o.h + base; a = p.a;
      [goal, tol, speed, min, shut] = [[[...pick, top], .02, 1, 0], [[...pick, zg + .06], .005, 1, 0], [[...pick, zg], .004, .35, 0], [s.tcp, 1, 1, 9, 1], [[...s.at || pick, top], .02, .8, 0, 1], [[...put, top], .012, .9, 0, 1], [[...put, zp], .006, .5, 0, 1], [s.tcp, 1, 1, 8], [[...put, top], .03, 1, 0]][s.idx]; s.steps++;
    } else { const c = s.tcp[2] < .2 && Math.hypot(s.tcp[0] - HOME[0], s.tcp[1] - HOME[1]) > .05; if (c) goal = [s.tcp[0], s.tcp[1], .25]; }
    const e = goal.map((g, i) => g - s.tcp[i]), turn = wrap(a - s.psi), was = s.idx; s.act = [...e.map(v => clamp(v * 12, -speed, speed)), 0, 0, clamp(turn * 3, -1, 1), shut ? 1 : -1];
    for (let i = 0; i < 3; i++) { s.vel[i] += (s.act[i] * STEP - s.vel[i]) * .55; s.tcp[i] += s.vel[i]; } s.vel[3] += (s.act[5] * .075 - s.vel[3]) * .55; s.psi += s.vel[3];
    const w = s.held || s.idx === 3 ? driver(o.w || .0125) : .8; s.finger += clamp((shut ? w : 0) - s.finger, -.12, .12); s.k++;
    if (s.held) { const h = s.hold, c = Math.cos(s.psi - h[3]), n = Math.sin(s.psi - h[3]); o.x = s.tcp[0] + h[0] * c - h[1] * n; o.y = s.tcp[1] + h[0] * n + h[1] * c; o.z = s.tcp[2] + h[2]; o.yaw = h[4] + s.psi - h[3]; }
    if (s.idx < 9 && s.k > min && Math.hypot(...e) < tol && Math.abs(turn) < .03 + (s.idx === 0 ? .3 : 0)) {
      s.idx++; s.k = 0;
      if (was === 3) { s.held = o; o.under = null; s.at = [s.tcp[0], s.tcp[1]]; s.hold = [o.x - s.tcp[0], o.y - s.tcp[1], o.z - s.tcp[2], s.psi, o.yaw]; }
      if (was === 6) { s.held = null; o.vz = 0; }
      if (s.idx === 9) s.ok = o.under === t;
    }
  };
  s.fall = dt => s.obj.forEach(o => { if (o === s.held) return; const z = rest(o); if (o.z > z + 1e-5) { o.vz += 9.81 * dt; o.z = Math.max(z, o.z - o.vz * dt); } else { o.z = z; o.vz = 0; } });
  // Drag an object across the table. It slides around its neighbours and takes along whatever sits on it.
  s.drag = (o, x, y) => {
    if (o === s.held || (s.idx >= 3 && s.idx < 9 && s.idx !== 5 && (o.id === s.task.pick || o.id === s.task.put))) return; const from = [o.x, o.y], ride = s.obj.filter(b => b.under === o && b !== o), solid = s.obj.filter(b => b !== o && !ride.includes(b) && b.under == null && b !== s.held);
    let p = inside([x, y]); const push = b => Math.hypot(p[0] - b.x, p[1] - b.y) - o.r - b.r - .022;
    for (let n = 0; n < 8; n++) for (const b of solid) { const d = push(b); if (d < 0) { const l = Math.hypot(p[0] - b.x, p[1] - b.y) || 1; p = inside([p[0] - (p[0] - b.x) / l * d, p[1] - (p[1] - b.y) / l * d]); } }
    if (solid.some(b => push(b) < -.001)) return; [o.x, o.y] = p; ride.forEach(b => { b.x += p[0] - from[0]; b.y += p[1] - from[1]; }); if (o.under) { o.under = null; o.z = 0; } if (!s.held && s.idx < 9 && s.idx > 2) s.idx = 0;
  };
  s.choose = t => { const change = t.scene !== s.task.scene || !s.obj.length; s.task = t; if (change) s.load(FIRST[t.scene]); else if (s.held || get(t.pick).under === get(t.put) || s.grasp().room < .004) s.load(FIRST[t.scene]); s.start(); };
  s.load(FIRST.spatial); return s;
}

// ---------- looks ----------
const pack = (base, ink, lines, dots) => paintOn(512, 340, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); if (dots) { const r = rng(5); for (let i = 0; i < 26; i++) { const x = r() * w, y = h * .62 + r() * h * .36, q = 17 + r() * 12; g.fillStyle = '#b9793a'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = '#4a2816'; for (let k = 0; k < 5; k++) g.fillRect(x + (r() - .5) * q * 1.2, y + (r() - .5) * q * 1.2, 5, 5); } } else { g.fillStyle = ink; g.globalAlpha = .9; g.fillRect(0, h * .78, w, h * .1); g.globalAlpha = 1; } g.fillStyle = ink; g.textAlign = 'center'; g.font = '800 74px Archivo, sans-serif'; lines.forEach((t, i) => g.fillText(t, w / 2, h * (dots ? .4 : .36) + i * 76 - (lines.length - 1) * 20, w * .9)); });
const lathe = (p, n = 72) => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), n).rotateX(Q);
const carton = ([x, y], h, base, ink, lines, dots) => { const g = rbox(x, y, h, .0016, 2), side = look.plastic(base, { roughness: .6, bumpMap: null }), top = look.plastic('#ffffff', { roughness: .5, map: pack(base, ink, lines, dots), bumpMap: null }); g.translate(0, 0, h / 2); const m = part(g, [side, side, side, side, top, side]); return m; };
function basket([x, y], h) {
  const ring = (a, b, r) => { const s = new THREE.Shape(), u = a / 2, v = b / 2; s.moveTo(-u + r, -v); s.lineTo(u - r, -v); s.absarc(u - r, -v + r, r, -Q, 0); s.lineTo(u, v - r); s.absarc(u - r, v - r, r, 0, Q); s.lineTo(-u + r, v); s.absarc(-u + r, v - r, r, Q, 2 * Q); s.lineTo(-u, -v + r); s.absarc(-u + r, -v + r, r, 2 * Q, 3 * Q); return s; };
  const weave = paintOn(128, 128, g => { g.fillStyle = '#5d3d1f'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const q = g.createLinearGradient(0, i * 32, 0, i * 32 + 30); q.addColorStop(0, '#8d6234'); q.addColorStop(.5, '#d6a868'); q.addColorStop(1, '#8d6234'); g.fillStyle = q; g.fillRect(j * 32 + (i % 2) * 16 - 16, i * 32 + 1, 29, 29); if (j === 3) g.fillRect(4 * 32 + (i % 2) * 16 - 16, i * 32 + 1, 29, 29); } });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(26, 26); const m = look.plastic('#ffffff', { map: weave, bumpMap: weave, bumpScale: 1.5, roughness: .8 }), g = new THREE.Group(), s = ring(x, y, .03); s.holes.push(ring(x - .014, y - .014, .024)); const e = ring(x + .008, y + .008, .033); e.holes.push(ring(x - .018, y - .018, .022)); const o = { bevelSize: .0015, bevelThickness: .0015, bevelSegments: 2, curveSegments: 10 };
  g.add(part(new THREE.ExtrudeGeometry(s, { depth: h - .004, ...o }), m), part(new THREE.ExtrudeGeometry(e, { depth: .007, ...o }), m, [0, 0, h - .009]), part(new THREE.ExtrudeGeometry(ring(x - .01, y - .01, .026), { depth: .004, bevelEnabled: false }), m)); return g;
}
function thing(o) {
  if (o.kind === 'bowl') return part(lathe([[0, .001], [.028, 0], [.031, .002], [.0335, .003], [.044, .012], [.0515, .026], [.0555, .04], [.0575, .053], [.057, .0548], [.0555, .054], [.053, .04], [.0485, .027], [.041, .0155], [.03, .0075], [0, .006]]), look.plastic('#0b0c0e', { roughness: .2, clearcoat: .8, clearcoatRoughness: .12, bumpMap: null, side: THREE.DoubleSide }));
  if (o.kind === 'plate') { const g = new THREE.Group(), m = look.plastic('#ece8df', { roughness: .22, clearcoat: .7, clearcoatRoughness: .1, bumpMap: null, side: THREE.DoubleSide }); g.add(part(lathe([[0, .002], [.05, .002], [.054, 0], [.058, .002], [.078, .0085], [.0965, .0175], [.0975, .019], [.096, .0197], [.077, .0118], [.06, .0068], [.055, .0062], [0, .006]], 96), m), part(lathe([[.0845, .0152], [.0915, .0181]], 96), look.plastic('#b1493a', { roughness: .25, clearcoat: .7, bumpMap: null, side: THREE.DoubleSide }))); return g; }
  if (o.kind === 'ramekin') { const g = lathe([[0, .001], [.035, 0], [.037, .002], [.037, .034], [.0405, .036], [.042, .039], [.041, .042], [.0385, .042], [.0365, .038], [.034, .008], [.03, .005], [0, .005]], 120), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, y); if (r > .0366 && z < .035 && z > .0015) { const k = 1 + .028 * Math.abs(Math.sin(Math.atan2(y, x) * 15)); p.setXY(i, x * k, y * k); } } g.computeVertexNormals(); return part(g, look.plastic('#f1efe9', { roughness: .22, clearcoat: .8, clearcoatRoughness: .1, bumpMap: null, side: THREE.DoubleSide })); }
  if (o.kind === 'cookies') return carton(o.box, o.h, '#e2b04a', '#4b2512', ['COOKIES'], true);
  if (o.kind === 'cheese') return carton(o.box, o.h, '#dfe9f2', '#1c4c8c', ['CREAM', 'CHEESE']);
  if (o.kind === 'pudding') return carton(o.box, o.h, '#4a2416', '#f0d3a4', ['CHOCOLATE', 'PUDDING']);
  if (o.kind === 'butter') return carton(o.box, o.h, '#f3e2a0', '#a0412d', ['BUTTER']);
  return basket(o.box, o.h);
}
function room(W) { // table, pedestal and floor
  const top = look.plastic('#ffffff', { map: wood(), roughness: .5, clearcoat: .25, clearcoatRoughness: .4, bumpMap: null }), leg = look.anodized({ color: '#23292d' }), edge = look.plastic('#8a5c34', { roughness: .6, bumpMap: null }), D = .75;
  W.add(part(rbox(.86, 1.3, .034, .005, 3), [edge, edge, edge, edge, top, edge], [.61, 0, -.017])); const legs = new THREE.InstancedMesh(rbox(.05, .05, D - .034, .004), leg, 4), rail = new THREE.InstancedMesh(rbox(.03, 1.14, .05, .003), leg, 2), m = new THREE.Matrix4(); legs.castShadow = legs.receiveShadow = rail.castShadow = true;
  [[.23, .59], [.23, -.59], [.99, .59], [.99, -.59]].forEach(([x, y], i) => legs.setMatrixAt(i, m.makeTranslation(x, y, -(D + .034) / 2))); [.23, .99].forEach((x, i) => rail.setMatrixAt(i, m.makeTranslation(x, 0, -.06))); W.add(legs, rail);
  const post = look.paint('#3b444a', { roughness: .5 }); W.add(part(new THREE.CylinderGeometry(.105, .105, .02, 48).rotateX(Q), look.aluminium(), [0, 0, -.01]), part(rbox(.15, .15, D - .04, .008), post, [0, 0, -.02 - (D - .04) / 2]), part(rbox(.42, .42, .02, .004), post, [0, 0, -D + .01]));
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0055, .0055, .007, 6).rotateX(Q), look.steel(), 8); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .4; bolts.setMatrixAt(i, m.makeTranslation(.092 * Math.cos(a), .092 * Math.sin(a), .002)); } W.add(bolts);
  const f = part(new THREE.CircleGeometry(6, 64), look.plastic('#1e282f', { roughness: .85, roughnessMap: tex('worn', 8), bumpMap: tex('speckle', 40), bumpScale: .2 }), [.4, 0, -D]); f.castShadow = false; W.add(f);
}

// ---------- the picture-in-picture panel, drawn on the same canvas ----------
// A column on the left on wide views, a strip along the bottom on narrow ones.
function panel(stage) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), sq = new THREE.PlaneGeometry(1, 1).translate(.5, -.5, 0), P = { scene, cam };
  const quad = (m, z) => { const o = new THREE.Mesh(sq, m); o.position.z = z; o.renderOrder = z; m.depthTest = false; scene.add(o); return o; };
  const views = [0, 1].map(() => new THREE.WebGLRenderTarget(256, 256, { samples: 4, type: THREE.HalfFloatType })), back = quad(new THREE.MeshBasicMaterial({ color: '#041019', transparent: true, opacity: .8, toneMapped: false }), 0);
  const pics = views.map(v => quad(new THREE.MeshBasicMaterial({ map: v.texture, transparent: true }), .1));
  const sheet = () => { const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const o = quad(new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), .2); return { c, t, o, g: c.getContext('2d') }; };
  const say = sheet(), bars = sheet(), tags = sheet(); let w = 0, h = 0, k = 1, a = 0, bw = 0, cap = 0, words = '', barAt = [0, 0];
  const put = (o, x, y, sx, sy) => { o.position.x = x; o.position.y = h - y; o.scale.set(sx, sy, 1); }, d = () => Math.min(2, devicePixelRatio || 1), font = (g, s, b = 560) => { g.font = `${b} ${s}px Archivo, sans-serif`; };
  const size = (s, x, y, sx, sy) => { const W = Math.round(sx * d()), H = Math.round(sy * d()); if (s.c.width !== W || s.c.height !== H) { s.c.width = W; s.c.height = H; s.t.dispose(); } s.g.setTransform(d(), 0, 0, d(), 0, 0); s.g.clearRect(0, 0, sx, sy); put(s.o, x, y, sx, sy); };
  P.layout = text => {
    w = stage.view.clientWidth; h = stage.view.clientHeight; cam.right = w; cam.top = h; cam.updateProjectionMatrix(); words = text; const tall = w > 640; k = clamp(w / 900, .82, 1.5); cap = 20 * k;
    a = tall ? Math.min(168 * k, (h - 26 - 3 * cap) / 3) : Math.min(142 * k, (w - 36 - w * .36) / 2); bw = tall ? a : Math.min(190 * k, w * .36); const y = tall ? 10 + cap : h - 10 - a, X = i => 10 + (tall ? 0 : i * (a + 8)), Y = i => y + (tall ? i * (a + cap + 3) : 0); barAt = [X(2), Y(2)];
    put(back, 6, Y(0) - cap - 4, tall ? a + 8 : 2 * a + bw + 24, tall ? 3 * (a + cap) + 14 : a + cap + 8); pics.forEach((p, i) => put(p, X(i), Y(i), a, a));
    const tw = tall ? a : 2 * a + bw + 16, th = tall ? Y(2) - y + cap : cap; size(tags, 10, y - cap, tw, th); font(tags.g, 12.5 * k); tags.g.fillStyle = '#c4d6de'; ['Table camera', 'Wrist camera', 'Action'].forEach((t, i) => tags.g.fillText(t, X(i) - 8, Y(i) - y + cap * .72)); tags.t.needsUpdate = true;
    const sx = tall ? 14 + a + 8 : 10; stage.cam.setViewOffset(w, h, tall ? -(a + 14) / 2 : 0, tall ? 0 : (a + cap - 40) / 2, w, h);
    const g = say.g, F = 16 * k, max = Math.min(w - sx - 10, 620 * k), L = []; font(g, F, 600); let line = ''; for (const q of ('“' + text + '”').split(' ')) { if (g.measureText(line + ' ' + q).width > max - 24 * k && line) { L.push(line); line = q; } else line = line ? line + ' ' + q : q; } L.push(line); const sw = Math.max(...L.map(t => g.measureText(t).width), 120 * k) + 24 * k, sh = L.length * F * 1.28 + 32 * k;
    size(say, sx, tall ? 6 : 10, sw, sh); g.fillStyle = 'rgba(4,16,25,.8)'; g.beginPath(); g.roundRect(0, 0, sw, sh, 8); g.fill(); font(g, 12.5 * k); g.fillStyle = '#c4d6de'; g.fillText('Instruction', 12 * k, 18 * k); font(g, F, 600); g.fillStyle = C.sun; L.forEach((t, i) => g.fillText(t, 12 * k, 20 * k + F * (1.0 + i * 1.28))); say.t.needsUpdate = true; P.bars();
  };
  const now = [0, 0, 0, 0, 0, 0, -1], N = ['dx', 'dy', 'dz', 'roll', 'pitch', 'yaw', 'grip'];
  P.bars = act => {
    if (act) now.splice(0, 7, ...act); const g = bars.g, r = a / 7, lab = 40 * k, num = 36 * k, x0 = lab, span = bw - lab - num - 4; size(bars, ...barAt, bw, a);
    N.forEach((n, i) => { const y = i * r, v = now[i], m = x0 + span / 2; font(g, Math.min(13 * k, r * .82)); g.fillStyle = '#d9ecef'; g.textAlign = 'left'; g.fillText(n, 2, y + r * .68); g.fillStyle = 'rgba(217,236,239,.14)'; g.fillRect(x0, y + r * .28, span, r * .44); g.fillStyle = i === 6 ? C.mint : C.sun; g.fillRect(Math.min(m, m + v * span / 2), y + r * .28, Math.max(1.5, Math.abs(v) * span / 2), r * .44); g.fillStyle = '#d9ecef'; g.textAlign = 'right'; g.fillText((v < -.004 ? '−' : '') + Math.abs(v).toFixed(2), bw - 3, y + r * .68); });
    bars.t.needsUpdate = true;
  };
  P.shoot = (i, world, eye) => { stage.r.setRenderTarget(views[i]); stage.r.render(world, eye); stage.r.setRenderTarget(null); };
  P.draw = () => { if (w !== stage.view.clientWidth || h !== stage.view.clientHeight) P.layout(words); stage.r.autoClear = false; stage.r.clearDepth(); stage.r.render(scene, cam); stage.r.autoClear = true; };
  return P;
}

export default async function (root) {
  const s = stage3d(root, { dist: 16.5, el: .4, az: .8, target: [3.7, 2.15, -.1], min: 7, max: 26, bg: '#0b1b26' }), ui = controls(root), sim = world(), A = ur5e(), W = new THREE.Group(); s.scene.fog = new THREE.Fog('#0b1b26', 24, 60);
  W.rotation.x = -Q; W.scale.setScalar(10); s.scene.add(W); room(W); W.add(A); await Promise.all([A.ready, document.fonts?.ready]);
  const mesh = {}, shown = o => { const k = o.id + o.kind; if (!mesh[k]) { mesh[k] = thing(o); mesh[k].userData.id = o.id; W.add(mesh[k]); } return mesh[k]; };
  const hud = panel(s), eye = [new THREE.PerspectiveCamera(45, 1, .1, 80), new THREE.PerspectiveCamera(75, 1, .05, 40)], v = new THREE.Vector3(), u = new THREE.Vector3(); eye[0].position.set(12.2, 7.1, 0); eye[0].lookAt(4.1, .4, 0);
  const base = s.render; let last, frame = 0, bank = 0, idle = true, rest = 0, turn = 0;
  const shoot = i => { if (i) { A.eye.getWorldPosition(eye[1].position); A.pinch.getWorldPosition(v); u.copy(eye[1].position).sub(v).setY(0).normalize(); eye[1].up.copy(u).negate(); eye[1].lookAt(v); } hud.shoot(i, s.scene, eye[i]); };
  s.render = () => { s.r.shadowMap.autoUpdate = false; s.r.shadowMap.needsUpdate = true; base(); if (frame++ % 3 === 0) shoot(frame % 2); hud.draw(); };
  const snap = () => ({ tcp: [...sim.tcp], psi: sim.psi, f: sim.finger, o: sim.held && [sim.held, sim.held.x, sim.held.y, sim.held.z, sim.held.yaw] });
  const show = t => {
    const n = snap(), p = last || n, tcp = n.tcp.map((a, i) => lerp(p.tcp[i], a, t)), psi = lerp(p.psi, n.psi, t); A.pose(ik(...tcp, psi).q); A.grip(lerp(p.f, n.f, t)); for (const k in mesh) mesh[k].visible = false;
    sim.obj.forEach(o => { const m = shown(o); m.visible = true; let q = [o.x, o.y, o.z, o.yaw]; if (n.o && n.o[0] === o && p.o && p.o[0] === o) q = q.map((a, i) => lerp(p.o[i + 1], a, t)); m.position.set(q[0], q[1], q[2]); m.rotation.z = q[3]; }); W.updateMatrixWorld(true);
  };
  const go = t => { sim.choose(t); last = null; hud.layout(t.text); pick?.set(TASKS.indexOf(t)); };
  const act = fn => () => { idle = false; fn(); }; let pick;
  pick = ui.choice('Instruction', TASKS.map((t, i) => [i, t.text]), 0, i => { idle = false; go(TASKS[i]); }); root.querySelectorAll('.seg button').forEach(b => { b.style.textAlign = 'left'; b.style.width = '100%'; });
  ui.buttons(['Run again', act(() => go(sim.task)), 1], ['New layout', act(() => { sim.shuffle(); last = null; sim.start(); })]);
  const r1 = ui.read('Step', 'sun'), r2 = ui.read('Gripper x, y, z'), r3 = ui.read('Gap between fingers'), r4 = ui.read('Actions sent'), cm = x => String(Math.round(x * 100) || 0).replace('-', '−');
  const reads = () => { r1(sim.steps ? STAGES[sim.idx] : 'Ready'); r2(sim.tcp.map(cm).join(', ') + ' cm'); r3((gap(sim.finger) * 1000).toFixed(0) + ' mm'); r4(String(sim.steps)); };

  // Drag objects across the table.
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), hit = new THREE.Vector3(), off = [0, 0]; let grabbed = null;
  const over = e => { const h = s.ray(e).intersectObjects(sim.obj.map(shown), true)[0]; if (!h) return null; let m = h.object; while (!m.userData.id) m = m.parent; const o = sim.get(m.userData.id); return o === sim.held ? null : { o, y: h.point.y }; };
  s.grab = e => { const h = over(e); if (!h) return; idle = false; grabbed = h.o; plane.constant = -h.y; s.ray(e).ray.intersectPlane(plane, hit); off[0] = grabbed.x - hit.x / 10; off[1] = grabbed.y + hit.z / 10; s.cv.setPointerCapture(e.pointerId); return true; };
  s.cv.addEventListener('touchstart', e => { if (grabbed) e.preventDefault(); }, { passive: false });
  s.cv.addEventListener('pointermove', e => { if (!e.buttons) grabbed = null; if (!grabbed) { s.cv.style.cursor = !e.buttons && over(e) ? 'pointer' : ''; return; } if (s.ray(e).ray.intersectPlane(plane, hit)) sim.drag(grabbed, hit.x / 10 + off[0], -hit.z / 10 + off[1]); });
  ['pointerup', 'pointercancel'].forEach(k => s.cv.addEventListener(k, () => { grabbed = null; }));

  const tick = dt => {
    bank += dt; while (bank > 1 / HZ) { bank -= 1 / HZ; last = snap(); sim.step(); hud.bars(sim.act); } sim.fall(dt); show(bank * HZ); reads();
    if (idle && sim.idx === 9 && (rest += dt) > (turn ? 2.2 : .6)) { rest = 0; go(TASKS[turn++ % TASKS.length]); }
  };
  hud.layout(sim.task.text); if (still) { sim.start(); for (let i = 0; i < 74; i++) sim.step(); hud.bars(sim.act); }
  show(1); reads(); base(); shoot(0); shoot(1); s.render(); loop(s.view, dt => { tick(dt); s.render(); });
}
