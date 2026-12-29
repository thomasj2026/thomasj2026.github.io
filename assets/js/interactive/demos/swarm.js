// Four drones, one GPS. Position and velocity Kalman filters with split covariance intersection and the four
// delayed-message strategies from InEKF-for-Drone-Swarms (estimators/base.py). Simplified: attitude is assumed known,
// so this is not the paper's DInEKF. All four strategies run side by side on the same noise and the same messages.
import { THREE, C, stage3d, loop, controls, line, gauss, clamp, still } from '../stage.js';
import { quad } from '../models.js';
import { ghost } from '../models/quad.js';
import { arena, arenaLight } from '../models/arena.js';
import { label } from './label.js';
export const STRATS = [['ignore', 'Ignore'], ['discard', 'Discard'], ['replay', 'Replay'], ['transport', 'Transport']];
// 50 Hz accelerometer (density SA, m/s²/√Hz), 5 Hz GPS (SG) on drone 0, 10 Hz messages with relative position (SR) around a ring.
const DT = .02, SA = .02, SG = .02, SR = .05, MAX_AGE = .1, KEEP = 60, NB = [[], [0, 2], [1, 3], [0, 2]], AX = [0, 1, 2];
const mm = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]], tr = A => [A[0], A[2], A[1], A[3]], add = (A, B, k = 1) => A.map((v, i) => v + k * B[i]);
const PHI = [1, DT, 0, 1], Q = [SA * SA * DT ** 3 / 3, SA * SA * DT * DT / 2, SA * SA * DT * DT / 2, SA * SA * DT];
const vec = f => AX.map(f), noise = s => vec(() => s * gauss());

// State per axis is [position, velocity]; the 2×2 covariance is shared by the axes. P is the total, I the part known to be independent.
const predict = (s, a) => ({ x: s.x.map((q, j) => [q[0] + q[1] * DT + .5 * a[j] * DT * DT, q[1] + a[j] * DT]), P: add(mm(mm(PHI, s.P), tr(PHI)), Q), I: add(mm(mm(PHI, s.I), tr(PHI)), Q) });
const correct = (s, P, z, R, own) => { // position measurement z; R is all its noise, own the independent sensor part
  const V = P[0] + R, k = [P[0] / V, P[2] / V], A = [1 - k[0], 0, -k[1], 1], KK = [k[0] * k[0], k[0] * k[1], k[0] * k[1], k[1] * k[1]];
  return { x: s.x.map((q, j) => { const y = z[j] - q[0]; return [q[0] + k[0] * y, q[1] + k[1] * y]; }), P: add(mm(mm(A, P), tr(A)), KK, R), I: add(mm(mm(A, s.I), tr(A)), KK, own) };
};
const gps = (s, z) => correct(s, s.P, z, SG * SG, SG * SG);
function fuse(s, z, Pj, Ij) { // split covariance intersection: inflate only what may be shared, pick the weight with the smallest determinant
  const dep = add(s.P, s.I, -1), post = w => correct(s, add(s.I, dep, 1 / w), z, (Pj - Ij) / (1 - w) + Ij + SR * SR, SR * SR), cost = w => { const { P } = post(w); return P[0] * P[3] - P[1] * P[2]; };
  let a = .02, b = .98; const r = .618; for (let i = 0; i < 12; i++) { const c = b - r * (b - a), d = a + r * (b - a); if (cost(c) < cost(d)) b = d; else a = c; } return post((a + b) / 2);
}

export function makeSim() {
  const S = { k: 0, delay: .3, drop: .1, banks: [] };
  S.truth = (i, t) => { const w = .7, a = w * t, b = i * Math.PI / 2, R = 1.5; return { p: [R * Math.cos(a) + Math.cos(b) * 1.2, 1.5 + .35 * Math.sin(b * 2 + .5), R * Math.sin(a) + Math.sin(b) * 1.2], v: [-R * w * Math.sin(a), 0, R * w * Math.cos(a)], a: [-R * w * w * Math.cos(a), 0, -R * w * w * Math.sin(a)] }; };
  S.reset = () => {
    S.k = 0; S.last = 0; S.X = [0, 1, 2, 3].map(i => S.truth(i, 0));
    const start = S.X.map((q, i) => { const n = i ? .3 : .05, m = i ? .1 : .05; return { x: vec(j => [q.p[j] + n * gauss(), q.v[j] + m * gauss()]), P: [n * n, 0, 0, m * m], I: [n * n, 0, 0, m * m] }; });
    S.banks = STRATS.map(([name]) => ({ name, D: start.map(s => ({ s, H: [] })), box: [], err: [] }));
  };
  const receive = (b, msg) => {
    const d = b.D[msg.to], late = msg.k !== S.k;
    if (!late || b.name === 'ignore' || b.name === 'discard') { // treat the old position as if it were current
      if (b.name === 'discard' && (S.k - msg.k) * DT > MAX_AGE + 1e-9) return;
      d.s = fuse(d.s, msg.z, msg.P, msg.I); d.H[d.H.length - 1].s = d.s; return;
    }
    const at = d.H.findIndex(h => h.k === msg.k); if (at < 0) return; const old = d.H[at].s, now = fuse(old, msg.z, msg.P, msg.I); d.H[at].s = now;
    if (b.name === 'replay') { let s = now; for (let i = at + 1; i < d.H.length; i++) d.H[i].s = s = predict(s, d.H[i].a); } // go back, fuse, run everything again
    else { // transport: carry only the correction forward, in closed form
      const dx = now.x.map((q, j) => [q[0] - old.x[j][0], q[1] - old.x[j][1]]), dP = add(now.P, old.P, -1), dI = add(now.I, old.I, -1);
      for (let i = at + 1; i < d.H.length; i++) { const T = (i - at) * DT, M = [1, T, 0, 1], h = d.H[i].s; d.H[i].s = { x: h.x.map((q, j) => [q[0] + dx[j][0] + T * dx[j][1], q[1] + dx[j][1]]), P: add(h.P, mm(mm(M, dP), tr(M))), I: add(h.I, mm(mm(M, dI), tr(M))) }; }
    }
    d.s = d.H[d.H.length - 1].s;
  };
  S.step = () => {
    const k = ++S.k, X = S.X = [0, 1, 2, 3].map(i => S.truth(i, k * DT)), acc = X.map(q => q.a.map(v => v + SA / Math.sqrt(DT) * gauss())), fix = k % 10 === 0 && X[0].p.map(v => v + SG * gauss());
    const sent = []; if (k % 5 === 0) NB.forEach((from, to) => from.forEach(j => { const n = noise(SR); if (Math.random() >= S.drop) sent.push({ to, from: j, k, rel: vec(c => X[to].p[c] - X[j].p[c] + n[c]) }); }));
    if (sent.length) S.last = Math.max(S.last, k + Math.round(S.delay / DT)); // first in, first out
    for (const b of S.banks) {
      b.D.forEach((d, i) => { d.s = predict(d.s, acc[i]); if (i === 0 && fix) d.s = gps(d.s, fix); d.H.push({ k, a: acc[i], s: d.s }); if (d.H.length > KEEP) d.H.shift(); });
      for (const m of sent) { const j = b.D[m.from].s; b.box.push({ ...m, at: S.last, z: vec(c => j.x[c][0] + m.rel[c]), P: j.P[0], I: j.I[0] }); }
      const due = b.box.filter(m => m.at <= k); if (due.length) { b.box = b.box.filter(m => m.at > k); due.forEach(m => receive(b, m)); }
      let e = 0; for (let i = 1; i < 4; i++) for (const c of AX) e += (b.D[i].s.x[c][0] - X[i].p[c]) ** 2; b.err.push(e / 3); if (b.err.length > 150) b.err.shift();
    }
  };
  S.rms = i => { const e = S.banks[i].err; return Math.sqrt(e.reduce((a, b) => a + b, 0) / Math.max(1, e.length)); };
  S.reset(); return S;
}

export default async function (root) {
  const s = stage3d(root, { dist: 5.2, el: .24, target: [0, 1.55, 0], az: .9, min: 3.5, max: 12, bg: '#0a141b' }), ui = controls(root), S = makeSim();  if (s.cam.aspect < 1) s.o.dist = 6.2;
  s.scene.add(arena({ ring: 3.4, height: 3.5 })); arenaLight(s, 0, 3.6);
  const rod = new THREE.CylinderGeometry(.012, .012, 1, 8).translate(0, .5, 0), coral = new THREE.MeshBasicMaterial({ color: C.coral });
  const Dr = await Promise.all([C.mint, C.sun, C.sun, C.sun].map(async c => {
    const q = quad(c, { frame: 'crazyflie' }), gm = new THREE.MeshBasicMaterial({ color: C.coral, transparent: true, opacity: 0, depthWrite: false }); await q.ready; const g = ghost(q, gm); q.spin(.01); q.scale.setScalar(.72); g.scale.setScalar(.72); g.renderOrder = 1;
    const err = new THREE.Mesh(rod, coral), trail = line(c, 150, .5); s.scene.add(q, g, err, trail); return { q, g, gm, err, trail };
  }));
  const tag = label('GPS', C.mint, .17); s.scene.add(tag);
  const links = [0, 1, 2, 3].map(() => { const l = line(C.foam, 2, .35); s.scene.add(l); return l; });
  const N = 200, pulse = new THREE.InstancedMesh(new THREE.SphereGeometry(.034, 12, 10), new THREE.MeshBasicMaterial(), N), fresh = new THREE.Color(C.foam), stale = new THREE.Color(C.coral), col = new THREE.Color(), o3 = new THREE.Object3D(); pulse.setColorAt(0, fresh); pulse.frustumCulled = false; s.scene.add(pulse);
  let sel = 0, carry = 0; const reset = () => { S.reset(); Dr.forEach(d => d.trail.clear()); };
  ui.choice('When a message arrives late', [['ignore', 'Ignore the delay'], ['discard', 'Discard it'], ['replay', 'Replay'], ['transport', 'Transport']], 'ignore', v => { sel = STRATS.findIndex(q => q[0] === v); mark(); });
  ui.slider('Radio delay', { min: 0, max: .5, step: .02, value: S.delay, fmt: v => Math.round(v * 1000) + ' ms' }, v => { S.delay = v; });
  ui.slider('Packet loss', { min: 0, max: .9, step: .05, value: S.drop, fmt: v => Math.round(v * 100) + '%' }, v => { S.drop = v; });
  ui.buttons(['Restart', reset, 1]);
  const reads = STRATS.map(q => ui.read(`${q[1]}: average error`)), cells = [...root.querySelectorAll('.read')];
  if (still) for (let i = 0; i < 400; i++) S.step(); // one finished frame when motion is reduced
  const mark = () => cells.forEach((c, i) => { c.classList.toggle('sun', i === sel); c.style.boxShadow = i === sel ? 'inset 0 3px var(--sun)' : ''; }); mark();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), mid = new THREE.Vector3(); let steps = 0, lastRead = -1;
  loop(s.view, dt => {
    carry += dt; steps = 0; while (carry >= DT) { S.step(); carry -= DT; steps++; }
    const { X, k } = S, b = S.banks[sel]; s.o.az += dt * .03; mid.set(0, 0, 0);
    Dr.forEach((d, i) => {
      A.fromArray(X[i].p).addScaledVector(B.fromArray(X[i].v), carry); mid.addScaledVector(A, .25); d.q.position.copy(A); // carry smooths motion between filter steps
      const e = b.D[i].s.x; d.g.position.set(e[0][0] + e[0][1] * carry, e[1][0] + e[1][1] * carry, e[2][0] + e[2][1] * carry);
      d.q.rotation.set(X[i].a[2] * .09, 0, -X[i].a[0] * .09); d.g.rotation.copy(d.q.rotation); d.q.spin(dt);
      B.copy(d.g.position).sub(A); const l = B.length(); d.gm.opacity = .42 * clamp((l - .04) / .2, 0, 1); d.g.visible = d.gm.opacity > .01; d.err.visible = l > .04; if (d.err.visible) { d.err.position.copy(A); d.err.scale.set(1, l, 1); d.err.quaternion.setFromUnitVectors(up, B.divideScalar(l)); }
      if (steps && k % 3 === 0) d.trail.push(A.x, A.y, A.z);
    });
    s.o.target.x = mid.x * .75; s.o.target.z = mid.z * .75; tag.position.copy(Dr[0].q.position); tag.position.y += .36;
    links.forEach((l, i) => { const p = Dr[i].q.position, q = Dr[(i + 1) % 4].q.position; l.set([p.x, p.y, p.z, q.x, q.y, q.z]); });
    const n = Math.min(N, b.box.length); for (let i = 0; i < n; i++) { const m = b.box[i], age = (k - m.k) * DT + carry, u = clamp(age / Math.max(DT, (m.at - m.k) * DT), 0, 1); o3.position.lerpVectors(Dr[m.from].q.position, Dr[m.to].q.position, u); o3.updateMatrix(); pulse.setMatrixAt(i, o3.matrix); pulse.setColorAt(i, col.lerpColors(fresh, stale, clamp(age / .4, 0, 1))); }
    pulse.count = n; pulse.instanceMatrix.needsUpdate = true; pulse.instanceColor.needsUpdate = true;
    if (k - lastRead >= 12 || k < lastRead) { lastRead = k; reads.forEach((r, i) => { const v = S.rms(i); r(v >= 1 ? v.toFixed(1) + ' m' : (v * 100).toFixed(v < .1 ? 1 : 0) + ' cm', v > .25); }); }
    s.render();
  });
}
