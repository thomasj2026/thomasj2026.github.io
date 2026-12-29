// A quadrotor following a path indoors, with no graphics code. Textbook methods: a geometric tracking controller (Lee, Leok and McClamroch, 2010) and an
// error-state Kalman filter that predicts with the IMU and corrects with motion-capture poses. Not lab code or results. Metres, seconds, y up.
import { THREE } from '../stage.js';
const { Vector3, Quaternion, Matrix4 } = THREE, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), G = 9.81, H = 1 / 400, TAU = 2 * Math.PI, sm = u => u * u * (3 - 2 * u), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const gs = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random()), noise = (o, s) => o.set(gs() * s, gs() * s, gs() * s);
export const PATHS = { // th: angle along the path
  helix: th => [1.35 * Math.cos(th), 1.6 - .9 * Math.cos(th / 8), 1.35 * Math.sin(th)], // four turns up, four turns down
  eight: th => [2 * Math.sin(th), 1.55 + .3 * Math.sin(th), 1.05 * Math.sin(2 * th)],
};
export const PERIOD = { helix: 16 * Math.PI, eight: TAU }, SIZE = { helix: 1.36, eight: 2.45 }; // SIZE: metres of path per radian near its fastest point
const rot = (q, r, dt, t = new Quaternion(), a = V()) => { const n = r.length() * dt; return n > 1e-12 ? q.multiply(t.setFromAxisAngle(a.copy(r).normalize(), n)).normalize() : q; };
const logq = (q, o) => { const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z), k = n < 1e-9 ? 2 * s : 2 * Math.atan2(n, s * q.w) / n * s; return o.set(q.x * k, q.y * k, q.z * k); };

// Error state: position, velocity, attitude (body axes), accelerometer bias, gyro bias. 15 numbers.
function filter() {
  const N = 15, F = { p: V(), v: V(), q: new Quaternion(), ba: V(), bg: V(), P: new Float64Array(N * N), rejected: 0, frames: 0 }, A = new Float64Array(N * N), T = new Float64Array(N * N), a = V(), w = V(), m = new Matrix4(), dq = new Quaternion(), e = V(), K = new Float64Array(N), dx = new Float64Array(N);
  F.reset = (p, v, q) => { F.p.copy(p); F.v.copy(v); F.q.copy(q); F.ba.set(0, 0, 0); F.bg.set(0, 0, 0); F.P.fill(0); [1e-4, 1e-2, 1e-3, .05, 2e-3].forEach((s, b) => { for (let i = 0; i < 3; i++) F.P[(b * 3 + i) * (N + 1)] = s; }); };
  F.predict = (am, gm, dt) => {
    a.copy(am).sub(F.ba); w.copy(gm).sub(F.bg); m.makeRotationFromQuaternion(F.q); const R = m.elements, r = (i, j) => R[j * 4 + i]; // R column-major
    A.fill(0); for (let i = 0; i < N; i++) A[i * N + i] = 1; const sk = [[0, -a.z, a.y], [a.z, 0, -a.x], [-a.y, a.x, 0]], sw = [[0, -w.z, w.y], [w.z, 0, -w.x], [-w.y, w.x, 0]];
    for (let i = 0; i < 3; i++) { A[i * N + 3 + i] = dt; A[(6 + i) * N + 12 + i] = -dt; for (let j = 0; j < 3; j++) { A[(3 + i) * N + 9 + j] = -r(i, j) * dt; A[(3 + i) * N + 6 + j] = -(r(i, 0) * sk[0][j] + r(i, 1) * sk[1][j] + r(i, 2) * sk[2][j]) * dt; A[(6 + i) * N + 6 + j] -= sw[i][j] * dt; } }
    const P = F.P; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { let s = 0; for (let k = 0; k < N; k++) if (A[i * N + k]) s += A[i * N + k] * P[k * N + j]; T[i * N + j] = s; }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { let s = 0; for (let k = 0; k < N; k++) if (A[j * N + k]) s += T[i * N + k] * A[j * N + k]; P[i * N + j] = s; }
    for (let i = 0; i < 3; i++) { P[(3 + i) * (N + 1)] += .35 ** 2 * dt * dt; P[(6 + i) * (N + 1)] += .03 ** 2 * dt * dt; P[(9 + i) * (N + 1)] += 1e-4 * dt * dt; P[(12 + i) * (N + 1)] += 1e-6 * dt * dt; }
    a.applyQuaternion(F.q); a.y -= G; F.p.addScaledVector(F.v, dt).addScaledVector(a, dt * dt / 2); F.v.addScaledVector(a, dt); rot(F.q, w, dt);
  };
  F.correct = (p, q, sp, sq, gate = true) => { // one motion-capture frame, one axis at a time
    const P = F.P; F.frames++; a.copy(p).sub(F.p); logq(dq.copy(F.q).invert().multiply(q), e); const z = [a.x, a.y, a.z, e.x, e.y, e.z], at = [0, 1, 2, 6, 7, 8];
    if (gate && z.some((y, i) => y * y > 30 * (P[at[i] * (N + 1)] + (i < 3 ? sp : sq) ** 2 * 4))) { F.rejected++; return false; } // a frame this far off is a labelling mistake, not motion
    dx.fill(0); z.forEach((y, i) => { const h = at[i], S = P[h * (N + 1)] + (i < 3 ? sp : sq) ** 2, r = y - dx[h]; for (let k = 0; k < N; k++) K[k] = P[k * N + h] / S; const row = P.slice(h * N, h * N + N); for (let k = 0; k < N; k++) { dx[k] += K[k] * r; for (let j = 0; j < N; j++) P[k * N + j] -= K[k] * row[j]; } });
    F.p.x += dx[0]; F.p.y += dx[1]; F.p.z += dx[2]; F.v.x += dx[3]; F.v.y += dx[4]; F.v.z += dx[5]; rot(F.q, a.set(dx[6], dx[7], dx[8]), 1); F.ba.x += dx[9]; F.ba.y += dx[10]; F.ba.z += dx[11]; F.bg.x += dx[12]; F.bg.y += dx[13]; F.bg.z += dx[14]; return true;
  }; return F;
}
export function flight() {
  const S = { path: 'helix', speed: 1.6, gap: 1, every: 6, wait: 5, drift: 0, last: null, bad: .02, mode: 'both', p: V(), v: V(), q: new Quaternion(), w: V(), ref: V(), rv: V(), ra: V(), th: 0, t: 0, blind: 0, lost: 0, seen: 0, est: filter(), crashes: 0, thrust: G, glitch: 0 };
  const M = { p: V(), v: V(), q: new Quaternion(), w: V(), t: -1, lp: V(), lq: new Quaternion() }, BA = V(.12, -.15, .1), BG = V(.03, -.025, .035), a = V(), b = V(), c = V(), d = V(), f = V(), I = V(), n = V(), am = V(), gm = V(), mp = V(), mq = new Quaternion(), dq = new Quaternion(), qd = new Quaternion(), tau = V(), qi = new Quaternion(), mat = new Matrix4(); let from = 'helix', mixU = 1, rate = 1, count = 0;
  const LEAD = .14, kick = V(); let kt = 0; const at = (dt, o) => { const th = S.th + rate * dt, u = sm(clamp(mixU + dt / 2.5, 0, 1)), A = PATHS[from](th), B = PATHS[S.path](th); return o.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u); };
  const aim = () => { const h = .02; at(0, S.ref); at(h, a); at(-h, b); S.rv.copy(a).sub(b).multiplyScalar(.5 / h); at(LEAD, c); at(LEAD + h, a); at(LEAD - h, b); S.ra.copy(a).add(b).addScaledVector(c, -2).multiplyScalar(1 / h / h); }; // the wanted push is read slightly ahead, because the body takes time to tilt
  S.go = k => { if (k === S.path) return; from = S.path; S.path = k; mixU = 0; };
  S.reset = () => { aim(); S.p.copy(S.ref); S.v.copy(S.rv); S.q.identity(); S.w.set(0, 0, 0); I.set(0, 0, 0); S.est.reset(S.p, S.v, S.q); M.p.copy(S.p); M.v.copy(S.v); M.q.copy(S.q); M.w.set(0, 0, 0); M.t = S.t; S.blind = S.lost = 0; }; rate = S.speed / SIZE[S.path]; S.reset();
  S.push = v => { kick.copy(v).multiplyScalar(1 / .15); kt = .15; }; S.block = s => { S.blind = s; S.drift = S.lost = 0; };
  S.sense = k => { S.mode = k; I.set(0, 0, 0); if (k !== 'imu') S.reset(); else S.lost = 0; };
  // What the controller believes: the filter, or poses alone with speeds taken from their differences
  const belief = () => S.mode === 'pose' ? M : S.est;
  S.believed = belief;
  S.step = () => {
    S.t += H; rate += (S.speed / SIZE[S.path] - rate) * H * .8; mixU = Math.min(1, mixU + H / 2.5); S.th = (S.th + rate * H) % PERIOD.helix; aim();
    // Controller: force that closes the position error, then a torque that points the thrust along it
    const e = belief(); a.copy(e.p).sub(S.ref); b.copy(e.v).sub(S.rv); a.clampLength(0, 1.2); if (a.length() < .5) I.addScaledVector(a, H); I.clampLength(0, .9);
    f.copy(S.ra).addScaledVector(S.rv, .28).addScaledVector(a, -9).addScaledVector(b, -5).addScaledVector(I, -4); f.y += G; f.y = Math.max(2, f.y); const side = Math.hypot(f.x, f.z), most = f.y * 1.1; if (side > most) { f.x *= most / side; f.z *= most / side; }
    c.copy(f).normalize(); d.set(0, 0, 1).cross(c).negate().normalize(); /* nose toward +x */ d.set(1, 0, 0).addScaledVector(c, -c.x).normalize(); n.copy(d).cross(c); qd.setFromRotationMatrix(mat.makeBasis(d, c, n));
    logq(qi.copy(e.q).invert().multiply(qd), d); n.copy(S.mode === 'pose' ? M.w : n.copy(gm).sub(S.est.bg)); tau.copy(d).multiplyScalar(190).addScaledVector(n, -24); tau.clampLength(0, 90); a.set(0, 1, 0).applyQuaternion(e.q); const T = clamp(f.dot(a), 1.5, 2.4 * G);
    // Vehicle: thrust along its own up axis, light air drag
    S.thrust += (T - S.thrust) * H * 30; S.w.addScaledVector(tau, H); rot(S.q, S.w, H, dq); b.copy(S.v).multiplyScalar(-.28); if (kt > 0) { kt -= H; b.add(kick); } a.set(0, S.thrust, 0).applyQuaternion(S.q).add(b); am.copy(a); a.y -= G; S.v.addScaledVector(a, H); S.p.addScaledVector(S.v, H);
    // IMU at 400 Hz: specific force and turning rate in body axes, each with a bias and noise
    am.applyQuaternion(qi.copy(S.q).invert()).add(BA).add(noise(n, .25)); gm.copy(S.w).add(BG).add(noise(n, .02)); if (S.mode !== 'pose') S.est.predict(am, gm, H);
    // Motion capture at 100 Hz: a little noise, and now and then a frame with swapped markers
    // Every so often the frames stop reaching the drone for S.gap seconds, and only the IMU is left
    if (S.gap > 0 && S.mode !== 'imu' && (S.wait -= H) <= 0) { S.block(S.gap); S.wait = S.every + S.gap; }
    if (S.blind > 0) { S.blind -= H; S.drift = Math.max(S.drift, S.off()); if (S.blind <= 0) S.last = [S.lost + H, S.drift]; } S.lost = S.blind > 0 || S.mode === 'imu' ? S.lost + H : 0; S.glitch = Math.max(0, S.glitch - H);
    if (count++ % 4 === 0 && S.blind <= 0 && S.mode !== 'imu') {
      mp.copy(S.p).add(noise(n, .0006)); mq.copy(S.q); rot(mq, noise(n, .004), 1, dq); if (Math.random() < S.bad) { mp.add(noise(n, 1).normalize().multiplyScalar(.12 + .15 * Math.random())); rot(mq, noise(n, .5), 1, dq); S.glitch = .12; }
      if (S.mode === 'both') { if (S.est.correct(mp, mq, .0012, .006)) S.seen = 0; else if (++S.seen > 40) { S.est.reset(mp, S.est.v, mq); S.seen = 0; } } // forty misses in a row means the filter is wrong, not the cameras
      else { const dt = Math.max(.01, S.t - M.t), k = 1 - Math.exp(-dt / .03); M.v.lerp(a.copy(mp).sub(M.lp).multiplyScalar(1 / dt), k); M.w.lerp(logq(dq.copy(M.lq).invert().multiply(mq), a).multiplyScalar(1 / dt), k); M.p.copy(mp); M.q.copy(mq); M.lp.copy(mp); M.lq.copy(mq); M.t = S.t; }
    }
    if (S.p.y < .12 || Math.abs(S.p.x) > 3.7 || Math.abs(S.p.z) > 3.7 || S.p.y > 3.6 || !(S.p.lengthSq() < 1e3)) { S.crashes++; const m = S.mode; S.reset(); S.mode = m; S.fell = S.t; }
  };
  S.track = () => S.p.distanceTo(S.ref); S.off = () => S.p.distanceTo(belief().p); S.tilt = () => logq(qi.copy(S.q).invert().multiply(belief().q), a).length() * 180 / Math.PI; return S;
}
