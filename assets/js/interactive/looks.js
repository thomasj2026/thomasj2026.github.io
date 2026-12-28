// Realistic finishes and studio reflections, shared by every model.
import { THREE } from './stage.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
// Box with eased edges: real parts catch light on their edges. r is the edge radius.
export const rbox = (x, y, z, r = Math.min(x, y, z) * .12, seg = 2) => new RoundedBoxGeometry(x, y, z, seg, Math.min(r, x / 2.01, y / 2.01, z / 2.01));

// Soft boxes in a dark studio, turned into a reflection map once per renderer.
export function studio(renderer, scene, strength = .55) {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(), add = (c, k, p, q) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...q); s.add(m); };
  add('#22384a', .55, [0, 0, 0], [20, 12, 20]); add('#fff1dc', 9, [3, 5.6, 2], [6, .1, 3]); add('#ffe0b0', 6, [9, 1.5, 3], [.1, 5, 3.5]);
  add('#a9d8f0', 5, [-9, 1, -2], [.1, 6, 4]); add('#e8f4ff', 3, [0, 1.5, -9], [7, 3, .1]); add('#d8ecf5', 1.4, [-2, 0, 9], [5, 5, .1]); add('#12333f', 1, [0, -5.8, 0], [18, .1, 18]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); g.dispose(); scene.environment = t; scene.environmentIntensity = strength; return t;
}

// Grey-scale grain textures, drawn once and reused.
const cache = {};
function grain(kind) {
  if (cache[kind]) return cache[kind]; const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); let a = 7; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#808080'; x.fillRect(0, 0, n, n);
  if (kind === 'brushed') for (let i = 0; i < 1400; i++) { const v = 128 + (rnd() - .5) * 90 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(rnd() * n - 60, rnd() * n, 60 + rnd() * 200, .6 + rnd()); }
  if (kind === 'layers') for (let y = 0; y < n; y += 4) { const l = x.createLinearGradient(0, y, 0, y + 4); l.addColorStop(0, '#5a5a5a'); l.addColorStop(.5, '#b4b4b4'); l.addColorStop(1, '#5a5a5a'); x.fillStyle = l; x.fillRect(0, y, n, 4); }
  if (kind === 'speckle') { const d = x.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + (rnd() - .5) * 110; x.putImageData(d, 0, 0); }
  if (kind === 'worn') for (let i = 0; i < 260; i++) { const r = 4 + rnd() * 34, px = rnd() * n, py = rnd() * n, v = 128 + (rnd() - .5) * 120 | 0; for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { const l = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); l.addColorStop(0, `rgba(${v},${v},${v},.4)`); l.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = l; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return cache[kind] = t;
}
// tex('layers', 6) repeats the grain 6 times across the surface's own UVs.
export const tex = (kind, u = 1, v = u) => { const t = grain(kind).clone(); t.repeat.set(u, v); t.needsUpdate = true; return t; };
const P = (color, o) => new THREE.MeshPhysicalMaterial({ color, ...o });
// Finishes. Each call returns a new material; pass overrides as the last argument.
export const look = {
  aluminium: (o = {}) => P('#cfd4d6', { metalness: .95, roughness: .42, roughnessMap: tex('brushed', 2), ...o }), // extrusion and brackets
  steel: (o = {}) => P('#9aa0a3', { metalness: 1, roughness: .3, ...o }), // shafts, bolts
  cast: (o = {}) => P('#b3aca0', { metalness: .9, roughness: .5, bumpMap: tex('speckle', 3), bumpScale: .4, ...o }), // cast or bead-blasted metal
  brass: (o = {}) => P('#c79a45', { metalness: 1, roughness: .32, ...o }),
  anodized: (o = {}) => P('#14171a', { metalness: .55, roughness: .38, ...o }), // black anodized or satin black metal
  plastic: (color = '#1a1d20', o = {}) => P(color, { roughness: .5, bumpMap: tex('speckle', 4), bumpScale: .15, ...o }), // moulded
  printed: (color = '#efefea', o = {}) => P(color, { roughness: .55, bumpMap: tex('layers', 1, 3), bumpScale: .5, ...o }), // 3D printed, layer lines
  rubber: (color = '#15171a', o = {}) => P(color, { roughness: .88, bumpMap: tex('speckle', 4), bumpScale: .5, ...o }),
  paint: (color, o = {}) => P(color, { roughness: .42, clearcoat: .6, clearcoatRoughness: .25, ...o }), // painted hull or car body
  plate: (o = {}) => P('#6f665d', { metalness: .85, roughness: .55, roughnessMap: tex('worn', 1), bumpMap: tex('worn', 2), bumpScale: .3, ...o }), // bare rolled steel
  glass: (color = '#9fb7c2', o = {}) => P(color, { roughness: .08, metalness: 0, transparent: true, opacity: .35, clearcoat: 1, ...o }),
  pcb: (o = {}) => P('#17603f', { roughness: .45, clearcoat: .5, ...o }),
};
