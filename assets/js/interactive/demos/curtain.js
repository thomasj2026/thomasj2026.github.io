// Safety light curtain around the reticle robot. ISO 13855 separation distance S = K T + C with the standard's K = 1600 mm/s and
// C = 850 mm for coarse curtains. T = 0.5 s reproduces the project's 1.65 m; that T is inferred, not measured.
// x = 0 is the edge of the danger zone. The curtain sees the body, so an outstretched arm (C) gets past it first.
import { THREE, C, stage3d, loop, controls, clamp, lerp } from '../stage.js';
const K = 1.6, REACH = .85, BEAMS = [.3, .7, 1.1], ZB = -1.18, ZF = 1.3, XL = -1.93, Q = Math.PI / 2; // three beam heights, posts at ZB and ZF
export const need = T => K * T + REACH;
export default async function (root) {
  const s = stage3d(root, { dist: 5.9, az: 1.12, el: .33, target: [.62, .62, .2], min: 2.4, max: 9, fov: 36, bg: '#0a141c' }), ui = controls(root), narrow = () => s.view.clientWidth < 560; if (narrow()) { s.o.dist = 7; s.o.target.set(.5, .8, .2); }
  const [{ scara, cell, stand, decal, TOP }, { humanoid }] = await Promise.all([import('../models/scara.js'), import('../models/humanoid.js')]), R = scara(), P = await humanoid(REACH), room = cell(); s.scene.add(room, R, P);
  s.scene.environmentIntensity = .6; for (const l of s.scene.children) if (l.isDirectionalLight) l.intensity *= l.castShadow ? .62 : .3; const lamp = new THREE.PointLight('#fff1d8', 5, 7, 1.8); lamp.position.set(.3, 2.9, 1.2); s.scene.add(lamp);
  let S = 1.65, T = .5, px = narrow() ? 2.3 : 2.85, goal = null, off = 0, trip = false, ts = 0, brake = 1, ph = .6, hit = '', done = false, dragged = false, drag = false, gait = 0, amt = 0, last = px;
  const reset = () => { px = narrow() ? Math.max(2.3, S + .4) : Math.max(2.85, S + .6); last = px; goal = null; trip = done = false; brake = 1; hit = ''; };
  const sd = ui.slider('Curtain distance', { min: .4, max: 2.6, step: .05, value: S, unit: ' m' }, v => { S = v; reset(); }), _ = ui.slider('Time the robot takes to stop', { min: .1, max: 1, step: .05, value: T, unit: ' s' }, v => { T = v; reset(); });
  ui.buttons(['Walk in', () => { reset(); dragged = true; goal = REACH; }, 1], ['Use the ISO distance', () => sd.set(Math.round(need(T) * 20) / 20)]);
  const rn = ui.read('Required distance', 'sun'), rs = ui.read('Robot'), rr = ui.read('Result');

  // Beams, glow plane and three stands
  const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), red = '#ff2a1c';
  const haze = decal(1, 1, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, w); for (const b of BEAMS) { const y = w * (1 - (b - .2) / 1.0), l = x.createLinearGradient(0, y - w * .2, 0, y + w * .2); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.75)'); l.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = l; x.fillRect(0, y - w * .2, w, w * .4); } x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(0, 0, w, w); }, 256);
  const side = new THREE.Group(), front = new THREE.Group(), pMat = glow(red, .42), fMat = glow(red, .07), core = glow('#ff6a50', .95), halo = glow(red, .3), faint = glow('#ff6a50', .3), rod = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Q); pMat.map = fMat.map = haze;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(Q), pMat); plane.position.y = .7; side.add(plane); const segs = BEAMS.flatMap(y => [0, 1].map(k => { const a = new THREE.Mesh(rod, core), b = new THREE.Mesh(rod, halo); a.position.y = b.position.y = y; side.add(a, b); return { k, a, b }; }));
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fMat); fp.position.y = .7; front.add(fp); const fr = BEAMS.map(y => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, 1, 8).rotateZ(Q), faint); b.position.y = y; front.add(b); return b; }); front.position.z = ZF;
  const back = stand(0), corner = stand(Math.PI), left = stand(Q); back.position.set(S, 0, ZB); corner.position.set(S, 0, ZF); left.position.set(XL, 0, ZF); s.scene.add(side, front, back, corner, left);

  // Edge of the danger zone, and the ruler on the floor in front of the cell
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(1.76, .95).rotateY(Q), glow(C.coral, .1)); zone.position.set(.002, TOP + .475, 0); s.scene.add(zone); const RZ = 1.58;
  const paint = (c, o = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, transparent: o < 1, opacity: o }), flat = (w, d, m, x, z, y = .003) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Q), m); f.position.set(x, y, z); f.receiveShadow = true; s.scene.add(f); return f; };
  flat(.022, RZ - .74, paint(C.coral), 0, (RZ + 1.02) / 2, .004); const rGrey = flat(1, .15, paint('#c3d2d6'), 0, RZ), rSun = flat(1, .15, paint(C.sun), 0, RZ), mark = flat(.03, 1, paint(C.mint), 0, 0, .005);
  const num = decal(3.4, .2, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#d9ecef'; x.font = `600 ${h * .74}px Archivo,sans-serif`; x.textBaseline = 'middle'; for (let i = 0; i <= 3; i++) { const u = w * (.1 + i) / 3.4; x.fillRect(u - 2, 0, 4, h * .16); x.textAlign = 'center'; x.fillText(i ? i + ' m' : '0', u, h * .6); } }, 2048); flat(3.4, .2, new THREE.MeshBasicMaterial({ map: num, transparent: true }), 1.6, RZ + .2);
  const ticks = [.5, 1, 1.5, 2].map(v => { const t = new THREE.Mesh(new THREE.PlaneGeometry(.008, .15).rotateX(-Q), paint(C.night)); t.position.set(v, .006, RZ); return t; }); s.scene.add(...ticks);

  // Labels that follow points in the scene, and the key under the view
  const tag = (t, c) => { const e = document.createElement('div'); e.textContent = t; e.style.cssText = `position:absolute;left:0;top:0;white-space:nowrap;pointer-events:none;font:600 13.5px Archivo,sans-serif;color:${c};background:rgba(6,20,32,.74);padding:3px 8px;border-radius:5px`; s.view.append(e); return e; }, v3 = new THREE.Vector3();
  const tz = tag('Danger zone', '#ff917a'), tc = tag('', C.foam), tp = tag('Drag me in', C.foam), key = document.createElement('div'); key.style.cssText = 'position:absolute;left:12px;right:12px;bottom:10px;display:flex;flex-wrap:wrap;gap:4px 18px;pointer-events:none;font:500 13.5px Archivo,sans-serif;color:#d9ecef;text-shadow:0 1px 4px #000'; s.view.append(key);
  const place = (e, x, y, z) => { v3.set(x, y, z).project(s.cam); const w = s.view.clientWidth, h = s.view.clientHeight, a = e.offsetWidth, b = e.offsetHeight, X = clamp((v3.x + 1) / 2 * w - a / 2, 6, w - a - 6), Y = clamp((1 - v3.y) / 2 * h - b, 6, h - b - 40); e.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; return [X, Y, a, b]; }, clash = (a, b) => a[0] < b[0] + b[2] + 4 && b[0] < a[0] + a[2] + 4 && a[1] < b[1] + b[3] + 3 && b[1] < a[1] + a[3] + 3;
  let keyText = ''; const legend = () => { const t = `${REACH} m reach|${(K * T).toFixed(2)} m walked in ${T.toFixed(2)} s`; if (t === keyText) return; keyText = t; key.replaceChildren(...t.split('|').map((w, i) => { const d = document.createElement('span'), b = document.createElement('i'); b.style.cssText = `display:inline-block;width:11px;height:11px;margin-right:7px;border-radius:2px;background:${i ? C.sun : '#c3d2d6'}`; d.append(b, w); return d; })); };

  // Drag the humanoid along the floor; everything else orbits the camera.
  const grabber = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.8, .7).translate(-.3, .9, 0), new THREE.MeshBasicMaterial({ visible: false })); P.add(grabber); const gp = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hitp = new THREE.Vector3(), along = e => s.ray(e).ray.intersectPlane(gp, hitp) ? hitp.x : null, over = e => s.ray(e).intersectObject(grabber).length > 0;
  s.grab = e => { if (!over(e)) return false; const x = along(e); if (x == null) return false; drag = dragged = true; off = px - x; goal = px; hit = done ? '' : hit; s.cv.setPointerCapture(e.pointerId); return true; };
  s.cv.addEventListener('touchstart', e => { if (drag) e.preventDefault(); }, { passive: false });
  s.cv.addEventListener('pointermove', e => { if (drag && !e.buttons) { drag = false; goal = null; } if (drag) { const x = along(e); if (x != null) goal = clamp(x + off, REACH, 3.2); } else if (!e.buttons) s.cv.style.cursor = over(e) ? 'grab' : ''; });
  ['pointerup', 'pointercancel'].forEach(k => s.cv.addEventListener(k, () => { if (drag) { drag = false; goal = null; } }));

  const step = dt => {
    const was = px; if (goal != null) px = goal < px ? Math.max(goal, px - K * dt) : Math.min(goal, px + 3 * dt); // it never walks in faster than the standard's 1.6 m/s
    if (px < S && !trip) { trip = true; ts = was > S ? (S - px) / K : 0; } else if (trip) ts += dt;
    if (px > S + .05 && trip) { trip = done = false; hit = ''; }
    brake = trip ? clamp(1 - ts / T, 0, 1) : Math.min(1, brake + dt * 1.5);
    if (px <= REACH + 1e-9 && !done) { done = true; const late = K * dt > was - px ? dt - (was - px) / K : 0; hit = trip && ts - late >= T - 1e-6 ? 'Stopped in time' : 'Reached it while moving'; goal = drag ? goal : null; }
    ph += dt * 1.25 * brake;
  };
  const draw = () => {
    const req = need(T), short = S < req - 1e-6, moving = brake > .001, zf = ZF - .06, zb = ZB + .06;
    const q1 = .5 * Math.sin(ph); R.pose(q1, q1 + .75 * Math.sin(ph * 1.6 + 1.2), .3 * Math.sin(ph * .8), .03 * Math.sin(ph * .7));
    const d = px - last; last = px; gait += d * 4.4; amt = lerp(amt, Math.abs(d) > 1e-5 ? 1 : 0, .12); const up = clamp((Math.max(S, REACH) + .95 - px) / .7, 0, 1); P.position.x = px; P.set(gait, amt, up * up * (3 - 2 * up));
    // A body in the plane blocks the far part of each beam.
    const cutAt = Math.abs(px - S) < .17 ? .2 : null; for (const { k, a, b } of segs) { const z0 = k ? (cutAt ?? 0) : zb, z1 = k ? zf : (cutAt ?? 0), on = !(cutAt != null && !k); a.visible = b.visible = on; for (const [m, r] of [[a, .0035], [b, .012]]) { m.scale.set(r, r, z1 - z0); m.position.z = (z0 + z1) / 2; } }
    plane.scale.set(1, 1, zf - (cutAt ?? zb)); plane.position.z = (zf + (cutAt ?? zb)) / 2; pMat.opacity = trip ? .2 : .42; halo.opacity = trip ? .16 : .3; side.position.x = back.position.x = corner.position.x = S; fp.scale.x = S - XL - .1; fp.position.x = (S + XL) / 2; for (const b of fr) { b.scale.x = S - XL - .1; b.position.x = (S + XL) / 2; }
    for (const l of [back, corner, left]) l.lamp.emissive.set(trip ? '#ff3a20' : '#38e08a');
    zone.material.opacity = .035 + .075 * brake; rGrey.scale.x = REACH; rGrey.position.x = REACH / 2; rSun.scale.x = K * T; rSun.position.x = REACH + K * T / 2; for (const t of ticks) t.visible = t.position.x < req; mark.position.set(S, .005, (ZF + .17 + RZ + .13) / 2); mark.scale.z = RZ + .13 - ZF - .17; mark.material.color.set(short ? C.coral : C.mint);
    s.render(); legend(); tc.textContent = `Curtain at ${S.toFixed(2)} m`; tc.style.color = short ? '#ff917a' : C.mint; tp.style.display = dragged ? 'none' : ''; const boxes = [place(tz, -.25, TOP + 1.02, .5)]; let c = place(tc, S, 1.86, ZF); for (let i = 0; i < 5 && boxes.some(b => clash(b, c)); i++) c = place(tc, S, 1.98 + i * .12, ZF); boxes.push(c); if (!dragged) { let t = place(tp, px, 1.84, 0); for (let i = 0; i < 6 && boxes.some(b => clash(b, t)); i++) t = place(tp, px, 1.94 + i * .1, 0); }
    rn(req.toFixed(2) + ' m', short); rs(!moving ? 'stopped' : trip ? 'stopping' : 'running'); rr(hit || (short ? 'Curtain too close' : 'Distance is safe'), hit ? hit[0] === 'R' : short);
  };
  draw(); loop(root, dt => { step(dt); draw(); });
}
