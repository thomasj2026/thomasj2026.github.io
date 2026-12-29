// The hopping biped from my Concurrent-Optimization repo, simulated in MuJoCo in the browser. The map shows which pairs of body size and tail
// length meet the hopping target, with one controller for all of them or one tuned to each. The robot that is drawn is an illustration.
import { THREE, C, stage3d, pointer, loop, controls, line, text, clamp, still } from '../stage.js';
import { hopper, lab } from '../models/leg.js';
import { DEFAULT, MOTORS, build, Sim } from '../models/hop.js';
import { BODY, TAIL, SHARED, TUNED, GAINS } from './hopper-map.js';
const K = 1 / .3, SLOW = .5, D = Math.PI / 180, NAMES = ['pitch_kp', 'pitch_kd', 'place_gain', 'tail_gain', 'tail_up'], ANIMAL = [[.75, 'kangaroo'], [1.5, 'kangaroo rat']]; // drawn 1/.3 times larger than simulated, at half speed. Animals: tail over head and body
export const design = (b, t, tuned, swing = 20) => ({ ...DEFAULT, body_l: .2 * BODY[b], body_h: .08 * BODY[b], tail: t ? 'rod' : 'none', tail_l: t ? .2 * BODY[b] * TAIL[t] : .25, tail_swing: swing * D, ...(tuned ? Object.fromEntries(NAMES.map((n, i) => [n, GAINS[b][t][i]])) : {}) });
let engine; const physics = () => engine ??= import('../lib/mujoco/mujoco.js').then(m => m.default());

export default function (root) {
  const s = stage3d(root, { target: [-.22, .7, 0], dist: 3.7, az: 1.1, el: .22, min: 1.6, max: 9, fov: 36, bg: '#131e27' }), ui = controls(root), { scene, cam } = s;
  const bot = hopper(), track = lab(false, .3), world = new THREE.Group(), trail = line(C.sun, 420, .55), M4 = new THREE.Matrix4(), key = scene.children.find(q => q.isDirectionalLight); scene.add(world); world.add(bot.g, track, trail); scene.fog = new THREE.Fog('#131e27', 5.5, 16); bot.stiff = 22;
  key.position.set(2.2, 5.5, 3.2); key.intensity = 3.4; scene.children.find(q => q.isHemisphereLight).intensity = .55; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 3, bottom: -3, far: 14 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .008;
  const NP = 16, prints = new THREE.InstancedMesh(new THREE.CircleGeometry(.05, 28).rotateX(-Math.PI / 2).scale(1.3, 1, 1), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .75, polygonOffset: true, polygonOffsetFactor: -4 }), NP), am = new THREE.MeshBasicMaterial({ color: C.sun, toneMapped: false }), sg = new THREE.CylinderGeometry(.011, .011, 1, 12).translate(0, .5, 0), tg = new THREE.ConeGeometry(.032, .085, 20).translate(0, .0425, 0); prints.frustumCulled = false; prints.count = 0; world.add(prints);
  const arrows = [-1, 1].map(() => { const g = new THREE.Group(), a = new THREE.Mesh(sg, am), b = new THREE.Mesh(tg, am); g.add(a, b); g.visible = false; world.add(g); return { g, a, b }; });
  const over = document.createElement('canvas'), g = over.getContext('2d'), pad = document.createElement('div'); over.style.pointerEvents = 'none'; pad.style.cssText = 'position:absolute;cursor:crosshair;touch-action:none'; pad.setAttribute('role', 'img'); pad.setAttribute('aria-label', 'Map of body size against tail length. The sliders set the same values.'); s.view.append(over, pad);

  let b = 3, t = 5, swing = 20, tuned = false, mj, sim, R, owed = 0, fell = 0, hops = 0, feet = [], camx = 0, rock = [0, 0], failed = '', shown = null;
  const start = () => { owed = 0; fell = 0; hops = 0; feet = []; prints.count = 0; camx = 0; rock = [0, 0]; trail.clear(); bot.size(BODY[b], t ? .2 * BODY[b] * TAIL[t] * K : 0); if (!mj) return; sim?.free(); sim = null; R = build(design(b, t, tuned, swing), MOTORS); sim = new Sim(mj, R); shown = null; };
  const sb = ui.slider('Body size', { min: 70, max: 140, step: 10, value: BODY[b] * 100, unit: '%' }, v => { b = Math.round(v / 10) - 7; start(); });
  const st = ui.slider('Tail length', { min: 0, max: 2, step: .25, value: TAIL[t], unit: ' × body' }, v => { t = Math.round(v * 4); start(); });
  ui.slider('Tail swings sideways', { min: 0, max: 40, step: 5, value: swing, unit: '°' }, v => { swing = v; start(); });
  const ctl = ui.choice('Controller', [['one', 'Same for every body'], ['own', 'Tuned to this body']], 'one', v => { tuned = v === 'own'; start(); });
  const pick = (B, T, own) => { b = B; t = T; sb.show(BODY[b] * 100); st.show(TAIL[t]); if (own != null) { tuned = own; ctl.set(own ? 'own' : 'one'); } start(); };
  ui.buttons(['Kangaroo tail', () => pick(b, 3)], ['Kangaroo rat tail', () => pick(b, 6)], ['Run again', start]);
  const rn = ui.read('Hops', 'sun'), rv = ui.read('Forward speed'), rb = ui.read('Body rocks by'), rt = ui.read('Tail would turn it'); start();
  physics().then(m => { mj = m; start(); }, e => { console.error(e); failed = 'The simulation could not start in this browser'; });

  let W = 1, H = 1; const box = () => { const w = W < 560 ? W * .5 : clamp(W * .31, 220, 330); return [W - w - 16, 56, w, w * (W < 560 ? .55 : .6)]; };
  pointer(pad, (x, y, p) => { if (p !== 'down' && p !== 'drag') return; const [, , w, h] = box(), T = clamp(Math.floor(x / w * TAIL.length), 0, TAIL.length - 1), B = clamp(BODY.length - 1 - Math.floor(y / h * BODY.length), 0, BODY.length - 1); if (p === 'down' || T !== t || B !== b) pick(B, T); });

  function advance(dt) {
    if (!sim) { const y = .84 + .008 * Math.sin(performance.now() / 500); bot.pose(0, y, .02, 0, { tilt: -.17, up: .1 }); track.at(0, y); return { x: 0, y }; }
    if (sim.stats.fell) { fell += dt; if (fell > 2.6) start(); }
    if (fell < 1.6) { owed = Math.min(owed + dt * SLOW, .03); const a = performance.now(); while (owed > 0 && performance.now() - a < 12) { sim.step(); owed -= R.dt; const e = sim.last?.ev; if (e && sim.last !== shown && !sim.stats.fell) { shown = sim.last; if (e === 'up') hops++; if (e === 'down') feet.push(null); } } }
    const q = sim.state(), X = sim.data.geom_xpos, a = 3 * sim.toes[0], foot = [X[a] * K, (X[a + 2] - sim.pad()) * K], hip = [(q.x + R.hx * Math.cos(q.pitch)) * K, (sim.data.qpos[sim.j.z[1]] + R.stand + sim.pad() - R.hx * Math.sin(q.pitch)) * K], tilt = clamp(q.ab[0], -.3, .5);
    const y = hip[1], fy = Math.max(0, foot[1]); bot.pose(hip[0], y, foot[0], fy, { pitch: -q.pitch, tilt, up: q.tail, side: q.side });
    if (feet.at(-1) === null) feet[feet.length - 1] = [foot[0], bot.footZ(tilt)]; if (feet.length > NP / 2) feet.shift();
    const down = sim.c.phase === 'stance' && !sim.stats.fell; arrows.forEach((r, i) => { const F = down ? sim.c.Fz / R.m.total / 9.81 : 0, l = F * .13; r.g.visible = l > .03; if (!r.g.visible) return; r.g.position.set(foot[0], .01, (i ? 1 : -1) * bot.footZ(tilt)); r.g.rotation.z = Math.atan2(foot[0] - hip[0], y); r.a.scale.y = l; r.b.position.y = l; });
    return { x: hip[0], y, v: q.vx, pitch: q.pitch / D };
  }

  function overlay() {
    const d = Math.min(2, devicePixelRatio || 1); if (over.width !== Math.round(W * d) || over.height !== Math.round(H * d)) { over.width = Math.round(W * d); over.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const small = W < 560, [a, y0, w, h] = box(), f = { size: small ? 11 : 13, color: '#c9d9e0' }, cw = w / TAIL.length, ch = h / BODY.length, map = tuned ? TUNED : SHARED; Object.assign(pad.style, { left: a + 'px', top: y0 + 'px', width: w + 'px', height: h + 'px' }); g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(a - (small ? 42 : 48), 8, w + (small ? 50 : 56), h + 88, 10); g.fill();
    for (let i = 0; i < BODY.length; i++) for (let j = 0; j < TAIL.length; j++) { g.fillStyle = [C.deep, '#3f7f96', C.sun][map[i][j]]; g.fillRect(a + j * cw + 1, y0 + (BODY.length - 1 - i) * ch + 1, cw - 2, ch - 2); }
    g.lineWidth = 5; g.strokeStyle = C.night; const mx = a + t * cw, my = y0 + (BODY.length - 1 - b) * ch; g.strokeRect(mx, my, cw, ch); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.strokeRect(mx, my, cw, ch);
    const n = map.join('').split('2').length - 1; text(g, small ? `${n} of 72 hop on target` : `${n} of 72 bodies hop on target. Click to try one.`, a, 26, { ...f, color: C.foam });
    for (const [r, name] of ANIMAL) { const x = a + (r * 4 + .5) * cw; text(g, name, x, y0 - 9, { ...f, size: small ? 10 : 12, align: 'center' }); g.fillStyle = '#c9d9e0'; g.fillRect(x - .5, y0 - 5, 1, 5); }
    text(g, 'no tail', a, y0 + h + 17, f); text(g, 'longer tail', a + w, y0 + h + 17, { ...f, align: 'right' }); text(g, 'big', a - 8, y0 + 11, { ...f, align: 'right' }); text(g, 'small', a - 8, y0 + h - 2, { ...f, align: 'right' });
    let x = a; for (const [c, m] of [[C.sun, 'on target'], ['#3f7f96', small ? 'off' : 'off target'], [C.deep, 'falls']]) { g.fillStyle = c; g.fillRect(x, y0 + h + 24, 10, 10); g.lineWidth = 1; g.strokeStyle = C.line; g.strokeRect(x, y0 + h + 24, 10, 10); text(g, m, x + 14, y0 + h + 33, f); x += g.measureText(m).width + 28; }
    const m = failed || (!sim ? 'Loading the physics engine…' : fell > .3 ? hops > 1 ? `It fell after ${hops} hops` : 'It fell on the first hop' : ''); if (m) { const z = small ? 14 : 16; g.font = `600 ${z}px Archivo, sans-serif`; const tw = g.measureText(m).width; g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(14, H - 50, tw + 28, 36, 8); g.fill(); text(g, m, 28, H - 26, { size: z, weight: 600, color: sim ? '#ff917a' : C.foam }); }
  }
  const draw = s.render; s.render = () => { W = s.view.clientWidth; H = s.view.clientHeight; const small = W < 560; cam.setViewOffset(W, H, W * (small ? .02 : .1), -H * (small ? .17 : .07), W, H); world.position.x = -camx; draw(); overlay(); };
  loop(s.cv, dt => {
    const p = advance(dt); camx += (p.v || 0) * K * SLOW * dt * (fell ? 0 : 1) + (p.x - camx) * Math.min(1, 4 * dt); if (Math.abs(p.x - camx) > 2) camx = p.x;
    trail.push(p.x, p.y, 0); const ok = feet.filter(Boolean); prints.count = 2 * ok.length; ok.forEach((f, j) => [-1, 1].forEach((o, i) => prints.setMatrixAt(2 * j + i, M4.makeTranslation(f[0], .003, o * f[1])))); prints.instanceMatrix.needsUpdate = true;
    track.at(p.x, p.y); s.render(); if (!sim) return;
    const down = sim.stats.fell, e = Math.exp(-dt / .8); rock = [Math.max(p.pitch, rock[0] * e), Math.min(p.pitch, rock[1] * e)]; const r = Math.round(rock[0] - rock[1]);
    rn(hops + (down ? ', then fell' : ''), down); rv(down ? '–' : sim.c.v.toFixed(2) + ' m/s'); rb(down ? '–' : r + '°', r > 20); rt(t && swing ? '±' + Math.round(R.turn / D) + '°' : 'no');
  });
}
