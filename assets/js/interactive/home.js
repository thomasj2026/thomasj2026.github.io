// Home page: one harbor at dusk. Scrolling flies the camera from the vessel to the drones, the arm and the climbing robot.
import { THREE, C, lights, still, clamp, lerp } from './stage.js';
import { vessel, quad, arm, climber, sea, part, mat } from './models.js';
import { ship, section } from './models/ship.js';
import { studio } from './looks.js';
const old = { '#education': 1, '#educations': 1, '#news': 1, '#honors-and-awards': 1, '#skills': 1, '#work-experience': 1, '#about-me': 1, '#teaching': 1, '#travel': 1 }; // links to the previous one-page site
if (old[location.hash]) location.replace(document.body.dataset.base + '/about/' + location.hash);
const fl = document.querySelector('.flight'), view = fl.querySelector('.gl'), beats = [...fl.querySelectorAll('.beat')];
const smooth = t => t * t * (3 - 2 * t), prog = () => clamp(-fl.getBoundingClientRect().top / (fl.offsetHeight - innerHeight), 0, 1);
function captions(p) { if (fl.classList.contains('flat')) return; const n = beats.length - 1; beats.forEach((b, i) => { const o = clamp(1.55 - Math.abs(p * n - i) * 3.4, 0, 1); b.style.opacity = o; b.style.visibility = o < .02 ? 'hidden' : 'visible'; b.style.transform = `translateY(${(i - p * n) * 60}px)`; }); }
// Each stop: camera position, look-at point.
const stops = [[[7.5, 1.5, 7.2], [-1.6, 1.7, -1]], [[1.5, .95, 3.1], [-.1, .4, 0]], [[1.8, 4.05, 1.8], [-.4, 4.72, -3.4]], [[-5.6, 2.7, -.7], [-7.4, 1.95, -4.8]], [[23.2, 2.5, -3.1], [18.2, 2.3, -8.6]]];
const back = [1, 1.3, 1.36, 1.12, 1.3]; // on a phone the camera steps back by this much
async function start() {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(innerWidth < 700 ? 1.5 : 1.75, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; view.append(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .05, 300); scene.fog = new THREE.Fog('#c98a5c', 16, 95);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(140, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=clamp(d.y,-.05,1.);vec3 a=vec3(1.,.62,.24),b=vec3(.72,.34,.33),c=vec3(.09,.22,.36),e=vec3(.02,.07,.13);vec3 k=mix(a,b,smoothstep(-.02,.1,h));k=mix(k,c,smoothstep(.05,.3,h));k=mix(k,e,smoothstep(.25,.8,h));float s=max(dot(normalize(d),normalize(vec3(-.62,.05,-.78))),0.);k+=vec3(1.,.6,.25)*(pow(s,500.)*2.+pow(s,14.)*.35);gl_FragColor=vec4(k,1.);}' })));
  const key = lights(scene, 9); key.color.set('#ffc98a'); key.position.set(-9, 9, 4); key.intensity = 3.4; const rim = new THREE.DirectionalLight('#ff9a4a', 1.5); rim.position.set(-12, 2, -16); scene.add(rim);
  // Soft fill from the camera side, so the robots read against the bright sky without a second glare on the water.
  scene.children.forEach(o => { if (o.isDirectionalLight && o !== key && o !== rim) { o.color.set('#a9cfe6'); o.position.set(7, 5, 14); o.intensity = 1.9; } }); mat.black.color.set('#475863');
  const water = sea(150, innerWidth < 700 ? 110 : 170, '#0f4a60'); water.amp = 1.5; scene.add(water);
  // Island ridge silhouettes
  for (const [z, h, c, o] of [[-90, 13, '#7a4a4c', 0], [-72, 8, '#4a3946', 5]]) { const p = [new THREE.Vector2(-120, -2)]; for (let i = 0; i <= 60; i++) { const x = -120 + i * 4, q = i / 60; p.push(new THREE.Vector2(x, Math.max(-2, Math.min(1, q * 5 - 1.2) * h * (.25 + .75 * Math.exp(-(((q - .62 - o * .05) / .2) ** 2))) * (1 + .13 * Math.sin(i * 1.7 + o) + .09 * Math.sin(i * .6))))); } p.push(new THREE.Vector2(120, -2)); const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(p)), new THREE.MeshBasicMaterial({ color: c, fog: false })); m.position.set(0, 0, z); scene.add(m); }
  const boat = await vessel(); scene.add(boat); const drones = [0, 1, 2, 3].map(i => { const q = quad(i ? C.sun : C.mint, { frame: 'crazyflie' }); scene.add(q); return q; });
  const con = new THREE.MeshStandardMaterial({ color: '#8f9a9c', roughness: .95 });
  const pier = new THREE.Group(); pier.position.set(-7.6, 0, -4.8); pier.add(part(new THREE.BoxGeometry(6, .35, 5), con, [0, 1.1, 0])); for (const x of [-2.4, 2.4]) for (const z of [-2, 2]) pier.add(part(new THREE.CylinderGeometry(.2, .2, 2.6), con, [x, -.3, z])); scene.add(pier); const A = arm(); A.scale.setScalar(.72); A.position.set(-7.6, 1.275, -4.8); scene.add(A);
  const blk = part(new THREE.BoxGeometry(.2, .2, .2), new THREE.MeshStandardMaterial({ color: C.coral, roughness: .5 })); scene.add(blk);
  // Ship at anchor, bow toward the sunset, with the climbing robot on its side.
  const hull = ship(innerWidth < 700 ? .5 : .75, true), HS = 2; hull.scale.setScalar(HS); hull.rotation.y = -Math.PI / 2; hull.position.set(24.5, -section.WATER * HS, -8.6 - 2 * section.W * HS); scene.add(hull);
  const K = climber(); K.scale.setScalar(1.35); K.rotation.set(Math.PI / 2, 0, 0); const kh = new THREE.Group(); kh.rotation.z = Math.PI / 2; kh.add(K); scene.add(kh);
  // Reflections on the hardware only; the water keeps its own sky colour.
  const env = studio(r, scene); scene.environment = null; const shine = (o, k = .4) => o.traverse(q => { if (q.isMesh) for (const m of [q.material].flat()) if (m.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = k; } }); [boat, ...drones, A, K].forEach(o => shine(o)); shine(hull, .22); A.ready.then(() => shine(A)); scene.add(key.target);
  const post = [[-1.55, .3, -.5], [-.45, -.38, .5], [.7, .62, -.7], [1.25, -.2, .1]]; // drone formation: x, height, z
  let p = prog(), w = 1, h = 1; const mouse = [0, 0], eye = new THREE.Vector3(), at = new THREE.Vector3(), tip = new THREE.Vector3();
  const size = () => { w = view.clientWidth; h = view.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .9 ? 58 : 38; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(view); size();
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse[0] = e.clientX / innerWidth - .5; mouse[1] = e.clientY / innerHeight - .5; } });
  const frame = t => {
    const n = stops.length - 1, u = Math.min(n - 1e-6, p * n), i = Math.floor(u), f = smooth(u - i), a = stops[i], b = stops[i + 1]; eye.set(...a[0].map((v, j) => lerp(v, b[0][j], f))); at.set(...a[1].map((v, j) => lerp(v, b[1][j], f))); if (w / h < .7) eye.sub(at).multiplyScalar(lerp(back[i], back[i + 1], f)).add(at); eye.x += mouse[0] * .5; eye.y = Math.max(.5, eye.y - mouse[1] * .3);
    cam.position.copy(eye); cam.lookAt(at); cam.setViewOffset(w, h, w / h > 1 ? -w * .17 : 0, w / h > 1 ? 0 : h * .14, w, h);
    water.update(t); const y = water.height(0, 0, t); boat.position.y = y + .07; boat.rotation.set((water.height(0, .5, t) - y) * -.9, .35, (water.height(.8, 0, t) - y) * .9); boat.props.forEach(q => { q.rotation.x = t * 5; });
    drones.forEach((d, j) => { const [a, b, c] = post[j], q = t * .9 + j * 1.9; d.position.set(-.4 + a + .14 * Math.sin(q * .6), 4.55 + b + .1 * Math.sin(q), -3.4 + c + .14 * Math.cos(q * .5)); d.rotation.set(.1 * Math.sin(q * .5), .5 + j * .4, -.09 * Math.cos(q * .6)); d.spin(.016); });
    const s = .5 + .5 * Math.sin(t * .8), g = A.ik(1.25 + .3 * Math.cos(t * .6), lerp(-.9, .9, s), .55 + .25 * Math.sin(t * 1.6)); if (g) A.pose(...g); A.grip(.1); A.tip(tip); blk.position.copy(tip); blk.rotation.y = g ? g[0] : 0;
    kh.position.set(18.6, 1.72 + .4 * Math.sin(t * .3), -8.56); key.target.position.copy(at); key.position.set(at.x - 9, at.y + 9, at.z + 5); K.wheels.forEach(q => { q.rotation.z = -Math.sin(t * .3) * .45 / K.radius; }); r.render(scene, cam);
  };
  let on = true, raf = 0; const tick = now => { raf = 0; const q = prog(); p = Math.abs(q - p) < 1e-4 ? q : lerp(p, q, .12); captions(p); frame(now / 1000); if (on) raf = requestAnimationFrame(tick); };
  if (still) { const go = () => { p = Math.round(prog() * (stops.length - 1)) / (stops.length - 1); captions(p); frame(2); }; addEventListener('scroll', go, { passive: true }); addEventListener('resize', () => requestAnimationFrame(go)); go(); Promise.all([A.ready, ...drones.map(d => d.ready)]).then(go); }
  else new IntersectionObserver(e => { on = e.at(-1).isIntersecting; if (on && !raf) raf = requestAnimationFrame(tick); }).observe(fl);
  fl.classList.add('live');
}
captions(0); addEventListener('scroll', () => { if (!fl.classList.contains('live')) captions(prog()); }, { passive: true });
start().catch(e => { console.warn('3D scene unavailable', e); fl.classList.add('flat'); beats.forEach(b => b.removeAttribute('style')); }); // without WebGL the stops become plain text
