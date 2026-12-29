// Obstacle map and route planner for the climbing robot, with no graphics code.
// The hull is unrolled: z runs along the ship and s runs around it. LiDAR returns that stand clear of the plating fill a grid,
// and a dynamic-programming search over that grid picks the cheapest path along the lane.
const DZ = .1, DS = .05, ZM = 3.6, NZ = Math.round(2 * ZM / DZ);
export const HALF = .55, SIDE = .66, LOW = .09, HIGH = .75, SEEN = 3; // robot half length and half width with margin, height band that counts, returns needed
const CS = .025, NS = 109, TURN = 3; // planner cell across the lane, cells, and steepest sideways step per DZ
export function route(length) {
  const NG = Math.ceil(length / DS) + 1, hits = new Uint16Array(NZ * NG), cost = new Float32Array(NZ * NG), R = { hits, path: [], blocked: false };
  R.clear = () => { hits.fill(0); cost.fill(0); R.path = []; R.blocked = false; };
  // One return at (z, s), height h above the plating. True when it belongs to an obstacle.
  R.see = (z, s, h) => {
    if (h < LOW || h > HIGH || Math.abs(z) > 3.4) return false; const i = Math.floor((z + ZM) / DZ), j = Math.round(s / DS); if (j < 0 || j >= NG) return false; if (++hits[i * NG + j] !== SEEN) return true;
    const a = Math.ceil((HALF + .2) / DZ), b = Math.ceil((SIDE + .2) / DS); for (let u = -a; u <= a; u++) for (let v = -b; v <= b; v++) { const p = i + u, q = j + v; if (p < 0 || p >= NZ || q < 0 || q >= NG) continue; const dz = Math.max(0, Math.abs(u) * DZ - HALF), ds = Math.max(0, Math.abs(v) * DS - SIDE), c = dz === 0 && ds === 0 ? 500 + 1000 * Math.min(HALF - Math.abs(u) * DZ, SIDE - Math.abs(v) * DS) : 4 * Math.max(0, 1 - Math.hypot(dz, ds) / .2); if (c > cost[p * NG + q]) cost[p * NG + q] = c; } return true;
  };
  const at = (z, s) => cost[Math.min(NZ - 1, Math.max(0, Math.floor((z + ZM) / DZ))) * NG + Math.min(NG - 1, Math.max(0, Math.round(s / DS)))];
  // Cheapest path from (z, s) to z = end that stays near the lane. Fills path with [z, s] every DZ.
  R.plan = (z, s, end, lane) => {
    const dir = Math.sign(end - z) || 1, n = Math.max(1, Math.round(Math.abs(end - z) / DZ)), s0 = lane - CS * (NS - 1) / 2, from = new Int8Array(n * NS + NS); let C = new Float32Array(NS).fill(1e9); C[Math.min(NS - 1, Math.max(0, Math.round((s - s0) / CS)))] = 0;
    for (let i = 1; i <= n; i++) { const D = new Float32Array(NS).fill(1e9), zi = z + dir * i * DZ; for (let j = 0; j < NS; j++) { const sj = s0 + j * CS, here = at(zi, sj) + .12 * (sj - lane) ** 2; for (let k = -TURN; k <= TURN; k++) { const p = j + k; if (p < 0 || p >= NS || C[p] >= 1e9) continue; const c = C[p] + here + .012 * k * k; if (c < D[j]) { D[j] = c; from[i * NS + j] = k; } } } C = D; }
    let j = 0; for (let q = 1; q < NS; q++) if (C[q] < C[j]) j = q; const P = Array(n + 1); for (let i = n; i >= 0; i--) { P[i] = [z + dir * i * DZ, i ? s0 + j * CS : s]; if (i) j += from[i * NS + j]; }
    for (let it = 0; it < 5; it++) for (let i = 1; i < n; i++) P[i][1] = (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4;
    R.path = P; R.blocked = P.slice(1, 9).some(p => at(...p) > Math.max(530, at(z, s) + 60)); return P;
  };
  R.aim = (z, dir) => { const P = R.path; if (!P.length) return null; const u = Math.min(P.length - 1.001, Math.max(0, (z - P[0][0]) * dir / DZ)), i = Math.max(0, Math.floor(u)); return P.length > 1 ? P[i][1] + (P[i + 1][1] - P[i][1]) * (u - i) : P[0][1]; };
  return R;
}
