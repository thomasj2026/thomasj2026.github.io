// Two cars follow the same lead vehicle: one at a fixed cruise speed, one choosing among 11 accelerations over a 3 s
// horizon by expected uncertainty, speed, effort and gap, like the planner in the project. Simplified to one lane.
import { THREE, C, stage3d, loop, controls, text, gauss, clamp } from '../stage.js';
import { car } from '../models/car.js';
import { street, signal, dusk, glowing } from '../models/street.js';
const NCAND = 11, H = 3, h = .5, KMH = 3.6, CRUISE = 20 / KMH, VMAX = 30 / KMH, GREEN = 38, RED = 14, KEEP = 60, WARM = 75, RATE = 2;

export const r50 = fog => 25 - 14 * fog; // range at which half the sweeps still detect the lead
const pd = (r, fog) => 1 / (1 + Math.exp((r - r50(fog)) / (2.6 - .8 * fog)));
const sd = (r, fog) => .05 + .0006 * r * r * (1 + fog);

const newCar = active => ({ x: 0, v: 5, a: 0, active, e: 16, ev: 5, P: [1, 0, 1], lost: 0, cand: [], hist: [] });
export const newSim = () => ({ t: 0, sweep: 0, brake: 0, lead: { x: 16, v: 5 }, cars: [newCar(0), newCar(1)] });

function plan(c, fog) {
  let best = null; c.cand = [];
  for (let i = 0; i < NCAND; i++) {
    const a = -4 + i * .6; let g = c.e - c.x, v = c.v, P = c.P[0], J = .04 * a * a;
    for (let q = 0; q < H; q += h) {
      const nv = clamp(v + a * h, 0, VMAX); g += (Math.max(0, c.ev) - (v + nv) / 2) * h; v = nv;
      const r = Math.max(g, 1), safe = 6 + 1.1 * v; P += .4 * h; P = 1 / (1 / P + pd(r, fog) / (sd(r, fog) ** 2 + .04));
      J += 1.3 * Math.min(P, 6) + .03 * (v - 7) ** 2 + (g < safe ? .3 * (safe - g) ** 2 : 0);
    }
    c.cand.push([a, J]); if (!best || J < best[1]) best = [a, J];
  }
  return best[0];
}

export function step(s, dt, fog) {
  s.t += dt; s.brake = Math.max(0, s.brake - dt); s.sweep += dt; const sweep = s.sweep >= .05; if (sweep) s.sweep = 0;
  // The lead varies its speed between about 20 and 30 km/h and stops at a red light now and then.
  const L = s.lead, red = s.t % (GREEN + RED) > GREEN, want = red || s.brake ? 0 : (23.5 + 4 * Math.sin(s.t * .29) + 2 * Math.sin(s.t * .77 + 1)) / KMH;
  L.v = Math.max(0, L.v + clamp(want - L.v, s.brake ? -7 : -2.5, 2) * dt); L.x += L.v * dt;
  for (const c of s.cars) {
    const gap = L.x - c.x, p = c.P;
    c.e += c.ev * dt; c.P = [Math.min(p[0] + 2 * p[1] * dt + p[2] * dt * dt + .02 * dt, 200), p[1] + p[2] * dt, Math.min(p[2] + 1.6 * dt, 12)]; c.lost += dt;
    if (sweep && Math.random() < pd(gap, fog)) {
      if (c.lost > 2.5) { c.e = L.x; c.ev = c.v; c.P = [4, 0, 8]; } // start a new track
      const R = sd(gap, fog) ** 2, q = c.P, S = q[0] + R, k0 = q[0] / S, k1 = q[1] / S, y = L.x + sd(gap, fog) * gauss() - c.e;
      c.e += k0 * y; c.ev += k1 * y; c.P = [q[0] * (1 - k0), q[1] * (1 - k0), q[2] - k1 * q[1]]; c.lost = 0;
    }
    // Speed choice, then a shared safety cap: always able to stop behind the lead even if it brakes hard.
    let a = c.active ? (c.lost > 1.2 ? clamp(VMAX - c.v, -2, 2) : plan(c, fog)) : clamp(CRUISE - c.v, -2, 2);
    const room = Math.max(0, gap - 5), cap = Math.sqrt(4 + 10 * room + L.v * L.v * 5 / 7) - 2; if (c.v + a * .3 > cap) a = Math.min(a, (cap - c.v) / .3);
    c.a = clamp(a, -8, 2); c.v = clamp(c.v + c.a * dt, 0, VMAX); c.x += c.v * dt;
    c.hist.push([s.t, gap, c.lost < .5]); while (c.hist[0][0] < s.t - KEEP) c.hist.shift();
  }
}
export const share = c => c.hist.reduce((n, q) => n + q[2], 0) / c.hist.length;

// Where the lead will stop for the next red light, so the light can stand there. It is only scenery: the lead obeys the clock.
const LEAD = 3.85, CYCLE = GREEN + RED;
function nextStop(s) {
  const q = { t: s.t, sweep: -1e9, brake: s.brake, lead: { ...s.lead }, cars: [] }; let n = Math.floor(s.t / CYCLE); if (s.t % CYCLE > GREEN) n++;
  while (q.t < n * CYCLE + GREEN || q.lead.v > .05) step(q, 1 / 30, 0); return { n, x: q.lead.x + LEAD + 1.6 };
}

// LiDAR: 32 beams from 30° below to 10° above level, cast against the road, boxes for the street and a slab model of the lead car.
const BEAMS = 32, SPOKES = 300, REACH = 50, EYE = 1.76, BACK = 2.7; // the sensor sits BACK metres behind the front bumper
const hull = [ // half-spaces [nx, ny, nz, d] about the rear bumper: body, then cabin
  [[-1, 0, 0, 0], [1, 0, 0, LEAD], [0, 1, 0, .97], [0, -1, 0, -.2], [0, 0, 1, .82], [0, 0, -1, .82], [-.35, 0, .94, .72], [-.35, 0, -.94, .72], [.6, .8, 0, 2.62]],
  [[0, 1, 0, 1.53], [0, -1, 0, -.9], [0, .37, .93, 1.08], [0, .37, -.93, 1.08], [-.76, .65, 0, .63], [.47, .88, 0, 2.27]]];
function hit(dx, dy, dz, gap, boxes) { // nearest return as [range, kind, speed]; kind 1 is the lead
  let r = dy < 0 ? -EYE / dy : 1e9, kind = 0, go = 0, soft = 0; const lead = gap + BACK;
  for (const b of boxes) { let t0 = 0, t1 = r, a, c; a = (b[0] + BACK) / dx; c = (b[1] + BACK) / dx; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); a = b[3] / dz; c = b[4] / dz; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 >= t1) continue; a = (b[5] - EYE) / dy; c = (b[2] - EYE) / dy; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 < t1 && t0 > .5) { r = t0; go = b[6]; soft = b[7]; } }
  if (dx > 0) for (const h of hull) { let t0 = 0, t1 = r; for (const [a, b, c, d] of h) { const n = a * dx + b * dy + c * dz, k = d + a * lead - b * EYE; if (Math.abs(n) < 1e-9) { if (k < 0) t1 = -1; continue; } const t = k / n; if (n < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } if (t0 < t1 && t0 > .5) { r = t0; kind = 1; } }
  return [r, kind, go, soft];
}
const ramp = [[.19, .28, .95], [.1, .72, 1], [.15, .95, .62], [.75, .95, .2], [1, .62, .12], [.95, .2, .12]].map(c => new THREE.Color().setRGB(...c, THREE.SRGBColorSpace)), byHeight = (y, out) => { const u = clamp(y / 4, 0, .999) * 5, i = u | 0; return out.lerpColors(ramp[i], ramp[i + 1], u - i); };
function cloud() { // one spinning sensor; points on moving cars are carried along until the head comes round again
  const n = BEAMS * SPOKES, p = new Float32Array(n * 3).fill(-99), k = new Float32Array(n * 3), v = new Float32Array(n), g = new THREE.BufferGeometry(), A = new THREE.BufferAttribute(p, 3), K = new THREE.BufferAttribute(k, 3), c = new THREE.Color(); g.setAttribute('position', A); g.setAttribute('color', K);
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .1, vertexColors: true, transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); pts.material.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = max(gl_PointSize, 2.6);\n#include <logdepthbuf_vertex>'); }; pts.frustumCulled = false; let at = 0, base = 0;
  return { pts, get angle() { return at / SPOKES * 2 * Math.PI; }, sweep(count, x, gap, boxes, fog, dt = 0, vl = 0) {
    for (let i = 0; i < n; i++) if (v[i]) p[3 * i] += dt * (v[i] > 999 ? vl : v[i]);
    if (Math.abs(x - base) > 400) { for (let i = 0; i < n; i++) p[3 * i] += base - x; base = x; } pts.position.x = base - x; const reach = r50(fog);
    for (let s = 0; s < Math.min(count, SPOKES); s++) { at = (at + 1) % SPOKES; const a = at / SPOKES * 2 * Math.PI; for (let b = 0; b < BEAMS; b++) { const e = (-30 + 40 * b / (BEAMS - 1)) * Math.PI / 180, dx = Math.cos(e) * Math.cos(a) + 1e-7, dy = Math.sin(e) + 1e-9, dz = Math.cos(e) * Math.sin(a) + 1e-7, [r, lead, go, soft] = hit(dx, dy, dz, gap, boxes), i = 3 * (at * BEAMS + b), keep = r < REACH && Math.random() < (lead ? pd(r - BACK, fog) : .92 / (1 + Math.exp((r - reach * 1.25) / 4))); if (!keep || soft && Math.random() < .45) { p[i + 1] = -99; continue; }
      const q = r + .025 * gauss() - .02 + (soft ? Math.random() * 1.3 : 0), y = EYE + dy * q; p[i] = x - base - BACK + dx * q; p[i + 1] = y + .02; p[i + 2] = dz * q; v[at * BEAMS + b] = lead ? 1e3 : go; if (lead) c.set('#ffd23e'); else byHeight(y, c).multiplyScalar(.85); k[i] = c.r; k[i + 1] = c.g; k[i + 2] = c.b; } }
    A.needsUpdate = K.needsUpdate = true; } };
}
const glow = (l, w, stops) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; const d = x.createImageData(128, 128); for (let i = 0; i < 16384; i++) { const u = (i % 128) / 127, v = (i >> 7) / 63.5 - 1, f = stops(u, v); d.data.set([255, 255, 255, 255 * clamp(f, 0, 1)], 4 * i); } x.putImageData(d, 0, 0); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, w).rotateX(-Math.PI / 2), glowing(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }))); m.position.y = .025; return m; };

export default function (root) {
  const s = stage3d(root, { dist: 13, az: 3.42, el: .29, min: 5, max: 40, fov: 42 }), ui = controls(root), { scene, cam, r, o } = s; let fog = 0, sim, lights;
  // Scenery and light: low sun behind the right-hand houses, fog that thickens with the slider
  const sky = dusk(r, scene), town = street(), [hemi, key, rim] = scene.children.filter(k => k.isLight); scene.add(town); scene.fog = new THREE.FogExp2('#33434f', .009);
  hemi.intensity = 1.15; key.intensity = 2.2; key.color.set('#ffb27a'); key.position.set(18, 11, -9); rim.intensity = .5; Object.assign(key.shadow.camera, { left: -26, right: 26, top: 16, bottom: -16, far: 80 }); key.shadow.camera.updateProjectionMatrix();
  const haze = v => { fog = v; const c = scene.fog.color.set('#33434f').lerp(new THREE.Color('#66747d'), v); scene.fog.density = .009 + .031 * v; sky.mat.uniforms.fogc.value.copy(c); sky.mat.uniforms.k.value = v * .97; hemi.intensity = 1.15 + v; key.intensity = 2.2 * (1 - .85 * v); }; haze(0);
  // Cars, sensor clouds, estimate and gap line
  const ego = car('sedan', { lidar: true, plate: 'EGO' }), lead = car('hatch', { plate: 'LEAD' }), posts = [signal(), signal()]; ego.g.position.x = -2.35; scene.add(ego.g, lead.g, ...posts);
  const beam = glow(17, 7, (u, v) => .36 * Math.exp(-(((u - .22) / .3) ** 2)) * Math.max(0, 1 - Math.abs(v) / (.25 + .75 * u)) ** .8), beam2 = beam.clone(), red = glow(4, 3.4, (u, v) => .8 * u ** 2 * (1 - u ** 8) * Math.max(0, 1 - v * v)); beam.material.color.set('#ffe9c4'); red.material.color.set('#ff2412'); beam.position.x = 8.3; scene.add(beam, beam2, red);
  const clouds = [cloud(), cloud()], ring = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false, fog: false })), disc = new THREE.Mesh(new THREE.CircleGeometry(.93, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .16, depthWrite: false, toneMapped: false, fog: false })); ring.renderOrder = 5; scene.add(...clouds.map(c => c.pts), ring, disc);
  const over = document.createElement('canvas'), g = over.getContext('2d'); over.style.pointerEvents = 'none'; s.view.append(over); let W = 1, H = 1, dpr = 1;

  const warm = () => { for (let i = 0; i < WARM * 30; i++) advance(1 / 30); }; // so the last-minute figures start filled in
  const advance = dt => { step(sim, dt, fog); if (sim.t % CYCLE > GREEN && lights[1].n * CYCLE + GREEN < sim.t) { lights = [lights[1], nextStop(sim)]; } };
  const reset = () => { sim = newSim(); lights = [{ n: -1, x: -1e4 }, nextStop(sim)]; warm(); clouds.forEach((c, i) => look(i, SPOKES)); }; const look = (i, n, dt) => { const c = sim.cars[i]; clouds[i].sweep(n, c.x, sim.lead.x - c.x, town.at(c.x, sim.t), fog, dt, sim.lead.v); }; reset();
  ui.slider('Fog', { min: 0, max: 1, step: .05, value: 0, fmt: v => v ? Math.round(v * 100) + '%' : 'clear' }, haze);
  ui.buttons(['Lead brakes hard', () => { sim.brake = 5; }, 1], ['Restart', reset]);
  const r0 = ui.read('Fixed speed: lead tracked, last minute'), r1 = ui.read('Active planner: lead tracked, last minute', 'sun'), rv = ui.read('Speeds: fixed, active, lead');

  const braking = [0, 0, 0];
  function pane(i, x, w, h) { // draw one car's street into its half of the view
    const c = sim.cars[i], gap = sim.lead.x - c.x, on = c.lost < .5; town.at(c.x, sim.t); clouds.forEach((q, j) => { q.pts.visible = i === j; });
    ego.spin(c.x); ego.head.rotation.y = -clouds[i].angle; ego.brake(braking[i]); lead.g.position.x = gap + LEAD / 2; lead.spin(sim.lead.x); lead.brake(braking[2]); red.material.opacity = .15 + .6 * braking[2]; red.position.x = gap - 2; beam2.position.x = gap + LEAD + 8.3;
    posts.forEach((p, j) => { const l = lights[j], t = sim.t - l.n * CYCLE; p.position.x = l.x - c.x; p.visible = Math.abs(p.position.x) < 200; p.show(t > GREEN && t < CYCLE ? 0 : t > GREEN - 2.5 && t <= GREEN ? 1 : 2); });
    ring.visible = disc.visible = c.lost < 2.5; const sg = clamp(2 * Math.sqrt(c.P[0]), .35, 9); for (const m of [ring, disc]) { m.position.set(c.e - c.x + LEAD / 2, .04, 0); m.scale.set(LEAD / 2 + sg, 1, 1.35); m.material.color.set(on ? C.mint : C.coral); }
    const tall = w / h < .95; cam.aspect = w / h; cam.fov = tall ? 50 : 42; cam.updateProjectionMatrix(); const d = o.dist * (tall ? 1.12 : 1), e = Math.cos(o.el); o.target.set(tall ? 2.2 : 1.2, 1, tall ? -.2 : -.5); cam.position.set(o.target.x + d * e * Math.cos(o.az), Math.max(.4, o.target.y + d * Math.sin(o.el)), o.target.z + d * e * Math.sin(o.az)); cam.lookAt(o.target); sky.dome.position.copy(cam.position);
    r.setViewport(x, H - h, w, h); r.setScissor(x, H - h, w, h); r.render(scene, cam);
  }
  const shadowText = (...a) => { g.shadowColor = 'rgba(3,12,20,.9)'; g.shadowBlur = 6; text(g, ...a); g.shadowBlur = 0; };
  const told = [[1, 0], [1, 0]]; // what each label says, changed only when the new state has lasted a moment
  function labels(i, x, w, small) {
    const c = sim.cars[i], q = told[i], now = c.lost < .5; if (now === !!q[0]) q[1] = sim.t; else if (Math.abs(sim.t - q[1]) > .8) { q[0] = now; q[1] = sim.t; } const on = q[0], gap = sim.lead.x - c.x, l = g.createLinearGradient(0, 0, 0, 74); l.addColorStop(0, 'rgba(4,18,30,.78)'); l.addColorStop(1, 'rgba(4,18,30,0)'); g.fillStyle = l; g.fillRect(x, 0, w, 74);
    shadowText(i ? 'Active planner' : 'Fixed speed', x + 14, 25, { color: i ? C.sun : C.foam, size: small ? 14.5 : 17, weight: 650 }); const t = on ? `tracking, ${gap.toFixed(0)} m` : `lead lost, ${gap.toFixed(0)} m`, z = small ? 13 : 14.5;
    small ? shadowText(t, x + 14, 44, { color: on ? C.mint : '#ff917a', size: z, weight: 600 }) : shadowText(t, x + w - 14, 25, { align: 'right', color: on ? C.mint : '#ff917a', size: z, weight: 600 });
  }
  function charts(y0, y1, small) {
    const bw = Math.min((W - 52) * .42, 300), c = sim.cars[1], hB = y1 - y0 - 40, base = y0 + 18 + hB, t = { size: small ? 12 : 13, color: '#b4c9d3' }; g.fillStyle = C.night; g.fillRect(0, y0 - 18, W, H);
    text(g, small ? 'Planner options' : 'How the planner rates its 11 options', 16, y0 + 6, t);
    if (c.cand.length && c.lost < 1.2) { const J = c.cand.map(q => q[1]), lo = Math.min(...J), hi = Math.max(...J), b = bw / NCAND; c.cand.forEach(([, j], i) => { const f = 1 - Math.sqrt((j - lo) / (hi - lo + 1e-6)), z = 3 + f * (hB - 3); g.fillStyle = j === lo ? C.sun : 'rgba(217,236,239,.28)'; g.fillRect(16 + i * b, base - z, b - 3, z); }); }
    else text(g, small ? 'speeding up to look' : 'lead lost, speeding up to find it', 16, base - hB / 2, { size: small ? 12 : 14, color: '#ff917a' });
    text(g, 'brake', 16, y1 - 4, t); text(g, 'speed up', 13 + bw, y1 - 4, { ...t, align: 'right' });
    const gx = 16 + bw + (small ? 22 : 36), gw = W - gx - 16, Y = v => base - clamp(v / 55, 0, 1) * hB, X = u => gx + (u - sim.t + KEEP) / KEEP * gw;
    text(g, small ? 'Distance to lead' : 'Distance to lead, last minute', gx, y0 + 6, t); g.fillStyle = 'rgba(95,214,180,.13)'; g.fillRect(gx, Y(r50(fog)), gw, base - Y(r50(fog)));
    sim.cars.forEach((q, i) => { for (const seen of [1, 0]) { g.strokeStyle = i ? C.sun : '#a9c0cb'; g.globalAlpha = seen ? 1 : .6; g.setLineDash(seen ? [] : [2, 4]); g.lineWidth = 2; g.beginPath(); let up = 1; for (let j = 0; j < q.hist.length; j += 4) { const d = q.hist[j]; if (!!d[2] !== !!seen) { up = 1; continue; } up ? g.moveTo(X(d[0]), Y(d[1])) : g.lineTo(X(d[0]), Y(d[1])); up = 0; } g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; });
    text(g, small ? 'dotted: lost' : 'dotted: lead lost', gx, y1 - 4, t); if (gw > 260) text(g, 'green: reliable range', W - 16, y1 - 4, { ...t, align: 'right', color: C.mint });
  }
  s.render = () => {
    W = s.view.clientWidth; H = s.view.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); if (over.width !== Math.round(W * dpr) || over.height !== Math.round(H * dpr)) { over.width = Math.round(W * dpr); over.height = Math.round(H * dpr); }
    const small = W < 560, strip = Math.min(clamp(H * .25, 112, 168), H * .6), h = H - strip, w = (W - 3) / 2; r.setScissorTest(false); r.setClearColor(C.night); r.clear(); r.setScissorTest(true); pane(0, 0, w, h); pane(1, w + 3, w, h);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); labels(0, 0, w, small); labels(1, w + 3, w, small); charts(h + 18, H - 10, small);
  };
  let shown = -1;
  s.render(); loop(s.cv, dt => {
    const was = sim.lead.v; for (let i = 0; i < RATE; i++) advance(dt);
    [sim.cars[0].a, sim.cars[1].a, dt ? (sim.lead.v - was) / (RATE * dt) : 0].forEach((a, i) => { const v = i < 2 ? sim.cars[i].v : sim.lead.v, b = a < -.6 || v < .3 ? 1 : 0; braking[i] += (b - braking[i]) * Math.min(1, dt * 14); });
    const n = Math.min(SPOKES, Math.max(1, Math.round(SPOKES * 5 * RATE * dt))); look(0, n, RATE * dt); look(1, n, RATE * dt); s.render();
    if ((shown -= dt) < 0) { shown = .25; const p = sim.cars.map(c => Math.round(share(c) * 100)); r0(p[0] + '%', p[0] < 60); r1(p[1] + '%'); rv([sim.cars[0].v, sim.cars[1].v, sim.lead.v].map(v => (v * KMH).toFixed(0)).join(', ') + ' km/h'); }
  });
}
