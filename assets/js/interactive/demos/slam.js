// LiDAR and SLAM with no graphics code: a ray caster over the scene's triangles, and scan matching against a map of small planes.
// Poses are { R: 9 numbers by row, t: 3 numbers }, taking LiDAR coordinates to map coordinates.
export function rays(tri) { // tri: Float32Array, 9 numbers per triangle. Returns cast(origin, direction, max) -> distance or Infinity
  const n = tri.length / 9, id = new Uint32Array(n).map((_, i) => i), cen = new Float32Array(n * 3), box = [], kid = []; for (let i = 0; i < n * 3; i++) { const a = Math.floor(i / 3) * 9 + i % 3; cen[i] = (tri[a] + tri[a + 3] + tri[a + 6]) / 3; }
  const make = (lo, hi) => { // split at the middle of the longest side
    const me = kid.length / 2, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; kid.push(0, 0); for (let i = lo; i < hi; i++) for (let k = 0; k < 3; k++) { const q = cen[id[i] * 3 + k]; if (q < c[k]) c[k] = q; if (q > c[k + 3]) c[k + 3] = q; for (let v = 0; v < 9; v += 3) { const w = tri[id[i] * 9 + v + k]; if (w < b[k]) b[k] = w; if (w > b[k + 3]) b[k + 3] = w; } } box.push(...b);
    let ax = 0; for (let k = 1; k < 3; k++) if (c[k + 3] - c[k] > c[ax + 3] - c[ax]) ax = k; if (hi - lo <= 6 || c[ax + 3] - c[ax] < 1e-6) { kid[me * 2] = lo; kid[me * 2 + 1] = -(hi - lo); return me; }
    const m = (c[ax] + c[ax + 3]) / 2; let i = lo, j = hi - 1; while (i <= j) { if (cen[id[i] * 3 + ax] < m) i++; else { const s = id[i]; id[i] = id[j]; id[j--] = s; } } if (i === lo || i === hi) i = (lo + hi) >> 1; const l = make(lo, i), r = make(i, hi); kid[me * 2] = l; kid[me * 2 + 1] = r; return me;
  }; make(0, n); const B = new Float32Array(box), K = new Int32Array(kid), st = new Int32Array(128);
  return ([ox, oy, oz], [dx, dy, dz], max = 60) => {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let best = max, p = 0; st[p++] = 0;
    while (p) {
      const q = st[--p], b = q * 6, x0 = (B[b] - ox) * ix, x1 = (B[b + 3] - ox) * ix, y0 = (B[b + 1] - oy) * iy, y1 = (B[b + 4] - oy) * iy, z0 = (B[b + 2] - oz) * iz, z1 = (B[b + 5] - oz) * iz; if (Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0) > Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best)) continue;
      const c = K[q * 2 + 1]; if (c > 0) { st[p++] = K[q * 2]; st[p++] = c; continue; }
      for (let i = K[q * 2], e = i - c; i < e; i++) { const a = id[i] * 9, ax = tri[a], ay = tri[a + 1], az = tri[a + 2], ex = tri[a + 3] - ax, ey = tri[a + 4] - ay, ez = tri[a + 5] - az, fx = tri[a + 6] - ax, fy = tri[a + 7] - ay, fz = tri[a + 8] - az, hx = dy * fz - dz * fy, hy = dz * fx - dx * fz, hz = dx * fy - dy * fx, det = ex * hx + ey * hy + ez * hz; if (Math.abs(det) < 1e-10) continue; const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue; const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = f * (dx * qx + dy * qy + dz * qz); if (v < 0 || u + v > 1) continue; const t = f * (fx * qx + fy * qy + fz * qz); if (t > 1e-3 && t < best) best = t; }
    }
    return best < max ? best : Infinity;
  };
}
export const mul = (A, B) => { const R = Array(9), t = Array(3); for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) R[i * 3 + j] = A.R[i * 3] * B.R[j] + A.R[i * 3 + 1] * B.R[3 + j] + A.R[i * 3 + 2] * B.R[6 + j]; t[i] = A.R[i * 3] * B.t[0] + A.R[i * 3 + 1] * B.t[1] + A.R[i * 3 + 2] * B.t[2] + A.t[i]; } return { R, t }; };
export const inv = ({ R, t }) => { const Q = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]; return { R: Q, t: [0, 1, 2].map(i => -(Q[i * 3] * t[0] + Q[i * 3 + 1] * t[1] + Q[i * 3 + 2] * t[2])) }; };
export const turn = ([x, y, z]) => { const a = Math.hypot(x, y, z); if (a < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const c = Math.cos(a), s = Math.sin(a), v = 1 - c; x /= a; y /= a; z /= a; return [c + x * x * v, x * y * v - z * s, x * z * v + y * s, y * x * v + z * s, c + y * y * v, y * z * v - x * s, z * x * v - y * s, z * y * v + x * s, c + z * z * v]; };
function plane(c, n) { // smallest principal axis of a 3x3 scatter matrix [xx, xy, xz, yy, yz, zz], by Jacobi rotations
  const A = [[c[0], c[1], c[2]], [c[1], c[3], c[4]], [c[2], c[4], c[5]]], V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 0; k < 8; k++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-14) continue; const h = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = (h < 0 ? -1 : 1) / (Math.abs(h) + Math.sqrt(h * h + 1)), co = 1 / Math.sqrt(t * t + 1), s = t * co; for (let i = 0; i < 3; i++) { const a = A[i][p], b = A[i][q]; A[i][p] = co * a - s * b; A[i][q] = s * a + co * b; } for (let i = 0; i < 3; i++) { const a = A[p][i], b = A[q][i]; A[p][i] = co * a - s * b; A[q][i] = s * a + co * b; } for (let i = 0; i < 3; i++) { const a = V[i][p], b = V[i][q]; V[i][p] = co * a - s * b; V[i][q] = s * a + co * b; } }
  const e = [A[0][0], A[1][1], A[2][2]], o = [0, 1, 2].sort((a, b) => e[a] - e[b]); return { n: V.map(r => r[o[0]]), flat: e[o[0]] / n < .012 && e[o[1]] > e[o[0]] * 6 };
}
export function slam({ cell = .6, sigma = .05, odoT = .02, odoR = .006 } = {}) {
  const S = { map: new Map(), pose: null, key: null, used: 0 }, k = v => Math.floor(v / cell) + 512, at = (x, y, z) => S.map.get(k(x) * 1048576 + k(y) * 1024 + k(z));
  const add = (P, T) => { for (let i = 0; i < P.length; i += 3) { const [x, y, z] = move(T, P, i), h = k(x) * 1048576 + k(y) * 1024 + k(z); let c = S.map.get(h); if (!c) S.map.set(h, c = { n: 0, m: [0, 0, 0], s: [0, 0, 0, 0, 0, 0], pl: null, due: 6 }); if (c.n > 400) continue; c.n++; const d = [x - c.m[0], y - c.m[1], z - c.m[2]]; for (let j = 0; j < 3; j++) c.m[j] += d[j] / c.n; const e = [x - c.m[0], y - c.m[1], z - c.m[2]]; c.s[0] += d[0] * e[0]; c.s[1] += d[0] * e[1]; c.s[2] += d[0] * e[2]; c.s[3] += d[1] * e[1]; c.s[4] += d[1] * e[2]; c.s[5] += d[2] * e[2]; if (c.n >= c.due) { c.due = c.n * 1.4; c.pl = plane(c.s, c.n); } } };
  const move = ({ R, t }, P, i) => { const x = P[i], y = P[i + 1], z = P[i + 2]; return [R[0] * x + R[1] * y + R[2] * z + t[0], R[3] * x + R[4] * y + R[5] * z + t[1], R[6] * x + R[7] * y + R[8] * z + t[2]]; };
  S.reset = pose => { S.map.clear(); S.pose = pose; S.key = null; };
  // step(motion, points): predict with the wheels, then slide the scan onto the map's planes. The wheels act as a weak spring where the planes say nothing.
  S.step = (motion, P) => {
    const guess = S.pose = S.key ? mul(S.pose, motion) : S.pose; let T = guess;
    if (S.key) for (let it = 0; it < 6; it++) {
      const H = new Float64Array(36), g = new Float64Array(6); let used = 0;
      for (let i = 0; i < P.length; i += 3) { const p = move(T, P, i), c = at(...p); if (!c?.pl?.flat) continue; const { n } = c.pl, r = n[0] * (p[0] - c.m[0]) + n[1] * (p[1] - c.m[1]) + n[2] * (p[2] - c.m[2]); if (Math.abs(r) > .35) continue; used++;
        const q = [p[0] - T.t[0], p[1] - T.t[1], p[2] - T.t[2]], J = [n[0], n[1], n[2], q[1] * n[2] - q[2] * n[1], q[2] * n[0] - q[0] * n[2], q[0] * n[1] - q[1] * n[0]], w = 1 / (1 + (r / .08) ** 2) / (sigma * sigma) / 8; for (let a = 0; a < 6; a++) { g[a] -= w * J[a] * r; for (let b = 0; b < 6; b++) H[a * 6 + b] += w * J[a] * J[b]; } }
      const D = mul(T, inv(guess)), dr = [(D.R[7] - D.R[5]) / 2, (D.R[2] - D.R[6]) / 2, (D.R[3] - D.R[1]) / 2]; for (let a = 0; a < 3; a++) { H[a * 7] += 1 / odoT ** 2; g[a] -= (T.t[a] - guess.t[a]) / odoT ** 2; H[(a + 3) * 7] += 1 / odoR ** 2; g[a + 3] -= dr[a] / odoR ** 2; }
      const x = solve(H, g); T = { R: mul({ R: turn(x.slice(3)), t: [0, 0, 0] }, T).R, t: [T.t[0] + x[0], T.t[1] + x[1], T.t[2] + x[2]] }; S.used = used; if (Math.hypot(...x) < 1e-4) break;
    }
    S.pose = T; const far = !S.key || Math.hypot(...T.t.map((v, i) => v - S.key.t[i])) > .12 || T.R[0] * S.key.R[0] + T.R[3] * S.key.R[3] + T.R[6] * S.key.R[6] < .997; if (far || S.fresh > 0) { add(P, T); S.key = T; S.fresh = far && !S.used ? 3 : (S.fresh || 0) - 1; return true; } return false;
  };
  S.world = (P, i, T = S.pose) => move(T, P, i); return S;
}
function solve(A, b) { // 6x6, symmetric positive definite
  const L = new Float64Array(36), x = [...b]; for (let i = 0; i < 6; i++) for (let j = 0; j <= i; j++) { let s = A[i * 6 + j]; for (let k = 0; k < j; k++) s -= L[i * 6 + k] * L[j * 6 + k]; L[i * 6 + j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j * 7]; }
  for (let i = 0; i < 6; i++) { for (let k = 0; k < i; k++) x[i] -= L[i * 6 + k] * x[k]; x[i] /= L[i * 7]; } for (let i = 5; i >= 0; i--) { for (let k = i + 1; k < 6; k++) x[i] -= L[k * 6 + i] * x[k]; x[i] /= L[i * 7]; } return x;
}
