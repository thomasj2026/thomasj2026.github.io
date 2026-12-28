// Small helpers shared by the robot models.
import { THREE, C } from '../stage.js';
export const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .1, ...o });
export const mat = { alu: M('#c9d3d8', { metalness: .75, roughness: .35 }), black: M('#1b2329', { roughness: .6 }), white: M('#eef1ef'), rubber: M('#15191c', { roughness: .95 }), sun: M(C.sun), coral: M(C.coral), cream: M('#e9e4d4', { roughness: .4 }) };
export function part(geo, m, p = [0, 0, 0], r = [0, 0, 0]) { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; }
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);
export const Q = Math.PI / 2;
