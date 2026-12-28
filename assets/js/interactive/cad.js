// Loads meshes packed from CAD (assets/models/*.bin): u32 header length, JSON { k, groups: [{ name, c, nv, ni }] },
// then int16 positions and u16/u32 indices per group. Returns geometries in metres, in the CAD file's own axes (z up).
import { THREE } from './stage.js';
const base = new URL('../../models/', import.meta.url), up4 = n => n + (4 - n % 4) % 4;
export async function loadCad(file, crease = .6) {
  const res = await fetch(base + file + new URL(import.meta.url).search); if (!res.ok) throw new Error(file + ' ' + res.status);
  const b = await res.arrayBuffer(), hl = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl;
  return h.groups.map(g => {
    const q = new Int16Array(b, o, g.nv * 3); o += up4(g.nv * 6); const A = g.nv > 65535 ? Uint32Array : Uint16Array, ix = new A(b, o, g.ni); o += up4(g.ni * A.BYTES_PER_ELEMENT);
    return { name: g.name, color: new THREE.Color(...g.c), geometry: creased(q, ix, h.k, crease) };
  });
}
// Smooth shading across shallow angles, hard edges elsewhere.
function creased(q, ix, k, angle) {
  const n = ix.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), F = new Float32Array(n), at = new Map(), cos = Math.cos(angle);
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = q[ix[i] * 3 + j] * k;
  for (let t = 0; t < n; t += 3) {
    const a = t * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
    F[t] = uy * vz - uz * vy; F[t + 1] = uz * vx - ux * vz; F[t + 2] = ux * vy - uy * vx;
    for (let i = 0; i < 3; i++) { const v = ix[t + i]; let l = at.get(v); if (!l) at.set(v, l = []); l.push(t); }
  }
  for (let t = 0; t < n; t += 3) { const l = Math.hypot(F[t], F[t + 1], F[t + 2]) || 1; for (let i = 0; i < 3; i++) { let x = 0, y = 0, z = 0; for (const u of at.get(ix[t + i])) { const m = Math.hypot(F[u], F[u + 1], F[u + 2]) || 1; if ((F[t] * F[u] + F[t + 1] * F[u + 1] + F[t + 2] * F[u + 2]) / l / m >= cos) { x += F[u]; y += F[u + 1]; z += F[u + 2]; } } const m = Math.hypot(x, y, z) || 1, a = (t + i) * 3; N[a] = x / m; N[a + 1] = y / m; N[a + 2] = z / m; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
