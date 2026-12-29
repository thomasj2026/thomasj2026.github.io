// Home page: Waimea Bay at the visitor's own time of day. Scrolling flies the camera from the road above the bay past each robot.
import { THREE, C, lights, still, clamp, lerp } from './stage.js';
import { vessel, quad, climber, part } from './models.js';
import { ur5e, ik, driver } from './models/ur5e.js';
import { bay, ground, shoreX } from './models/bay.js';
import { now, light } from './models/daylight.js';
import { pineapple, guava, lilikoi, mango, half, bowl } from './models/fruit.js';
import { dog, streaks } from './models/dog.js';
import { glide } from './demos/glide.js';
import { hopper } from './models/leg.js';
import { ship, section } from './models/ship.js';
import { studio, tex } from './looks.js';
const old = { '#education': 1, '#educations': 1, '#news': 1, '#honors-and-awards': 1, '#skills': 1, '#work-experience': 1, '#about-me': 1, '#teaching': 1, '#travel': 1 }; // links to the previous one-page site
if (old[location.hash]) location.replace(document.body.dataset.base + '/about/' + location.hash);
const fl = document.querySelector('.flight'), view = fl.querySelector('.gl'), beats = [...fl.querySelectorAll('.beat')];
const smooth = t => t * t * (3 - 2 * t), prog = () => clamp(-fl.getBoundingClientRect().top / (fl.offsetHeight - innerHeight), 0, 1);
function captions(p) { if (fl.classList.contains('flat')) return; const n = beats.length - 1; beats.forEach((b, i) => { const o = clamp(1.55 - Math.abs(p * n - i) * 3.4, 0, 1); b.style.opacity = o; b.style.visibility = o < .02 ? 'hidden' : 'visible'; b.style.transform = `translateY(${(i - p * n) * 60}px)`; }); }
// Each stop: camera position, look-at point. They follow the order of the captions in _pages/home.html.
const BOAT = [-.6, 8.6], DR = [1.2, 6.9, -7], ARM = [24.6, -14], PATH = [-14, -50], RUN = [37, -31, 4.6], SHIP = [-57, 0, -60];
const top = ground(...ARM) + .95, sand = ground(RUN[0], RUN[1]), wet = z => shoreX(z) + 1.7, D0 = [wet(PATH[0]), PATH[0]]; // the dog runs on the wet sand from the first z to the second
const stops = [[[-4.5, 9.4, 27], [3.6, 1.9, -14]], [[BOAT[0] + 1.6, 1.05, BOAT[1] + 3.3], [BOAT[0] - .1, .42, BOAT[1]]], [[DR[0] - 2.6, DR[1] + 1.2, DR[2] + 5], [DR[0], DR[1] - .15, DR[2]]], [[ARM[0] + 1.75, top + 1.5, ARM[1] + 3.5], [ARM[0] + .2, top + .5, ARM[1] + .1]], [[D0[0] + 1.5, ground(...D0) + .72, D0[1] + 1.55], [D0[0], ground(...D0) + .24, D0[1]]], [[RUN[0] + 1.1, sand + 1.15, RUN[1] + 4.6], [RUN[0], sand + .75, RUN[1]]], [[23.2 + SHIP[0], 2.5, -3.1 + SHIP[2]], [18.2 + SHIP[0], 2.3, -8.6 + SHIP[2]]]];
const back = [1.05, 1.3, 1.36, 1.2, 1.3, 1.2, 1.3]; // on a phone the camera steps back by this much
async function start() {
  const small = innerWidth < 700, r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(small ? 1.5 : 1.6, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .98; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; view.append(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 700); scene.fog = new THREE.Fog('#a9cfe3', 45, 330);
  const key = lights(scene, 10), sun = new THREE.Vector3(0, 1, 0), hemi = scene.children.find(o => o.isHemisphereLight), fill = scene.children.find(o => o.isDirectionalLight && o !== key), lamp = new THREE.PointLight('#ffcf94', 0, 14, 1.6); fill.position.set(9, 5, 6); scene.add(lamp); // the lamp follows the camera's subject after dark
  const [place, boat] = await Promise.all([bay(small, scene.fog), vessel()]), water = place.water; scene.add(place, boat); const drones = [0, 1, 2, 3].map(i => { const q = quad(i ? C.sun : C.mint, { frame: 'crazyflie' }); scene.add(q); return q; });
  // The UR5e on a picnic table, filling a koa bowl with fruit
  const wood = new THREE.MeshStandardMaterial({ color: '#b08c66', roughness: .8, map: tex('brushed', 1), bumpMap: tex('brushed', 1), bumpScale: 1.2 }), table = new THREE.Group(); for (let i = 0; i < 6; i++) table.add(part(new THREE.BoxGeometry(3.4, .07, .37), wood, [0, .915, -.98 + i * .392])); for (const z of [-1.75, 1.75]) table.add(part(new THREE.BoxGeometry(3.4, .07, .42), wood, [0, .5, z])); for (const x of [-1.2, 1.2]) table.add(part(new THREE.BoxGeometry(.12, .1, 3.9), wood, [x, .42, 0]), ...[-1, 1].map(s => part(new THREE.BoxGeometry(.12, 1.06, .12), wood, [x, .37, s * .73], [s * .42, 0, 0]))); table.position.set(ARM[0], top - .95, ARM[1]); scene.add(table);
  const A = ur5e(), AS = 1.75; A.scale.setScalar(AS); A.rotation.x = -Math.PI / 2; A.position.set(ARM[0] - .25, top + .035, ARM[1] - .25); scene.add(A, part(new THREE.CylinderGeometry(.2, .2, .035, 40), new THREE.MeshStandardMaterial({ color: '#4d5358', metalness: .6, roughness: .45 }), [ARM[0] - .25, top + .018, ARM[1] - .25]));
  // Fruit and bowl in the arm's own frame, metres. Each entry: fruit, place on the table, place in the bowl, height it settles at, gripper angle at each end.
  const BOWL = [.2, -.5], OPEN = driver(.0845), basket = bowl(), tray = new THREE.Group(), F = [[pineapple(), [.53, -.2], [-.058, .012], .014, 0, 1.2], [mango(), [.43, -.05], [.03, -.056], .015, 0, -.4], [guava(), [.6, -.05], [.052, .03], .015, .6, .6], [guava(), [.55, -.38], [-.02, -.05], .015, -.5, .9], [lilikoi(), [.42, -.27], [.008, -.004], .05, .3, .2]].map(([o, a, b, h, p, q]) => { tray.add(o); return { o, a: [...a, o.r, p], b: [BOWL[0] + b[0], BOWL[1] + b[1], o.r + h, q], grip: driver(o.w) }; });
  F[3].b = [BOWL[0] - .012, BOWL[1] - .058, F[3].b[2], .9]; F[1].b = [BOWL[0] + .06, BOWL[1] - .028, F[1].b[2], -.4]; F[2].b = [BOWL[0] + .022, BOWL[1] + .055, F[2].b[2], .6]; basket.position.set(...BOWL, 0); tray.add(basket); tray.position.z = -.02; A.add(tray); // the arm stands on a plate, the fruit on the table
  for (const [o, x, y, a] of [[pineapple(1.35), -.36, .25, 0], [half('guava'), .3, .2, 0], [half('lilikoi'), .37, .16, 0], [half('lilikoi'), .36, .24, 0], [lilikoi(), .24, .27, 1], [guava(), -.24, .3, 2]]) { o.position.set(x, y, o.r); o.rotation.z = a; tray.add(o); }
  const TRIP = 7.4, N = F.length, plan = [...F.map(f => ({ f, a: f.a, b: f.b })), ...[...F].reverse().map(f => ({ f, a: f.b, b: f.a }))], pick = t => { // fills the bowl, then lays the fruit out again
    const w = t % (TRIP * 2 * N), n = Math.floor(w / TRIP), u = w - n * TRIP, { f, a, b } = plan[n], nx = plan[(n + 1) % (2 * N)].a, q = (i, j) => smooth(clamp((u - i) / (j - i), 0, 1)), go = q(2.2, 4.1), on = q(6, 7.4), held = u > 1.55 && u < 5.05, HI = .27;
    const at = [0, 1, 3].map(i => lerp(lerp(a[i], b[i], go), nx[i], on)), z = lerp(lerp(a[2], b[2], go), nx[2], on), lift = (HI - z) * (1 - q(.2, 1.2) + q(1.7, 2.6) - q(3.8, 4.8) + q(5.3, 6.2)); A.pose(ik(at[0], at[1], z + lift - .02, at[2]).q); A.grip(lerp(OPEN, f.grip, q(1.2, 1.55) - q(4.95, 5.3)));
    plan.slice(0, N).forEach(({ f: g }, j) => { const done = j < (n < N ? n : 2 * N - 1 - n), s = done ? g.b : g.a; if (g !== f) { g.o.position.set(s[0], s[1], s[2]); g.o.rotation.z = done ? g.b[3] - g.a[3] : 0; } });
    const s = held ? [at[0], at[1], z + lift, at[2]] : u < 3 ? a : b; f.o.position.set(s[0], s[1], s[2]); f.o.rotation.z = s[3] - f.a[3];
  };
  // The robot dog runs along the wet sand, brakes and slides, then runs on. At each end it goes back the other way.
  const G2 = dog(), trot = glide(.22), walk = new THREE.Group(), marks = streaks(260, new THREE.MeshStandardMaterial({ color: '#8d6c49', roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 }), .034); walk.add(G2); scene.add(walk, marks); trot.x = 1; let beat = 0, way = 1; const LONG = PATH[0] - PATH[1], along = x => { const z = PATH[0] - clamp(x, 0, LONG); return [wet(z), z]; }, scuff = trot.feet.map(() => 0);
  const sprint = dt => {
    beat += dt; if (trot.x > LONG - 3) way = -1; if (trot.x < 1) way = 1; if (beat > 6.5) beat = 0; trot.cmd = beat < 3.6 ? way * (way > 0 ? 2.2 : 1) : 0; trot.step(dt); const [x, z] = along(trot.x), [x2, z2] = along(trot.x + .3), h = Math.atan2(-(z2 - z), x2 - x), c = Math.cos(h), n = Math.sin(h), y = ground(x, z); walk.position.set(x, y, z); walk.rotation.y = h;
    const spot2 = q => [x + q.x * c + q.z * n, z - q.x * n + q.z * c], up = trot.feet.map(q => ground(...spot2(q)) - y); G2.pose(trot.y + trot.bob, trot.pitch, trot.feet.map((q, i) => [q.x, q.y + up[i], q.z]), Math.atan2(up[1] + up[3] - up[0] - up[2], 2 * (trot.feet[1].z - trot.feet[0].z)) * -.8);
    trot.feet.forEach((q, i) => { if (q.state !== 'slide' || Math.abs(q.vg) < .12) { scuff[i] = 0; return; } scuff[i] += Math.abs(q.vg) * dt; if (scuff[i] > .05) { const [a, b] = spot2(q); marks.put(a, ground(a, b) + .008, b, h, scuff[i] + .02); scuff[i] = 0; } }); return [x - D0[0], z - D0[1], y - ground(...D0)];
  };
  // The two-legged robot hops in a ring, swinging its tail from side to side, and leaves pairs of footprints
  const bot = hopper(), ring = new THREE.Group(); ring.add(bot.g); scene.add(ring); const V = 1.7, STEP = 2 * Math.PI * RUN[2] / 27, prints = new THREE.InstancedMesh(new THREE.CircleGeometry(.075, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c4a274', roughness: 1 }), 54), M4 = new THREE.Matrix4(); prints.receiveShadow = true; for (let i = 0; i < 27; i++) { for (const o of [0, 1]) { const a = i * STEP / RUN[2], R = RUN[2] + (o ? .15 : -.15), x = RUN[0] + R * Math.cos(a), z = RUN[1] - R * Math.sin(a); prints.setMatrixAt(2 * i + o, M4.makeTranslation(x, ground(x, z) + .012, z)); } } scene.add(prints);
  const run = t => { // stance for a third of each stride, then the foot swings to the next print
    const s = V * t, n = Math.floor(s / STEP), u = s / STEP - n, fw = .19, a = s / RUN[2], x = RUN[0] + RUN[2] * Math.cos(a), z = RUN[1] - RUN[2] * Math.sin(a), gy = ground(x, z); ring.position.set(x, gy, z); ring.rotation.y = a + Math.PI / 2;
    const st = 2 * fw, w = (u + fw) % 1, hop = w < st ? -.13 * Math.sin(Math.PI * w / st) : .2 * 4 * ((w - st) / (1 - st)) * (1 - (w - st) / (1 - st)), y = .9 + hop; let fx, fy = 0; if (w < st) fx = (fw - w) * STEP; else { const q = (w - st) / (1 - st), e = q * q * (3 - 2 * q); fx = (-fw + 2 * fw * e) * STEP; fy = (.34 * Math.sin(Math.PI * q) + hop * .55); }
    const sw = Math.atan2(fx, y - fy); bot.pose(0, y, fx, fy, { pitch: .05 * Math.sin(2 * Math.PI * w), tilt: -.16, up: .3 + sw / 1.15, side: .45 * Math.sin(Math.PI * s / STEP) }); return [x - RUN[0], z - RUN[1]];
  };
  // Ship at anchor with the climbing robot on its side
  const hull = ship(small ? .5 : .75, true), HS = 2; hull.scale.setScalar(HS); hull.rotation.y = -Math.PI / 2; hull.position.set(24.5 + SHIP[0], -section.WATER * HS, -8.6 - 2 * section.W * HS + SHIP[2]); scene.add(hull);
  const K = climber(); K.scale.setScalar(1.35); K.rotation.set(Math.PI / 2, 0, 0); const kh = new THREE.Group(); kh.rotation.z = Math.PI / 2; kh.add(K); scene.add(kh);
  // Reflections on the hardware only; the water keeps its own sky colour.
  const env = studio(r, scene), glossy = new Map(); scene.environment = null; const shine = (o, k = .5) => o.traverse(q => { if (q.isMesh) for (const m of [q.material].flat()) if (m.isMeshStandardMaterial) { m.envMap = env; glossy.set(m, k); } });
  let L; const relight = () => { L = light(now()); place.light(L); sun.copy(L.keyAt); key.color.copy(L.key); key.intensity = L.keyI; hemi.color.copy(L.hemi); hemi.groundColor.copy(L.ground); hemi.intensity = L.hemiI; fill.color.copy(L.fill); fill.intensity = L.fillI; r.toneMappingExposure = L.expo; for (const [m, k] of glossy) m.envMapIntensity = k * lerp(1, .45, L.night); }; setInterval(relight, 20000); [boat, ...drones, A, K, G2, bot.g].forEach(o => shine(o)); shine(hull, .25); A.ready.then(() => { shine(A, .8); relight(); }); [G2, ...drones].forEach(d => d.ready.then(() => { shine(d); relight(); })); scene.add(key.target);
  const post = [[-1.55, .3, -.5], [-.45, -.38, .5], [.7, .62, -.7], [1.25, -.2, .1]]; // drone formation: x, height, z
  let p = prog(), w = 1, h = 1; let near = [0, 0], seen = -1, was = null; const mouse = [0, 0], eye = new THREE.Vector3(), at = new THREE.Vector3();
  const size = () => { w = view.clientWidth; h = view.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 58 : 38; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(view); size();
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse[0] = e.clientX / innerWidth - .5; mouse[1] = e.clientY / innerHeight - .5; } });
  pick(0); relight(); const UP = -1; // the caster end points down the hull
  const frame = t => {
    const n = stops.length - 1, u = Math.min(n - 1e-6, p * n), i = Math.floor(u), f = smooth(u - i), a = stops[i], b = stops[i + 1]; eye.set(...a[0].map((v, j) => lerp(v, b[0][j], f))); at.set(...a[1].map((v, j) => lerp(v, b[1][j], f))); if (w / h < .7) eye.sub(at).multiplyScalar(lerp(back[i], back[i + 1], f)).add(at); eye.x += mouse[0] * .5; eye.y = Math.max(.5, eye.y - mouse[1] * .3);

    const dt = was === null ? 0 : clamp(t - was, 0, .05); was = t; const spr = sprint(dt), g4 = clamp(1.6 - Math.abs(p * n - 4) * 2.2, 0, 1); for (const q of [eye, at]) { q.x += spr[0] * g4; q.y += spr[2] * g4; q.z += spr[1] * g4; }
    near = run(t); const g5 = clamp(1.6 - Math.abs(p * n - 5) * 2.2, 0, 1); eye.x += near[0] * g5; at.x += near[0] * g5; eye.z += near[1] * g5; at.z += near[1] * g5; eye.y = Math.max(eye.y, ground(eye.x, eye.z) + .6); // the camera keeps up with the runner
    cam.position.copy(eye); cam.lookAt(at); cam.setViewOffset(w, h, w / h > 1 ? -w * .17 : 0, w / h > 1 ? 0 : h * .14, w, h);
    place.update(t); const [bx, bz] = BOAT, y = water.height(bx, bz, t); boat.position.set(bx, y + .07, bz); boat.rotation.set((water.height(bx, bz + .5, t) - y) * -.9, .35, (water.height(bx + .8, bz, t) - y) * .9); boat.props.forEach(q => { q.rotation.x = t * 5; });
    drones.forEach((d, j) => { const [a, b, c] = post[j], q = t * .9 + j * 1.9; d.position.set(DR[0] + a + .14 * Math.sin(q * .6), DR[1] + b + .1 * Math.sin(q), DR[2] + c + .14 * Math.cos(q * .5)); d.rotation.set(.1 * Math.sin(q * .5), .5 + j * .4, -.09 * Math.cos(q * .6)); d.spin(.016); });
    if (Math.abs(p * n - 3) < .8) { if (seen < 0) seen = t; pick(t - seen); } else if (seen >= 0 || t === 0) { seen = -1; pick(0); } // starts with an empty bowl each time it comes into view
    kh.position.set(18.6 + SHIP[0], 1.72 + .4 * Math.sin(t * .3), -8.56 + SHIP[2]); K.drive(dt, UP * .12 * Math.cos(t * .3) / 1.35, 0); lamp.position.copy(eye).lerp(at, .45); lamp.position.y += .7; lamp.intensity = L.lamp * 5 * clamp(p * n * 2 - 1, 0, 1); key.target.position.copy(at); key.position.copy(at).addScaledVector(sun, 24); r.render(scene, cam);
  };
  let on = true, raf = 0, last = 0, sum = 0, count = -12; // the first frames compile shaders and do not count
  const pace = now => { const d = now - last; last = now; if (d > 200) return; if (count++ < 0) return; sum += d; if (count < 20) return; const ratio = r.getPixelRatio(); if (sum / count > 19.5 && ratio > 1) { r.setPixelRatio(Math.max(1, ratio - (sum / count > 30 ? .4 : .2))); size(); count = -10; } else count = 0; sum = 0; }; // draw fewer pixels when the computer cannot keep up
  const tick = now => { raf = 0; pace(now); const q = prog(); p = Math.abs(q - p) < 1e-4 ? q : lerp(p, q, .12); captions(p); frame(now / 1000); if (on) raf = requestAnimationFrame(tick); };
  if (still) { const go = () => { p = Math.round(prog() * (stops.length - 1)) / (stops.length - 1); captions(p); frame(2); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => requestAnimationFrame(go)); go(); Promise.all([A.ready, G2.ready, ...drones.map(d => d.ready)]).then(go); }
  else new IntersectionObserver(e => { on = e.at(-1).isIntersecting; if (on && !raf) raf = requestAnimationFrame(tick); }).observe(fl);
  fl.classList.add('live');
}
captions(0); addEventListener('scroll', () => { if (!fl.classList.contains('live')) captions(prog()); }, { passive: true });
start().catch(e => { console.warn('3D scene unavailable', e); fl.classList.add('flat'); beats.forEach(b => b.removeAttribute('style')); }); // without WebGL the stops become plain text
