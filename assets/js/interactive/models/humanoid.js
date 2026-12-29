// Apptronik Apollo from MuJoCo Menagerie (Apache 2.0, apollo-LICENSE.txt), with the joints a walk and a reach need. Other joints stay at zero.
import { THREE } from '../stage.js';
import { look } from '../looks.js';
import { loadCad } from '../cad.js';
// name, parent, position and quaternion (w x y z) in the parent, joint limits. Every joint turns about y; MuJoCo axes are x forward, y left, z up.
const TREE = [['torso', 'pelvis', [.03, 0, .03125], [1, 0, 0, 0], -.305, 1.353], ['head', 'torso', [-.03033, 0, .32841], [.99144, 0, .13053, 0], 0, 0],
  ...[['l', 1], ['r', -1]].flatMap(([s, k]) => [[s + '_arm', 'torso', [-.03952, k * .23912, .32], [.99144, 0, 0, k * -.13053], -2.182, .611], [s + '_fore', s + '_arm', [.025, 0, -.315], [1, 0, 0, 0], -2.618, .175],
    [s + '_thigh', 'pelvis', [-.02, k * .11, -.16875], [1, 0, 0, 0], -1.85, .476], [s + '_shin', s + '_thigh', [-.05, 0, -.425], [1, 0, 0, 0], 0, 2.618], [s + '_foot', s + '_shin', [.05, 0, -.425], [.98767, k * .08052, .13003, k * .03335], -1.571, .436]])];
export async function humanoid(REACH = .85) { // faces -x, floor at y = 0, like the light-curtain cell expects
  const g = new THREE.Group(), body = new THREE.Group(), J = { pelvis: body }, Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(); g.add(body);
  body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), Y)); // x forward to -x, y left to z, z up to y
  for (const [n, p, at, [w, x, y, z], lo, hi] of TREE) { const o = J[n] = new THREE.Group(), rest = new THREE.Quaternion(x, y, z, w); o.position.set(...at); o.quaternion.copy(rest); o.turn = a => o.quaternion.copy(rest).multiply(q.setFromAxisAngle(Y, THREE.MathUtils.clamp(a, lo, hi))); J[p].add(o); }
  const mats = { pale: look.plastic('#c9cdcc', { roughness: .42, clearcoat: .35, clearcoatRoughness: .3 }), dark: look.anodized({ color: '#1b1e21', roughness: .45 }) }, geo = {};
  for (const { name, geometry } of await loadCad('apollo.bin', .7)) { const [n, m] = name.split('|'); geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2)); const o = new THREE.Mesh(geometry, mats[m]); o.castShadow = o.receiveShadow = true; J[n].add(o); geo[name] = geometry; }
  // Lowest points of each sole and the fingertip, in their own link's frame.
  const v = new THREE.Vector3(), sole = {}, far = (gm, f) => { const p = gm.attributes.position; let b = -1e9, r = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = f(v); if (s > b) { b = s; r.copy(v); } } return r; }; g.updateMatrixWorld(true);
  for (const s of ['l', 'r']) { const m = J[s + '_foot'].matrixWorld, low = c => far(geo[s + '_foot|dark'], p => { const w = p.clone().applyMatrix4(m); return -w.y + c * -w.x * .12; }); sole[s] = [low(1), low(-1)]; }
  const tip = far(geo['l_fore|dark'], p => -p.z), low = () => { let y = 1e9; for (const s of ['l', 'r']) for (const p of sole[s]) y = Math.min(y, v.copy(p).applyMatrix4(J[s + '_foot'].matrixWorld).y); return y; }, hand = () => v.copy(tip).applyMatrix4(J.l_fore.matrixWorld);
  const LEAN = .4, EL = -.12, S = Math.sin, set = (gait, amt, lean, arm, el) => {
    for (const [s, o] of [['l', 0], ['r', Math.PI]]) { const f = .4 * S(gait + o) * amt, swing = Math.max(0, -Math.cos(gait + o)) * amt, knee = .16 + .75 * swing; J[s + '_thigh'].turn(-f - .1 - .32 * swing); J[s + '_shin'].turn(knee); J[s + '_foot'].turn(f + .1 + .32 * swing - knee); }
    J.torso.turn(lean); J.l_arm.turn(arm); J.l_fore.turn(el);
  };
  // Shoulder angle that puts the fingertip exactly REACH ahead with the torso leaning.
  let a = -1.5; { let lo = -1.75, hi = -.5; for (let i = 0; i < 30; i++) { a = (lo + hi) / 2; set(0, 0, LEAN, a, EL); g.updateMatrixWorld(true); if (-hand().x > REACH) lo = a; else hi = a; } }
  g.set = (gait, amt, up) => { // up: 0 arms swing, 1 the left arm at full reach
    const L = THREE.MathUtils.lerp, w = .35 * S(gait) * amt; set(gait, amt, L(.03, LEAN, up), L(.1 + w, a, up), L(-.3, EL, up)); J.r_arm.turn(.1 - w); J.r_fore.turn(-.3); J.head.rotation.set(0, 0, 0); J.head.turn(0);
    body.position.y = 0; body.updateWorldMatrix(true, true); body.position.y = g.position.y - low(); g.hand = hand().y + body.position.y;
  };
  g.set(0, 0, 0); g.reach = () => { g.set(0, 0, 1); g.updateMatrixWorld(true); return [g.position.x - hand().x, hand().y, J.pelvis.position.y]; }; return g;
}
