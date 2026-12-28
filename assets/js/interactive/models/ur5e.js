// UR5e with a Robotiq 2F-85, from MuJoCo Menagerie meshes (licences in assets/models/ur5e-LICENSE.txt).
// Built in the MJCF frames: metres, z up, x forward from the base. The caller scales and stands it up.
import { THREE } from '../stage.js';
import { look } from '../looks.js';
import { part } from './parts.js';
import { loadCad } from '../cad.js';

// ---------- kinematics, pure functions ----------
const L1 = .425, L2 = .392, SH = .163, SIDE = .134, W = .1, Q = Math.PI / 2;
export const TOOL = .1 + .0108 + .145; // wrist centre to the pinch point, straight down
export const LIMITS = [[-2 * Math.PI, 2 * Math.PI], [-2 * Math.PI, 2 * Math.PI], [-Math.PI, Math.PI], [-2 * Math.PI, 2 * Math.PI], [-2 * Math.PI, 2 * Math.PI], [-2 * Math.PI, 2 * Math.PI]];
const REACH = L1 + L2 - .006;
// Closed-form IK for a gripper pointing straight down at (x, y, z), fingers closing along the angle psi.
// One branch only (shoulder left, elbow up, wrist 2 at -90°), so the arm can never flip. Out of reach targets are pulled in.
export function ik(x, y, z, psi) {
  let r = Math.hypot(x, y), clamped = false; const b = z + TOOL - SH, top = Math.sqrt(Math.max(.01, REACH * REACH - b * b));
  const lo = Math.hypot(SIDE, W + .13), hi = Math.hypot(SIDE, W + top); if (r < lo || r > hi) { const k = Math.min(hi, Math.max(lo, r)) / (r || 1); x = r ? x * k : lo; y *= k; r = Math.hypot(x, y); clamped = true; }
  const rx = Math.sqrt(r * r - SIDE * SIDE), a = rx - W, D = Math.min(REACH, Math.hypot(a, b)), g = Math.atan2(a, b);
  const f1 = g - Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)), f2 = g + Math.acos((L2 * L2 + D * D - L1 * L1) / (2 * L2 * D)), t = Math.atan2(y, x) - Math.atan2(SIDE, rx);
  return { q: [t, f1 - Q, f2 - f1, -f2, -Q, t - Q - psi], clamped, at: [x, y, z] };
}
// Joint angle of the gripper's driver for a gap in metres, and the drop of the pads as they swing shut.
export const gap = q => 2 * (.0051 + .0376 * Math.cos(q) - .0435 * Math.sin(q));
export const drop = q => .0376 * Math.sin(q) + .0435 * Math.cos(q) - .0435;
export const driver = w => { let a = 0, b = .8; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (gap(m) > w) a = m; else b = m; } return a; };
export const tipBelow = q => .0045 + drop(q); // how far the fingertips hang below the pinch point

// ---------- model ----------
const finish = () => ({
  link: look.aluminium({ color: '#c3c8cb', metalness: .55, roughness: .36, roughnessMap: null }), grey: look.plastic('#4b4f53', { roughness: .42, metalness: .25, bumpMap: null }), black: look.rubber('#0f1113', { bumpMap: null }), blue: look.plastic('#6fa3c4', { roughness: .32, clearcoat: .35, clearcoatRoughness: .3, bumpMap: null }),
  grip: look.anodized({ color: '#2a2e32', roughness: .45 }), metal: look.steel({ color: '#8f9497', roughness: .38 }), pad: look.rubber('#2b2e31', { bumpMap: null }) });
export function ur5e() {
  const g = new THREE.Group(), F = finish(), at = {}, J = [];
  const body = (name, up, p, turn = [0, 0, 0]) => { const o = new THREE.Group(); o.position.set(...p); o.rotation.set(...turn); const j = new THREE.Group(); o.add(j); up.add(o); (at[name] ||= []).push(j); return j; };
  at.base = [g];
  J[0] = body('shoulder', g, [0, 0, SH]); J[1] = body('upper', J[0], [0, .138, 0], [0, Q, 0]); J[2] = body('fore', J[1], [0, -.131, L1]); J[3] = body('w1', J[2], [0, 0, L2], [0, Q, 0]); J[4] = body('w2', J[3], [0, .127, 0]); J[5] = body('w3', J[4], [0, 0, W]);
  const flange = new THREE.Group(); flange.position.y = .1; flange.rotation.x = -Q; J[5].add(flange);
  const mount = body('mount', flange, [0, 0, .007]), palm = body('palm', mount, [0, 0, .0038], [0, 0, -Q]), links = [];
  for (const s of [0, Math.PI]) { // each finger is a parallelogram: driver and coupler turn as one, the follower stays upright
    const side = new THREE.Group(); side.rotation.z = s; palm.add(side);
    const d = body('driver', side, [0, .0306011, .054904]); body('coupler', d, [0, .0315, -.0041]);
    const k = body('spring', side, [0, .0132, .0609]), f = new THREE.Group(); f.position.set(0, .037, .044); k.add(f);
    const fo = body('follower', f, [0, .018, -.0065]); body('pad', fo, [0, -.0189, .01352]); links.push([d, k, f]);
  }
  g.pinch = new THREE.Object3D(); g.pinch.position.z = .145; palm.add(g.pinch);
  // Wrist camera on a small bracket, offset from the closing plane.
  const cam = new THREE.Group(); cam.position.set(.062, 0, .012); cam.rotation.y = -.3; palm.add(cam); g.eye = new THREE.Object3D(); g.eye.position.z = .02; cam.add(g.eye);
  cam.add(part(new THREE.BoxGeometry(.024, .062, .022), F.grip), part(new THREE.CylinderGeometry(.007, .007, .006, 20).rotateX(Q), look.glass('#1d2a33', { opacity: 1, roughness: .05 }), [0, 0, .012]), part(new THREE.BoxGeometry(.036, .03, .004), F.metal, [-.022, 0, -.008]));
  g.pose = q => { J[0].rotation.z = q[0]; J[1].rotation.y = q[1]; J[2].rotation.y = q[2]; J[3].rotation.y = q[3]; J[4].rotation.z = q[4]; J[5].rotation.y = q[5]; };
  g.grip = q => links.forEach(([d, k, f]) => { d.rotation.x = k.rotation.x = q; f.rotation.x = -q; });
  g.J = J; g.parts = at;
  g.ready = loadCad('ur5e.bin', .5).then(list => list.forEach(({ name, geometry }) => { const [b, m] = name.split(':'); at[b].forEach(o => o.add(part(geometry, F[m]))); }));
  g.pose(ik(.47, 0, .25, Q).q); return g;
}
