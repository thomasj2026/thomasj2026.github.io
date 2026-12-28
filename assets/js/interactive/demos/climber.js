// Magnetic wheels on a ship's hull. Pull per wheel uses the exponential fit to the measured pull-off curve in the write-up
// (705 N at 0.9 mm, decay length 3.7 mm, read off the figure). Friction 0.5 and three equally loaded wheels are assumptions.
import { THREE, C, stage3d, loop, controls, clamp, lerp, still } from '../stage.js';
import { climber, part } from '../models.js';
import { ship, section, spots } from '../models/ship.js';
import { look, rbox, tex } from '../looks.js';
import { kit } from '../models/climber.js';
const MU = .5, LB = 4.448, FLOOR = section.BOT - 1.75, HX = .5, TALL = 1, RUN = 1.5, SWATH = .5, Q = Math.PI / 2, rad = Math.PI / 180;
export const pull = d => 705 * Math.exp(-(d - .9) / 3.7);
// Surface angle a: 0 deck, 90 deg side shell, 180 deg flat bottom. W cos a presses the robot on (or pulls it off), W sin a slides it.
export function hold(a, gap, W) {
  const F = 3 * pull(gap), press = W * Math.cos(a), slide = W * Math.sin(a), N = F + press;
  const grip = slide > 1 ? MU * Math.max(N, 0) / slide : Infinity, stick = press < -1 ? F / -press : Infinity;
  return { sf: N > 0 ? Math.min(grip, stick) : stick, mode: N <= 0 || stick < grip ? 'pull' : 'slide', need: Math.max(0, slide / MU - press, -press) / 3, N, slide };
}
function dock(scene) { // dry dock at dusk: concrete floor, stepped walls, keel blocks, flood lights
  const k = kit(), con = new THREE.MeshStandardMaterial({ color: '#7c7a72', roughness: .95, map: tex('worn', 3, 3), bumpMap: tex('speckle', 14), bumpScale: .6 }), wall = new THREE.MeshStandardMaterial({ color: '#646660', roughness: .95, map: tex('worn', .25), bumpMap: tex('worn', .5), bumpScale: 2 }), wood = new THREE.MeshStandardMaterial({ color: '#6e5136', roughness: .9, map: tex('brushed', 1) }), dark = new THREE.MeshStandardMaterial({ color: '#0c1a24', roughness: 1 }), lamp = new THREE.MeshBasicMaterial({ color: '#ffe2ad', fog: false }), W = section.W;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Q), con); floor.position.set(0, FLOOR, 0); floor.receiveShadow = true; scene.add(floor);
  for (let i = 0; i < 3; i++) { k.add(wall, new THREE.BoxGeometry(6, 2.1, 60), [16 + i * 1.3, FLOOR + 1.05 + i * 2.1, 0]); k.add(wall, new THREE.BoxGeometry(60, 2.1, 6), [0, FLOOR + 1.05 + i * 2.1, 19 + i * 1.3]); }
  for (let z = -7; z < 8.5; z += 1.5) { k.add(con, rbox(1.2, 1.1, .6, .03), [W, FLOOR + .55, z]); k.add(wood, rbox(1.1, .32, .5, .03), [W, FLOOR + 1.26, z]); k.add(wood, rbox(1, .34, .42, .03), [W, FLOOR + 1.58, z]); }
  for (const z of [-3.6, 3.3]) for (const x of [1.75, 2 * W - 1.75]) { k.add(con, rbox(.8, 1.05, .6, .03), [x, FLOOR + .52, z]); k.add(wood, rbox(.7, .7, .45, .03), [x, FLOOR + 1.4, z]); }
  for (const [x, z] of [[11, 17], [-5, 17.5], [14, 4], [3, 18]]) { k.add(dark, new THREE.CylinderGeometry(.06, .09, 10.4, 8), [x, 2.8, z]); k.add(dark, rbox(1, .3, .2), [x, 8, z]); for (const o of [-.28, .28]) k.add(lamp, rbox(.36, .2, .05), [x + o, 8, z - .12]); }
  // Yard crane against the sky
  const cr = (a, b, r = .12) => { a = [a[0] * .8 + 8, a[1] * .8, a[2]]; b = [b[0] * .8 + 8, b[1] * .8, b[2]]; const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); k.add(dark, new THREE.CylinderGeometry(r, r, d.length(), 6).applyMatrix4(m), a.map((v, i) => (v + b[i]) / 2)); };
  for (const o of [-1, 1]) for (const p of [-1, 1]) cr([4 + o * 1.6, 2, 30 + p * 1.6], [4 + o * .6, 13, 30 + p * .6]); for (const o of [-.6, .6]) { cr([4, 13, 30 + o], [-9, 19, 30 + o]); cr([4, 13, 30 + o], [10, 14, 30 + o]); cr([4, 17, 30], [-9, 19, 30 + o], .05); cr([4, 13, 30 + o], [4, 17, 30]); cr([4, 17, 30], [10, 14, 30 + o], .05); } for (let i = 0; i < 9; i++) cr([4 - i * 1.44, 13 + i * .667, 29.4], [3.3 - i * 1.44, 13.3 + i * .667, 30.6], .06); cr([-8.6, 18.8, 30], [-8.6, 8, 30], .04); k.add(dark, rbox(2.2, 1.6, 2.2), [12.2, 10.4, 30]);
  const g = k.into(new THREE.Group()); g.children.forEach(m => { m.castShadow = false; if (m.material === dark) m.material.fog = false; }); scene.add(g);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=max(d.y,0.);vec3 k=mix(vec3(.62,.36,.2),vec3(.16,.27,.36),smoothstep(0.,.22,h));k=mix(k,vec3(.035,.1,.17),smoothstep(.15,.6,h));gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' })));
}
export default async function (root) {
  const s = stage3d(root, { dist: 4.5, el: .08, az: Math.PI + .95, target: [-.4, .1, .3], min: 2.6, max: 14, bg: '#12242f' }), ui = controls(root), phone = s.view.clientWidth < 560; if (phone) s.o.dist = 5.2;
  s.scene.fog = new THREE.Fog('#2a3338', 14, 46); dock(s.scene); const S = ship(innerWidth < 700 ? .5 : 1), G = new THREE.Group(), body = new THREE.Group(), K = climber(); s.scene.add(S, G); G.add(body); body.add(K); K.rotation.y = Q;
  s.scene.children.forEach(o => { if (!o.isDirectionalLight) return; if (o.castShadow) { o.position.set(-8, 8, -5); o.color.set('#ffe9cc'); o.intensity = 2.9; Object.assign(o.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9, far: 40 }); o.shadow.camera.updateProjectionMatrix(); o.shadow.bias = -.0004; } else { o.position.set(-6, 1, 9); o.intensity = 1.1; } });
  const under = new THREE.DirectionalLight('#c4d3d6', 1.7); under.position.set(-5, -5, -4); s.scene.add(under);
  // Soft kettlebells strapped to the drive end, like the ones in the test rig photo
  const bells = []; { const cloth = look.plastic('#191b1e', { roughness: .9 }), lime = look.plastic('#b7d433'); for (let i = 0; i < 4; i++) { const b = new THREE.Group(), k = kit(); k.add(cloth, new THREE.SphereGeometry(.1, 28, 20)); k.add(cloth, new THREE.TorusGeometry(.055, .016, 10, 24, Math.PI), [0, .085, 0]); k.add(cloth, new THREE.CylinderGeometry(.021, .021, .07, 16), [0, .14, 0], [0, 0, Q]); for (const o of [-1, 1]) k.add(lime, new THREE.TorusGeometry(.021, .007, 8, 18), [o * .037, .14, 0], [0, Q, 0]); k.into(b); b.position.set(.52, .52, (i - 1.5) * .215); b.rotation.y = Q; K.add(b); bells.push(b); } }
  const mag = K.wheels.map(w => { const l = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(w.position.x + .02, .33, w.position.z + (Math.sign(w.position.z) || 1) * .19), .3, C.sun, .09, .07); K.add(l); return l; });
  const pads = K.wheels.map(w => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1, 28).translate(0, -.5, 0), new THREE.MeshStandardMaterial({ color: C.foam, transparent: true, opacity: .3, roughness: .5 })); m.position.set(w.position.x, .002, w.position.z); K.add(m); return m; });

  // Scan trail: a small texture laid over the side of the hull. The beam writes into it and it fades to a faint tint.
  const NZ = 200, NS = 288, SA = 1, SB = 9.8, ZR = 2.6, px = new Uint8Array(NZ * NS * 4), seen = new Uint8Array(NZ * NS); for (let i = 0; i < NZ * NS; i++) { px[i * 4] = 95; px[i * 4 + 1] = 214; px[i * 4 + 2] = 180; }
  const trail = new THREE.DataTexture(px, NZ, NS); trail.colorSpace = THREE.SRGBColorSpace; trail.magFilter = trail.minFilter = THREE.LinearFilter; trail.needsUpdate = true;
  const on3 = (sv, z, off, out = new THREE.Vector3()) => { const q = section.at(sv); return out.set(q.x - Math.sin(q.a) * off, q.y + Math.cos(q.a) * off, z); };
  { const n = 90, p = [], u = [], ix = []; for (let j = 0; j <= n; j++) for (const i of [0, 1]) { const v = on3(lerp(SA, SB, j / n), i ? ZR : -ZR, .008); p.push(v.x, v.y, v.z); u.push(i, j / n); if (j < n && !i) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: trail, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })); s.scene.add(m); }
  // Inspection beam: a fan from the camera to a line across the plating
  const NB = 16, fan = new THREE.BufferGeometry(), fp = new Float32Array((NB + 2) * 3), fi = []; for (let i = 0; i < NB; i++) fi.push(0, i + 1, i + 2); fan.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fan.setIndex(fi); const beam = new THREE.Mesh(fan, new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })), lb = new THREE.BufferGeometry(); lb.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 18), 3)); beam.frustumCulled = false;
  const stripe = new THREE.Mesh(lb, new THREE.MeshBasicMaterial({ color: '#c9ffee', side: THREE.DoubleSide, toneMapped: false })); stripe.frustumCulled = false; s.scene.add(beam, stripe);
  const marks = spots.map(([a, z, kind]) => { const m = new THREE.Group(), col = new THREE.MeshBasicMaterial({ color: kind === 'weld' ? C.sun : C.coral, side: THREE.DoubleSide, toneMapped: false }), r = .2; m.add(new THREE.Mesh(new THREE.RingGeometry(r, r + .022, 40), col)); for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(.07, .022), col); t.position.set(Math.cos(i * Q) * (r + .05), Math.sin(i * Q) * (r + .05), 0); t.rotation.z = i * Q; m.add(t); } const p = on3(a, z, .03); m.position.copy(p); const q = section.at(a); m.lookAt(p.x - Math.sin(q.a), p.y + Math.cos(q.a), z); m.visible = false; m.t = 0; s.scene.add(m); return m; });

  // Small chart of the pull curve: the dot has to stay above the dashed line.
  const SVG = 'http://www.w3.org/2000/svg', el = (n, a, t) => { const e = document.createElementNS(SVG, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }, svg = el('svg', { viewBox: '0 0 220 142', width: 220, height: 142, role: 'img', 'aria-label': 'Magnet pull per wheel against gap, with the pull needed to hold on' });
  svg.style.cssText = 'position:absolute;left:12px;top:12px;width:min(220px,50%);height:auto;pointer-events:none;background:rgba(6,24,42,.8);border-radius:8px;font:500 12.5px Archivo,sans-serif';
  const PX = g => 14 + (g - 1) / 13 * 192, PY = f => 112 - clamp(f, 0, 720) / 720 * 80; let d = ''; for (let g = 1; g <= 14.01; g += .5) d += `${d ? 'L' : 'M'}${PX(g).toFixed(1)} ${PY(pull(g)).toFixed(1)}`;
  const needL = el('line', { x1: 14, x2: 206, stroke: C.coral, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }), needT = el('text', { x: 206, fill: '#ff917a', 'text-anchor': 'end' }), dot = el('circle', { r: 5.5, fill: C.sun, stroke: C.night, 'stroke-width': 1.5 });
  svg.append(el('text', { x: 14, y: 20, fill: C.foam }, 'Magnet pull per wheel'), el('path', { d: 'M14 112H206', stroke: 'rgba(217,236,239,.35)', fill: 'none' }), el('path', { d, stroke: C.foam, 'stroke-width': 2, fill: 'none' }), needL, needT, dot, el('text', { x: 14, y: 130, fill: C.grey }, '1 mm gap'), el('text', { x: 206, y: 130, fill: C.grey, 'text-anchor': 'end' }, '14 mm')); s.view.append(svg);

  // The robot sits at girth position gs, driving fore and aft along z. On its way to another angle it turns and drives around the hull.
  let ang = 90, gap = 2, load = 0, z = -.55, dir = 1, state = 'on', gs = section.sOf(90), roll = Q, yaw = 0, turned = false, lift = .03, slip = 0, fade = 0, line = null; const vel = new THREE.Vector2(), pos = new THREE.Vector2(), W = () => (50 + load) * LB, now = () => hold(ang * rad, gap, W());
  const reset = () => { if (state !== 'on') { gs = section.sOf(ang); yaw = 0; } state = 'on'; slip = 0; }, change = () => { if (state !== 'on' && now().sf >= 1) reset(); };
  ui.slider('Surface angle', { min: 0, max: 180, step: 5, value: ang, fmt: v => v + '°' + (v === 0 ? ' deck' : v === 90 ? ' side shell' : v === 180 ? ' flat bottom' : '') }, v => { ang = v; turned = true; if (state !== 'on') reset(); });
  const gc = ui.slider('Magnet to steel gap', { min: 1, max: 14, step: .1, value: gap, unit: ' mm' }, v => { gap = v; change(); }), lc = ui.slider('Extra load', { min: 0, max: 60, value: load, unit: ' lb' }, v => { load = v; change(); });
  ui.buttons(['Put it back', () => { z = -.55; dir = 1; reset(); seen.fill(0); for (let i = 3; i < px.length; i += 4) px[i] = 0; trail.needsUpdate = true; marks.forEach(m => { m.t = 0; m.visible = false; }); if (now().sf < 1) { gc.set(2); if (now().sf < 1) lc.set(0); } }, 1]);
  const rf = ui.read('Magnet pull, per wheel'), rs = ui.read('Weight'), rm = ui.read('Safety factor', 'sun'), rw = ui.read('What gives first'), rn = ui.read('Simulated spots marked');

  // Free fall happens in world axes, so "down" is the same on the side and the bottom.
  const low = [[-HX, 0], [HX, 0], [-HX, TALL], [HX, TALL]], corner = r => { let y = 9, cx = 0; for (const [a, b] of low) { const v = a * Math.sin(r) + b * Math.cos(r); if (v < y) { y = v; cx = a * Math.cos(r) - b * Math.sin(r); } } return [cx, y]; };
  const paint = (zl, sm) => { const a = clamp(Math.round((sm - SWATH - SA) / (SB - SA) * NS), 0, NS - 1), b = clamp(Math.round((sm + SWATH - SA) / (SB - SA) * NS), 0, NS - 1), i1 = clamp(Math.round((zl + ZR) / (2 * ZR) * NZ), 0, NZ - 1), i0 = line == null ? i1 : line; line = i1; for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) for (let j = a; j <= b; j++) { const n = j * NZ + i; seen[n] = 1; px[n * 4 + 3] = j - a < 2 || b - j < 2 ? 190 : 120; } trail.needsUpdate = true; for (let i = 0; i < marks.length; i++) { const [q, y] = spots[i]; if (!marks[i].t && Math.abs(q - sm) < SWATH && Math.abs(y - zl) < .06) { marks[i].t = .001; marks[i].visible = true; } } };
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  const sit = () => { // place the robot on the hull: drop and pitch it so every wheel touches a curved plate
    const q = section.at(gs), r = K.radius, c = Math.cos(yaw), n = Math.sin(yaw), drop = u => q.k * u * u / 2, cas = drop(.36 * n), drv = (drop(.36 * n + .305 * c) + drop(.36 * n - .305 * c)) / 2; roll = q.a; body.rotation.y = -yaw; body.position.y = -(cas + drv) / 2; K.rotation.set(0, Q, 0); K.rotateZ((cas - drv) / .72); pos.set(q.x - Math.sin(q.a) * lift, q.y + Math.cos(q.a) * lift);
  };
  const step = dt => {
    const h = now(), v = .24;
    if (state === 'on') {
      const goal = section.sOf(ang), e = goal - gs, moving = Math.abs(e) > .004, far = Math.abs(e) > .12; gs += Math.sign(e) * Math.min(Math.abs(e), clamp(Math.abs(e) * 5, .25, 2.6) * dt); yaw += clamp((far ? -Math.sign(e) * Q : 0) - yaw, -5 * dt, 5 * dt);
      let go = 0; if (!far && Math.abs(yaw) < .05) { go = dir * v * dt; z += go; if (Math.abs(z) > RUN) dir = -Math.sign(z); K.wheels.forEach(w => { w.rotation.z += go / K.radius; }); } else K.wheels.forEach(w => { w.rotation.z += Math.abs(e) * dt * 5; });
      if (h.sf < 1 && !moving) { state = h.mode === 'pull' ? 'air' : 'slip'; vel.set(0, 0); slip = 0; }
    } else if (state === 'slip') { // sliding down the plating until the bilge turns away
      slip += Math.max(.25, (h.slide - .8 * MU * Math.max(h.N, 0)) / W()) * 5 * dt; gs += slip * dt; if (gs > section.s3 + .02) { state = 'air'; vel.set(0, -slip); }
    }
    if (state === 'on' || state === 'slip') { lift = lerp(lift, .012 + gap * .009, Math.min(1, dt * 10)); sit(); }
    else {
      vel.y -= 5 * dt; pos.addScaledVector(vel, dt); if (state === 'air') pos.x -= Math.max(0, .25 - pos.x) * (Math.abs(roll - Q) < .6 ? .8 : 0) * dt; const k = corner(roll);
      if (pos.y + k[1] <= FLOOR) { // on the dock floor: tip about the lowest corner until it lies flat
        vel.set(0, 0); const goal = roll < 80 * rad ? 0 : Math.PI, e = goal - roll; slip = Math.min(3, slip + 4 * dt); const turn = Math.sign(e) * Math.min(Math.abs(e), slip * dt); roll += turn; const k2 = corner(roll); pos.x += Math.abs(turn) > 0 && Math.abs(k2[0] - k[0]) < .3 ? k[0] - k2[0] : 0; pos.y = FLOOR - k2[1]; if (Math.abs(e) < 1e-3) state = 'down';
      }
    }
    G.position.set(pos.x, pos.y, z); G.rotation.z = roll; G.updateMatrixWorld(true);
    // Beam, scan trail and marked spots
    const lit = state === 'on'; beam.visible = stripe.visible = lit;
    if (lit) { const side = Math.cos(yaw), zl = z + .88 * side, sm = gs - .88 * Math.sin(yaw); K.localToWorld(v0.copy(K.eye)); fp.set([v0.x, v0.y, v0.z]); const lp = lb.attributes.position; for (let i = 0; i <= NB; i++) { const q = (i / NB - .5) * 2 * SWATH, sq = sm + q * side, zq = zl + q * Math.sin(yaw); on3(clamp(sq, 0, section.LEN), zq, .014, v1); fp.set([v1.x, v1.y, v1.z], 3 + i * 3); } for (let i = 0; i < NB; i++) { const a = 3 + i * 3, b = a + 3, w = .012, wz = w * side, ws = w * Math.sin(yaw); lp.array.set([fp[a], fp[a + 1] + ws, fp[a + 2] - wz, fp[a], fp[a + 1] - ws, fp[a + 2] + wz, fp[b], fp[b + 1] + ws, fp[b + 2] - wz, fp[b], fp[b + 1] + ws, fp[b + 2] - wz, fp[a], fp[a + 1] - ws, fp[a + 2] + wz, fp[b], fp[b + 1] - ws, fp[b + 2] + wz], i * 18); } lp.needsUpdate = fan.attributes.position.needsUpdate = true; if (side > .998) paint(zl, gs); else line = null; } else line = null;
    fade += dt; if (fade > .15) { const f = Math.exp(-fade / 9); fade = 0; for (let i = 0; i < seen.length; i++) if (seen[i]) { const a = i * 4 + 3; if (px[a] > 46) px[a] = Math.max(46, px[a] * f); } trail.needsUpdate = true; }
    marks.forEach(m => { if (m.t) { m.t = Math.min(1, m.t + dt * 2.6); m.scale.setScalar(1 + 1.4 * (1 - m.t) ** 2); } });
    // Keep the robot in view, and look up at the bottom, down on the deck.
    if (turned) { const el = ang <= 90 ? lerp(.5, .13, ang / 90) : lerp(.13, -.1, (ang - 90) / 90); s.o.el += (el - s.o.el) * Math.min(1, dt * 3); if (Math.abs(el - s.o.el) < .01) turned = false; } s.o.az = clamp(s.o.az, 2.1, 4.3);
    const t = s.o.target, f = dt > .002 ? Math.min(1, dt * 3.5) : 1, cx = pos.x - Math.sin(roll) * .4, cy = pos.y + Math.cos(roll) * .4; t.x += (cx - t.x) * f; t.y += (Math.max(FLOOR + .9, cy) + (phone ? .42 : .16) - t.y) * f; t.z += (z * .4 + .32 - t.z) * f;
    bells.forEach((b, i) => { const q = clamp(load / 15 - i, 0, 1); b.visible = q > 0; b.scale.setScalar(.6 + .4 * q); });
    const p = pull(gap), bad = h.sf < 1; mag.forEach((m, i) => { m.visible = pads[i].visible = state === 'on'; pads[i].scale.y = lift; m.setLength(.1 + .32 * p / 700, .08, .07); });
    dot.setAttribute('cx', PX(gap)); dot.setAttribute('cy', PY(p)); dot.setAttribute('fill', bad ? C.coral : C.sun); const ny = PY(h.need); needL.setAttribute('y1', ny); needL.setAttribute('y2', ny); needT.setAttribute('y', h.need > 0 ? ny - 6 : 56); needT.setAttribute('fill', h.need > 0 ? '#ff917a' : C.mint); needT.textContent = h.need > 0 ? `needs ${h.need.toFixed(0)} N` : 'holds without magnets';
    rf(p.toFixed(0) + ' N'); rs(W().toFixed(0) + ' N'); rm(bad ? h.sf.toFixed(2) + '×, it fell' : h.sf > 20 ? 'over 20' : h.sf.toFixed(1) + '×', h.sf < 1.5); rw(h.sf === Infinity ? 'Nothing' : h.mode === 'pull' ? 'Magnets pull off' : 'Wheels slide'); rn(marks.filter(m => m.t).length + ' of ' + marks.length);
  };
  step(.001); if (still) for (let i = 0; i < 130; i++) step(.05); s.render(); loop(s.view, dt => { step(dt); s.render(); });
}
