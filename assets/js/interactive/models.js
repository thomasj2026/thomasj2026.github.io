// 3D models, y up, +x forward, metres. The vessel is the project's real CAD;
// the others are simplified illustrations. To use your own mesh, replace the body of a function here.
import { THREE, C } from './stage.js';
import { loadCad } from './cad.js';
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .1, ...o });
const mat = { alu: M('#c9d3d8', { metalness: .75, roughness: .35 }), black: M('#1b2329', { roughness: .6 }), white: M('#eef1ef'), rubber: M('#15191c', { roughness: .95 }), sun: M(C.sun), coral: M(C.coral), cream: M('#e9e4d4', { roughness: .4 }) };
export { mat };
export function part(geo, m, p = [0, 0, 0], r = [0, 0, 0]) { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; }
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);
const Q = Math.PI / 2;
// Shaft position of a propeller along x: the middle of its round end face. A three-blade bounding box is not centred on the shaft.
function hub(geometry, out) {
  const p = geometry.attributes.position, b = new THREE.Box3().setFromBufferAttribute(p), end = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).x < b.min.x + .002) end.expandByPoint(v);
  end.getCenter(out); out.x = (b.min.x + b.max.x) / 2;
}
export async function vessel() { // hull, mast and propellers from the project's CAD
  const g = new THREE.Group(), c = new THREE.Vector3(); g.props = [];
  for (const { name, color, geometry } of await loadCad('ripc-vessel.bin')) {
    // Same placement as the URDF hull mesh: yawed 90 deg and moved to (0.446, 0, 0.0127); then ROS (x, y, z) -> three (x, z, -y).
    geometry.rotateZ(Q).translate(.446, 0, .0127).rotateX(-Q);
    if (color.g > color.r * 2) color.multiplyScalar(.6); // hull panels: closer to the dark green in the photos
    const m = part(geometry, new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .1, side: THREE.DoubleSide }));
    if (name.startsWith('prop')) { hub(geometry, c); geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c); g.props.push(m); }
    g.add(m);
  }
  return g;
}
export function quad(accent = C.sun) {
  const g = new THREE.Group(), a = M(accent, { emissive: accent, emissiveIntensity: .25 }); g.rotors = [];
  g.add(part(box(.34, .09, .2), mat.black), part(box(.12, .05, .12), a, [.12, .06, 0]));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.add(part(cyl(.018, .52), mat.alu, [x * .18, 0, z * .18], [Q, 0, x * z * Math.PI / 4 * -1]), part(cyl(.035, .09), mat.black, [x * .36, .03, z * .36]));
    const r = new THREE.Group(); r.position.set(x * .36, .09, z * .36); r.add(part(box(.44, .008, .035), a)); r.dir = x * z; g.add(r); g.rotors.push(r);
  }
  g.spin = d => g.rotors.forEach(r => { r.rotation.y += r.dir * d * 28; }); return g;
}
// Lynxmotion AL5A: L1 93, L2 107, L3 85 mm. pose(base, shoulder, elbowDrop): angles as in the site's kinematics figure.
export function arm() {
  const g = new THREE.Group(), yaw = new THREE.Group(), sh = new THREE.Group(), el = new THREE.Group(), wr = new THREE.Group(), S = 10; // 1 unit = 100 mm
  const L = [.093 * S, .107 * S, .085 * S]; g.L = L; g.shoulder = .72;
  sh.position.y = g.shoulder; el.position.x = L[0]; wr.position.x = L[1]; g.add(yaw); yaw.add(sh); sh.add(el); el.add(wr);
  g.fingers = [-1, 1].map(() => { const f = new THREE.Group(); wr.add(f); return f; });
  // Each CAD group is named "joint:material" and is stored in that joint's own frame.
  const at = { base: g, yaw, sh, el, wr, f0: g.fingers[0], f1: g.fingers[1] }, look = {
    alu: M('#d9dfe3', { metalness: .4, roughness: .34 }), servo: M('#1f262b', { roughness: .45 }), horn: M('#eceeed', { roughness: .4 }), base: M('#2c353b', { roughness: .55 }), grip: M('#2a3238', { roughness: .45 }) };
  g.ready = loadCad('al5a-arm.bin').then(parts => { for (const { name, geometry } of parts) { const [j, m] = name.split(':'), o = part(geometry, look[m]); o.scale.setScalar(S); at[j].add(o); } }).catch(e => console.warn('Arm model did not load', e));
  g.pose = (t1, t2, t3, pitch = -Q) => { yaw.rotation.y = t1; sh.rotation.z = t2; el.rotation.z = -t3; wr.rotation.z = pitch - (t2 - t3); };
  g.grip = w => g.fingers.forEach((f, i) => { f.position.y = (i ? 1 : -1) * (w * .13 - .01); }); // 0 closes on a 24 mm block, 1 is fully open
  g.tip = v => { wr.updateWorldMatrix(true, false); return v.set(L[2], 0, 0).applyMatrix4(wr.matrixWorld); };
  // Closed-form IK for the wrist, r and z above the shoulder. Returns null when out of reach.
  g.ik = (x, y, z) => { // x forward, y left, z up in model units
    const r = Math.hypot(x, y), c = (r * r + z * z - L[0] ** 2 - L[1] ** 2) / (2 * L[0] * L[1]); if (Math.abs(c) > 1) return null;
    const t3 = Math.acos(c), t2 = Math.atan2(z, r) + Math.atan2(L[1] * Math.sin(t3), L[0] + L[1] * Math.cos(t3)); return [Math.atan2(y, r === 0 ? 1 : x), t2, t3];
  };
  g.pose(.4, 1.1, 1.3); return g;
}
export function climber() { // frame of T-slot extrusion on two driven magnetic wheels and a caster, modelled from the photo, contact plane at y = 0
  const g = new THREE.Group(), silver = M('#d5dcdf', { metalness: .3, roughness: .35 }), slot = M('#4b565c'), red = M('#c8302b', { roughness: .5 }), Y = .42; g.wheels = []; g.radius = .15;
  const rail = (l, p, r = [0, 0, 0]) => { const o = part(box(l, .05, .05), silver, p, r); o.add(new THREE.Mesh(box(l * .998, .052, .012), slot), new THREE.Mesh(box(l * .998, .012, .052), slot)); g.add(o); };
  for (const z of [-.33, .33]) rail(1.05, [0, Y, z]); for (const x of [-.5, .16, .5]) rail(.61, [x, Y, 0], [0, Q, 0]);
  // One toothed tire shape and one bracket plate, shared by all three wheels.
  const tire = new THREE.Shape(), T = 30; for (let i = 0; i < T; i++) for (const [d, r] of [[0, .15], [.62, .15], [.68, .139], [.94, .139]]) { const a = (i + d) / T * 4 * Q; tire[i || d ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const tg = new THREE.ExtrudeGeometry(tire, { depth: .11, bevelEnabled: false }).translate(0, 0, -.055), plate = new THREE.Shape([[-.035, -.03], [.035, -.03], [.1, .27], [-.1, .27]].map(p => new THREE.Vector2(...p))), pg = new THREE.ExtrudeGeometry(plate, { depth: .014, bevelEnabled: false }).translate(0, 0, -.007);
  for (const [x, z] of [[-.36, 0], [.36, -.33], [.36, .33]]) {
    const w = new THREE.Group(), o = Math.sign(z); w.position.set(x, .15, z); w.add(part(tg, mat.rubber), part(cyl(.085, .116, 28), mat.black, [0, 0, 0], [Q, 0, 0]), part(cyl(.03, .15, 16), silver, [0, 0, 0], [Q, 0, 0]));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 4 * Q; w.add(part(cyl(.011, .124, 8), silver, [Math.cos(a) * .058, Math.sin(a) * .058, 0], [Q, 0, 0])); }
    g.add(w, part(pg, mat.white, [x, .15, z + .072]), part(pg, mat.white, [x, .15, z - .072])); g.wheels.push(w);
    if (!z) { g.add(part(box(.2, .03, .2), mat.black, [x, Y - .02, 0]), part(box(.06, .05, .61), silver, [x, Y, 0])); continue; }
    g.add(part(box(.045, .27, .045), silver, [Math.sign(x) * .5, .31, z]), part(cyl(.05, .1, 20), mat.white, [x, Y + .07, o * .2], [Q, 0, 0]), part(cyl(.032, .13, 16), mat.black, [x, Y + .07, o * .1], [Q, 0, 0]));
  }
  for (const z of [-.33, .33]) g.add(part(box(.045, .27, .045), silver, [-.5, .31, z]));
  // Drive box and the pair of rings that cradle the electronics
  g.add(part(box(.24, .13, .2), mat.black, [.36, Y + .09, 0]), part(box(.09, .07, .22), mat.black, [.33, Y + .18, 0]));
  const ring = new THREE.TorusGeometry(.2, .022, 12, 48), cx = -.17; for (const x of [-.4, -.35, .02, .07]) g.add(part(ring, mat.black, [x, Y + .25, 0], [0, Q, 0]));
  for (const x of [-.375, .045]) g.add(part(box(.1, .06, .2), mat.black, [x, Y + .03, 0]), part(cyl(.155, .012, 32), mat.white, [x, Y + .25, 0], [0, 0, Q]));
  for (const z of [-.19, .19]) g.add(part(box(.46, .035, .012), mat.black, [cx, Y + .25, z])); g.add(part(box(.34, .1, .2), mat.black, [cx, Y + .2, 0]), part(box(.18, .03, .13), M('#1f6b4a'), [cx, Y + .265, 0]));
  // Camera on its printed arm
  g.add(part(box(.12, .02, .05), mat.white, [-.55, Y + .02, .2]), part(box(.05, .13, .1), mat.black, [-.62, Y + .03, .2]), part(box(.012, .14, .11), mat.sun, [-.648, Y + .03, .2]), part(box(.014, .1, .07), mat.black, [-.65, Y + .03, .2]));
  const wire = (m, r, ...p) => g.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), 28, r, 6), m));
  for (let i = 0; i < 4; i++) { const z = -.09 + i * .06, h = .38 + .05 * (i % 2); wire(i % 2 ? mat.black : red, .008, [-.34, Y + .3, z], [-.26, Y + h, z * 1.3], [-.17, Y + h - .03, z], [-.12, Y + .27, z * .6]); wire(i % 2 ? red : mat.black, .008, [.03, Y + .28, z], [-.04, Y + h - .02, z * .8], [-.12, Y + h - .08, z * 1.2], [-.16, Y + .27, z * .4]); }
  wire(mat.black, .009, [-.62, Y + .09, .2], [-.6, Y + .2, .24], [-.48, Y + .16, .27], [-.36, Y + .08, .16]); wire(mat.black, .009, [.08, Y + .12, .1], [.16, Y + .2, .15], [.25, Y + .16, .1]);
  return g;
}
export function manta() { // proportions traced from the prototype photo: cream body, blue fins with a white edge, a 7-cell actuator on each
  const g = new THREE.Group(), edge = x => .355 + (x - .58) * .17, clear = M('#dfeaf6', { transparent: true, opacity: .82, roughness: .2 });
  // Body: flat base, sloped sides, curved nose. Three rings of the same outline, the top one pulled in.
  const out = [[-.6, .155], [.56, .355]]; for (let i = 1; i < 8; i++) out.push([.56 + .045 * Math.sin(i / 8 * Math.PI), .355 * Math.cos(i / 8 * Math.PI)]); out.push([.56, -.355], [-.6, -.155]);
  const n = out.length, rings = [out.map(([x, z]) => [x, -.075, z]), out.map(([x, z]) => [x, .015, z]), out.map(([x, z]) => [x < 0 ? x + .07 : x - .07, .15, z * .6])], tri = [], q = (...v) => v.forEach(p => tri.push(...p));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const r of [0, 1]) { const [a, b, c, d] = [rings[r][i], rings[r][j], rings[r + 1][i], rings[r + 1][j]]; q(a, b, c, b, d, c); } q([0, .15, 0], rings[2][i], rings[2][j]); q([0, -.075, 0], rings[0][j], rings[0][i]); }
  const bg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri), 3)); bg.computeVertexNormals(); g.add(part(bg, M('#efe9d6', { roughness: .5, side: THREE.DoubleSide })));
  for (const s of [1, -1]) {
    for (const [x, y, z] of [[.44, .1, .255], [.2, .115, .205], [-.44, .15, .078]]) g.add(part(cyl(.026, .06, 20), mat.black, [x, y, z * s]));
    const hose = new THREE.CatmullRomCurve3([[.36, .1, .09], [.4, .24, .075], [.55, .5, .03], [.8, .95, -.03], [1.15, 1.7, -.05], [1.7, 3, -.05]].map(([x, y, z]) => new THREE.Vector3(x, y, z * s)));
    g.add(part(new THREE.TubeGeometry(hose, 60, .034, 12), M('#eaf4f5', { transparent: true, opacity: .5, roughness: .1, depthWrite: false })));
  }
  // Fin outline as chord limits (front, back) at distance z from the centre line, and the same picture drawn as a texture.
  const pl = (z, p) => { let i = 1; while (i < p.length - 1 && z > p[i][0]) i++; const [a, b] = [p[i - 1], p[i]]; return b[1] + (a[1] - b[1]) * (b[0] - z) / (b[0] - a[0]); };
  const Z0 = .17, Z1 = 1.316, front = z => z < .35 ? .58 + (z - .355) / .17 : pl(z, [[.35, .53], [Z1, .394]]), back = z => pl(z, [[Z0, -.55], [.416, -.576], [.542, -.2], [.786, -.126], [1.05, .1], [Z1, .39]]);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'), P = (z, x) => [(z - .1) / 1.25 * 1024, (.65 - x) / 1.25 * 1024];
  const poly = p => { c.beginPath(); p.forEach(a => c.lineTo(...P(...a))); }; c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, 1024, 1024); c.fillStyle = '#1f6fd6'; poly([[0, .6], [.35, .6], [1.006, .47], [.956, .034], [.456, -.126], [.306, -.6], [0, -.6]]); c.fill();
  c.strokeStyle = 'rgba(8,40,100,.32)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { const o = i * .022; poly([[1.0 - o * 1.2, .23], [.956 - o, .034 + o * .8], [.456 - o * .7, -.126 + o], [.306 - o, -.6]]); c.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const N = 56, K = 14, LA = .74; // the actuator bends the first LA of the span; the tip beyond it stays straight
  g.fins = [1, -1].map(s => {
    const pos = new Float32Array((N + 1) * (K + 1) * 3), uv = new Float32Array((N + 1) * (K + 1) * 2), flat = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const z = Z0 + (Z1 - Z0) * i / N, b = back(z), x = b + Math.max(0, front(z) - b) * j / K, [a, d] = P(z, x); flat.push([x, z]); uv.set([a / 1024, 1 - d / 1024], (i * (K + 1) + j) * 2); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, t = [a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1]; idx.push(...(s > 0 ? t : t.reverse())); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(pos, 3)); f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); f.setIndex(idx);
    const m = part(f, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .45 })); m.frustumCulled = false; g.add(m);
    // Actuator: strip, cells and a black clamp, each carried by the fin surface. Items are [mesh, span position, chord position, lift].
    const cell = new THREE.BoxGeometry(.165, .1, .072), q = cell.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) q.setXYZ(i, q.getX(i) * .9, q.getY(i), q.getZ(i) * .72); cell.computeVertexNormals();
    const items = []; for (let i = 0; i < 7; i++) items.push([part(cell, clear), .478 + i * .083, .318 - i * .0115, .068]); for (let i = 0; i < 9; i++) items.push([part(box(.2, .022, .084), clear), .42 + i * .079, .325 - i * .0115, .012]);
    items.push([part(new THREE.CylinderGeometry(.034, .034, .03, 18).rotateX(Q), mat.black), .372, .335, .036], [part(new THREE.CylinderGeometry(.024, .024, .12, 14).rotateX(Q), clear), .35, .335, .034]); items.forEach(i => g.add(i[0]));
    // Constant curvature k (rad over the actuator, positive lifts the tip). `lag` is the bend of the trailing edge, which follows a little late.
    const at = (x, z, k, lag) => { const v = Math.min(1, Math.max(0, (x + .58) / 1.1)), a = (lag + (k - lag) * v) || 1e-5, r = Math.max(0, z - edge(x)), l = Math.min(r, LA), w = a * l / LA, R = LA / a; return [R * (1 - Math.cos(w)) + Math.sin(w) * (r - l) - .012, z - r + R * Math.sin(w) + Math.cos(w) * (r - l), w]; };
    return { bend(k, lag = k) {
      flat.forEach(([x, z], i) => { const [y, d] = at(x, z, k, lag); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = s * d; });
      for (const [o, z, x, up] of items) { const [y, d, w] = at(x, z, k, lag); o.position.set(x, y + Math.cos(w) * up, s * (d - Math.sin(w) * up)); o.rotation.x = -s * w; }
      f.attributes.position.needsUpdate = true; f.computeVertexNormals();
    } };
  });
  g.fins.forEach(f => f.bend(.1)); return g;
}
export function sea(size, seg = 90, color = '#125a72', sky = '#c98a5c') { // swell moved on the GPU; height(x, z, t) is the same swell for whatever floats on it
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Q);
  const u = { uT: { value: 0 }, uAmp: { value: 1 }, uSky: { value: new THREE.Color(sky) } }, mt = new THREE.MeshStandardMaterial({ color, roughness: .24, metalness: 0 });
  mt.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uAmp;varying vec2 vSea;')
      .replace('#include <begin_vertex>', 'vec3 transformed=position;vSea=(modelMatrix*vec4(position,1.)).xz;{float x=vSea.x,z=vSea.y,t=uT;transformed.y+=uAmp*(.035*sin(x*.9+t*1.1)+.03*sin(z*1.3-t*.9+x*.4)+.012*sin((x+z)*2.7+t*2.));}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uT,uAmp;uniform vec3 uSky;varying vec2 vSea;
float sh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*p.y*7.);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}
float rip(vec2 p){return .05*sn(p*1.5+vec2(uT*.7,uT*.3))+.022*sn(p.yx*3.7+vec2(-uT*.9,uT*.8))+.008*sn(p*8.3+uT*1.3);}`)
      .replace('#include <normal_fragment_maps>', `{float x=vSea.x,z=vSea.y,t=uT,a=.0315*cos(x*.9+t*1.1),b=cos(z*1.3-t*.9+x*.4),c=.0324*cos((x+z)*2.7+t*2.),k=exp(-length(vViewPosition)*.035)*(.45+.4*uAmp),r0=rip(vSea);
vec2 d=uAmp*vec2(a+.012*b+c,.039*b+c)+k*vec2(rip(vSea+vec2(.04,0.))-r0,rip(vSea+vec2(0.,.04))-r0)/.04;
normal=normalize((viewMatrix*vec4(-d.x,1.,-d.y,0.)).xyz);}`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=uSky*(.02+.6*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.));\n#include <opaque_fragment>');
  };
  const m = new THREE.Mesh(g, mt); m.receiveShadow = true; m.frustumCulled = false; m.sky = u.uSky.value; m.amp = 1;
  m.height = (x, z, t) => m.amp * (.035 * Math.sin(x * .9 + t * 1.1) + .03 * Math.sin(z * 1.3 - t * .9 + x * .4) + .012 * Math.sin((x + z) * 2.7 + t * 2));
  m.update = t => { u.uT.value = t; u.uAmp.value = m.amp; };
  return m;
}
