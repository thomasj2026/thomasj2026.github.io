// Closed-form IK for the AL5A, straight-line moves in 200 steps like the Arduino program.
// Targets are wrist positions (x forward, y left, z above the shoulder), 1 unit = 100 mm.
import { THREE, C, stage3d, loop, controls, line, lerp, clamp } from '../stage.js';
import { look, rbox } from '../looks.js';
import { arm, part } from '../models.js';
import { board, paintOn, wires, wood } from '../models/arm.js';
// Workbench: plank top, a cutting mat with a 10 mm grid, the controller board and its cables.
function bench(scene) {
  const g = new THREE.Group(), edge = look.plastic('#8f6a43', { roughness: .6, bumpMap: null }), top = look.plastic('#ffffff', { map: wood(30, 52), roughness: .55, clearcoat: .2, clearcoatRoughness: .5, bumpMap: null }), W = 460, D = 440, k = 3;
  const mat = paintOn(W * k, D * k, (x, w, h) => { x.fillStyle = '#1f4a4c'; x.fillRect(0, 0, w, h); for (let i = 1; i < 45; i++) { x.strokeStyle = i % 5 ? 'rgba(200,232,226,.13)' : 'rgba(200,232,226,.34)'; x.lineWidth = i % 5 ? 1.5 : 2.5; const p = i * 10 * k; x.beginPath(); if (i < 46) { x.moveTo(p, 10 * k); x.lineTo(p, h - 10 * k); } if (i < 44) { x.moveTo(10 * k, p); x.lineTo(w - 10 * k, p); } x.stroke(); } x.strokeStyle = 'rgba(200,232,226,.5)'; x.lineWidth = 3; x.strokeRect(10 * k, 10 * k, w - 20 * k, h - 20 * k); });
  g.add(part(rbox(8.4, .34, 7, .03, 3), [edge, edge, top, edge, edge, edge], [.35, -.195, 0]), part(rbox(W / 100, .024, D / 100, .008), [1, 2, 3, 4, 5, 6].map((_, i) => look.rubber(i === 2 ? '#ffffff' : '#1f4a4c', i === 2 ? { map: mat, roughness: .75, bumpScale: .12 } : { bumpMap: null })), [1.35, -.0125, 0]));
  const b = board(); b.position.set(-1.62, -.025, .62); b.rotation.y = .5; g.add(b); const P = (...a) => new THREE.Vector3(...a);
  [[[-.575, .15, 0], [-.74, .09, .02], [-.95, .0, .2], [-1.25, .0, .28], [-1.46, .12, .33], [-1.6, .19, .37], [-1.63, .11, .43]], [[-.575, .13, .03], [-.72, .05, .1], [-.9, .0, .34], [-1.15, .0, .5], [-1.32, .1, .43], [-1.47, .19, .42], [-1.52, .11, .5]]].forEach(p => { const w = wires(40); w.set(p.map(q => P(...q))); g.add(w); });
  const usb = new THREE.CatmullRomCurve3([P(-1.95, .087, .33), P(-2.2, .06, .2), P(-2.5, .005, -.1), P(-2.6, .005, -.8), P(-3.3, .005, -1.6), P(-4.2, -.3, -1.9)]); g.add(part(new THREE.TubeGeometry(usb, 60, .022, 8), look.rubber('#1a1d20', { bumpMap: null })), part(rbox(.16, .075, .11, .012), look.plastic('#17191b'), [-1.99, .087, .305], [0, .5, 0])); scene.add(g);
}
export default async function (root) {
  const s = stage3d(root, { dist: 5.6, el: .38, az: .8, target: [.55, .62, .12], min: 2, max: 12, bg: '#0a1822' }), ui = controls(root), A = arm(); s.scene.add(A); await A.ready;
  bench(s.scene);
  const L = A.L, h0 = A.shoulder, MAX = L[0] + L[1] - .012, H = .24, LOW = H / 2 + L[2] - h0; // LOW: wrist height with a held block on the floor
  // Half ring at the wrist's height: how far the arm can reach from there.
  const reach = new THREE.Mesh(new THREE.RingGeometry(.994, 1, 96, 1, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .55, side: THREE.DoubleSide })); s.scene.add(reach);
  const yaw = p => Math.atan2(p[1], p[0]), home = [[1.35, .85], [1.55, -.25]], bin = [.35, -1.45];
  const blocks = ['#e2542f', '#f0aa1c'].map(c => { const m = part(rbox(H, H, H, .012, 2), look.printed(c, { roughness: .5 })); m.vy = 0; return m; });
const pad = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: paintOn(256, 256, g => { g.strokeStyle = '#5fd6b4'; g.lineWidth = 9; g.setLineDash([34, 17]); g.strokeRect(12, 12, 232, 232); }), transparent: true, opacity: .8 })); pad.position.set(bin[0], .012, -bin[1]); pad.rotation.y = yaw(bin); s.scene.add(...blocks, pad);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.1, 24, 16), new THREE.MeshBasicMaterial({ color: C.sun, depthTest: false, transparent: true, opacity: .95 })); knob.renderOrder = 5; s.scene.add(knob);
  const tr = line(C.sun, 900, .8); s.scene.add(tr);

  let w = [1.5, .6, .55], q = A.ik(...w), held = -1, shut = false, prog = null, grip = 1, limit = false, drag = false, wait = 0, idle = true;
  const tip = new THREE.Vector3();
  const place = () => blocks.forEach((b, i) => { b.position.set(home[i][0], H / 2, -home[i][1]); b.rotation.set(0, yaw(home[i]), 0); b.vy = 0; });
  // Nearest pose the arm can hold: in front of the base, clear of it, above the floor and inside full stretch.
  const fit = ([x, y, z]) => {
    z = clamp(z, LOW, 1.7); x = Math.max(x, .02); const r = Math.hypot(x, y), k = clamp(r, z < .75 ? .85 : .5, Math.sqrt(MAX * MAX - z * z)) / r; return [x * k, y * k, z];
  };
  const go = p => { const f = fit(p), n = A.ik(...f); limit = Math.hypot(f[0] - p[0], f[1] - p[1], f[2] - p[2]) > .004; if (!n || n[1] < 0 || n[1] > Math.PI) { limit = true; return; } w = f; q = n; };
  const show = () => { sx.show(w[0] * 100); sy.show(w[1] * 100); sz.show(w[2] * 100); };
  const user = p => { idle = false; prog = null; go(p); show(); };
  const sx = ui.slider('Reach forward, x', { min: 2, max: 195, value: 150, unit: ' mm' }, v => user([v / 100, w[1], w[2]])), sy = ui.slider('Side to side, y', { min: -195, max: 195, value: 60, unit: ' mm' }, v => user([w[0], v / 100, w[2]])), sz = ui.slider('Wrist height, z', { min: 27, max: 170, value: 55, unit: ' mm' }, v => user([w[0], w[1], v / 100]));

  const take = i => { held = i; shut = true; }, release = () => { held = -1; shut = false; };
  const near = () => blocks.findIndex(b => Math.hypot(b.position.x - tip.x, b.position.z - tip.z) < .14 && Math.abs(b.position.y - tip.y) < .13);
  const run = () => {
    idle = false; place(); release(); tr.clear(); prog = []; const up = 1.15, on = i => LOW + i * H; let c = [...w];
    const mv = p => { for (let i = 1; i <= 200; i++) prog.push([lerp(c[0], p[0], i / 200), lerp(c[1], p[1], i / 200), lerp(c[2], p[2], i / 200)]); c = p; };
    blocks.forEach((_, i) => { const [x, y] = home[i]; mv([x, y, up]); mv([x, y, on(0)]); prog.push(i); mv([x, y, up]); mv([...bin, up]); mv([...bin, on(i)]); prog.push(-1); mv([...bin, up]); }); mv([1.5, .6, .55]); prog.i = 0;
  };
  ui.buttons(['Run pick and place', run, 1], ['Close or open gripper', () => { idle = false; prog = null; if (shut) release(); else { shut = true; const n = near(); if (n >= 0) take(n); } }], ['Reset blocks', () => { idle = false; prog = null; release(); place(); tr.clear(); }]);
  const r1 = ui.read('Base θ1'), r2 = ui.read('Shoulder θ2'), r3 = ui.read('Elbow θ3'), rm = ui.read('Manipulability |det J|', 'sun'), dg = v => (v * 180 / Math.PI).toFixed(0) + '°';

  // Drag the wrist in the plane facing the camera, keeping the grab offset so nothing jumps.
  const plane = new THREE.Plane(), v = new THREE.Vector3(), hit = new THREE.Vector3(), off = new THREE.Vector3();
  const over = e => s.ray(e).ray.distanceToPoint(knob.position) < (e.pointerType === 'touch' ? .34 : .22);
  s.grab = e => {
    if (!over(e)) return; drag = true; idle = false; prog = null; s.cam.getWorldDirection(v); plane.setFromNormalAndCoplanarPoint(v, knob.position); s.ray(e).ray.intersectPlane(plane, hit); off.copy(knob.position).sub(hit); s.cv.setPointerCapture(e.pointerId); return true;
  };
  s.cv.addEventListener('touchstart', e => { if (drag) e.preventDefault(); }, { passive: false });
  s.cv.addEventListener('pointermove', e => { if (!e.buttons) drag = false; if (!drag) { s.cv.style.cursor = e.buttons || !over(e) ? '' : 'pointer'; return; } if (s.ray(e).ray.intersectPlane(plane, hit)) { hit.add(off); go([hit.x, -hit.z, hit.y - h0]); show(); } });
  ['pointerup', 'pointercancel'].forEach(k => s.cv.addEventListener(k, () => { drag = false; }));

  const settle = (b, dt) => { // gravity, onto the floor or the other block
    const o = blocks[b === blocks[0] ? 1 : 0], on = o !== blocks[held] && b.position.y > o.position.y + .1 && Math.abs(b.position.x - o.position.x) < .2 && Math.abs(b.position.z - o.position.z) < .2, y = on ? o.position.y + H : H / 2;
    if (b.position.y > y + 1e-4) { b.vy += 18 * dt; b.position.y = Math.max(y, b.position.y - b.vy * dt); } else { b.position.y = y; b.vy = 0; }
  };
  const step = dt => {
    if (prog) {
      if (wait > 0) wait -= dt; else for (let n = Math.ceil(dt * 270); n > 0 && prog.i < prog.length; n--) { const p = prog[prog.i++]; if (typeof p === 'number') { if (p >= 0) take(p); else release(); wait = .28; break; } go(p); }
      if (prog.i >= prog.length) prog = null; show();
    }
    A.pose(...q); A.tip(tip); grip += ((held >= 0 ? 0 : shut ? -.75 : 1) - grip) * Math.min(1, dt * 14); A.grip(grip);
    blocks.forEach((b, i) => { if (i === held) { b.position.copy(tip); b.rotation.y = q[0]; b.vy = 0; } else settle(b, dt); });
    if (prog) tr.push(tip.x, tip.y, tip.z);
    knob.position.set(w[0], h0 + w[2], -w[1]); knob.material.color.set(limit ? C.coral : C.sun); reach.position.y = h0 + w[2]; reach.scale.setScalar(Math.sqrt(MAX * MAX - w[2] * w[2]));
    const r = Math.hypot(w[0], w[1]), det = L[0] * L[1] * Math.sin(q[2]) * r; r1(dg(q[0])); r2(dg(q[1])); r3(dg(q[2])); rm(det.toFixed(2) + ' ×10⁶ mm³' + (limit ? ', at a limit' : ''), limit);
  };
  place(); step(0); s.render(); setTimeout(() => { if (idle) run(); }, 900);
  loop(s.view, dt => { step(dt); s.render(); });
}
