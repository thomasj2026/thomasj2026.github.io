// Red light curtain with its three stands. x = 0 is the edge of the danger zone; the beams people cross are the plane x = S.
import { THREE } from '../stage.js';
import { stand, decal } from './scara.js';
const Q = Math.PI / 2; export const BEAMS = [.3, .7, 1.1], ZB = -1.18, ZF = 1.3, XL = -1.93;
export const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
export function curtain() {
  const g = new THREE.Group(), red = '#ff2a1c', haze = decal(1, 1, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); for (const b of BEAMS) { const y = w * (1 - (b - .2) / 1.0), l = x.createLinearGradient(0, y - w * .2, 0, y + w * .2); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.75)'); l.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = l; x.fillRect(0, y - w * .2, w, w * .4); } x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(0, 0, w, w); }, 256);
  const side = new THREE.Group(), front = new THREE.Group(), pMat = glow(red, .42), fMat = glow(red, .07), core = glow('#ff6a50', .95), halo = glow(red, .3), faint = glow('#ff6a50', .3), rod = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Q); pMat.map = fMat.map = haze;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(Q), pMat); plane.position.y = .7; side.add(plane); const segs = BEAMS.flatMap(y => [0, 1].map(k => { const a = new THREE.Mesh(rod, core), b = new THREE.Mesh(rod, halo); a.position.y = b.position.y = y; side.add(a, b); return { k, a, b }; }));
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fMat); fp.position.y = .7; front.add(fp); const fr = BEAMS.map(y => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, 1, 8).rotateZ(Q), faint); b.position.y = y; front.add(b); return b; }); front.position.z = ZF;
  const back = stand(0), corner = stand(Math.PI), left = stand(Q); back.position.z = ZB; corner.position.z = ZF; left.position.set(XL, 0, ZF); g.add(side, front, back, corner, left);
  g.show = (S, px, trip) => { // px: where the body is. A body in the plane blocks the far part of each beam.
    const zf = ZF - .06, zb = ZB + .06, cutAt = Math.abs(px - S) < .17 ? .2 : null; for (const { k, a, b } of segs) { const z0 = k ? (cutAt ?? 0) : zb, z1 = k ? zf : (cutAt ?? 0), on = !(cutAt != null && !k); a.visible = b.visible = on; for (const [m, r] of [[a, .0035], [b, .012]]) { m.scale.set(r, r, z1 - z0); m.position.z = (z0 + z1) / 2; } }
    plane.scale.set(1, 1, zf - (cutAt ?? zb)); plane.position.z = (zf + (cutAt ?? zb)) / 2; pMat.opacity = trip ? .2 : .42; halo.opacity = trip ? .16 : .3; side.position.x = back.position.x = corner.position.x = S; fp.scale.x = S - XL - .1; fp.position.x = (S + XL) / 2; for (const b of fr) { b.scale.x = S - XL - .1; b.position.x = (S + XL) / 2; }
    for (const l of [back, corner, left]) l.lamp.emissive.set(trip ? '#ff3a20' : '#38e08a');
  }; return g;
}
