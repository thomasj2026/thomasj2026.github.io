// A quadrotor flying a helix or a figure-8 between motion-capture cameras. The vehicle, controller and filter are in fly.js; this file draws them.
// Generic textbook methods, not lab code or results.
import { THREE, C, stage3d, loop, controls, line, text, clamp, still } from '../stage.js';
import { quad } from '../models.js';
import { ghost } from '../models/quad.js';
import { arena, arenaLight } from '../models/arena.js';
import { flight, PATHS, PERIOD } from './fly.js';
const H = 1 / 400, BIG = .85;
export default async function (root) {
  const s = stage3d(root, { target: [0, 1.6, 0], dist: 6.5, el: .25, az: .95, min: 2.2, max: 11, bg: '#0a141b' }), ui = controls(root), S = flight(), room = arena({ size: 9, height: 3.9, ring: 3 }), { scene, o } = s; scene.add(room); arenaLight(s, 0, 4); scene.children.find(q => q.isDirectionalLight).shadow.camera.updateProjectionMatrix();
  const Q = quad(C.sun), pale = new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .2, depthWrite: false }), E = new THREE.Group(); Q.scale.setScalar(BIG); Q.spin(.01); { const m = ghost(Q, pale); m.scale.setScalar(BIG); E.add(m); } scene.add(Q, E);
  // Wanted path, flown trail, and the three axes the filter believes in
  const want = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: .6, toneMapped: false })), trail = line(C.sun, 520, .95), aim = new THREE.Mesh(new THREE.SphereGeometry(.035, 16, 12), new THREE.MeshBasicMaterial({ color: C.mint, toneMapped: false })); scene.add(want, trail, aim);
  const plot = k => { const N = k === 'helix' ? 260 : 120, p = []; for (let i = 0; i <= N; i++) p.push(new THREE.Vector3(...PATHS[k](i / N * PERIOD[k] / (k === 'helix' ? 2 : 1)))); want.geometry.dispose(); want.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), N * 2, .009, 6); }; plot('helix');
  for (const [v, c] of [[[1, 0, 0], '#ff6b4a'], [[0, 0, 1], '#5fd6b4'], [[0, 1, 0], '#6db8ff']]) { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), d = new THREE.Vector3(...v), a = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .42, 8).translate(0, .21, 0), m), b = new THREE.Mesh(new THREE.ConeGeometry(.024, .07, 12).translate(0, .44, 0), m); a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); b.quaternion.copy(a.quaternion); E.add(a, b); }
  // Sight lines from the cameras to the markers
  const cams = room.cams, rp = new Float32Array(cams.length * 6), rays = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({ color: '#ff5a48', transparent: true, opacity: .3, depthWrite: false, blending: THREE.AdditiveBlending })); rays.frustumCulled = false; scene.add(rays);

  let auto = true, clock = 0; const mine = () => { auto = false; };
  const path = ui.choice('Path', [['helix', 'Helix'], ['eight', 'Figure-8']], 'helix', v => { mine(); fly(v); }), fly = v => { S.go(v); plot(v); path.set(v); };
  ui.choice('Position and tilt come from', [['both', 'Vicon and IMU'], ['pose', 'Vicon only'], ['imu', 'IMU only']], 'both', v => { mine(); S.sense(v); trail.clear(); });
  ui.slider('Flying speed', { min: .5, max: 3, step: .1, value: S.speed, fmt: v => v.toFixed(1) + ' m/s' }, v => { S.speed = v; });
  ui.slider('Vicon dropout, every 6 s', { min: 0, max: 3, step: .1, value: S.gap, fmt: v => v ? 'lasts ' + v.toFixed(1) + ' s' : 'none' }, v => { S.gap = v; });
  ui.slider('Vicon frames with swapped markers', { min: 0, max: .3, step: .01, value: S.bad, fmt: v => Math.round(v * 100) + '%' }, v => { S.bad = v; });
  ui.buttons(['Drop Vicon now', () => { mine(); S.block(S.gap || 1); }, 1], ['Shove it', () => { mine(); const a = Math.random() * 6.3; S.push(new THREE.Vector3(1.8 * Math.cos(a), .4, 1.8 * Math.sin(a))); }]);
  const rt = ui.read('Off the path'), re = ui.read('Estimate is off by', 'sun'), ra = ui.read('Tilt estimate off by', 'sun'), rc = ui.read('Vicon'), rl = ui.read('Last dropout'), rj = ui.read('Bad frames rejected');
  const over = document.createElement('canvas'), g = over.getContext('2d'); over.style.pointerEvents = 'none'; s.view.append(over); const log = [], N = 240; let tick = 0, carry = 0, frame = 0;

  const step = dt => {
    if (auto) { clock += dt; if (clock > 24) { clock = 0; fly(S.path === 'helix' ? 'eight' : 'helix'); } }
    carry += dt; while (carry >= H) { S.step(); carry -= H; } const b = S.believed(); if (S.fell === S.t) trail.clear();
    Q.position.copy(S.p); Q.quaternion.copy(S.q); Q.spin(dt); E.position.copy(b.p); E.quaternion.copy(b.q); aim.position.copy(S.ref); trail.push(S.p.x, S.p.y, S.p.z);
    const seen = S.lost <= 0; rays.visible = seen; if (seen) { cams.forEach((c, i) => { rp.set([c.x, c.y, c.z, S.p.x, S.p.y + .05, S.p.z], i * 6); }); rays.geometry.attributes.position.needsUpdate = true; rays.material.opacity = S.glitch > 0 ? .4 : .22; rays.material.color.set(S.glitch > 0 ? C.sun : '#ff5a48'); }
    if ((tick += dt) > 1 / 30) { tick = 0; log.push([S.track() * 100, S.off() * 100, seen, S.glitch > 0]); if (log.length > N) log.shift(); }
    if (frame++ % 8 === 0) { const t = S.track() * 100, e = S.off() * 100, a = S.tilt(); rt(t.toFixed(1) + ' cm', t > 25); re((e < 1 ? e.toFixed(2) : e.toFixed(1)) + ' cm', e > 10); ra(a.toFixed(1) + '°', a > 10); rc(S.mode === 'imu' ? 'switched off' : seen ? '8 cameras, 100 Hz' : `no frames, ${Math.max(0, S.blind).toFixed(1)} s left`, !seen); rl(S.last ? `drifted ${(S.last[1] * 100).toFixed(1)} cm in ${S.last[0].toFixed(1)} s` : 'none yet', S.last && S.last[1] > .3); rj(S.mode === 'both' ? `${S.est.rejected} of ${S.est.frames.toLocaleString('en-US')}` : 'no filter to check'); if (S.mode === 'imu') rj('–'); }
  };
  const chart = (W, H2) => { // both errors on a log scale, 0.2 mm to 3 m
    const small = W < 560, w = small ? W * .48 : clamp(W * .3, 220, 330), h = w * .42, a = W - w - 18, b = 36, x = i => a + (i + N - log.length) / (N - 1) * w, y = v => b + h * (1 - (Math.log10(clamp(v, .02, 300)) + 1.7) / 4.18), t = { size: small ? 11.5 : 13, color: '#c9d9e0' };
    g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(a - (small ? 44 : 50), 10, w + (small ? 54 : 62), h + 56, 10); g.fill(); text(g, 'Error, last 8 s', a, b - 10, { ...t, color: C.foam }); g.lineWidth = 1; for (const [v, n] of [[.1, '1 mm'], [1, '1 cm'], [10, '10 cm'], [100, '1 m']]) { g.strokeStyle = C.line; g.beginPath(); g.moveTo(a, y(v)); g.lineTo(a + w, y(v)); g.stroke(); text(g, n, a - 6, y(v) + 4, { ...t, size: t.size - 1, align: 'right' }); }
    log.forEach((r, i) => { if (!r[2]) { g.fillStyle = 'rgba(255,107,74,.2)'; g.fillRect(x(i), b, w / N + 1, h); } else if (r[3]) { g.fillStyle = 'rgba(255,184,28,.22)'; g.fillRect(x(i), b, w / N + .6, h); } });
    for (const [k, c] of [[0, C.mint], [1, C.sun]]) { g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); log.forEach((r, i) => g.lineTo(x(i), y(r[k]))); g.stroke(); } text(g, 'off the path', a, b + h + 16, { ...t, color: C.mint, weight: 600 }); const m = g.measureText('off the path').width; text(g, 'estimate', a + m + 14, b + h + 16, { ...t, color: C.sun, weight: 600 });
  };
  const draw = s.render; s.render = () => { const W = s.view.clientWidth, H2 = s.view.clientHeight, small = W < 560, d = Math.min(2, devicePixelRatio || 1); o.el = Math.max(.02, o.el); s.cam.setViewOffset(W, H2, W * (small ? 0 : .05), -H2 * (small ? .1 : .02), W, H2); draw(); if (over.width !== Math.round(W * d) || over.height !== Math.round(H2 * d)) { over.width = Math.round(W * d); over.height = Math.round(H2 * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H2); chart(W, H2); if (S.lost > 0) { const v = S.p.clone(); v.y += .42; v.project(s.cam); const n = S.mode === 'pose' ? 'No Vicon frames: flying blind' : S.mode === 'imu' ? 'IMU only' : 'No Vicon frames: flying on the IMU', f = { size: small ? 12.5 : 15, weight: 600, align: 'center', color: S.mode === 'both' ? C.sun : '#ff917a' }, X = clamp((v.x + 1) / 2 * W, 130, W - 130), Y = clamp((1 - v.y) / 2 * H2, 30, H2 - 20); g.font = `600 ${f.size}px Archivo,sans-serif`; const w = g.measureText(n).width + 20; g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(X - w / 2, Y - f.size - 4, w, f.size + 14, 6); g.fill(); text(g, n, X, Y + 1, f); } };
  if (s.cam.aspect < 1) o.dist = 8.6; if (still) for (let i = 0; i < 300; i++) step(1 / 30); loop(s.view, dt => { step(dt); s.render(); });
}
