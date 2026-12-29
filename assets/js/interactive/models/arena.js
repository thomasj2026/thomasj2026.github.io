// Indoor flight arena: foam mats, safety net on an aluminium frame, tracking cameras on the top rail. A generic setting, not a real room.
import { THREE } from '../stage.js';
import { look, rbox } from '../looks.js';
import { bag } from './quad.js';
const Q = Math.PI / 2;
const paint = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
function mats(size, ring) { // interlocking puzzle mats, scuffed, with tape marks
  const n = 1024, k = Math.round(size), u = n / k; let a = 3; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647;
  const joint = (x, c) => { x.strokeStyle = c; x.lineWidth = 1.6; x.beginPath(); for (let i = 1; i < k; i++) for (const v of [0, 1]) for (let j = 0; j < k * 6; j++) { const p = j * u / 6, q = i * u, d = u * .022 * (j % 2 ? 1 : -1), P = v ? (s, t) => [s, t] : (s, t) => [t, s]; if (!j) x.moveTo(...P(q, 0)); x.lineTo(...P(q + d, p)); x.lineTo(...P(q + d, p + u / 6)); } x.stroke(); };
  const map = paint(n, n, x => {
    x.fillStyle = '#39434a'; x.fillRect(0, 0, n, n); for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const v = rnd() * 7 | 0; x.fillStyle = (i + j) % 2 ? `rgb(${42 + v},${51 + v},${58 + v})` : `rgb(${47 + v},${57 + v},${64 + v})`; x.fillRect(i * u, j * u, u, u); }
    for (let i = 0; i < 700; i++) { x.strokeStyle = `rgba(${rnd() < .5 ? '190,205,210' : '10,16,20'},${rnd() * .045})`; x.lineWidth = 1 + rnd() * 5; const p = rnd() * n, q = rnd() * n; x.beginPath(); x.moveTo(p, q); x.lineTo(p + (rnd() - .5) * 90, q + (rnd() - .5) * 90); x.stroke(); }
    joint(x, 'rgba(12,18,22,.6)'); const m = n / size; x.lineCap = 'butt'; x.strokeStyle = 'rgba(214,220,214,.75)'; x.lineWidth = .05 * m; for (const [p, q] of [[[-.35, 0], [.35, 0]], [[0, -.35], [0, .35]]]) { x.beginPath(); x.moveTo(n / 2 + p[0] * m, n / 2 + p[1] * m); x.lineTo(n / 2 + q[0] * m, n / 2 + q[1] * m); x.stroke(); }
    x.strokeStyle = 'rgba(226,178,52,.8)'; x.strokeRect(n / 2 - ring * m, n / 2 - ring * m, 2 * ring * m, 2 * ring * m);
  }), bump = paint(n, n, x => { x.fillStyle = '#999'; x.fillRect(0, 0, n, n); joint(x, '#111'); for (let i = 0; i < 9000; i++) { const v = 110 + rnd() * 70 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd() * n, rnd() * n, 3, 2); } }, false);
  return [map, bump];
}
export function arena({ size = 11, height = 4.6, floor = 0, ring = 3.6 } = {}) {
  const g = new THREE.Group(), h = size / 2, b = bag(), alu = look.aluminium({ roughness: .5 }), dark = look.anodized({ color: '#1a1e21' }), shell = look.plastic('#55626a'), joint = look.plastic('#22282c'), lens = look.glass('#1a2438', { opacity: .95 }), led = new THREE.MeshBasicMaterial({ color: '#c2432f' }); g.position.y = floor;
  const [map, bump] = mats(size + 1, ring), base = new THREE.Mesh(new THREE.PlaneGeometry(size + 1, size + 1).rotateX(-Q), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: .86 })); base.receiveShadow = true; g.add(base);
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Q), new THREE.MeshStandardMaterial({ color: '#1a252c', roughness: .7 })); hall.position.y = -.03; hall.receiveShadow = true; g.add(hall);
  // Frame, net and cameras.
  for (const x of [-h, 0, h]) for (const z of [-h, 0, h]) if (x || z) { b.add(rbox(.07, height, .07, .012), alu, [x, height / 2, z]); b.add(rbox(.24, .03, .24, .01), dark, [x, .015, z]); b.add(rbox(.11, .1, .11, .015), joint, [x, height, z]); }
  for (const s of [-h, h]) for (const y of [height, .09]) { b.add(rbox(size, .06, .06, .012), alu, [0, y, s]); b.add(rbox(.06, .06, size, .012), alu, [s, y, 0]); }
  const cams = []; g.led = led; for (const s of [-1, 1]) for (const o of [-.5, .5]) cams.push([o * h * 1.3, s * h], [s * h, o * h * 1.3]);
  for (const [x, z] of cams) {
    const p = new THREE.Vector3(x * .985, height - .2, z * .985), d = new THREE.Vector3(0, .8, 0).sub(p).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)), at = k => p.clone().addScaledVector(d, k).toArray(), r = [e.x, e.y, e.z], turn = new THREE.Quaternion().setFromEuler(e);
    const put = (geo, m, k) => b.add(geo.clone().applyQuaternion(turn), m, at(k)); put(rbox(.17, .17, .17, .02), shell, 0); put(new THREE.CylinderGeometry(.072, .072, .03, 28).rotateX(Q), joint, .09); put(new THREE.TorusGeometry(.056, .009, 8, 28), led, .106); put(new THREE.CylinderGeometry(.036, .036, .05, 22).rotateX(Q), dark, .1); put(new THREE.CylinderGeometry(.03, .03, .004, 22).rotateX(Q), lens, .126); b.add(rbox(.035, .2, .035, .006), alu, [x, height - .08, z]);
  }
  g.cams = cams.map(([x, z]) => new THREE.Vector3(x * .985, height - .2, z * .985)); b.into(g);
  const net = paint(128, 128, (x, n) => { x.clearRect(0, 0, n, n); x.strokeStyle = 'rgba(216,226,228,.95)'; x.lineWidth = 3; x.beginPath(); for (const k of [0, 32, 64, 96, 128]) { x.moveTo(k, 0); x.lineTo(k, n); x.moveTo(0, k); x.lineTo(n, k); } x.stroke(); }); net.repeat.set(size * 2.4, height * 2.4);
  const nm = new THREE.MeshBasicMaterial({ map: net, color: '#8ea3ab', transparent: true, opacity: .3, depthWrite: false }); // seen from inside only, so the near sides never cover the view
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, height), nm); m.position.set([0, h, 0, -h][i], height / 2, [-h, 0, h, 0][i]); m.rotation.y = -i * Q; g.add(m); }
  // Lamps above the frame, bright enough to read as the light source.
  const lamp = new THREE.MeshBasicMaterial({ color: '#dfeef2' }); for (const x of [-h * .5, h * .5]) for (const z of [-h * .5, h * .5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, .05, .3), lamp); m.position.set(x, height + 1.1, z); g.add(m); }
  // Hall walls: far panels that fade into the dark.
  const wall = paint(512, 128, (x, w, hh) => { const l = x.createLinearGradient(0, 0, 0, hh); l.addColorStop(0, '#0a141b'); l.addColorStop(.6, '#1a2a34'); l.addColorStop(1, '#22343e'); x.fillStyle = l; x.fillRect(0, 0, w, hh); x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 8; i++) x.fillRect(i * 64, 0, 2, hh); x.fillRect(0, 84, w, 2); }); wall.repeat.set(6, 1);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 11, 8, 1, true), new THREE.MeshBasicMaterial({ map: wall, side: THREE.BackSide })); w.position.y = 5.45; w.rotation.y = Math.PI / 8; g.add(w); return g;
}
// Aim the stage's shadow light straight down on the flying area, soft-edged and warm, with a cool fill.
export function arenaLight(s, y = 0, span = 4) {
  const [key, fill] = s.scene.children.filter(o => o.isDirectionalLight), hemi = s.scene.children.find(o => o.isHemisphereLight); key.position.set(2.2, 9 + y, 1.8); key.target.position.set(0, y, 0); s.scene.add(key.target); key.color.set('#fff0dc'); key.intensity = 2.6; Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 14 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.radius = 5; key.shadow.normalBias = .01;
  fill.color.set('#9cc4d8'); fill.intensity = 1; hemi.intensity = .75; s.scene.environmentIntensity = .7;
}
