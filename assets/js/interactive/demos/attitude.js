// Attitude estimation with a textbook nonlinear complementary filter (Mahony et al., 2008): gyro integration corrected by
// the gravity and magnetic-field directions, with online gyro-bias estimation. Generic illustration, not lab code or results.
import { THREE, C, stage3d, loop, controls, gauss, clamp, still } from '../stage.js';
import { quad } from '../models.js';
import { ghost } from '../models/quad.js';
import { arena, arenaLight } from '../models/arena.js';
import { label } from './label.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Quat = () => new THREE.Quaternion(), D = Math.PI / 180, H = 1 / 240, RANGE = 250 * D;
const UP = V(0, 1, 0), FIELD = V(.8, -.6, 0).normalize(), BIASDIR = V(1, -.8, .5).normalize();

export function makeSim() {
  const S = { bias: 6, noise: .1, kp: 1.5, acc: true, mag: true, q: Quat(), f: Quat(), g: Quat(), bh: V(), t: 0 };
  const w = V(), gy = V(), e = V(), z = V(), n = V(), ax = V(), spin = V(), eu = new THREE.Euler(), qd = Quat(), dq = Quat(), qi = Quat(), fi = Quat();
  const jitter = () => n.set(gauss(), gauss(), gauss()).multiplyScalar(S.noise), turn = (o, r, dt) => { const a = r.length() * dt; if (a > 1e-9) o.multiply(dq.setFromAxisAngle(ax.copy(r).normalize(), a)).normalize(); };
  const wanted = () => qd.setFromEuler(eu.set(.5 * Math.sin(S.t * .9), .35 * S.t, .45 * Math.cos(S.t * .6), 'YXZ'));
  S.reset = () => { spin.set(0, 0, 0); S.bh.set(0, 0, 0); S.q.copy(wanted()); S.g.copy(S.q); S.f.copy(S.q).multiply(dq.setFromAxisAngle(ax.set(.6, .6, .5).normalize(), 40 * D)); };
  S.shove = r => { if (r) spin.copy(r); else spin.set(gauss(), .5 * gauss(), gauss()).normalize().multiplyScalar(13); };
  S.sensors = m => { S.acc = m !== 'none'; S.mag = m === 'both'; S.bh.set(0, 0, 0); }; // the bias estimate starts over with each sensor set
  S.step = () => {
    S.t += H; spin.multiplyScalar(Math.exp(-H * 1.6));
    qi.copy(S.q).invert().multiply(wanted()); if (qi.w < 0) qi.set(-qi.x, -qi.y, -qi.z, -qi.w); w.set(qi.x, qi.y, qi.z).multiplyScalar(5).add(spin); turn(S.q, w, H); // hover controller plus the shove
    gy.copy(w).addScaledVector(BIASDIR, S.bias * D).add(jitter()); gy.set(clamp(gy.x, -RANGE, RANGE), clamp(gy.y, -RANGE, RANGE), clamp(gy.z, -RANGE, RANGE)); turn(S.g, gy, H);
    e.set(0, 0, 0); qi.copy(S.q).invert(); fi.copy(S.f).invert();
    for (const [on, r] of [[S.acc, UP], [S.mag, FIELD]]) if (on) { z.copy(r).applyQuaternion(qi).add(jitter()).normalize(); e.add(z.cross(ax.copy(r).applyQuaternion(fi))); }
    S.bh.addScaledVector(e, -.2 * S.kp * H); turn(S.f, gy.sub(S.bh).addScaledVector(e, S.kp), H);
  };
  const a = V(), b = V();
  S.tilt = () => a.copy(UP).applyQuaternion(qi.copy(S.q).invert()).angleTo(b.copy(UP).applyQuaternion(fi.copy(S.f).invert())) / D;
  S.heading = () => { qi.copy(S.q).multiply(fi.copy(S.f).invert()); const h = 2 * Math.atan2(qi.y, qi.w) / D; return Math.abs(h > 180 ? h - 360 : h < -180 ? h + 360 : h); };
  S.gyro = () => S.q.angleTo(S.g) / D; S.biasFound = () => S.bh.dot(BIASDIR) / D;
  S.reset(); return S;
}

export default async function (root) {
  const s = stage3d(root, { dist: 5.5, el: .24, az: 1.1, min: 3.2, max: 11, bg: '#0a141b' }), ui = controls(root), S = makeSim();
  const room = arena({ size: 12, height: 3.7, ring: 4.2 }); s.scene.add(room);
  const pale = new THREE.MeshBasicMaterial({ color: C.foam, transparent: true, opacity: .17, depthWrite: false });
  let T0; const make = (color, name, truth) => {
    const g = new THREE.Group(), q = quad(color, { frame: 'carbon' }), tag = label(name, color, .15); q.scale.setScalar(1.2); g.add(q, tag); q.spin(.01);
    let o = null; if (!truth) { o = new THREE.Group(); const m = ghost(T0, pale); m.scale.setScalar(1.2); o.add(m); g.add(o); } else T0 = q;
    s.scene.add(g); return { g, q, o, tag };
  };
  const T = make(C.foam, 'Real drone', true), F = make(C.sun, 'Filter'), G = make(C.coral, 'Gyro only'), row = [F, T, G];
  // What the reference sensors measure, drawn on the real drone.
  const marks = [], arrow = (dir, color, name) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, transparent: true }), a = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .8, 8).translate(0, .4, 0), m), b = new THREE.Mesh(new THREE.ConeGeometry(.045, .13, 14).translate(0, .85, 0), m), t = label(name, color, .11); a.quaternion.setFromUnitVectors(UP, dir); b.quaternion.copy(a.quaternion); t.position.copy(dir).multiplyScalar(1.03); g.add(a, b, t); T.g.add(g); marks.push(g); return on => { m.opacity = t.material.opacity = on ? 1 : .15; }; };
  const grav = arrow(V(0, -1, 0), C.mint, 'gravity'), field = arrow(FIELD, '#7cc4f0', 'magnetic field'), show = () => { grav(S.acc); field(S.mag); };
  ui.choice('Sensors correcting the gyro', [['both', 'Accelerometer and compass'], ['acc', 'Accelerometer only'], ['none', 'None']], 'both', v => { S.sensors(v); show(); });
  ui.slider('Gyro bias', { min: 0, max: 20, step: .5, value: S.bias, unit: '°/s' }, v => { S.bias = v; });
  ui.slider('Sensor noise', { min: 0, max: .5, step: .01, value: S.noise, fmt: v => v < .05 ? 'low' : v < .25 ? 'medium' : 'high' }, v => { S.noise = v; });
  ui.slider('Trust in those sensors', { min: 0, max: 6, step: .1, value: S.kp }, v => { S.kp = v; });
  ui.buttons(['Give it a shove', () => S.shove(), 1], ['Restart', S.reset]);
  // Tapping a drone pushes it at that point.
  let tap = null; const p = V(), r = V();
  s.cv.addEventListener('pointerdown', e => { const h = s.ray(e).intersectObjects(row.map(o => o.q))[0], o = h && row.find(o => { let n = h.object; while (n && n !== o.g) n = n.parent; return n; }); tap = o && { x: e.clientX, y: e.clientY, w: r.copy(h.point).sub(o.g.position).cross(s.ray(e).ray.direction).clone() }; });
  s.cv.addEventListener('pointerup', e => { if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 6 && tap.w.length() > .02) S.shove(tap.w.normalize().multiplyScalar(13).applyQuaternion(S.q.clone().invert())); tap = null; });
  const rt = ui.read('Filter tilt error', 'sun'), rh = ui.read('Filter heading error', 'sun'), rg = ui.read('Gyro-only error'), rb = ui.read('Bias found'); let carry = 0, frame = 0; if (still) for (let i = 0; i < 2400; i++) S.step(); if (s.cam.aspect < 1) s.o.dist = 7.6;
  loop(s.view, dt => {
    carry += dt; while (carry >= H) { S.step(); carry -= H; }
    const tall = s.cam.aspect < 1, az = s.o.az; s.o.el = Math.max(.03, s.o.el); marks.forEach(g => { const t = g.children[2], w = t.userData.w ||= t.scale.clone(); g.scale.setScalar(tall ? .74 : 1); t.scale.copy(w).multiplyScalar(tall ? 1.8 : 1); }); marks[1].children[2].position.set(...(tall ? [1.4, -.62, 0] : [.824, -.618, 0])); const floor = tall ? -3.1 : -1.55; if (room.position.y !== floor) { room.position.y = floor; arenaLight(s, floor, tall ? 3.4 : 3.8); }
    row.forEach((o, i) => { const k = i - 1; if (tall) o.g.position.set(0, -k * 1.95 - .1, 0); else o.g.position.set(k * 2.05 * Math.sin(az), 0, -k * 2.05 * Math.cos(az)); o.tag.position.set(0, tall ? .72 : .95, 0); o.q.spin(dt); });
    T.q.quaternion.copy(S.q); F.q.quaternion.copy(S.f); G.q.quaternion.copy(S.g); F.o.quaternion.copy(S.q); G.o.quaternion.copy(S.q);
    if (frame++ % 6 === 0) { const a = S.tilt(), h = S.heading(), g = S.gyro(); rt(a.toFixed(1) + '°', a > 15); rh(h.toFixed(1) + '°', h > 15); rg(g.toFixed(0) + '°', g > 15); rb(S.acc && S.kp ? `${S.biasFound().toFixed(1)} of ${S.bias.toFixed(1)}°/s` : 'needs a sensor'); }
    s.render();
  });
}
