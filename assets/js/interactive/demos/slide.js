// Slip and Slide: a Go2 that pushes, glides and brakes by sliding on slippery ground. The motion rules are in glide.js; this file draws them.
import { THREE, C, stage3d, loop, controls, text, clamp, lerp, still } from '../stage.js';
import { look, tex } from '../looks.js';
import { lab } from '../models/leg.js';
import { dog, streaks } from '../models/dog.js';
import { glide, G } from './glide.js';
const HUE = { push: C.sun, glide: C.mint, slide: C.coral, air: '#53707f', stand: '#8ba3b0' }, NAME = ['Front left', 'Front right', 'Rear left', 'Rear right'];
export default function (root) {
  const s = stage3d(root, { target: [.1, .27, 0], dist: 1.95, az: 1.12, el: .2, min: 1.1, max: 6, fov: 36, bg: '#131e27' }), ui = controls(root), { scene, cam, o } = s, S = glide(.12), D = dog(), track = lab(true), world = new THREE.Group(); scene.add(world); world.add(D, track); scene.fog = new THREE.Fog('#131e27', 4.6, 15);
  const key = scene.children.find(q => q.isDirectionalLight); key.position.set(1.6, 4.2, 2.6); key.intensity = 3; scene.children.find(q => q.isHemisphereLight).intensity = .6; Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2, bottom: -2, far: 11 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .006;
  D.ready.then(() => s.render());
  // The lane changes from ice to a wet floor to dry rubber with the friction slider
  const lane = track.lane, dry = lane.material, slick = new THREE.MeshPhysicalMaterial({ color: '#cfe6ef', roughness: .1, clearcoat: 1, clearcoatRoughness: .06, bumpMap: tex('brushed', 10, 2), bumpScale: .25 }), ICE = new THREE.Color('#c4dde8'), WET = new THREE.Color('#4a5d68'), floor = mu => { const f = clamp((mu - .08) / .22, 0, 1); lane.material = mu > .45 ? dry : slick; slick.color.copy(ICE).lerp(WET, f); slick.roughness = lerp(.16, .1, f); cuts.material.color.set(mu > .45 ? '#0d1114' : mu > .2 ? '#a9c0cb' : '#ffffff'); cuts.material.opacity = mu > .45 ? .5 : .8; };
  const cuts = streaks(500, new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), .012), rings = S.feet.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.03, .041, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); world.add(m); return m; }); world.add(cuts); floor(S.mu);
  // Flags where a slide starts and ends
  const flag = (c, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.016, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5 })); m.position.y = .003; m.visible = false; world.add(m); return m; }, f0 = flag(C.sun), f1 = flag(C.coral);

  let auto = true, clock = 0, cmd = 0, camx = 0, scuff = [0, 0, 0, 0], log = [], tick = 0, dash = 0, slidAt = 0;
  const fr = ui.slider('Floor friction (μ)', { min: .05, max: 1, step: .01, value: S.mu, fmt: v => v.toFixed(2) + (v <= .12 ? ' ice' : v <= .4 ? ' wet floor' : ' dry floor') }, v => { S.mu = v; floor(v); pick.set(v === .06 ? 'ice' : v === .25 ? 'wet' : v === .8 ? 'dry' : ''); });
  const pick = ui.choice('Floor', [['ice', 'Ice'], ['wet', 'Wet floor'], ['dry', 'Dry floor']], '', v => fr.set({ ice: .06, wet: .25, dry: .8 }[v]));
  const sp = ui.slider('Commanded speed', { min: -1, max: 2.5, step: .1, value: 0, fmt: v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' m/s' }, v => { auto = false; dash = 0; cmd = v; });
  ui.buttons(['Run, then slide', () => { auto = false; dash = .001; cmd = 2; sp.show(2); }, 1], ['Stop', () => { auto = false; dash = 0; cmd = 0; sp.show(0); }]);
  const rv = ui.read('Speed'), rg = ui.read('Friction it estimates', 'sun'), rs = ui.read('Slide so far'), rb = ui.read('Shortest possible stop'), rm = ui.read('Feet are');
  const over = document.createElement('canvas'), g = over.getContext('2d'); over.style.pointerEvents = 'none'; s.view.append(over);

  const step = dt => {
    clock += dt; if (auto) { if (clock > 8.5) clock = 0; const c = clock < 4.6 ? 2 : 0; if (c !== cmd) { cmd = c; sp.show(c); } } else if (dash) { dash += dt; if (dash > 7 || Math.abs(S.v) > 1.85) { dash = 0; cmd = 0; sp.show(0); } }
    const was = S.sliding; S.cmd = cmd; S.step(dt); if (S.sliding && !was) { slidAt = S.x; f0.position.x = S.x; f0.visible = true; f1.visible = false; } if (was && !S.sliding) { f1.position.x = S.x; f1.visible = true; }
    if (Math.abs(S.x) > 4000) S.x = camx = 0;
    D.position.x = S.x; D.pose(S.y + S.bob, S.pitch, S.feet.map(q => [q.x, q.y, q.z]));
    S.feet.forEach((q, i) => { const down = q.y < .012; rings[i].visible = true; rings[i].position.set(S.x + q.x, .002, q.z); rings[i].material.color.set(HUE[q.state]); rings[i].material.opacity = down ? .95 : .25; if (!down || Math.abs(q.vg) < .1) { scuff[i] = 0; return; } scuff[i] += Math.abs(q.vg) * dt; if (scuff[i] > .035) { cuts.put(S.x + q.x, .0015, q.z, 0, scuff[i] + .01); scuff[i] = 0; } });
    if ((tick += dt) > .04) { tick = 0; log.push([S.cmd, S.vt, S.v, S.feet.map(q => q.state)]); if (log.length > 150) log.shift(); }
    camx += (S.x - camx) * Math.min(1, dt * 7); if (Math.abs(S.x - camx) > 2) camx = S.x; track.at(S.x, .3); f0.scale.z = f1.scale.z = 1;
    rv(Math.abs(S.v).toFixed(2) + ' m/s'); rg('μ ' + S.guess.toFixed(2), Math.abs(S.guess - S.mu) > .15); const dist = S.sliding ? S.slid : S.last, from = S.from; rs(from ? dist.toFixed(2) + ' m' : '–'); rb(from ? (from * from / (2 * S.mu * G)).toFixed(2) + ' m' : '–'); const n = k => S.feet.filter(q => q.state === k).length; rm(S.sliding ? 'all sliding' : n('stand') === 4 ? 'standing' : `${n('push')} push, ${n('glide') + n('air')} ${n('air') ? 'step' : 'glide'}`);
  };
  const chart = (W, H) => {
    const small = W < 560, w = small ? W * .5 : clamp(W * .32, 220, 340), h = w * .34, a = W - w - 18, b = 34, x = i => a + i / 149 * w, vy = v => b + h * (1 - (v + 1) / 3.6), t = { size: small ? 11.5 : 13, color: '#c9d9e0' };
    g.fillStyle = 'rgba(6,24,42,.84)'; g.beginPath(); g.roundRect(a - 14, 8, w + 24, h + (small ? 112 : 124), 10); g.fill(); text(g, 'Speed, last 6 s', a, b - 9, { ...t, color: C.foam }); g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(a, vy(0)); g.lineTo(a + w, vy(0)); g.stroke();
    for (const [k, c, lw, da] of [[0, '#8ba3b0', 1.4, [4, 4]], [1, C.mint, 1.8, []], [2, C.sun, 2.4, []]]) { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(da); g.beginPath(); log.forEach((r, i) => g.lineTo(x(i + 150 - log.length), vy(r[k]))); g.stroke(); } g.setLineDash([]);
    let lx = a; for (const [n, c] of [['asked', '#a9bcc6'], ['target', C.mint], ['actual', C.sun]]) { text(g, n, lx, b + h + 14, { ...t, color: c, weight: 600 }); lx += g.measureText(n).width + 14; }
    const y0 = b + h + 26, rh = small ? 8 : 9; for (let j = 0; j < 4; j++) log.forEach((r, i) => { g.fillStyle = HUE[r[3][j]]; g.fillRect(x(i + 150 - log.length), y0 + j * (rh + 2), w / 149 + .6, rh); });
    lx = a; const ly = y0 + 4 * (rh + 2) + 14; for (const [n, c] of [['push', HUE.push], ['glide', HUE.glide], ['step', '#7f9dac'], ['slide', '#ff8d74']]) { text(g, n, lx, ly, { ...t, color: c, weight: 600 }); lx += g.measureText(n).width + (small ? 9 : 14); }
  };
  const draw = s.render; s.render = () => { const W = s.view.clientWidth, H = s.view.clientHeight, small = W < 560, d = Math.min(2, devicePixelRatio || 1); cam.setViewOffset(W, H, W * (small ? 0 : .06), -H * (small ? .16 : .06), W, H); world.position.x = -camx; draw(); if (over.width !== Math.round(W * d) || over.height !== Math.round(H * d)) { over.width = Math.round(W * d); over.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); chart(W, H); };
  step(.001); if (still) for (let i = 0; i < 180; i++) step(.033); loop(s.cv, dt => { step(dt); s.render(); });
}
