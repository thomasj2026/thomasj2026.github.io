// Differential-thrust vessel. The model is the project's CAD. Mass, inertia, drag, thruster positions, the 80 N limit and the two GPS antennas come from ripc_ws (ripc_dynamics_plugin.xacro, ripc_usv.urdf.xacro).
// Roll: I φ'' = -m g GZ(φ) - c1 φ' - c2 φ'|φ'|, with GZ = GM sin φ (a round hull with its mass low down), positive all the way to 180°.
// Mass and inertia are the simulation's. GM and the two damping terms are assumed: ripc_ws damps roll so hard (150 and 300) that it would not swing at all.
// The EKF here is a small 4-state version for the browser: x, y, yaw, forward speed.
import { THREE, C, stage3d, loop, controls, line, text, clamp, lerp, gauss } from '../stage.js';
import { vessel, sea } from '../models.js';
const m = 131, Ixx = 20, Iz = 42, lever = .1778, Fmax = 80, GM = .15, C1 = 11, C2 = 2.5, RATE = 5, SUB = 1 / 60;
const BIAS = .012, CURRENT = [-.02, .025]; // gyro bias (rad/s) and a light current (m/s): the filter knows about neither
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const COURSE = [[8, 2.5], [10, -5], [2, -8.5], [-4, -2]]; // buoy loop, x and y in metres
const SIGMA = { rtk: { p: .02, th: .017 }, raw: { p: 1.2, th: .15 } };

export function makeSim() {
  const S = { gps: 'rtk', course: true, manual: false, keys: {}, T: [0, 0] };
  S.reset = () => {
    S.X = { x: 0, y: 0, th: 0, u: 0, v: 0, r: 0, phi: 0, p: 0 }; S.e = [0, 0, 0, 0]; S.T = [0, 0]; S.leg = 0; S.goal = COURSE[0]; S.course = true; S.manual = S.hold = false; S.tip = null; S.rolling = false; S.rate = RATE; S.fixIn = 0;
    S.P = [.05, .05, .01, .05].map((d, i) => [0, 0, 0, 0].map((_, j) => i === j ? d : 0));
  }; S.reset();
  S.send = g => { S.goal = g; S.course = S.manual = S.hold = false; };
  // Roll the hull over to `deg` and let go. 180° is a balance point, so it is released a degree short.
  S.capsize = (deg, side = 1) => { const to = side * Math.min(deg, 179) * Math.PI / 180; if (deg < 1) return; S.tip = { from: S.X.phi, to, t: 0, T: .55 + Math.abs(to - S.X.phi) * .3 }; S.rolling = true; };
  S.run = () => { S.course = true; S.manual = S.hold = false; S.goal = COURSE[S.leg]; };
  // Steers with the estimate, not the truth, so a bad estimate sends the real hull to the wrong place.
  const command = () => {
    const { X, e, keys: k } = S;
    let f = 0, n = 0;
    if (S.manual) { f = ((k.f || 0) - (k.b || 0)) * 160; n = ((k.l || 0) - (k.r || 0)) * 28; } else {
      let dx = S.goal[0] - e[0], dy = S.goal[1] - e[1], d = Math.hypot(dx, dy);
      if (S.course && d < 1.9) { S.leg = (S.leg + 1) % COURSE.length; S.goal = COURSE[S.leg]; dx = S.goal[0] - e[0]; dy = S.goal[1] - e[1]; d = Math.hypot(dx, dy); }
      if (S.hold ? d > 2.4 : d < 1) S.hold = !S.hold; // thrusters rest until the vessel has drifted well away
      if (S.hold && !S.course) return [0, 0];
      const he = wrap(Math.atan2(dy, dx) - e[2]); f = 160 * clamp(d / 3, .35, 1) * Math.max(0, Math.cos(he)) ** 2; n = clamp(60 * he - 160 * X.r, -28, 28);
    }
    return [clamp(f / 2 - n / lever / 2, -Fmax, Fmax), clamp(f / 2 + n / lever / 2, -Fmax, Fmax)];
  };
  // Kalman update for one directly measured state i.
  const update = (i, y, sig) => { const { P } = S, s = P[i][i] + sig * sig, K = P.map(q => q[i] / s), row = P[i].slice(); S.e = S.e.map((v, k) => v + K[k] * y); S.e[2] = wrap(S.e[2]); S.P = P.map((q, a) => q.map((v, b) => v - K[a] * row[b])); };
  S.step = dt => {
    const { X } = S, c = command(), lag = 1 - Math.exp(-dt / .4), bite = clamp(.5 + 1.6 * Math.cos(X.phi), 0, 1); S.T = S.T.map((v, i) => v + (c[i] * bite - v) * lag); const [L, R] = S.T; // propellers lose their grip as they leave the water
    const du = (L + R - 80 * X.u - 120 * X.u * Math.abs(X.u)) / m + X.v * X.r, dv = -(120 * X.v + 120 * X.v * Math.abs(X.v)) / m - X.u * X.r, dr = ((R - L) * lever - 400 * X.r - 600 * X.r * Math.abs(X.r)) / Iz;
    X.u += dt * du; X.v += dt * dv; X.r += dt * dr;
    X.x += dt * (X.u * Math.cos(X.th) - X.v * Math.sin(X.th) + CURRENT[0]); X.y += dt * (X.u * Math.sin(X.th) + X.v * Math.cos(X.th) + CURRENT[1]); X.th = wrap(X.th + X.r * dt);
    if (S.tip) { // hand on the hull: ease to the angle, hold for a moment, release
      const q = S.tip; q.t += dt; const u = clamp(q.t / q.T, 0, 1), w = u * u * (3 - 2 * u); X.p = 0; X.phi = lerp(q.from, q.to, w); if (q.t > q.T + .3) S.tip = null;
    } else for (let i = 0; i < 4; i++) { X.p += dt / 4 * (-m * 9.81 * GM * Math.sin(X.phi) - C1 * X.p - C2 * X.p * Math.abs(X.p)) / Ixx; X.phi += X.p * dt / 4; }
    if (S.rolling && !S.tip && Math.hypot(X.phi, X.p / 3.1) < .03) S.rolling = false;
    S.rate += ((S.rolling ? 1 : RATE) - S.rate) * (1 - Math.exp(-dt * (S.rolling ? 12 : .5))); // the cruise is sped up, a roll plays in real time
    // EKF predict: biased gyro for yaw, thrust and drag for speed.
    const e = S.e, w = X.r + BIAS + .02 * gauss(), cs = Math.cos(e[2]), sn = Math.sin(e[2]), v = e[3];
    e[0] += v * cs * dt; e[1] += v * sn * dt; e[2] = wrap(e[2] + w * dt); e[3] += dt * (L + R - 80 * v - 120 * v * Math.abs(v)) / m;
    const F = [[1, 0, -v * sn * dt, cs * dt], [0, 1, v * cs * dt, sn * dt], [0, 0, 1, 0], [0, 0, 0, 1 - dt * (80 + 240 * Math.abs(v)) / m]], mul = (A, B) => A.map(a => B[0].map((_, j) => a.reduce((q, z, k) => q + z * B[k][j], 0)));
    S.P = mul(mul(F, S.P), F[0].map((_, j) => F.map(q => q[j]))); [1e-2, 1e-2, 6e-3, 4e-3].forEach((q, i) => { S.P[i][i] += q * dt; });
    // GPS: position, and heading from the bow and stern antennas.
    S.fixIn -= dt; S.fix = null; const g = SIGMA[S.gps];
    if (S.fixIn <= 0 && g && Math.abs(X.phi) < 1.7) // no fix while the antennas are under water
      { S.fixIn = .5; const z = S.fix = [X.x + g.p * gauss(), X.y + g.p * gauss()]; update(0, z[0] - S.e[0], g.p); update(1, z[1] - S.e[1], g.p); update(2, wrap(X.th + g.th * gauss() - S.e[2]), g.th); }
  };
  S.error = () => Math.hypot(S.e[0] - S.X.x, S.e[1] - S.X.y); S.sigma = () => Math.sqrt(Math.max(S.P[0][0], S.P[1][1]));
  return S;
}

// Foam lives in a small map wrapped around the world every 24 m: stamps are added each frame and fade out, and the water shader reads it.
function foamMap(r, water, L = 24, N = 420) {
  const o = { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false }, rt = new THREE.WebGLRenderTarget(512, 512, o), cam = new THREE.OrthographicCamera(0, L, L, 0, -1, 1), scene = new THREE.Scene();
  const fade = new THREE.Mesh(new THREE.PlaneGeometry(L, L).translate(L / 2, L / 2, 0), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, depthTest: false })); fade.renderOrder = 0;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.PlaneGeometry(2, 2).attributes.position); g.setIndex([0, 2, 1, 2, 3, 1]); const at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); g.setAttribute('at', at);
  const dots = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec4 at;varying vec3 k;void main(){k=vec3(position.xy,at.w);gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*at.z+at.xy,0.,1.);}', fragmentShader: 'varying vec3 k;void main(){float d=1.-min(1.,dot(k.xy,k.xy));gl_FragColor=vec4(k.z*d*d*(3.-2.*d));}' }));
  dots.frustumCulled = false; dots.renderOrder = 1; scene.add(fade, dots); water.u.uFoam.value = rt.texture; let n = 0; const wrap1 = v => ((v % L) + L) % L;
  return {
    add(x, z, rad, k) { x = wrap1(x); z = wrap1(z); for (const a of x < rad ? [0, L] : x > L - rad ? [0, -L] : [0]) for (const b of z < rad ? [0, L] : z > L - rad ? [0, -L] : [0]) if (n < N) at.setXYZW(n++, x + a, z + b, rad, k); },
    draw(dt, cx, cz) { water.u.uFoamAt.value.set(cx, cz, 1 / L, 1); fade.material.opacity = 1 - Math.exp(-dt / 1.3); g.instanceCount = n; at.needsUpdate = true; const auto = r.autoClear, tone = r.toneMapping; r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.render(scene, cam); r.setRenderTarget(null); r.autoClear = auto; r.toneMapping = tone; n = 0; },
    clear() { r.setRenderTarget(rt); r.clear(); r.setRenderTarget(null); },
  };
}
// The hull and buoys (layer 1) seen from under the surface, for the water to mirror.
function mirror(s, water) {
  const rt = new THREE.WebGLRenderTarget(640, 400, { type: THREE.HalfFloatType }), vc = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), pl = new THREE.Plane(), c4 = new THREE.Vector4(), q = new THREE.Vector4(), old = new THREE.Color(); vc.layers.set(1); water.u.uRefl.value = rt.texture;
  return () => {
    const { r, scene, cam, o } = s; vc.fov = cam.fov; vc.aspect = cam.aspect; vc.near = cam.near; vc.far = 60; vc.position.set(cam.position.x, -cam.position.y, cam.position.z); vc.lookAt(o.target.x, -o.target.y, o.target.z); vc.updateMatrixWorld(); vc.updateProjectionMatrix();
    water.u.uReflM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    pl.set(new THREE.Vector3(0, 1, 0), .03).applyMatrix4(vc.matrixWorldInverse); c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = vc.projectionMatrix.elements; q.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w; // clip everything under water
    const bg = scene.background, a = r.getClearAlpha(); r.getClearColor(old); scene.background = null; r.setClearColor(0, 0); r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.clear(); r.render(scene, vc); r.setRenderTarget(null); r.shadowMap.autoUpdate = true; r.setClearColor(old, a); scene.background = bg;
  };
}
function spray(N = 420) { // droplets and mist thrown up by the hull
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(N * 3), 3), S = new THREE.BufferAttribute(new Float32Array(N * 2), 2), V = new Float32Array(N * 3), L = new Float32Array(N), R = new Float32Array(N); g.setAttribute('position', P); g.setAttribute('s', S); let i = 0;
  const o = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 900 } }, vertexShader: 'attribute vec2 s;uniform float px;varying float a;void main(){a=s.y;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=max(1.,s.x*px/-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){vec2 q=gl_PointCoord-.5;float d=1.-smoothstep(.12,.5,length(q));gl_FragColor=vec4(.86,.94,.95,a*d);}' })); o.frustumCulled = false;
  o.add = (x, y, z, vx, vy, vz, r, life) => { P.setXYZ(i, x, y, z); V.set([vx, vy, vz], i * 3); L[i] = life; R[i] = r; i = (i + 1) % N; };
  o.step = (dt, height) => { for (let k = 0; k < N; k++) { if (L[k] <= 0) { S.setXY(k, 0, 0); continue; } L[k] -= dt; const mist = R[k] > .05, dr = Math.exp(-dt * (mist ? 2.5 : .5)); V[k * 3] *= dr; V[k * 3 + 2] *= dr; V[k * 3 + 1] = V[k * 3 + 1] * dr - (mist ? 2 : 9.81) * dt; const x = P.getX(k) + V[k * 3] * dt, y = P.getY(k) + V[k * 3 + 1] * dt, z = P.getZ(k) + V[k * 3 + 2] * dt; P.setXYZ(k, x, y, z); if (mist) R[k] += dt * .25; if (y < height(x, z) - .02) L[k] = 0; S.setXY(k, R[k], (mist ? .22 : .85) * Math.min(1, Math.max(0, L[k]) * 3)); } P.needsUpdate = S.needsUpdate = true; };
  return o;
}
function buoy() { // inflated conical course marker with a tether ring and a lamp
  const g = new THREE.Group(), red = new THREE.MeshPhysicalMaterial({ color: '#c8361f', roughness: .5, clearcoat: .35, clearcoatRoughness: .4 }), wh = new THREE.MeshPhysicalMaterial({ color: '#dcdad0', roughness: .5 }), dk = new THREE.MeshStandardMaterial({ color: '#1c2529', roughness: .7 });
  const add = (geo, mt, y) => { const o = new THREE.Mesh(geo, mt); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, turn = (p, n = 40) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n);
  add(turn([[0, -.12], [.26, -.12], [.33, -.06], [.345, .02], [.33, .09], [.27, .13], [.24, .14]]), dk, 0); add(turn([[.255, .13], [.27, .17], [.255, .26], [.222, .44], [.215, .452]]), red, 0); add(turn([[.216, .45], [.212, .47], [.196, .56], [.192, .565]]), wh, 0); add(turn([[.193, .563], [.186, .58], [.11, .84], [.07, .9], [.035, .915], [0, .917]]), red, 0);
  add(new THREE.TorusGeometry(.262, .012, 8, 40).rotateX(Math.PI / 2), dk, .17); add(new THREE.CylinderGeometry(.03, .036, .03, 18), dk, .925); g.lamp = add(new THREE.SphereGeometry(.036, 14, 10), new THREE.MeshBasicMaterial({ color: C.sun }), .955); g.lamp.castShadow = false; return g;
}
// Overcast evening like the photo from Sand Island: broken cloud, a low sun, a far shoreline with masts.
const SUN = new THREE.Vector3(-.72, .2, -.69).normalize();
const SKY = 'float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*p.y*7.);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}';
const sky = () => new THREE.Mesh(new THREE.SphereGeometry(180, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { S: { value: SUN } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: SKY + `uniform vec3 S;varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.),s=max(dot(n,S),0.);vec3 k=mix(vec3(.47,.56,.59),vec3(.16,.29,.38),smoothstep(0.,.45,h));k=mix(k,vec3(.07,.16,.24),smoothstep(.4,1.,h));vec3 w=vec3(1.,.72,.42);k+=w*pow(s,6.)*.28;
vec2 q=n.xz/(h+.16);float c=fb(q*.8+3.),e=fb(q*.8+3.+S.xz*.16),o=smoothstep(.40,.72,c)*smoothstep(.015,.14,h);vec3 cl=mix(vec3(.30,.38,.43),vec3(.80,.82,.80),clamp(.42+(c-e)*3.2+.25*pow(s,3.),0.,1.));k=mix(k,cl,o*.72);k+=w*pow(s,90.)*.5;
if(n.y<0.)k=mix(vec3(.30,.40,.42),vec3(.03,.13,.15),smoothstep(0.,-.25,n.y));gl_FragColor=vec4(k,1.);}` }));
function shore() { // distant ridge, buildings and marina masts on a ring around the view
  const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 256; const g = cv.getContext('2d'); let a = 5; const rnd = () => (a = a * 16807 % 2147483647) / 2147483647, W = 4096, wv = (x, n, p) => Math.sin(x / W * 2 * Math.PI * n + p);
  for (const [c, b, k] of [['#6d8088', 38, 1], ['#51666f', 14, .6]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= W; x += 6) g.lineTo(x, 252 - Math.max(0, b + k * (26 * wv(x, 3, 1) + 16 * wv(x, 7, 2.2) + 7 * wv(x, 17, .4) + 3 * wv(x, 41, 3)))); g.lineTo(W, 256); g.fill(); }
  g.fillStyle = '#3d5058'; for (let i = 0; i < 46; i++) { const x = rnd() * W, w = 8 + rnd() * 26, h = 6 + rnd() * 20; g.fillRect(x, 250 - h, w, h + 6); } g.fillRect(0, 249, W, 7);
  for (let i = 0; i < 90; i++) { const x = (rnd() < .5 ? 300 : 2500) + rnd() * 900, h = 24 + rnd() * 46; g.globalAlpha = .55; g.fillRect(x, 250 - h, 1.6, h); g.fillRect(x - 7, 246, 18, 5); g.globalAlpha = 1; }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.CylinderGeometry(170, 170, 21, 96, 1, true).translate(0, 9.8, 0), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })); return m;
}
// Outline of the hull at the waterline, for foam: straight sides, then the tapering bow.
const RIM = []; for (let i = 0; i <= 8; i++) for (const s of [1, -1]) RIM.push([-.6 + i * .145, s * .37]); for (let i = 1; i <= 4; i++) for (const s of [1, -1]) RIM.push([.56 + i * .085, s * (.37 - i * .082)]); for (let i = -2; i <= 2; i++) RIM.push([-.62, i * .16]);

export default async function (root) {
  const s = stage3d(root, { dist: 5.2, el: .17, az: .5, min: 2.4, max: 40, bg: '#6f8288' }), ui = controls(root), S = makeSim();
  s.scene.fog = new THREE.Fog(new THREE.Color().setRGB(.41, .5, .53, THREE.SRGBColorSpace), 24, 105);
  // The sky is painted once into a cube map. The dome shows it and the hull reflects it.
  const cube = new THREE.WebGLCubeRenderTarget(1024, { generateMipmaps: false }), e0 = new THREE.Scene(), pm = new THREE.PMREMGenerator(s.r); e0.add(sky()); new THREE.CubeCamera(1, 400, cube).update(s.r, e0); s.scene.environment = pm.fromScene(e0, .01).texture; s.scene.environmentIntensity = 1.15; pm.dispose();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { m: { value: cube.texture } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform samplerCube m;varying vec3 d;void main(){gl_FragColor=vec4(textureCube(m,d).rgb,1.);}' })), land = shore(); s.scene.add(dome, land);
  const [key, fill] = s.scene.children.filter(o => o.isDirectionalLight); key.color.set('#ffe6c4'); key.intensity = 2.7; Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 30 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .012; fill.color.set('#ffc98c'); fill.intensity = 1.6; fill.position.set(-7, 3.5, -6.6); s.scene.add(key.target);
  const water = sea(190, 230, '#1c5554', '#7f979d', { zenith: '#2c4a5a', sun: SUN.toArray(), sunColor: '#ffcf94', crest: '#5fa79c' }), SWELL = 1.6; water.amp = SWELL; s.scene.add(water);
  const boat = await vessel(), ghost = new THREE.Group(); s.scene.add(boat, ghost);
  const gm = new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: 0, depthWrite: false }); boat.children.forEach(o => { if (o.geometry && !o.isInstancedMesh) { const q = new THREE.Mesh(o.geometry, gm); q.position.copy(o.position); q.rotation.copy(o.rotation); ghost.add(q); } });
  const foam = foamMap(s.r, water), wet = spray(); s.scene.add(wet);
  const path = line(C.foam, 900, .4), epath = line(C.sun, 900, .85); s.scene.add(path, epath);
  const flat = (a, b, c, o) => { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false })); s.scene.add(r); return r; };
  const ring = flat(.98, 1, C.sun, .9), target = flat(.93, 1, C.coral, .7);
  const marks = COURSE.map(([x, y]) => { const b = buoy(); b.position.set(x, 0, -y); s.scene.add(b); return b; }), own = buoy(); own.visible = false; [own, ...marks].forEach(b => b.scale.setScalar(.85)); s.scene.add(own);
  [boat, own, ...marks].forEach(o => o.traverse(q => q.layers.enable(1))); s.scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); const reflect = mirror(s, water);
  const NF = 40, fix = new THREE.InstancedMesh(new THREE.SphereGeometry(.016, 10, 8), new THREE.MeshBasicMaterial({ color: C.mint }), NF), o3 = new THREE.Object3D(); fix.count = 0; fix.frustumCulled = false; s.scene.add(fix);
  if (s.cam.aspect < 1) s.o.dist = 6.2;
  let nf = 0, carry = 0, frame = 0, angle = 120, side = 1, sway = 1, soak = .2, heave = .05, hv = 0, close = 0, puff = 0; const trail = [], log = [];
  const reset = () => { S.reset(); path.clear(); epath.clear(); foam.clear(); trail.length = log.length = 0; fix.count = nf = 0; };
  // A tap (not a drag) on the water sets a waypoint.
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(); let tap = null;
  s.grab = ev => { tap = s.ray(ev).ray.intersectPlane(plane, hit) && [hit.x, -hit.z, ev.clientX, ev.clientY]; return false; };
  s.cv.addEventListener('pointerup', ev => { if (tap && Math.hypot(ev.clientX - tap[2], ev.clientY - tap[3]) < 6 && Math.hypot(tap[0] - S.X.x, tap[1] - S.X.y) < 30) S.send(tap.slice(0, 2)); tap = null; });
  root.tabIndex = 0; const map = { ArrowUp: 'f', w: 'f', ArrowDown: 'b', s: 'b', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
  root.addEventListener('keydown', ev => { const k = map[ev.key]; if (k && ev.target.tagName !== 'INPUT' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { S.keys[k] = 1; S.manual = true; ev.preventDefault(); } });
  addEventListener('keyup', ev => { delete S.keys[map[ev.key]]; }); addEventListener('blur', () => { S.keys = {}; });
  ui.slider('Capsize angle', { min: 0, max: 180, step: 5, value: angle, unit: '°' }, v => { angle = v; });
  ui.buttons(['Capsize it', () => { S.capsize(angle, side); side = -side; log.length = 0; }, 1], ['Run the buoys', S.run], ['Reset', reset]);
  const plot = rollPlot(root);
  ui.choice('GPS', [['rtk', 'RTK corrected'], ['raw', 'Standard'], ['off', 'Lost']], S.gps, v => { S.gps = v; });
  ui.slider('Sea state', { min: 0, max: 4, step: .1, value: 1, fmt: v => v < .5 ? 'calm' : v < 2 ? 'light chop' : 'rough' }, v => { water.amp = v * SWELL; });
  const rr = ui.read('Roll angle'), rs = ui.read('Speed'), rt = ui.read('Thrust, port / starboard'), re = ui.read('Position error', 'sun'), ru = ui.read('EKF uncertainty, 1σ'), len = v => v < 1 ? (v * 100).toFixed(v < .1 ? 1 : 0) + ' cm' : v.toFixed(1) + ' m';
  loop(s.view, (dt, t) => {
    carry += dt * S.rate; while (carry >= SUB) {
      S.step(SUB); carry -= SUB;
      if (S.fix) { o3.position.set(S.fix[0], .13, -S.fix[1]); o3.updateMatrix(); fix.setMatrixAt(nf++ % NF, o3.matrix); fix.count = Math.min(nf, NF); fix.instanceMatrix.needsUpdate = true; }
    }
    const { X, e } = S, z = -X.y, H = water.height, o = s.o.target, er = S.error(), sg = S.sigma(), k = Math.min(1, dt * 5), phi = X.phi + (S.tip ? 0 : X.p * carry), over = Math.abs(phi);
    // Keep the hull in frame, lean toward the estimate as the two separate, and step closer while it rolls.
    const lean = clamp(er / 12, 0, .4), cx = X.x + (e[0] - X.x) * lean, cz = z + (-e[1] - z) * lean; o.x += (cx - o.x) * k; o.z += (cz - o.z) * k; o.y += (.12 - o.y) * k; s.o.el = Math.max(.07, s.o.el); const was = close; close += ((S.rolling ? 1 : 0) - close) * Math.min(1, dt * 1.6); s.o.dist *= (1 - .3 * close) / (1 - .3 * was);
    dome.position.set(o.x, 0, o.z); land.position.copy(dome.position); water.position.copy(dome.position); water.update(t); key.target.position.set(X.x, 0, z); key.position.set(X.x + 4.5, 7, z + 6);
    const h = H(X.x, z, t), c = Math.cos(X.th), n = Math.sin(X.th), pitch = (H(X.x + .7 * c, z - .7 * n, t) - H(X.x - .7 * c, z + .7 * n, t)) / 1.4, roll = (H(X.x + .38 * n, z + .38 * c, t) - H(X.x - .38 * n, z - .38 * c, t)) / .76;
    sway += ((S.tip ? 0 : 1) - sway) * Math.min(1, dt * (S.tip ? 8 : .8)); const heel = phi - roll * sway;
    // Resting height for a constant displaced volume (worked out from the hull's cross-section), with a damped bob around it.
    const q = clamp((over - .8) / 1.35, 0, 1), rest = .05 + .055 * q * q * (3 - 2 * q) - .012 * Math.abs(X.p); hv += (60 * (rest - heave) - 5 * hv) * dt; heave += hv * dt; const drift = GM * Math.sin(phi); // turns about its centre of mass, below the hull axis
    boat.position.set(X.x + n * drift, h + heave, z + c * drift); boat.rotation.set(heel, X.th, pitch * Math.cos(phi) + X.u * .03, 'YXZ'); boat.props.forEach((p, i) => { p.rotation.x += S.T[i] * dt * .5; });
    const spin = Math.abs(X.p), fast = clamp(Math.abs(X.u) / .85, 0, 1), slap = clamp((spin - .5) / 2.5, 0, 1); soak = Math.max(soak - dt * .09, .2, over > .7 ? 1 : 0, fast * .35); boat.u.uWet.value = soak; boat.u.uLine.value = h;
    const W = (x, zz) => [X.x + x * c + zz * n, z - x * n + zz * c];
    // Foam: a lace around the hull, a spreading bow wave, prop wash, and churn while it rolls.
    if (frame % 2 === 0) RIM.forEach(([x, zz]) => { const w = W(x + .02 * gauss(), zz * (1 + .1 * slap)); foam.add(w[0], w[1], .12 + .1 * slap, .6 + .4 * fast * clamp(x + .5, 0, 1) + .5 * slap); });
    [.12, -.12].forEach((zz, i) => { const w = W(-.72, zz), f = clamp(Math.abs(S.T[i]) / 80, 0, 1); if (f > .06) foam.add(w[0], w[1], .17 + .06 * f, .35 + .55 * f); });
    puff -= dt; if (puff < 0) { puff = .05; const r = S.rate / RATE; if (fast > .15 && r > .3) { for (const g of [1, -1]) { const w = W(.62, g * .22); trail.push([w[0], w[1], n * g, c * g, t, 1 * fast]); } const w = W(-.75, .1 * gauss()); trail.push([w[0], w[1], .3 * gauss() * n, .3 * gauss() * c, t, .85 * fast]); } if (slap > .1) for (const g of [1, -1]) { const w = W(-.5 + Math.random() * 1.1, g * .45); trail.push([w[0], w[1], n * g * 1.5, c * g * 1.5, t, .9 * slap]); } while (trail.length > 190 || trail[0]?.[4] < t - 5) trail.shift(); }
    for (const [x, zz, vx, vz, t0, a] of trail) { const age = t - t0, d = .95 * (1 - Math.exp(-age * .7)); foam.add(x + vx * d, zz + vz * d, .13 + .07 * age, a * Math.exp(-age / 2.1)); }
    // Spray off the side going down, water running off the side coming up, a little at the bow under way.
    const throwUp = (slap * 520 + (fast > .5 ? 40 * fast * Math.min(2, water.amp) : 0)) * dt; for (let i = Math.floor(throwUp + Math.random()); i > 0; i--) { const roll1 = Math.random() < slap * 8, g = roll1 ? Math.sign(X.p) * (Math.random() < .75 ? 1 : -1) : Math.random() < .5 ? 1 : -1, w = roll1 ? W(-.6 + 1.2 * Math.random(), g * .42) : W(.8 + .1 * Math.random(), g * .1), f = roll1 ? .5 + spin * .35 * Math.random() : .7, mist = Math.random() < .3; wet.add(w[0], H(w[0], w[1], t) + .02, w[1], n * g * f + .25 * gauss() + X.u * c, (roll1 ? .5 + spin * .42 * Math.random() : .7 + .6 * Math.random()), c * g * f + .25 * gauss() - X.u * n, mist ? .12 + .1 * Math.random() : .01 + .02 * Math.random(), mist ? .5 : 1.2); }
    if (soak > .55 && Math.random() < soak * dt * 45) { const a = Math.random() * 2 - 1, w = W(-.55 + 1.1 * Math.random(), a * .38); wet.add(w[0], h + heave + .36 * Math.sqrt(1 - a * a * .9), w[1], 0, 0, 0, .007 + .006 * Math.random(), .5); }
    wet.step(dt, (x, zz) => H(x, zz, t)); wet.material.uniforms.px.value = s.cv.height * 1.4;
    gm.opacity = .5 * clamp((er - .15) / .6, 0, 1); ghost.visible = gm.opacity > .01; ghost.position.set(e[0], H(e[0], -e[1], t) + .05, -e[1]); ghost.rotation.y = e[2];
    ring.position.set(e[0], .17, -e[1]); ring.scale.setScalar(2 * sg); ring.visible = sg > .2;
    marks.forEach((b, i) => { b.position.y = H(b.position.x, b.position.z, t); b.rotation.set(.07 * Math.sin(t * 1.3 + i), 0, .07 * Math.cos(t * 1.1 + i * 2)); b.lamp.visible = S.course && !S.manual && S.leg === i ? t % 1 < .6 : false; if (Math.abs(b.position.x - o.x) < 12 && Math.abs(b.position.z - o.z) < 12) foam.add(b.position.x, b.position.z, .46, .5); });
    own.visible = !S.course && !S.manual; if (own.visible) { own.position.set(S.goal[0], H(S.goal[0], -S.goal[1], t), -S.goal[1]); own.lamp.visible = t % 1 < .6; }
    target.visible = !S.manual; target.position.set(S.goal[0], .13, -S.goal[1]); target.scale.setScalar(.62 + .06 * Math.sin(t * 3));
    if (frame % 2 === 0) { path.push(X.x, .12, z); epath.push(e[0], .13, -e[1]); }
    const deg = heel * 180 / Math.PI; if (!log.length || t - log.at(-1)[0] > .04) { log.push([t, deg]); while (log[0][0] < t - 15) log.shift(); } if (frame % 4 === 0) plot(log, t);
    if (frame++ % 6 === 0) { const a = Math.round(Math.abs(deg)); rr(a < 1 ? 'upright' : a + '° ' + (deg > 0 ? 'starboard' : 'port'), a > 60); rs(Math.abs(X.u).toFixed(2) + ' m/s'); rt(S.T.map(v => { const r = Math.round(v); return r === 0 ? '0' : r; }).join(' / ') + ' N'); re(len(er), er > 1); ru(len(sg), sg > 1); }
    foam.draw(dt, o.x, o.z); reflect(); s.render();
  });
}
function rollPlot(root) { // roll angle over the last 15 seconds
  const w = document.createElement('div'), l = document.createElement('span'), cv = document.createElement('canvas'), g = cv.getContext('2d'); w.className = 'ctl'; w.style.display = 'block'; l.className = 'lab'; l.textContent = 'Roll over the last 15 s'; cv.style.cssText = 'display:block;width:100%;height:84px;margin-top:6px'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Chart of roll angle against time'); w.append(l, cv); root.querySelector('.demo-controls').append(w);
  return (log, t) => {
    const W = cv.clientWidth, H = 84, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = H * d; } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    let m = 30; for (const q of log) m = Math.max(m, Math.abs(q[1])); m = m > 90 ? 180 : m > 45 ? 90 : m > 30 ? 45 : 30; const y = v => H / 2 - v / m * (H / 2 - 8);
    for (const v of [m, 0, -m]) { g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(44, y(v)); g.lineTo(W, y(v)); g.stroke(); text(g, v + '°', 36, y(v) + 4, { size: 12, color: '#b4c9d3', align: 'right' }); }
    g.strokeStyle = C.sun; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); log.forEach(([a, v], i) => g[i ? 'lineTo' : 'moveTo'](44 + (W - 48) * (1 - (t - a) / 15), y(v))); g.stroke();
  };
}
