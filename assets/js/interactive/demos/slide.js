// Slip and Slide: a Go2 that pushes, glides and brakes by sliding on slippery ground. The motion rules are in glide.js; this file draws them.
import { THREE, C, stage3d, loop, controls, text, clamp, lerp, still } from '../stage.js';
import { look, tex } from '../looks.js';
import { rink } from '../models/rink.js';
import { dog, streaks } from '../models/dog.js';
import { glide } from './glide.js';
const HUE = { push: C.sun, glide: C.mint, slide: C.coral, air: '#53707f', stand: '#8ba3b0' };
export default function (root) {
  const s = stage3d(root, { target: [.1, .22, 0], dist: 2.5, az: 1.12, el: .3, min: 1.1, max: 7, fov: 36, bg: '#131e27' }), ui = controls(root), { scene, cam, o } = s, S = glide(.12), D = dog(), track = rink(), world = new THREE.Group(); scene.add(world); world.add(D, track); scene.fog = new THREE.Fog('#131e27', 6, 17);
  const key = scene.children.find(q => q.isDirectionalLight); key.position.set(1.6, 4.2, 2.6); key.intensity = 3; scene.children.find(q => q.isHemisphereLight).intensity = .6; Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2, bottom: -2, far: 11 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .006;
  D.ready.then(() => s.render());
  // The lane changes from ice to a wet floor to dry rubber with the friction slider
  const lane = track.lane, dry = lane.material, slick = new THREE.MeshPhysicalMaterial({ color: '#cfe6ef', roughness: .1, clearcoat: 1, clearcoatRoughness: .06, bumpMap: tex('brushed', 10, 2), bumpScale: .25 }), ICE = new THREE.Color('#c4dde8'), WET = new THREE.Color('#4a5d68'), floor = mu => { const f = clamp((mu - .08) / .22, 0, 1); lane.material = mu > .45 ? dry : slick; slick.color.copy(ICE).lerp(WET, f); slick.roughness = lerp(.16, .1, f); cuts.material.color.set(mu > .45 ? '#0d1114' : mu > .2 ? '#a9c0cb' : '#ffffff'); cuts.material.opacity = mu > .45 ? .5 : .8; };
  const cuts = streaks(500, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), .012), rings = S.feet.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.03, .041, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); world.add(m); return m; }); world.add(cuts); floor(S.mu);
  // Flags where a slide starts and ends
  const flag = c => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.018, .62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5 })); m.position.y = .003; m.visible = false; world.add(m); return m; }, f0 = flag(C.sun), f1 = flag(C.coral);

  // Where the present slide would end, as dots on the ice, and an arrow for the way the robot faces
  const DOTS = 160, been = [], dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.014, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0e6f8f', toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5 }), DOTS), M4 = new THREE.Matrix4(); dots.frustumCulled = false; world.add(dots);
  const nose = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[.42, -.05], [.56, -.05], [.56, -.1], [.68, 0], [.56, .1], [.56, .05], [.42, .05]].map(p => new THREE.Vector2(...p)))).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: .85, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5 })); nose.position.y = .003; world.add(nose);

  // A padded pole for shoves, and a cable that lifts the robot before a drop
  const pole = new THREE.Group(), cable = new THREE.Group(); { const m = (geo, mat) => { const q = new THREE.Mesh(geo, mat); q.castShadow = true; return q; }, foam = m(new THREE.CapsuleGeometry(.05, .09, 8, 24).rotateZ(Math.PI / 2), look.rubber(C.coral)), rod = m(new THREE.CylinderGeometry(.014, .014, 1.5, 16).rotateX(Math.PI / 2).translate(0, 0, .8), look.aluminium()), rope = m(new THREE.CylinderGeometry(.005, .005, 4, 8).translate(0, 2.07, 0), look.plastic('#e8b23a')), hook = m(new THREE.TorusGeometry(.028, .007, 10, 24).translate(0, .05, 0), look.steel()); pole.add(foam, rod); cable.add(rope, hook); pole.visible = cable.visible = false; D.add(pole, cable); }
  let hit = null, from = 1, power = .6, high = .4; const shove = () => { if (hit || S.air) return; from = -from; hit = { t: 0, side: from, done: false }; }, drop = () => { if (S.hang > 0 || S.air) return; hit = null; S.drop(high, (Math.random() < .5 ? -1 : 1) * .11); };

  let auto = true, clock = 0, cmd = 0, side = 1, camx = 0, camz = 0, scuff = [0, 0, 0, 0], log = [], tick = 0, dash = 0;
  const fr = ui.slider('Floor friction (μ)', { min: .05, max: 1, step: .01, value: S.mu, fmt: v => v.toFixed(2) + (v <= .12 ? ' ice' : v <= .4 ? ' wet floor' : ' dry floor') }, v => { S.mu = v; floor(v); pick.set(v === .06 ? 'ice' : v === .25 ? 'wet' : v === .8 ? 'dry' : ''); });
  const pick = ui.choice('Floor', [['ice', 'Ice'], ['wet', 'Wet floor'], ['dry', 'Dry floor']], '', v => fr.set({ ice: .06, wet: .25, dry: .8 }[v]));
  const sp = ui.slider('Commanded speed', { min: -1, max: 2.5, step: .1, value: 0, fmt: v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' m/s' }, v => { auto = false; dash = 0; cmd = v; });
  const tn = ui.slider('Turn while sliding', { min: -.5, max: .5, step: .05, value: 0, fmt: v => Math.abs(v) < .01 ? 'straight' : `${v < 0 ? 'left' : 'right'} ${Math.round(Math.abs(v) * 180 / Math.PI)}°/s` }, v => { auto = false; steer = -v; }); let steer = 0;
  ui.slider('Shove strength', { min: .2, max: 1, step: .1, value: power, fmt: v => v.toFixed(1) + ' m/s' }, v => { power = v; }); ui.slider('Drop height', { min: .1, max: .6, step: .05, value: high, fmt: v => Math.round(v * 100) + ' cm' }, v => { high = v; });
  const walk = () => { if (!auto) return; auto = false; steer = 0; tn.show(0); cmd = 1; sp.show(1); };
  const acts = ui.buttons(['Shove it', () => { walk(); shove(); }, 1], ['Drop it', () => { walk(); drop(); }, 1], ['Run, then slide', () => { auto = false; dash = .001; cmd = 2; sp.show(2); }], ['Stop', () => { auto = false; dash = 0; cmd = 0; sp.show(0); }]); const row = acts[0].parentNode; row.parentNode.prepend(row);
  const rv = ui.read('Speed'), rg = ui.read('Friction it estimates', 'sun'), rs = ui.read('Slide so far'), rb = ui.read('Heading changed by'), rk = ui.read('Steady again after'), rm = ui.read('Feet are');
  const over = document.createElement('canvas'), g = over.getContext('2d'); over.style.pointerEvents = 'none'; s.view.append(over);

  const step = dt => {
    clock += dt; if (auto) { if (clock > 21) { clock = 0; side = -side; } const c = clock < 4.6 ? 2 : clock < 8.8 ? 0 : 1, at = t => clock >= t && clock - dt < t; if (at(11) || at(13.4)) shove(); if (at(16)) drop(); if (c !== cmd) { cmd = c; sp.show(c); steer = c ? 0 : side * .45; tn.show(-steer); } } else if (dash) { dash += dt; if (dash > 9 || Math.abs(S.v) > 1.85) { dash = 0; cmd = 0; sp.show(0); } }
    const was = S.sliding; S.cmd = cmd; S.turn = steer && (auto || dash === 0) && (cmd === 0 || !auto) ? steer : 0; if (dash) S.turn = 0;
    if (hit) { hit.t += dt; const t = hit.t, reach = t < .28 ? 1 - (t / .28) ** 2 : t < .42 ? 0 : (t - .42) / .4; pole.visible = true; pole.position.set(.05, S.tall - .02, hit.side * (.2 + reach * 1.1)); pole.rotation.y = hit.side > 0 ? 0 : Math.PI; if (t > .28 && !hit.done) { hit.done = true; S.shove(-hit.side * power); } if (t > .8) { hit = null; pole.visible = false; } } else pole.visible = false;
    S.step(dt); cable.visible = S.hang > 0; cable.position.y = S.tall + .06; const mark = f => { f.position.set(S.x, .003, S.z); f.rotation.y = S.yaw; f.visible = true; }; if (S.sliding && !was) { been.length = 0; mark(f0); f1.visible = false; } if (was && !S.sliding) mark(f1);
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), out = (x, z) => [S.x + x * cy + z * sy, S.z - x * sy + z * cy];
    if (Math.hypot(S.x, S.z) > 4000) S.x = S.z = camx = camz = 0;
    D.position.set(S.x, S.h, S.z); D.rotation.y = nose.rotation.y = S.yaw; nose.position.x = S.x; nose.position.z = S.z; D.pose(S.tall + S.bob, S.pitch + S.pr, S.feet.map(q => [q.x, q.y, q.z]), S.roll + S.rr);
    if (S.sliding && (!been.length || Math.hypot(S.x - been.at(-1)[0], S.z - been.at(-1)[1]) > .06)) been.push([S.x, S.z]); if (been.length > 110) been.shift(); if (cmd && !S.sliding) been.length = 0;
    const way = [...been, ...(S.sliding ? S.ahead(40) : [])]; dots.count = way.length; way.forEach(([x, z], i) => dots.setMatrixAt(i, M4.makeTranslation(x, .003, z))); dots.instanceMatrix.needsUpdate = true;
    S.feet.forEach((q, i) => { const down = q.y < .012 && !S.air; rings[i].visible = true; const [X, Z] = out(q.x, q.z); rings[i].position.set(X, .002, Z); rings[i].material.color.set(HUE[q.state]); rings[i].material.opacity = down ? .95 : .25; if (!down || Math.abs(q.vg) < .1) { scuff[i] = 0; return; } scuff[i] += Math.abs(q.vg) * dt; if (scuff[i] > .035) { cuts.put(X, .0015, Z, S.yaw - Math.atan2(S.u, S.v || 1e-6), scuff[i] + .01); scuff[i] = 0; } });
    if ((tick += dt) > .04) { tick = 0; log.push([S.cmd, S.vt, S.v, S.feet.map(q => q.state)]); if (log.length > 150) log.shift(); }
    camx += (S.x - camx) * Math.min(1, dt * 7); camz += (S.z - camz) * Math.min(1, dt * 7); if (Math.hypot(S.x - camx, S.z - camz) > 2) { camx = S.x; camz = S.z; } track.at(camx, camz);
    rv(Math.hypot(S.v, S.u).toFixed(2) + ' m/s'); rk(S.air ? 'in the air' : S.upset ? S.since.toFixed(1) + ' s…' : S.steady != null ? S.steady.toFixed(1) + ' s' : 'not shoved yet', S.upset); rg('μ ' + S.guess.toFixed(2), Math.abs(S.guess - S.mu) > .15); const dist = S.sliding ? S.slid : S.last, from = S.from; rs(from ? dist.toFixed(2) + ' m' : '–'); const deg = Math.round(S.turned * 180 / Math.PI); rb(!from ? '–' : deg ? Math.abs(deg) + '° ' + (deg > 0 ? 'left' : 'right') : '0°'); const n = k => S.feet.filter(q => q.state === k).length; rm(S.air ? 'off the ground' : S.sliding ? 'all sliding' : n('stand') === 4 ? 'standing' : n('slide') ? 'slipping sideways' : `${n('push')} push, ${n('glide') + n('air')} ${n('air') ? 'step' : 'glide'}`);
  };
  const chart = (W, H) => {
    const small = W < 560, w = small ? W * .5 : clamp(W * .32, 220, 340), h = w * .34, a = W - w - 18, b = 34, x = i => a + i / 149 * w, vy = v => b + h * (1 - (v + 1) / 3.6), t = { size: small ? 11.5 : 13, color: '#c9d9e0' };
    g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(a - 14, 8, w + 24, h + (small ? 112 : 124), 10); g.fill(); text(g, 'Speed, last 6 s', a, b - 9, { ...t, color: C.foam }); g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(a, vy(0)); g.lineTo(a + w, vy(0)); g.stroke();
    for (const [k, c, lw, da] of [[0, '#8ba3b0', 1.4, [4, 4]], [1, C.mint, 1.8, []], [2, C.sun, 2.4, []]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(da); g.beginPath(); log.forEach((r, i) => g.lineTo(x(i + 150 - log.length), vy(r[k]))); g.stroke(); } g.setLineDash([]);
    let lx = a; for (const [n, c] of [['asked', '#a9bcc6'], ['target', C.mint], ['actual', C.sun]]) { text(g, n, lx, b + h + 14, { ...t, color: c, weight: 600 }); lx += g.measureText(n).width + 14; }
    const y0 = b + h + 26, rh = small ? 8 : 9; for (let j = 0; j < 4; j++) log.forEach((r, i) => { g.fillStyle = HUE[r[3][j]]; g.fillRect(x(i + 150 - log.length), y0 + j * (rh + 2), w / 149 + .6, rh); });
    lx = a; const ly = y0 + 4 * (rh + 2) + 14; for (const [n, c] of [['push', HUE.push], ['glide', HUE.glide], ['step', '#7f9dac'], ['slide', '#ff8d74']]) { text(g, n, lx, ly, { ...t, color: c, weight: 600 }); lx += g.measureText(n).width + (small ? 9 : 14); }
  };
  const draw = s.render; s.render = () => { const W = s.view.clientWidth, H = s.view.clientHeight, small = W < 560, d = Math.min(2, devicePixelRatio || 1); cam.setViewOffset(W, H, W * (small ? 0 : .06), -H * (small ? .16 : .06), W, H); world.position.set(-camx, 0, -camz); draw(); if (over.width !== Math.round(W * d) || over.height !== Math.round(H * d)) { over.width = Math.round(W * d); over.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); chart(W, H); };
  step(.001); if (still) for (let i = 0; i < 180; i++) step(.033); loop(s.cv, dt => { step(dt); s.render(); });
}
