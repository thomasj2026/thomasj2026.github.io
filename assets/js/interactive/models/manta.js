import { THREE } from '../stage.js';
import { look, tex, rbox } from '../looks.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
const Q = Math.PI / 2, clamp01 = v => Math.min(1, Math.max(0, v));
// Cast silicone: light soaks in and comes back out, so shaded sides stay bright and thin parts glow when lit from behind.
export function silicone(o, glow = .35, thin = .3) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .35, clearcoatRoughness: .3, bumpMap: tex('speckle', 3), bumpScale: .12, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{vec3 V=normalize(vViewPosition);float rim=pow(1.-abs(dot(normal,V)),2.);outgoingLight+=diffuseColor.rgb*(${glow.toFixed(2)}*vec3(.62,.86,.92)+${thin.toFixed(2)}*rim*vec3(.8,1.,1.));}\n#include <opaque_fragment>`); };
  return m;
}
export function manta() { // proportions traced from the prototype photo and the design drawing: cream printed body, blue fins with a white edge, a 7-cell actuator on each
  const g = new THREE.Group(), edge = x => .355 + (x - .58) * .17;
  // Body: slab base with a slot for the fins, a waist, sloped sides, and a flat top. Rings of one outline, each pulled in a little more.
  const nose = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * 2 - 1; nose.push([.575 + .035 * (1 - a * a), -.355 * a]); } // slightly bowed front edge
  const out = [[-.6, .155], ...Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8; return [-.6 + 1.175 * t, .155 + .2 * t]; }), ...nose, ...Array.from({ length: 7 }, (_, i) => { const t = 1 - (i + 1) / 8; return [-.6 + 1.175 * t, -.155 - .2 * t]; }), [-.6, -.155]];
  const ring = (y, fx, fz, dx = 0) => out.map(([x, z]) => [(x + .02) * fx - .02 + dx, y, z * fz]), rings = [ring(-.085, .985, .97), ring(-.079, 1, 1), ring(-.022, 1, 1), ring(.012, 1, 1), ring(.03, .995, .985), ring(.142, .885, .665), ring(.152, .868, .64)], n = out.length, P = [], UV = [], put = (p, u, v) => { P.push(...p); UV.push(u, v); };
  let run = [0]; for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(out[i % n][0] - out[i - 1][0], out[i % n][1] - out[i - 1][1]));
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rings[r][i], b = rings[r][j], c = rings[r + 1][i], d = rings[r + 1][j], u0 = run[i], u1 = run[i + 1], v = q => q[1] * 1.6; put(a, u0, v(a)); put(b, u1, v(b)); put(c, u0, v(c)); put(b, u1, v(b)); put(d, u1, v(d)); put(c, u0, v(c)); }
  for (const [r, s] of [[rings[rings.length - 1], 1], [rings[0], -1]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n, t = [[-.02, r[0][1], 0], r[i], r[j]]; for (const k of s > 0 ? [0, 1, 2] : [0, 2, 1]) put(t[k], t[k][0] * .05, t[k][2] * 1.2); }
  const bg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); bg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); bg.computeVertexNormals();
  const pla = silicone({ color: '#d8cfb2', roughness: .5, clearcoat: .15, bumpMap: tex('layers', 1, 1.6), bumpScale: 1.1 }, .08, .06), body = new THREE.Mesh(bg, pla); body.castShadow = body.receiveShadow = true; g.add(body);
  // Socket-head screws in counterbores on top, their threaded ends and nuts below.
  const black = look.anodized({ color: '#16181a', roughness: .34 }), thread = look.anodized({ color: '#1b1d1f', roughness: .5 }), pit = new THREE.MeshStandardMaterial({ color: '#050606', roughness: 1 }), wash = look.steel({ color: '#4c5254', roughness: .4 }), solid = new Map(), add = (geo, m, p, r = [0, 0, 0]) => { const o = new THREE.Object3D(); o.position.set(...p); o.rotation.set(...r); o.updateMatrix(); const q = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(o.matrix); (solid.get(m) || solid.set(m, []).get(m)).push(q); };
  for (const s of [1, -1]) for (const [x, y, z, tilt] of [[.45, .066, .272, .75], [.19, .078, .213, .75], [-.44, .134, .096, .08]]) {
    const r = [tilt * s, 0, 0], up = d => [x, y + Math.cos(tilt) * d, s * (z + Math.sin(tilt) * d)];
    add(new THREE.CylinderGeometry(.036, .036, .012, 28), wash, up(.008), r); add(new THREE.CylinderGeometry(.026, .028, .034, 28), black, up(.022), r); add(new THREE.CylinderGeometry(.0135, .0135, .002, 6), pit, up(.0398), r);
    add(new THREE.CylinderGeometry(.013, .013, .17, 14), thread, [x, -.155, s * z]); for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(.013, .0028, 5, 14).rotateX(Q), thread, [x, -.232 + i * .014, s * z]); add(new THREE.CylinderGeometry(.03, .03, .024, 6), black, [x, -.098, s * z]);
  }
  for (const [m, l] of solid) { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = true; g.add(q); }
  // Two silicone air lines from the body up through the surface, with the darker bore showing inside the milky wall.
  const milk = silicone({ color: '#dfeaea', transparent: true, opacity: .5, roughness: .2, clearcoat: .8, depthWrite: false }, .3, .7), bore = new THREE.MeshStandardMaterial({ color: '#9fc0c2', transparent: true, opacity: .45, roughness: .4 });
  for (const s of [1, -1]) {
    const hose = new THREE.CatmullRomCurve3([[.3, .13, .085], [.33, .19, .082], [.42, .34, .062], [.56, .58, .012], [.78, .98, -.05], [1.12, 1.7, -.07], [1.7, 3, -.06]].map(([x, y, z]) => new THREE.Vector3(x, y, z * s)));
    const o = new THREE.Mesh(new THREE.TubeGeometry(hose, 90, .037, 20), milk), i = new THREE.Mesh(new THREE.TubeGeometry(hose, 90, .02, 12), bore); o.castShadow = true; o.renderOrder = 3; i.renderOrder = 2; g.add(o, i); const lip = new THREE.Mesh(new THREE.TorusGeometry(.043, .009, 10, 28).rotateX(Q), pla); lip.position.set(.303, .153, .085 * s); lip.scale.x = 1.12; g.add(lip);
  }
  // Fin outline as chord limits (front, back) at distance z from the centre line, and the same picture drawn as a texture.
  const pl = (z, p) => { let i = 1; while (i < p.length - 1 && z > p[i][0]) i++; const [a, b] = [p[i - 1], p[i]]; return b[1] + (a[1] - b[1]) * (b[0] - z) / (b[0] - a[0]); };
  const Z0 = .17, Z1 = 1.316, front = z => z < .35 ? .58 + (z - .355) / .17 : pl(z, [[.35, .53], [Z1, .394]]), back = z => pl(z, [[Z0, -.55], [.416, -.576], [.542, -.2], [.786, -.126], [1.05, .1], [Z1, .39]]);
  const px = 1024, at2 = (z, x) => [(z - .1) / 1.25 * px, (.65 - x) / 1.25 * px], pic = f => { const cv = document.createElement('canvas'); cv.width = cv.height = px; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t; }, poly = (c, p) => { c.beginPath(); p.forEach(a => c.lineTo(...at2(...a))); };
  const BLUE = [[0, .6], [.35, .6], [1.006, .47], [.956, .034], [.456, -.126], [.306, -.6], [0, -.6]], steps = (c, f) => { for (let i = 1; i < 8; i++) { const o = i * .022; poly(c, [[1.0 - o * 1.2, .47 - o * .2], [.956 - o, .034 + o * .8], [.456 - o * .7, -.126 + o], [.306 - o, -.6]]); f(i); c.stroke(); } };
  const map = pic(c => { c.fillStyle = '#e4e8e4'; c.fillRect(0, 0, px, px); c.fillStyle = '#1557b8'; poly(c, BLUE); c.fill(); c.lineWidth = 5; c.strokeStyle = 'rgba(214,226,232,.5)'; c.stroke(); c.lineWidth = 2.5; steps(c, () => { c.strokeStyle = 'rgba(6,34,92,.42)'; }); let a = 9; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,20,60'},${rnd() * .07})`; c.beginPath(); c.arc(rnd() * px, rnd() * px, 1 + rnd() * 16, 0, 7); c.fill(); } }), bump = pic(c => { c.fillStyle = '#808080'; c.fillRect(0, 0, px, px); c.lineWidth = 5; steps(c, i => { c.strokeStyle = i % 2 ? '#5a5a5a' : '#6a6a6a'; }); c.lineWidth = 7; c.strokeStyle = '#5c5c5c'; poly(c, BLUE); c.stroke(); let a = 5; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 5000; i++) { const v = 118 + rnd() * 20 | 0; c.fillStyle = `rgba(${v},${v},${v},.5)`; c.fillRect(rnd() * px, rnd() * px, 5, 5); } }); map.colorSpace = THREE.SRGBColorSpace;
  const finMat = silicone({ map, bumpMap: bump, bumpScale: 1.4, side: THREE.DoubleSide, roughness: .38, clearcoat: .45 }, .16, .12), cellMat = silicone({ color: '#d3e2ec', transparent: true, opacity: .9, roughness: .24, clearcoat: .7, clearcoatRoughness: .12 }, .22, .45), film = silicone({ color: '#cfe0ea', transparent: true, opacity: .5, roughness: .2, clearcoat: .8 }, .15, .4);
  // One air cell, from the drawing: 7 wide, 15 long, 14.5 high, its top corners rounded over.
  const prof = new THREE.Shape(); prof.moveTo(-.036, 0); prof.lineTo(-.036, .068); prof.quadraticCurveTo(-.034, .096, -.02, .106); prof.lineTo(.02, .106); prof.quadraticCurveTo(.034, .096, .036, .068); prof.lineTo(.036, 0); const cellGeo = new THREE.ExtrudeGeometry(prof, { depth: .146, bevelEnabled: true, bevelSize: .005, bevelThickness: .007, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -.073).rotateY(Q);
  const N = 64, K = 16, LA = .74, thick = z => .017 - .010 * clamp01((z - .35) / .95); // the actuator bends the first LA of the span; the tip beyond it stays straight
  g.fins = [1, -1].map(s => {
    const W = K + 1, one = (N + 1) * W, pos = new Float32Array(one * 6), uv = new Float32Array(one * 4), flat = [], idx = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const z = Z0 + (Z1 - Z0) * i / N, b = back(z), x = b + Math.max(0, front(z) - b) * j / K, [a, d] = at2(z, x), k = i * W + j; flat.push([x, z, thick(z) * (i === N ? .3 : 1)]); for (const o of [0, one]) uv.set([a / px, 1 - d / px], (o + k) * 2); }
    const quad = (a, b, c, d) => { const t = [a, b, c, b, d, c]; idx.push(...(s > 0 ? t : t.reverse())); }; // top, underside, then the cast edge all the way round
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * W + j; quad(a, a + 1, a + W, a + W + 1); quad(one + a + 1, one + a, one + a + W + 1, one + a + W); }
    for (let i = 0; i < N; i++) { const a = i * W, b = a + K; quad(one + a, a, one + a + W, a + W); quad(b, one + b, b + W, one + b + W); } for (let j = 0; j < K; j++) { const a = N * W + j; quad(a, a + 1, one + a, one + a + 1); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(pos, 3)); f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); f.setIndex(idx); const m = new THREE.Mesh(f, finMat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m);
    // Actuator: cells on a thin base strip, inlet and a black cable tie, each carried by the fin surface. Items are [mesh, span position, chord position, lift].
    const items = [], hold = (geo, mt, z, x, up, order = 0) => { const o = new THREE.Mesh(geo, mt); o.castShadow = true; o.renderOrder = order; o.rotation.order = 'YXZ'; g.add(o); items.push([o, z, x, up]); return o; }, cells = []; const strip = rbox(.196, .016, .078, .006), join = rbox(.05, .036, .03, .008);
    for (let i = 0; i < 9; i++) hold(strip, film, .425 + i * .077, .325 - i * .0115, .014, 1); for (let i = 0; i < 7; i++) cells.push(hold(cellGeo, cellMat, .478 + i * .083, .318 - i * .0115, .02, 2)); for (let i = 0; i < 6; i++) hold(join, film, .52 + i * .083, .312 - i * .0115, .036, 1);
    hold(new THREE.CylinderGeometry(.027, .027, .12, 20).rotateX(Q), film, .385, .335, .04, 1); hold(new THREE.CylinderGeometry(.033, .033, .026, 24).rotateX(Q), black, .388, .335, .04); hold(rbox(.024, .02, .03, .004), black, .388, .335, .078);
    // Constant curvature k (rad over the actuator, positive lifts the tip), eased in at the root. `lag` is the bend of the trailing edge, which follows a little late.
    const at = (x, z, k, lag) => { const v = clamp01((x + .58) / 1.1), a = (lag + (k - lag) * v) || 1e-5, r = Math.max(0, z - edge(x)), l = Math.min(r, LA), e = .1, q = l < e ? l * l / (2 * e) : l - e / 2, w = a * q / (LA - e / 2), R = (LA - e / 2) / a, y0 = l < e ? w * l / 3 : a / (LA - e / 2) * e * e / 6, w0 = l < e ? w : a * (e / 2) / (LA - e / 2); return [(l < e ? y0 : y0 + R * (Math.cos(w0) - Math.cos(w))) + Math.sin(w) * (r - l) - .012, z - r + (l < e ? l : e + R * (Math.sin(w) - Math.sin(w0))) + Math.cos(w) * (r - l), w]; };
    return { bend(k, lag = k) {
      for (let i = 0; i < one; i++) { const [x, z, t] = flat[i], [y, d, w] = at(x, z, k, lag), sn = Math.sin(w) * t, cs = Math.cos(w) * t; pos[i * 3] = pos[(one + i) * 3] = x; pos[i * 3 + 1] = y + cs; pos[i * 3 + 2] = s * (d - sn); pos[(one + i) * 3 + 1] = y - cs; pos[(one + i) * 3 + 2] = s * (d + sn); }
      for (const [o, z, x, up] of items) { const [y, d, w] = at(x, z, k, lag); o.position.set(x, y + Math.cos(w) * up, s * (d - Math.sin(w) * up)); o.rotation.x = -s * w; }
      const swell = 1 + .13 * clamp01(-k / 1.75) - .06 * clamp01(k / .75); cells.forEach(o => o.scale.set(1 + (swell - 1) * .3, 1 + (swell - 1) * .6, swell)); // cells fill out under pressure and draw in under vacuum
      f.attributes.position.needsUpdate = true; f.computeVertexNormals();
    } };
  });
  g.fins.forEach(f => f.bend(.1)); return g;
}
