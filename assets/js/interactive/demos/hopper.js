// Spring-loaded inverted pendulum, the textbook running model (Blickhan 1989; Seyfarth et al. 2002). The map shows which
// pairs of leg stiffness (hardware) and landing angle (control) keep running. Not lab code or results.
import { THREE, C, stage3d, pointer, loop, controls, line, text, clamp, lerp, still } from '../stage.js';
import { hopper, lab } from '../models/leg.js';
const m = 80, G = 9.81, L0 = 1, V0 = 5, Y0 = 1, KR = [8, 40], AR = [56, 80], NX = 66, NY = 48, MAX = 12, DT = .008, SLOW = .7, D = Math.PI / 180;

// One step, apex to apex. Returns [height, speed, distance] or null on a fall. rec collects samples every DT: [x, y, on ground, foot x].
export function hop(k, al, y0 = Y0, v0 = V0, rec) {
  const td = L0 * Math.sin(al), foot = L0 * Math.cos(al); if (y0 <= td) return null;
  const tf = Math.sqrt(2 * (y0 - td) / G), fx = v0 * tf, h = .001; let x = -foot, y = td, vx = v0, vy = -G * tf, n = 0;
  if (rec) for (let t = 0; t < tf; t += DT) rec.push([v0 * t - fx, y0 - G * t * t / 2, 0]);
  const acc = (x, y) => { const l = Math.hypot(x, y), f = k * 1000 * (L0 - l) / l / m; return [f * x, f * y - G]; };
  for (;;) {
    let a = acc(x, y); vx += a[0] * h / 2; vy += a[1] * h / 2; x += vx * h; y += vy * h; a = acc(x, y); vx += a[0] * h / 2; vy += a[1] * h / 2;
    if (rec && n % 8 === 0) rec.push([x + foot, y, 1, foot]);
    if (y < .3 || vx < 0 || ++n > 1500) return null; if (Math.hypot(x, y) >= L0 && x * vx + y * vy > 0) break;
  }
  if (vy < 0) return null; const ta = vy / G;
  if (rec) for (let t = 0; t < ta; t += DT) rec.push([x + foot + vx * t, y + vy * t - G * t * t / 2, 0]);
  return [y + vy * vy / 2 / G, vx, x + foot + vx * ta + fx];
}
export const steps = (k, al) => { let s = [Y0, V0], n = 0; while (n < MAX && (s = hop(k, al, s[0], s[1]))) n++; return n; };
export const match = k => { let run = [], best = []; for (let a = AR[0]; a <= AR[1]; a += .5) { if (steps(k, a * D) >= MAX) run.push(a); else { if (run.length > best.length) best = run; run = []; } } if (run.length > best.length) best = run; return best.length ? best[best.length >> 1] : null; }; // middle of the band

// Leg in flight: it swings from the take-off angle to the landing angle and is there, at full length, before touchdown.
const ease = u => u * u * (3 - 2 * u);
export function swing(u, from, to, y) { const a = lerp(from, to, ease(clamp(u / .8, 0, 1))), l = L0 - .17 * Math.sin(Math.PI * clamp(u / .85, 0, 1)) ** 2; return [a, Math.min(l, Math.max(.4, (y - .005) / Math.cos(a)))]; }
const tdTime = (al, y0) => Math.sqrt(Math.max(0, 2 * (y0 - L0 * Math.sin(al)) / G)) / DT; // samples from the apex to touchdown

export default function (root) {
  const s = stage3d(root, { target: [.12, .8, 0], dist: 4.2, az: 1.36, el: .13, min: 1.6, max: 9, fov: 36, bg: '#131e27' }), ui = controls(root), map = document.createElement('canvas'), mg = map.getContext('2d'), { scene, cam, o } = s; map.width = NX; map.height = NY;
  // Robot, track and overlays: footprints, hip path and the push from the ground
  const bot = hopper(), track = lab(), world = new THREE.Group(), trail = line(C.sun, 420, .55), M4 = new THREE.Matrix4(), key = scene.children.find(q => q.isDirectionalLight); scene.add(world); world.add(bot.g, track, trail); scene.fog = new THREE.Fog('#131e27', 4.6, 15);
  key.position.set(2.2, 5.5, 3.2); key.intensity = 3.4; scene.children.find(q => q.isHemisphereLight).intensity = .55; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3, far: 14 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .008;
  const prints = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 28).rotateX(-Math.PI / 2).scale(1.3, 1, 1), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -4 }), 12), am = new THREE.MeshBasicMaterial({ color: C.sun, toneMapped: false }), arrow = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, 1, 12).translate(0, .5, 0), am), tip = new THREE.Mesh(new THREE.ConeGeometry(.032, .085, 20).translate(0, .0425, 0), am); prints.frustumCulled = false; arrow.add(shaft, tip); world.add(prints, arrow);
  const over = document.createElement('canvas'), g = over.getContext('2d'), pad = document.createElement('div'); over.style.pointerEvents = 'none'; pad.style.cssText = 'position:absolute;cursor:crosshair;touch-action:none'; pad.setAttribute('role', 'img'); pad.setAttribute('aria-label', 'Map of leg stiffness against landing angle. The sliders set the same values.'); s.view.append(over, pad);

  let k = 20, al = 68, st, q, i, X, n, dead, fall, row = 0, feet, camx = 0;
  const next = after => { q = []; i = 0; const y0 = st[0], r = hop(k, al * D, st[0], st[1], q); if (!q.length) q = [[0, st[0], 0], [st[1] * DT, st[0], 0]]; const a = q.findIndex(p => p[2]); q.on = a < 0 ? q.length : a; q.from = after ? after.angle : null; q.before = after ? after.left : 0; q.off = -1; for (let j = q.length - 1; j >= 0; j--) if (q[j][2]) { q.off = j; break; } q.need = tdTime(al * D, y0); if (!r) { dead = true; return; } q.adv = r[2]; st = [r[0], r[1]]; };
  const lift = () => { const p = q[q.off]; return { angle: Math.atan2(p[3] - p[0], p[1]), left: q.length - 1 - q.off }; };
  const reset = () => { st = [Y0, V0]; X = 0; n = 0; dead = false; fall = null; feet = []; trail.clear(); camx = 0; bot.stiff = k; next(); };
  const sk = ui.slider('Leg stiffness (hardware)', { min: KR[0], max: KR[1], step: .5, value: k, unit: ' kN/m' }, v => { k = v; reset(); });
  const sa = ui.slider('Landing angle (control)', { min: AR[0], max: AR[1], step: .5, value: al, unit: '°' }, v => { al = v; reset(); });
  ui.choice('Tail', [['on', 'Swings against the leg'], ['off', 'Held still']], 'on', v => { bot.tail = v === 'on'; });
  ui.buttons(['Find an angle that works', () => { let K = k; while (!match(K)) K += .5; sk.show(K); k = K; sa.set(match(K)); }, 1], ['Run again', reset]);
  const rn = ui.read('Steps taken', 'sun'), rv = ui.read('Forward speed'), rb = ui.read('Body rocks by'); let rock = [0, 0]; reset();

  let W = 1, H = 1; const box = () => { const w = W < 560 ? W * .48 : clamp(W * .31, 200, 330); return [W - w - 16, 40, w, w * .6]; };
  pointer(pad, (x, y, p) => {
    if (p !== 'down' && p !== 'drag') return; const [, , w, h] = box(), u = clamp(x / w, 0, 1), v = clamp(y / h, 0, 1), K = Math.round((KR[0] + u * (KR[1] - KR[0])) * 2) / 2, A = Math.round((AR[1] - v * (AR[1] - AR[0])) * 2) / 2;
    if (p === 'down' || K !== k || A !== al) { k = K; al = A; sk.show(k); sa.show(al); reset(); }
  });

  function advance(dt) { // returns the hip and foot in world metres
    dt = Math.max(0, dt); if (!fall) i += dt * SLOW / DT; // the first frame can report a slightly negative time step
    while (!dead && i >= q.length - 1) { const over = i - (q.length - 1), l = lift(); X += q.adv; n++; next(l); i = over; }
    const to = Math.PI / 2 - al * D, o = q[0][0];
    if (dead && !fall && i >= q.length - 1) { // out of samples: carry on with the last velocity until the body lands
      const a = q[q.length - 2] || q[0], b = q[q.length - 1]; fall = { x: X + b[0] - o, y: b[1], vx: (b[0] - a[0]) / DT, vy: (b[1] - a[1]) / DT, foot: b[2] ? X + b[3] - o : X + b[0] - o + Math.sin(to), t: 0, tilt: 0 };
      if (!b[2]) fall.air = 1;
    }
    if (fall) {
      const h = dt * SLOW; fall.t += dt; fall.vy -= G * h; fall.y += fall.vy * h; if (fall.y < .15) { fall.y = .15; fall.vy *= -.3; fall.vx *= .6; } fall.x += fall.vx * h; fall.tilt = -.13 * ease(clamp(fall.t / .5, 0, 1)); if (fall.t > 2.6) reset();
      else { // the foot stays planted until the leg runs out, then drags; a leg still in the air folds against the ground
        if (fall.air) fall.foot = fall.x + Math.max(.35, Math.sqrt(Math.max(0, .9 - fall.y * fall.y))) * Math.sign(to); const r = .97, d = Math.sqrt(Math.max(0, r * r - fall.y * fall.y)); fall.foot = clamp(fall.foot, fall.x - d, fall.x + d); let fx = fall.foot, fy = 0; if (Math.hypot(fx - fall.x, fall.y) < .42) fx = fall.x - Math.sqrt(Math.max(0, .1764 - fall.y * fall.y));
        for (let e = 0; e < 20; e++) { const K = bot.pose(fall.x, fall.y, fx, fy, fall.tilt); if (K[1] > .055) break; const a = Math.atan2(fy - fall.y, fx - fall.x) + .06, l = Math.hypot(fx - fall.x, fy - fall.y); fx = fall.x + l * Math.cos(a); fy = Math.max(0, fall.y + l * Math.sin(a)); } // keep the knee off the floor
        return { x: fall.x, y: fall.y, down: 1 };
      }
    }
    const j = Math.min(Math.floor(i), q.length - 1), a = q[j], b = q[Math.min(j + 1, q.length - 1)], f = i - j, p = { x: X + lerp(a[0], b[0], f) - q[0][0], y: lerp(a[1], b[1], f), foot: a[2] ? X + a[3] - q[0][0] : null };
    if (p.foot != null) { bot.pose(p.x, p.y, p.foot, 0); p.len = Math.hypot(p.foot - p.x, p.y); return p; }
    let u = 1, from = to; if (j < q.on || q.off < 0) { if (q.from != null) { from = q.from; u = (q.before + i) / (q.before + q.need); } } else { const l = lift(); from = l.angle; u = (i - q.off) / (l.left + tdTime(al * D, st[0])); }
    const [e, l] = swing(u, from, to, p.y); bot.pose(p.x, p.y, p.x + l * Math.sin(e), p.y - l * Math.cos(e)); return p;
  }

  function overlay(p) {
    const d = Math.min(2, devicePixelRatio || 1); if (over.width !== Math.round(W * d) || over.height !== Math.round(H * d)) { over.width = Math.round(W * d); over.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const small = W < 560, [a, b, w, h] = box(), t = { size: small ? 12 : 13, color: '#c9d9e0' }; Object.assign(pad.style, { left: a + 'px', top: b + 'px', width: w + 'px', height: h + 'px' }); g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(a - (small ? 46 : 52), 8, w + (small ? 54 : 60), h + 66, 10); g.fill();
    g.imageSmoothingEnabled = false; g.fillStyle = C.deep; g.fillRect(a, b, w, h); g.drawImage(map, a, b, w, h); g.strokeStyle = C.line; g.lineWidth = 1; g.strokeRect(a, b, w, h);
    const mx = a + (k - KR[0]) / (KR[1] - KR[0]) * w, my = b + (AR[1] - al) / (AR[1] - AR[0]) * h; g.lineWidth = 5; g.strokeStyle = C.night; g.beginPath(); g.arc(mx, my, 7, 0, 7); g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
    text(g, w < 280 ? 'Yellow keeps running' : 'Yellow pairs keep running. Click to try one.', a, b - 12, { ...t, color: C.foam }); text(g, 'softer leg', a, b + h + 19, t); text(g, 'stiffer leg', a + w, b + h + 19, { ...t, align: 'right' }); text(g, 'steep', a - 8, b + 11, { ...t, align: 'right' }); text(g, 'flat', a - 8, b + h - 2, { ...t, align: 'right' });
    if (p.down && fall && fall.t > .35) { const m = n ? `It fell after ${n} step${n > 1 ? 's' : ''}` : 'It fell on the first step', z = small ? 14 : 16; g.font = `600 ${z}px Archivo, sans-serif`; const tw = g.measureText(m).width; g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(14, H - 50, tw + 28, 36, 8); g.fill(); text(g, m, 28, H - 26, { size: z, weight: 600, color: '#ff917a' }); }
  }
  let last = { x: 0, y: 1 }; const draw = s.render; s.render = () => {
    W = s.view.clientWidth; H = s.view.clientHeight; const small = W < 560; cam.setViewOffset(W, H, W * (small ? .06 : .13), -H * (small ? .17 : .07), W, H); world.position.x = -camx; draw(); overlay(last);
  };
  loop(s.cv, dt => {
    for (let z = 0; z < (still ? NY : 2) && row < NY; z++, row++) for (let c = 0; c < NX; c++) { const v = steps(KR[0] + (c + .5) / NX * (KR[1] - KR[0]), (AR[1] - (row + .5) / NY * (AR[1] - AR[0])) * D) / MAX; mg.fillStyle = v >= 1 ? C.sun : `rgba(95,166,190,${.08 + v * .6})`; mg.fillRect(c, row, 1, 1); }
    const p = last = advance(dt); camx += fall ? (p.x - camx) * Math.min(1, 3 * dt) : st[1] * SLOW * dt + (p.x - camx) * Math.min(1, 4 * dt); if (Math.abs(p.x - camx) > 2) camx = p.x;
    trail.push(p.x, p.y, 0); if (p.foot != null && feet[feet.length - 1] !== p.foot) { feet.push(p.foot); if (feet.length > 12) feet.shift(); } prints.count = feet.length; feet.forEach((f, j) => prints.setMatrixAt(j, M4.makeTranslation(f, .003, 0))); prints.instanceMatrix.needsUpdate = true;
    const F = p.len ? k * (L0 - p.len) : 0; arrow.visible = F > .15; if (arrow.visible) { arrow.position.set(p.foot, .01, .075); arrow.rotation.z = Math.atan2(p.foot - p.x, p.y); const l = F * .11; shaft.scale.y = l; tip.position.y = l; } // ground force, 1 kN drawn as 110 mm
    track.at(p.x, p.y); s.render(); rn(n + (dead && fall ? ', then fell' : ''), !!fall); rv(fall ? '–' : st[1].toFixed(1) + ' m/s'); const e = Math.exp(-dt / .5), bp = bot.bodyPitch / D; rock = [Math.max(bp, rock[0] * e), Math.min(bp, rock[1] * e)]; const sway = Math.round(rock[0] - rock[1]); rb(fall ? '–' : sway < 1 ? 'nothing' : sway + '°', sway > 8);
  });
}
