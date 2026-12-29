// Home page: Waimea Bay in the afternoon. Scrolling flies the camera from the road above the bay past each robot.
import { THREE, C, lights, still, clamp, lerp } from './stage.js';
import { vessel, quad, climber, manta, part } from './models.js';
import { ur5e, ik, driver } from './models/ur5e.js';
import { bay, ground, SUN } from './models/bay.js';
import { hopper } from './models/leg.js';
import { ship, section } from './models/ship.js';
import { studio, tex } from './looks.js';
const old = { '#education': 1, '#educations': 1, '#news': 1, '#honors-and-awards': 1, '#skills': 1, '#work-experience': 1, '#about-me': 1, '#teaching': 1, '#travel': 1 }; // links to the previous one-page site
if (old[location.hash]) location.replace(document.body.dataset.base + '/about/' + location.hash);
const fl = document.querySelector('.flight'), view = fl.querySelector('.gl'), beats = [...fl.querySelectorAll('.beat')];
const smooth = t => t * t * (3 - 2 * t), prog = () => clamp(-fl.getBoundingClientRect().top / (fl.offsetHeight - innerHeight), 0, 1);
function captions(p) { if (fl.classList.contains('flat')) return; const n = beats.length - 1; beats.forEach((b, i) => { const o = clamp(1.55 - Math.abs(p * n - i) * 3.4, 0, 1); b.style.opacity = o; b.style.visibility = o < .02 ? 'hidden' : 'visible'; b.style.transform = `translateY(${(i - p * n) * 60}px)`; }); }
// Each stop: camera position, look-at point. They follow the order of the captions in _pages/home.html.
const BOAT = [-.6, 8.6], DR = [1.2, 6.9, -7], ARM = [24.6, -14], RAY = [9.5, -23], RUN = [37, -31, 4.6], SHIP = [-57, 0, -60];
const top = ground(...ARM) + .95, sand = ground(RUN[0], RUN[1]);
const stops = [[[-4.5, 9.4, 27], [3.6, 1.9, -14]], [[BOAT[0] + 1.6, 1.05, BOAT[1] + 3.3], [BOAT[0] - .1, .42, BOAT[1]]], [[DR[0] - 2.6, DR[1] + 1.2, DR[2] + 5], [DR[0], DR[1] - .15, DR[2]]], [[ARM[0] + 2.1, top + 1.45, ARM[1] + 4.1], [ARM[0] + .1, top + .62, ARM[1]]], [[RAY[0] + 1.2, 1.75, RAY[1] + 2.9], [RAY[0], -.05, RAY[1]]], [[RUN[0] + 1.1, sand + 1.15, RUN[1] + 4.6], [RUN[0], sand + .75, RUN[1]]], [[23.2 + SHIP[0], 2.5, -3.1 + SHIP[2]], [18.2 + SHIP[0], 2.3, -8.6 + SHIP[2]]]];
const back = [1.05, 1.3, 1.36, 1.15, 1.25, 1.2, 1.3]; // on a phone the camera steps back by this much
async function start() {
  const small = innerWidth < 700, r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(small ? 1.5 : 1.6, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .98; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; view.append(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 700); scene.fog = new THREE.Fog('#a9cfe3', 45, 330);
  const key = lights(scene, 10), sun = new THREE.Vector3(...SUN).normalize(); key.color.set('#fff0d6'); key.intensity = 3.3; scene.children.forEach(o => { if (o.isHemisphereLight) { o.color.set('#cfe2ee'); o.groundColor.set('#b89a70'); o.intensity = 1.2; } else if (o.isDirectionalLight && o !== key) { o.color.set('#a9cfe6'); o.position.set(9, 5, 6); o.intensity = .7; } });
  const [place, boat] = await Promise.all([bay(small, scene.fog), vessel()]), water = place.water; scene.add(place, boat); const drones = [0, 1, 2, 3].map(i => { const q = quad(i ? C.sun : C.mint, { frame: 'crazyflie' }); scene.add(q); return q; });
  // The UR5e on a picnic table, moving a block back and forth
  const wood = new THREE.MeshStandardMaterial({ color: '#b08c66', roughness: .8, map: tex('brushed', 1), bumpMap: tex('brushed', 1), bumpScale: 1.2 }), table = new THREE.Group(); for (let i = 0; i < 6; i++) table.add(part(new THREE.BoxGeometry(3.4, .07, .37), wood, [0, .915, -.98 + i * .392])); for (const z of [-1.75, 1.75]) table.add(part(new THREE.BoxGeometry(3.4, .07, .42), wood, [0, .5, z])); for (const x of [-1.2, 1.2]) table.add(part(new THREE.BoxGeometry(.12, .1, 3.9), wood, [x, .42, 0]), ...[-1, 1].map(s => part(new THREE.BoxGeometry(.12, 1.06, .12), wood, [x, .37, s * .73], [s * .42, 0, 0]))); table.position.set(ARM[0], top - .95, ARM[1]); scene.add(table);
  const A = ur5e(), AS = 1.75; A.scale.setScalar(AS); A.rotation.x = -Math.PI / 2; A.position.set(ARM[0] - .25, top + .035, ARM[1] - .25); scene.add(A, part(new THREE.CylinderGeometry(.2, .2, .035, 40), new THREE.MeshStandardMaterial({ color: '#4d5358', metalness: .6, roughness: .45 }), [ARM[0] - .25, top + .018, ARM[1] - .25])); const blk = part(new THREE.BoxGeometry(.055, .055, .055), new THREE.MeshStandardMaterial({ color: C.coral, roughness: .5 })); A.add(blk);
  const spot = [[.5, -.12, 0], [.2, -.47, -1.1]], OPEN = driver(.08), SHUT = driver(.055), pick = t => { // one trip takes 7 s, then it goes back the other way
    const n = Math.floor(t / 7), u = t - n * 7, a = spot[n % 2], b = spot[(n + 1) % 2], q = (i, j) => smooth(clamp((u - i) / (j - i), 0, 1)), go = q(2.4, 4.2), z = .035 + .2 * (1 - q(.3, 1.3) + q(1.8, 2.8) - q(3.9, 4.9) + q(5.4, 6.4)), held = u > 1.7 && u < 5.1, at = a.map((v, i) => lerp(v, b[i], go)); // a trip ends above the block it has just put down
    A.pose(ik(at[0], at[1], z, at[2]).q); A.grip(lerp(OPEN, SHUT, q(1.3, 1.7) - q(5, 5.4))); const at2 = held ? at : u < 3 ? a : b; blk.position.set(at2[0], at2[1], (held ? z - .035 : 0) + .012); blk.rotation.z = at2[2];
  };
  const R = manta(); R.scale.setScalar(.8); R.position.set(RAY[0], -.12, RAY[1]); scene.add(R);
  // The one-legged robot runs in a ring and leaves footprints
  const bot = hopper(), ring = new THREE.Group(); ring.add(bot.g); scene.add(ring); const V = 1.7, STEP = 2 * Math.PI * RUN[2] / 27, prints = new THREE.InstancedMesh(new THREE.CircleGeometry(.075, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c4a274', roughness: 1 }), 27), M4 = new THREE.Matrix4(); prints.receiveShadow = true; for (let i = 0; i < 27; i++) { const a = i * STEP / RUN[2], x = RUN[0] + RUN[2] * Math.cos(a), z = RUN[1] - RUN[2] * Math.sin(a); prints.setMatrixAt(i, M4.makeTranslation(x, ground(x, z) + .012, z)); } scene.add(prints);
  const run = t => { // stance for a third of each stride, then the foot swings to the next print
    const s = V * t, n = Math.floor(s / STEP), u = s / STEP - n, fw = .19, a = s / RUN[2], x = RUN[0] + RUN[2] * Math.cos(a), z = RUN[1] - RUN[2] * Math.sin(a), gy = ground(x, z); ring.position.set(x, gy, z); ring.rotation.y = a + Math.PI / 2;
    const st = 2 * fw, w = (u + fw) % 1, hop = w < st ? -.13 * Math.sin(Math.PI * w / st) : .2 * 4 * ((w - st) / (1 - st)) * (1 - (w - st) / (1 - st)), y = .9 + hop; let fx, fy = 0; if (w < st) fx = (fw - w) * STEP; else { const q = (w - st) / (1 - st), e = q * q * (3 - 2 * q); fx = (-fw + 2 * fw * e) * STEP; fy = (.34 * Math.sin(Math.PI * q) + hop * .55); }
    bot.pose(0, y, fx, fy, .05 * Math.sin(2 * Math.PI * w)); return [x - RUN[0], z - RUN[1]];
  };
  // Ship at anchor with the climbing robot on its side
  const hull = ship(small ? .5 : .75, true), HS = 2; hull.scale.setScalar(HS); hull.rotation.y = -Math.PI / 2; hull.position.set(24.5 + SHIP[0], -section.WATER * HS, -8.6 - 2 * section.W * HS + SHIP[2]); scene.add(hull);
  const K = climber(); K.scale.setScalar(1.35); K.rotation.set(Math.PI / 2, 0, 0); const kh = new THREE.Group(); kh.rotation.z = Math.PI / 2; kh.add(K); scene.add(kh);
  // Reflections on the hardware only; the water keeps its own sky colour.
  const env = studio(r, scene); scene.environment = null; const shine = (o, k = .5) => o.traverse(q => { if (q.isMesh) for (const m of [q.material].flat()) if (m.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = k; } }); [boat, ...drones, A, K, R, bot.g].forEach(o => shine(o)); shine(hull, .25); A.ready.then(() => shine(A, .8)); drones.forEach(d => d.ready.then(() => shine(d))); scene.add(key.target);
  const post = [[-1.55, .3, -.5], [-.45, -.38, .5], [.7, .62, -.7], [1.25, -.2, .1]]; // drone formation: x, height, z
  let p = prog(), w = 1, h = 1; let near = [0, 0]; const mouse = [0, 0], eye = new THREE.Vector3(), at = new THREE.Vector3();
  const size = () => { w = view.clientWidth; h = view.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 58 : 38; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(view); size();
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse[0] = e.clientX / innerWidth - .5; mouse[1] = e.clientY / innerHeight - .5; } });
  const frame = t => {
    const n = stops.length - 1, u = Math.min(n - 1e-6, p * n), i = Math.floor(u), f = smooth(u - i), a = stops[i], b = stops[i + 1]; eye.set(...a[0].map((v, j) => lerp(v, b[0][j], f))); at.set(...a[1].map((v, j) => lerp(v, b[1][j], f))); if (w / h < .7) eye.sub(at).multiplyScalar(lerp(back[i], back[i + 1], f)).add(at); eye.x += mouse[0] * .5; eye.y = Math.max(.5, eye.y - mouse[1] * .3);

    near = run(t); const g5 = clamp(1.6 - Math.abs(p * n - 5) * 2.2, 0, 1); eye.x += near[0] * g5; at.x += near[0] * g5; eye.z += near[1] * g5; at.z += near[1] * g5; eye.y = Math.max(eye.y, ground(eye.x, eye.z) + .6); // the camera keeps up with the runner
    cam.position.copy(eye); cam.lookAt(at); cam.setViewOffset(w, h, w / h > 1 ? -w * .17 : 0, w / h > 1 ? 0 : h * .14, w, h);
    place.update(t); const [bx, bz] = BOAT, y = water.height(bx, bz, t); boat.position.set(bx, y + .07, bz); boat.rotation.set((water.height(bx, bz + .5, t) - y) * -.9, .35, (water.height(bx + .8, bz, t) - y) * .9); boat.props.forEach(q => { q.rotation.x = t * 5; });
    drones.forEach((d, j) => { const [a, b, c] = post[j], q = t * .9 + j * 1.9; d.position.set(DR[0] + a + .14 * Math.sin(q * .6), DR[1] + b + .1 * Math.sin(q), DR[2] + c + .14 * Math.cos(q * .5)); d.rotation.set(.1 * Math.sin(q * .5), .5 + j * .4, -.09 * Math.cos(q * .6)); d.spin(.016); });
    pick(t);
    const f1 = -.35 - .75 * Math.sin(t * 2.6), f2 = -.35 - .75 * Math.sin(t * 2.6 - .7); R.fins.forEach(q => q.bend(f1, f2)); R.position.set(RAY[0] + .5 * Math.sin(t * .23), -.13 + .05 * Math.sin(t * 2.6), RAY[1] + .4 * Math.cos(t * .31)); R.rotation.y = 2.3 + .25 * Math.sin(t * .3);
    kh.position.set(18.6 + SHIP[0], 1.72 + .4 * Math.sin(t * .3), -8.56 + SHIP[2]); key.target.position.copy(at); key.position.copy(at).addScaledVector(sun, 24); K.wheels.forEach(q => { q.rotation.z = -Math.sin(t * .3) * .45 / K.radius; }); r.render(scene, cam);
  };
  let on = true, raf = 0, last = 0, sum = 0, count = -12; // the first frames compile shaders and do not count
  const pace = now => { const d = now - last; last = now; if (d > 200) return; if (count++ < 0) return; sum += d; if (count < 20) return; const ratio = r.getPixelRatio(); if (sum / count > 19.5 && ratio > 1) { r.setPixelRatio(Math.max(1, ratio - (sum / count > 30 ? .4 : .2))); size(); count = -10; } else count = 0; sum = 0; }; // draw fewer pixels when the computer cannot keep up
  const tick = now => { raf = 0; pace(now); const q = prog(); p = Math.abs(q - p) < 1e-4 ? q : lerp(p, q, .12); captions(p); frame(now / 1000); if (on) raf = requestAnimationFrame(tick); };
  if (still) { const go = () => { p = Math.round(prog() * (stops.length - 1)) / (stops.length - 1); captions(p); frame(2); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => requestAnimationFrame(go)); go(); Promise.all([A.ready, ...drones.map(d => d.ready)]).then(go); }
  else new IntersectionObserver(e => { on = e.at(-1).isIntersecting; if (on && !raf) raf = requestAnimationFrame(tick); }).observe(fl);
  fl.classList.add('live');
}
captions(0); addEventListener('scroll', () => { if (!fl.classList.contains('live')) captions(prog()); }, { passive: true });
start().catch(e => { console.warn('3D scene unavailable', e); fl.classList.add('flat'); beats.forEach(b => b.removeAttribute('style')); }); // without WebGL the stops become plain text
