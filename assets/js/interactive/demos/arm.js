// Closed-form IK for the AL5A, straight-line moves in 200 steps like the Arduino program.
// Targets are wrist positions (x forward, y left, z above the shoulder), 1 unit = 100 mm.
import { THREE, C, stage3d, loop, controls, line, lerp, clamp } from '../stage.js';
import { arm, part } from '../models.js';
export default async function (root) {
  const s = stage3d(root, { dist: 6.3, el: .4, az: .8, target: [.5, .78, .1], min: 3, max: 12, bg: '#0c2a3c' }), ui = controls(root), A = arm(); s.scene.add(A); await A.ready;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17465c', roughness: .9 })); floor.receiveShadow = true; s.scene.add(floor);
  const G = new THREE.PolarGridHelper(3.2, 12, 6, 72, '#2f718a', '#20596f'); G.position.y = .003; s.scene.add(G);
  const L = A.L, h0 = A.shoulder, MAX = L[0] + L[1] - .012, H = .24, LOW = H / 2 + L[2] - h0; // LOW: wrist height with a held block on the floor
  // Half ring at the wrist's height: how far the arm can reach from there.
  const reach = new THREE.Mesh(new THREE.RingGeometry(.994, 1, 96, 1, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .55, side: THREE.DoubleSide })); s.scene.add(reach);
  const yaw = p => Math.atan2(p[1], p[0]), home = [[1.35, .85], [1.55, -.25]], bin = [.35, -1.45];
  const blocks = [C.coral, C.sun].map(c => { const m = part(new THREE.BoxGeometry(H, H, H), new THREE.MeshStandardMaterial({ color: c, roughness: .5 })); m.vy = 0; return m; });
  const pad = new THREE.Mesh(new THREE.CircleGeometry(.36, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: .35 })); pad.position.set(bin[0], .008, -bin[1]); s.scene.add(...blocks, pad);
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
