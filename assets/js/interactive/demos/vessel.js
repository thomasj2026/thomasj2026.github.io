// Differential-thrust vessel. The model is the project's CAD. Mass, inertia, drag, thruster positions, the 80 N limit, the centre of mass 0.15 m below
// the hull axis and the two GPS antennas come from ripc_ws (ripc_dynamics_plugin.xacro, ripc_usv.urdf.xacro).
// The EKF here is a small 4-state version for the browser: x, y, yaw, forward speed.
import { THREE, C, stage3d, loop, controls, line, clamp, gauss } from '../stage.js';
import { vessel, sea } from '../models.js';
const m = 131, Ixx = 20, Iz = 42, lever = .1778, Fmax = 80, LOW = .15, RATE = 5, SUB = 1 / 60;
const BIAS = .012, CURRENT = [-.02, .025]; // gyro bias (rad/s) and a light current (m/s): the filter knows about neither
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const COURSE = [[8, 2.5], [10, -5], [2, -8.5], [-4, -2]]; // buoy loop, x and y in metres
const SIGMA = { rtk: { p: .02, th: .017 }, raw: { p: 1.2, th: .15 } };

export function makeSim() {
  const S = { gps: 'rtk', course: true, manual: false, keys: {}, T: [0, 0] };
  S.reset = () => {
    S.X = { x: 0, y: 0, th: 0, u: 0, v: 0, r: 0, phi: 0, p: 0 }; S.e = [0, 0, 0, 0]; S.T = [0, 0]; S.leg = 0; S.goal = COURSE[0]; S.course = true; S.manual = S.hold = false; S.tip = S.fixIn = 0;
    S.P = [.05, .05, .01, .05].map((d, i) => [0, 0, 0, 0].map((_, j) => i === j ? d : 0));
  }; S.reset();
  S.send = g => { S.goal = g; S.course = S.manual = S.hold = false; };
  S.run = () => { S.course = true; S.manual = S.hold = false; S.goal = COURSE[S.leg]; };
  // Steers with the estimate, not the truth, so a bad estimate sends the real hull to the wrong place.
  const command = () => {
    const { X, e, keys: k } = S; if (Math.abs(X.phi) > 1) return [0, 0];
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
    const { X } = S, c = command(), lag = 1 - Math.exp(-dt / .4); S.T = S.T.map((v, i) => v + (c[i] - v) * lag); const [L, R] = S.T;
    const du = (L + R - 80 * X.u - 120 * X.u * Math.abs(X.u)) / m + X.v * X.r, dv = -(120 * X.v + 120 * X.v * Math.abs(X.v)) / m - X.u * X.r, dr = ((R - L) * lever - 400 * X.r - 600 * X.r * Math.abs(X.r)) / Iz;
    X.u += dt * du; X.v += dt * dv; X.r += dt * dr;
    X.x += dt * (X.u * Math.cos(X.th) - X.v * Math.sin(X.th) + CURRENT[0]); X.y += dt * (X.u * Math.sin(X.th) + X.v * Math.cos(X.th) + CURRENT[1]); X.th = wrap(X.th + X.r * dt);
    // Self-righting: a low centre of mass keeps the righting moment positive all the way round.
    if (S.tip) { X.p = 1.1; if (X.phi > 2.9) S.tip = 0; } else X.p += dt * (-m * 9.81 * LOW * Math.sin(X.phi) - 150 * X.p - 300 * X.p * Math.abs(X.p)) / Ixx;
    X.phi += X.p * dt;
    // EKF predict: biased gyro for yaw, thrust and drag for speed.
    const e = S.e, w = X.r + BIAS + .02 * gauss(), cs = Math.cos(e[2]), sn = Math.sin(e[2]), v = e[3];
    e[0] += v * cs * dt; e[1] += v * sn * dt; e[2] = wrap(e[2] + w * dt); e[3] += dt * (L + R - 80 * v - 120 * v * Math.abs(v)) / m;
    const F = [[1, 0, -v * sn * dt, cs * dt], [0, 1, v * cs * dt, sn * dt], [0, 0, 1, 0], [0, 0, 0, 1 - dt * (80 + 240 * Math.abs(v)) / m]], mul = (A, B) => A.map(a => B[0].map((_, j) => a.reduce((q, z, k) => q + z * B[k][j], 0)));
    S.P = mul(mul(F, S.P), F[0].map((_, j) => F.map(q => q[j]))); [1e-2, 1e-2, 6e-3, 4e-3].forEach((q, i) => { S.P[i][i] += q * dt; });
    // GPS: position, and heading from the bow and stern antennas.
    S.fixIn -= dt; S.fix = null; const g = SIGMA[S.gps];
    if (S.fixIn <= 0 && g && Math.abs(X.phi) < 1) { S.fixIn = .5; const z = S.fix = [X.x + g.p * gauss(), X.y + g.p * gauss()]; update(0, z[0] - S.e[0], g.p); update(1, z[1] - S.e[1], g.p); update(2, wrap(X.th + g.th * gauss() - S.e[2]), g.th); }
  };
  S.error = () => Math.hypot(S.e[0] - S.X.x, S.e[1] - S.X.y); S.sigma = () => Math.sqrt(Math.max(S.P[0][0], S.P[1][1]));
  return S;
}

const FOAM = 'float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*p.y*7.);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float foam(vec2 p){p=mat2(.8,.6,-.6,.8)*p;return .5*n2(p*3.1)+.32*n2(p.yx*7.3+4.)+.18*n2(p*17.);}';
const foamMat = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, v: { value: 0 } }, vertexShader, fragmentShader: FOAM + fragmentShader });
function wakeTrail(N = 70) { // ribbon that widens and fades with age
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(N * 6), 3), dat = new THREE.BufferAttribute(new Float32Array(N * 4), 2), idx = [], q = [];
  for (let i = 0; i < N - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  g.setAttribute('position', pos); g.setAttribute('d', dat); g.setIndex(idx);
  const o = new THREE.Mesh(g, foamMat('attribute vec2 d;varying vec2 w,k;void main(){w=position.xz;k=d;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    'varying vec2 w,k;void main(){float e=abs(k.x),a=k.y;float n=foam(w),edge=smoothstep(1.,.45,e+.5*n)*(.55+.45*smoothstep(.1,.6,e));float f=smoothstep(.55-.4*a,.95-.3*a,n);gl_FragColor=vec4(.8,.92,.93,f*edge*min(1.,a*1.3));}'));
  o.frustumCulled = false; let last = 0;
  o.clear = () => { q.length = 0; g.setDrawRange(0, 0); };
  o.step = (t, x, z, dir, speed, height) => {
    if (t - last > .09) { last = t; q.unshift({ x, z, nx: Math.sin(dir), nz: Math.cos(dir), t, s: clamp(speed / .7, 0, 1) }); if (q.length > N) q.pop(); }
    const n = q.length; for (let i = 0; i < n; i++) { const c = q[i], age = t - c.t, w = .24 + .17 * age, a = c.s * Math.max(0, 1 - age / 6) * (i === n - 1 ? 0 : 1); for (const s of [0, 1]) { const k = s ? 1 : -1, px = c.x + c.nx * w * k, pz = c.z + c.nz * w * k; pos.setXYZ(2 * i + s, px, height(px, pz, t) + .035, pz); dat.setXY(2 * i + s, k, a); } }
    pos.needsUpdate = dat.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6);
  };
  return o;
}
function hullFoam() { // foam where the hull meets the water, stronger at the bow when moving
  return new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4).rotateX(-Math.PI / 2), foamMat('varying vec2 p,w;void main(){p=position.xz;vec4 q=modelMatrix*vec4(position,1.);w=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}',
    'uniform float t,v;varying vec2 p,w;void main(){float x=p.x-.1,taper=.37*clamp((.98-x)/.62,0.,1.);float d=max(abs(p.y)-min(taper,.37),abs(x-.1)-.84);float r=.07+.3*v*smoothstep(-.8,.8,x);float a=smoothstep(r,0.,d)*(.35+.65*v);float f=smoothstep(.62-.4*a,.9-.25*a,foam(w*1.3+vec2(t*.15,-t*.1)));gl_FragColor=vec4(.85,.95,.95,a*f);}'));
}
function buoy() { // red conical channel marker on a float
  const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: '#e2452c', roughness: .45 }), wh = new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: .5 }), dk = new THREE.MeshStandardMaterial({ color: '#23313a', roughness: .8 });
  const add = (geo, mt, y) => { const o = new THREE.Mesh(geo, mt); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(.33, .27, .2, 28), dk, .02); add(new THREE.CylinderGeometry(.21, .25, .34, 28), red, .29); add(new THREE.CylinderGeometry(.19, .21, .09, 28), wh, .505); add(new THREE.CylinderGeometry(.045, .19, .36, 28), red, .73);
  g.lamp = add(new THREE.SphereGeometry(.05, 14, 10), new THREE.MeshBasicMaterial({ color: C.sun }), .95); return g;
}
const sky = () => new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);float h=max(n.y,0.),s=max(dot(n,normalize(vec3(.72,.06,-.69))),0.);vec3 k=mix(vec3(.27,.4,.47),vec3(.07,.2,.3),smoothstep(0.,.22,h));k=mix(k,vec3(.02,.08,.14),smoothstep(.15,.7,h));k+=vec3(.75,.36,.12)*(pow(s,5.)*.5+pow(s,60.)*.5)*exp(-h*5.);gl_FragColor=vec4(k,1.);}' }));

export default async function (root) {
  const s = stage3d(root, { dist: 7.4, el: .27, az: 3.05, min: 4, max: 40, bg: '#0b3247' }), ui = controls(root), S = makeSim();
  s.scene.fog = new THREE.Fog(new THREE.Color().setRGB(.27, .4, .47, THREE.SRGBColorSpace), 16, 62);
  const sun = new THREE.DirectionalLight('#ffc27a', 2.6), dome = sky(); s.scene.add(sun, sun.target, dome);
  const water = sea(150, 220, '#0c5468', '#5f93a3'), SWELL = 1.6; water.amp = SWELL; s.scene.add(water);
  const boat = await vessel(), ghost = boat.clone(); s.scene.add(boat, ghost);
  const gm = new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: 0, depthWrite: false }); ghost.traverse(o => { if (o.isMesh) { o.material = gm; o.castShadow = o.receiveShadow = false; } });
  const wake = wakeTrail(), skirt = hullFoam(); skirt.rotation.order = 'YXZ'; s.scene.add(wake, skirt);
  const path = line(C.foam, 900, .55), epath = line(C.sun, 900); s.scene.add(path, epath);
  const flat = (a, b, c, o) => { const r = new THREE.Mesh(new THREE.RingGeometry(a, b, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false })); s.scene.add(r); return r; };
  const ring = flat(.98, 1, C.sun, .9), target = flat(.9, 1, C.coral, .8);
  const marks = COURSE.map(([x, y]) => { const b = buoy(); b.position.set(x, 0, -y); s.scene.add(b); return b; }), own = buoy(); own.visible = false; s.scene.add(own);
  const NF = 40, fix = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: C.mint }), NF), o3 = new THREE.Object3D(); fix.count = 0; fix.frustumCulled = false; s.scene.add(fix);
  let nf = 0, carry = 0, frame = 0;
  const reset = () => { S.reset(); path.clear(); epath.clear(); wake.clear(); fix.count = nf = 0; };
  // A tap (not a drag) on the water sets a waypoint.
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(); let tap = null;
  s.grab = ev => { tap = s.ray(ev).ray.intersectPlane(plane, hit) && [hit.x, -hit.z, ev.clientX, ev.clientY]; return false; };
  s.cv.addEventListener('pointerup', ev => { if (tap && Math.hypot(ev.clientX - tap[2], ev.clientY - tap[3]) < 6 && Math.hypot(tap[0] - S.X.x, tap[1] - S.X.y) < 30) S.send(tap.slice(0, 2)); tap = null; });
  root.tabIndex = 0; const map = { ArrowUp: 'f', w: 'f', ArrowDown: 'b', s: 'b', ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
  root.addEventListener('keydown', ev => { const k = map[ev.key]; if (k && ev.target.tagName !== 'INPUT' && !ev.metaKey && !ev.ctrlKey && !ev.altKey) { S.keys[k] = 1; S.manual = true; ev.preventDefault(); } });
  addEventListener('keyup', ev => { delete S.keys[map[ev.key]]; }); addEventListener('blur', () => { S.keys = {}; });
  ui.choice('GPS', [['rtk', 'RTK corrected'], ['raw', 'Standard'], ['off', 'Lost']], S.gps, v => { S.gps = v; });
  ui.slider('Sea state', { min: 0, max: 4, step: .1, value: 1, fmt: v => v < .5 ? 'calm' : v < 2 ? 'light chop' : 'rough' }, v => { water.amp = v * SWELL; });
  ui.buttons(['Capsize it', () => { if (Math.abs(S.X.phi) < .5) S.tip = 1; }, 1], ['Run the buoys', S.run], ['Reset', reset]);
  const rs = ui.read('Speed'), rt = ui.read('Thrust, port / starboard'), re = ui.read('Position error', 'sun'), ru = ui.read('EKF uncertainty, 1σ'), len = v => v < 1 ? (v * 100).toFixed(v < .1 ? 1 : 0) + ' cm' : v.toFixed(1) + ' m';
  loop(s.view, (dt, t) => {
    carry += dt * RATE; while (carry >= SUB) {
      S.step(SUB); carry -= SUB;
      if (S.fix) { o3.position.set(S.fix[0], .16, -S.fix[1]); o3.updateMatrix(); fix.setMatrixAt(nf++ % NF, o3.matrix); fix.count = Math.min(nf, NF); fix.instanceMatrix.needsUpdate = true; }
    }
    const { X, e } = S, z = -X.y, H = water.height, o = s.o.target, er = S.error(), sg = S.sigma(), k = Math.min(1, dt * 2);
    // Keep the hull in frame, and lean toward the estimate as the two separate.
    const lean = clamp(er / 12, 0, .4), cx = X.x + (e[0] - X.x) * lean, cz = z + (-e[1] - z) * lean; o.x += (cx - o.x) * k; o.z += (cz - o.z) * k; s.o.el = Math.max(.07, s.o.el);
    dome.position.set(o.x, 0, o.z); water.position.set(Math.round(o.x), 0, Math.round(o.z)); water.update(t); sun.target.position.copy(o); sun.position.set(o.x + 72, 16, o.z - 69);
    const h = H(X.x, z, t), c = Math.cos(X.th), n = Math.sin(X.th), pitch = (H(X.x + .7 * c, z - .7 * n, t) - H(X.x - .7 * c, z + .7 * n, t)) / 1.4, roll = (H(X.x + .38 * n, z + .38 * c, t) - H(X.x - .38 * n, z - .38 * c, t)) / .76;
    boat.position.set(X.x, h + .05, z); boat.rotation.set(X.phi - roll, X.th, pitch + X.u * .03, 'YXZ'); boat.props.forEach((p, i) => { p.rotation.x += S.T[i] * dt * .5; });
    skirt.position.set(X.x, h + .03, z); skirt.rotation.set(-roll, X.th, pitch); skirt.material.uniforms.t.value = t; skirt.material.uniforms.v.value = clamp(Math.abs(X.u) / .85, 0, 1);
    wake.step(t, X.x - .75 * c, z + .75 * n, X.th, Math.abs(X.u), H);
    gm.opacity = .5 * clamp((er - .15) / .6, 0, 1); ghost.visible = gm.opacity > .01; ghost.position.set(e[0], H(e[0], -e[1], t) + .05, -e[1]); ghost.rotation.y = e[2];
    ring.position.set(e[0], .17, -e[1]); ring.scale.setScalar(2 * sg); ring.visible = sg > .2;
    marks.forEach((b, i) => { b.position.y = H(b.position.x, b.position.z, t); b.rotation.set(.07 * Math.sin(t * 1.3 + i), 0, .07 * Math.cos(t * 1.1 + i * 2)); b.lamp.visible = S.course && !S.manual && S.leg === i ? t % 1 < .6 : false; });
    own.visible = !S.course && !S.manual; if (own.visible) { own.position.set(S.goal[0], H(S.goal[0], -S.goal[1], t), -S.goal[1]); own.lamp.visible = t % 1 < .6; }
    target.visible = !S.manual; target.position.set(S.goal[0], .15, -S.goal[1]); target.scale.setScalar(.62 + .08 * Math.sin(t * 3));
    if (frame++ % 2 === 0) { path.push(X.x, .15, z); epath.push(e[0], .17, -e[1]); }
    if (frame % 6 === 0) { rs(Math.abs(X.u).toFixed(2) + ' m/s'); rt(S.T.map(v => { const r = Math.round(v); return r === 0 ? '0' : r; }).join(' / ') + ' N'); re(len(er), er > 1); ru(len(sg), sg > 1); }
    s.render();
  });
}
