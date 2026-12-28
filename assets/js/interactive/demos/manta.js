// Pressure-driven fins bending with constant curvature. As in the prototype photos, positive pressure curls the fins down
// and vacuum lifts them a little. Speed scales with stroke x frequency; an illustration, not measured data.
import { THREE, stage3d, loop, controls, clamp } from '../stage.js';
import { manta } from '../models.js';
const DOWN = 1.75, UP = .75; // bend at full pressure and full vacuum, rad

export default async function (root) {
  const bg = '#0b4458', s = stage3d(root, { dist: 3.9, el: .72, az: 2.62, min: 2.4, max: 9, bg, fog: 1.15 }), ui = controls(root), R = manta(); s.scene.add(R);
  let amp = .7, hz = .6, turn = 0, manual = null, ph = 0, X = 0, chase = 0; const k = [0, 0], lag = [0, 0];

  // Tank floor with the diamond lattice from the photo. It slides under the robot, which stays in the middle of the view.
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#0b4659'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#093c4d'; c.beginPath(); [[64, 14], [114, 64], [64, 114], [14, 64]].forEach(p => c.lineTo(...p)); c.fill();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(26, 26); tex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.3; floor.receiveShadow = true; s.scene.add(floor);
  const N = 320, P = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) P[i] = (Math.random() - .5) * (i % 3 === 1 ? 3.2 : 8);
  const G = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), dots = new THREE.Points(G, new THREE.PointsMaterial({ color: '#bfe8ea', size: .022, transparent: true, opacity: .6 })); dots.frustumCulled = false; s.scene.add(dots);

  ui.slider('Air pressure swing', { min: 0, max: 1, step: .02, value: amp, fmt: v => v < .02 ? 'off' : Math.round(v * 100) + '%' }, v => { amp = v; });
  ui.slider('Flaps per second', { min: .2, max: 1.5, step: .05, value: hz, unit: ' Hz' }, v => { hz = v; });
  ui.slider('Steer', { min: -1, max: 1, step: .05, value: 0, fmt: v => Math.abs(v) < .04 ? 'straight' : v < 0 ? 'left' : 'right' }, v => { turn = v; });
  ui.choice('Pressure', [['auto', 'Flap'], ['-1', 'ΔP < 0'], ['0', 'ΔP = 0'], ['1', 'ΔP > 0']], 'auto', v => { manual = v === 'auto' ? null : +v; });
  const rp = ui.read('Air pressure'), rs = ui.read('Relative swim speed', 'sun'), rh = ui.read('Heading');

  loop(s.view, dt => {
    ph += dt * hz * 2 * Math.PI; const p = manual ?? Math.sin(ph), flap = manual === null, soft = 1 - Math.exp(-dt * (flap ? 5 + hz * 9 : 4)), late = 1 - Math.exp(-dt * (4 + hz * 7));
    for (const i of [0, 1]) { // fin 0 is on the robot's right. To turn right, the left fin works harder.
      const gain = flap ? amp * clamp(1 + (i ? 1 : -1) * turn * .75, 0, 1.25) : 1, a = p * gain; k[i] += (-(a > 0 ? DOWN : UP) * a - k[i]) * soft; lag[i] += (k[i] - lag[i]) * late; R.fins[i].bend(k[i], lag[i]);
    }
    const speed = flap ? amp * hz / 1.5 : 0, yaw = turn * speed * .9 * dt; X += (speed * 2.2 - X) * Math.min(1, dt * 1.2);
    R.rotation.y -= yaw; const mean = (k[0] + k[1]) / 2; R.position.y += (-.09 * mean - R.position.y) * soft; R.rotation.x += ((k[0] - k[1]) * .07 + turn * speed * .25 - R.rotation.x) * soft; R.rotation.order = 'YXZ';
    const back = (-R.rotation.y - chase) * (1 - Math.exp(-dt * .7)); chase += back; s.o.az += back; // the camera swings round behind the robot
    const cx = Math.cos(R.rotation.y) * X * dt, cz = -Math.sin(R.rotation.y) * X * dt; tex.offset.x += cx * 26 / 24; tex.offset.y -= cz * 26 / 24;
    for (let i = 0; i < N; i++) { P[i * 3] -= cx; P[i * 3 + 2] -= cz; for (const j of [0, 2]) { const q = P[i * 3 + j]; if (Math.abs(q) > 4) P[i * 3 + j] = q - Math.sign(q) * 8; } } G.attributes.position.needsUpdate = true;
    rp(flap && amp < .02 ? 'off' : p > .15 ? 'positive, fins curl down' : p < -.15 ? 'vacuum, fins lift' : 'neutral'); rs(Math.round(speed * 100) + '%'); const deg = ((Math.round(-R.rotation.y * 180 / Math.PI) % 360) + 540) % 360 - 180; rh(Math.abs(deg) < 1 ? 'straight ahead' : Math.abs(deg) + '° ' + (deg < 0 ? 'left' : 'right')); s.render();
  });
}
