// Pressure-driven fins bending with constant curvature. As in the prototype photos, positive pressure curls the fins down
// and vacuum lifts them a little. Speed scales with stroke x frequency; an illustration, not measured data.
import { THREE, stage3d, loop, controls, clamp } from '../stage.js';
import { manta } from '../models.js';
const DOWN = 1.75, UP = .75; // bend at full pressure and full vacuum, rad

// Light focused by ripples on the surface, drawn into a small texture each frame and projected down by the lamp.
function caustics(r) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, type: THREE.HalfFloatType }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: 0 }, o: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform float t;uniform vec2 o;varying vec2 u;float net(vec2 q,float s){vec2 p=mod(q*6.2832,6.2832)-250.,i=p;float c=1.;for(int n=0;n<5;n++){float a=s*(1.-3.5/float(n+1));i=p+vec2(cos(a-i.x)+sin(a+i.y),sin(a-i.y)+cos(a+i.x));c+=1./length(vec2(p.x/(sin(i.x+a)/.005),p.y/(cos(i.y+a)/.005)));}c/=5.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
void main(){vec2 p=(u+o)*1.9;float c=min(1.,net(p,t*.55+9.)),d=min(1.,net(p*1.31+.37,t*.45+33.));gl_FragColor=vec4(vec3(.2+1.5*c+.8*d*d)*mix(vec3(.93,1.,.98),vec3(1.),c),1.);}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); return { map: rt.texture, m, draw(t) { m.uniforms.t.value = t; r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(null); } };
}

export default async function (root) {
  const bg = '#0c434c', s = stage3d(root, { dist: 3.5, el: .6, az: 2.62, min: 2.2, max: 7, bg }), ui = controls(root), R = manta(), low = -1.9; s.scene.add(R); s.scene.fog = new THREE.FogExp2(bg, .115);
  let amp = .7, hz = .6, turn = 0, manual = null, ph = 0, X = 0, chase = 0; const k = [0, 0], lag = [0, 0];

  // Lamp over the tank, seen through moving water.
  const ca = caustics(s.r), [key, fill] = s.scene.children.filter(o => o.isDirectionalLight), hemi = s.scene.children.find(o => o.isHemisphereLight); s.scene.remove(key); fill.color.set('#6fb9bd'); fill.intensity = .7; hemi.color.set('#a9dcd8'); hemi.groundColor.set('#0d3a40'); hemi.intensity = .55; s.scene.environmentIntensity = .4;
  const lamp = new THREE.SpotLight('#fff4e2', 640, 0, .62, .5, 2); lamp.position.set(.9, 8, 1.1); lamp.map = ca.map; lamp.castShadow = true; lamp.shadow.mapSize.setScalar(2048); lamp.shadow.camera.near = 3; lamp.shadow.camera.far = 14; lamp.shadow.normalBias = .012; lamp.shadow.radius = 4; s.scene.add(lamp, lamp.target);

  // Tank floor from the photo: a dark plastic lattice with diamond openings under glass. It slides under the robot, which stays in the middle of the view.
  const REP = 13, L = 22, draw = (f, srgb) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(REP, REP); t.anisotropy = 8; return t; };
  const hole = (c, k) => { c.save(); c.translate(128, 128); c.rotate(Math.PI / 4); c.beginPath(); c.roundRect(-k, -k, 2 * k, 2 * k, 16); c.restore(); };
  const tex = draw(c => { c.fillStyle = '#3d5b5a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '190,220,210' : '8,30,32'},${Math.random() * .1})`; c.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 9, 2 + Math.random() * 6); } hole(c, 64); c.lineWidth = 9; c.strokeStyle = '#577b78'; c.stroke(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fill(); }, true), under = draw(c => { c.fillStyle = '#15302f'; c.fillRect(0, 0, 256, 256); hole(c, 58); c.fillStyle = '#0c1f20'; c.fill(); }, true);
  const plane = new THREE.PlaneGeometry(L, L).rotateX(-Math.PI / 2), grate = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, roughness: .6 })), bed = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({ map: under, roughness: .8 })); grate.position.y = low; bed.position.y = low - .16; grate.receiveShadow = bed.receiveShadow = grate.castShadow = true; s.scene.add(grate, bed);
  // Specks drifting in the water, larger and softer when they are near.
  const N = 420, B = 7, P = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) P[i] = (Math.random() - .5) * (i % 3 === 1 ? 4.2 : B);
  const G = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), dots = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 600 } }, vertexShader: 'uniform float px;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);float r=fract(sin(dot(position.yy,vec2(12.98,78.2)))*43758.5);gl_PointSize=(.006+.013*r*r)*px/-v.z;a=(.2+.45*r)*smoothstep(7.5,2.,-v.z)*smoothstep(.3,1.,-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.78,.95,.92,a*(1.-smoothstep(.15,.5,d)));}' })); dots.frustumCulled = false; s.scene.add(dots);
  // Soft shafts of light from the surface.
  const beam = draw(c => { const im = c.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, u = x / 255 * 2 - 1; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * Math.exp(-u * u * 5) * (1 - u * u) * Math.sin(Math.PI * Math.min(1, y / 230)) ** 1.5; } c.putImageData(im, 0, 0); }); beam.repeat.set(1, 1);
  const rays = [...Array(7)].map((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.5 + (i % 3) * .3, 6.5), new THREE.MeshBasicMaterial({ map: beam, color: '#a9e6dc', transparent: true, opacity: .05, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); m.userData = { a: i * 2.4, r: 1.5 + (i % 4) * .55 }; m.rotation.order = 'YXZ'; s.scene.add(m); return m; });

  ui.slider('Air pressure swing', { min: 0, max: 1, step: .02, value: amp, fmt: v => v < .02 ? 'off' : Math.round(v * 100) + '%' }, v => { amp = v; });
  ui.slider('Flaps per second', { min: .2, max: 1.5, step: .05, value: hz, unit: ' Hz' }, v => { hz = v; });
  ui.slider('Steer', { min: -1, max: 1, step: .05, value: 0, fmt: v => Math.abs(v) < .04 ? 'straight' : v < 0 ? 'left' : 'right' }, v => { turn = v; });
  ui.choice('Pressure', [['auto', 'Flap'], ['-1', 'ΔP < 0'], ['0', 'ΔP = 0'], ['1', 'ΔP > 0']], 'auto', v => { manual = v === 'auto' ? null : +v; });
  const rp = ui.read('Air pressure'), rs = ui.read('Relative swim speed', 'sun'), rh = ui.read('Heading');

  if (s.cam.aspect < 1) s.o.dist = 4.2;
  loop(s.view, (dt, t) => {
    ph += dt * hz * 2 * Math.PI; const p = manual ?? Math.sin(ph), flap = manual === null, soft = 1 - Math.exp(-dt * (flap ? 5 + hz * 9 : 4)), late = 1 - Math.exp(-dt * (4 + hz * 7));
    for (const i of [0, 1]) { // fin 0 is on the robot's right. To turn right, the left fin works harder.
      const gain = flap ? amp * clamp(1 + (i ? 1 : -1) * turn * .75, 0, 1.25) : 1, a = p * gain; k[i] += (-(a > 0 ? DOWN : UP) * a - k[i]) * soft; lag[i] += (k[i] - lag[i]) * late; R.fins[i].bend(k[i], lag[i]);
    }
    const speed = flap ? amp * hz / 1.5 : 0, yaw = turn * speed * .9 * dt; X += (speed * 2.2 - X) * Math.min(1, dt * 1.2);
    R.rotation.y -= yaw; const mean = (k[0] + k[1]) / 2; R.position.y += (-.09 * mean - R.position.y) * soft; R.rotation.x += ((k[0] - k[1]) * .07 + turn * speed * .25 - R.rotation.x) * soft; R.rotation.order = 'YXZ';
    const back = (-R.rotation.y - chase) * (1 - Math.exp(-dt * .7)); chase += back; s.o.az += back; // the camera swings round behind the robot
    const cx = Math.cos(R.rotation.y) * X * dt, cz = -Math.sin(R.rotation.y) * X * dt; for (const q of [tex, under]) { q.offset.x = (q.offset.x + cx * REP / L) % 1; q.offset.y = (q.offset.y - cz * REP / L) % 1; }
    for (let i = 0; i < N; i++) { P[i * 3] -= cx + .02 * dt * Math.sin(i); P[i * 3 + 2] -= cz + .02 * dt * Math.cos(i * 1.7); P[i * 3 + 1] += .015 * dt * Math.sin(i * 2.3 + t * .3); for (const j of [0, 2]) { const q = P[i * 3 + j]; if (Math.abs(q) > B / 2) P[i * 3 + j] = q - Math.sign(q) * B; } } G.attributes.position.needsUpdate = true; dots.material.uniforms.px.value = s.cv.height * 1.45;
    rays.forEach((m, i) => { const u = m.userData, a = u.a; m.position.set(Math.cos(a) * u.r, .9, Math.sin(a) * u.r); m.rotation.set(0, Math.PI / 2 - s.o.az, .16); m.material.opacity = .05 + .035 * Math.sin(t * .5 + i * 1.9); }); ca.draw(t);
    rp(flap && amp < .02 ? 'off' : p > .15 ? 'positive, fins curl down' : p < -.15 ? 'vacuum, fins lift' : 'neutral'); rs(Math.round(speed * 100) + '%'); const deg = ((Math.round(-R.rotation.y * 180 / Math.PI) % 360) + 540) % 360 - 180; rh(Math.abs(deg) < 1 ? 'straight ahead' : Math.abs(deg) + '° ' + (deg < 0 ? 'left' : 'right')); s.render();
  });
}
