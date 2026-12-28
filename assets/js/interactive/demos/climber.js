// Magnetic wheels on steel. Pull per wheel uses the exponential fit to the measured pull-off curve in the write-up
// (705 N at 0.9 mm, decay length 3.7 mm, read off the figure). Friction 0.5 and three equally loaded wheels are assumptions.
import { THREE, C, stage3d, loop, controls, clamp, lerp } from '../stage.js';
import { climber, part } from '../models.js';
const MU = .5, LB = 4.448, HALF = 1.6, FLOOR = -1.95, HX = .56;
export const pull = d => 705 * Math.exp(-(d - .9) / 3.7);
// Surface angle a: 0 floor, 90 deg wall, 180 deg ceiling. W cos a presses the robot on (or pulls it off), W sin a slides it.
export function hold(a, gap, W) {
  const F = 3 * pull(gap), press = W * Math.cos(a), slide = W * Math.sin(a), N = F + press;
  const grip = slide > 1 ? MU * Math.max(N, 0) / slide : Infinity, stick = press < -1 ? F / -press : Infinity;
  return { sf: N > 0 ? Math.min(grip, stick) : stick, mode: N <= 0 || stick < grip ? 'pull' : 'slide', need: Math.max(0, slide / MU - press, -press) / 3, N, slide };
}
export default async function (root) {
  const s = stage3d(root, { dist: 6.1, el: .2, az: 2.45, target: [-.3, -.12, 0], min: 3, max: 13, bg: '#0c2a3c' }), ui = controls(root); if (s.view.clientWidth < 560) { s.o.dist = 7; s.o.target.y = .3; } // room for the chart
  const G = new THREE.Group(), R = climber(), rad = Math.PI / 180; s.scene.add(G, R);
  s.scene.traverse(o => { if (o.castShadow && o.isLight) o.position.set(-6, 8, 5); }); // light the side the robot climbs
  const under = new THREE.DirectionalLight('#9fd0e0', .9); under.position.set(-4, -5, 4); s.scene.add(under);
  // Steel girder section: plate, stiffeners behind it and rivet rows.
  const paint = new THREE.MeshStandardMaterial({ color: '#7e929d', metalness: .35, roughness: .55 }), wide = 1.05; G.add(part(new THREE.BoxGeometry(2 * HALF, .08, 2 * wide), paint, [0, -.04, 0]));
  for (const z of [-wide + .06, 0, wide - .06]) G.add(part(new THREE.BoxGeometry(2 * HALF, .3, .06), paint, [0, -.23, z])); for (const z of [-wide + .06, wide - .06]) G.add(part(new THREE.BoxGeometry(2 * HALF, .06, .22), paint, [0, -.4, z]));
  const rivets = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 12, 8), paint, 34), m4 = new THREE.Matrix4(); for (let i = 0; i < 34; i++) rivets.setMatrixAt(i, m4.makeTranslation((i % 17 - 8) * .19, 0, i < 17 ? -.95 : .95)); rivets.castShadow = true; G.add(rivets);
  const film = new THREE.Mesh(new THREE.BoxGeometry(2 * HALF, 1, 1.5).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: C.foam, transparent: true, opacity: .22, roughness: .6 })); G.add(film);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#17465c', roughness: .95 })); floor.position.y = FLOOR; floor.receiveShadow = true; s.scene.add(floor);
  const grid = new THREE.PolarGridHelper(5, 12, 7, 64, '#2f718a', '#20596f'); grid.position.y = FLOOR + .004; s.scene.add(grid);
  const bell = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: C.coral, roughness: .5 }); bell.add(part(new THREE.SphereGeometry(.13, 24, 16), iron), part(new THREE.TorusGeometry(.075, .02, 10, 24), iron, [0, .14, 0])); bell.position.set(.33, .74, 0); R.add(bell);
  const mag = R.wheels.map(w => { const l = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(w.position.x, .33, w.position.z + Math.sign(w.position.z) * .13), .3, C.sun, .09, .07); R.add(l); return l; });

  // Small chart of the pull curve: the dot has to stay above the dashed line.
  const NS = 'http://www.w3.org/2000/svg', el = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; return e; }, svg = el('svg', { viewBox: '0 0 220 142', width: 220, height: 142, role: 'img', 'aria-label': 'Magnet pull per wheel against gap, with the pull needed to hold on' });
  svg.style.cssText = 'position:absolute;left:12px;top:12px;width:min(220px,56%);height:auto;pointer-events:none;background:rgba(6,24,42,.72);border-radius:8px;font:500 12.5px Archivo,sans-serif';
  const PX = g => 14 + (g - 1) / 13 * 192, PY = f => 112 - clamp(f, 0, 720) / 720 * 80; let d = ''; for (let g = 1; g <= 14.01; g += .5) d += `${d ? 'L' : 'M'}${PX(g).toFixed(1)} ${PY(pull(g)).toFixed(1)}`;
  const needL = el('line', { x1: 14, x2: 206, stroke: C.coral, 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }), needT = el('text', { x: 206, fill: '#ff917a', 'text-anchor': 'end' }), dot = el('circle', { r: 5.5, fill: C.sun, stroke: C.night, 'stroke-width': 1.5 });
  svg.append(el('text', { x: 14, y: 20, fill: C.foam }, 'Magnet pull per wheel'), el('path', { d: 'M14 112H206', stroke: 'rgba(217,236,239,.35)', fill: 'none' }), el('path', { d, stroke: C.foam, 'stroke-width': 2, fill: 'none' }), needL, needT, dot, el('text', { x: 14, y: 130, fill: C.grey }, '1 mm gap'), el('text', { x: 206, y: 130, fill: C.grey, 'text-anchor': 'end' }, '14 mm')); s.view.append(svg);

  let ang = 90, gap = 2, load = 0, x = -.8, dir = 1, state = 'on', shown = 90, turned = false; const vel = new THREE.Vector2(); let slip = 0, lift = .02;
  const W = () => (50 + load) * LB, now = () => hold(ang * rad, gap, W());
  const reset = () => { state = 'on'; x = clamp(x, -.8, .8); slip = 0; }, change = () => { if (state !== 'on' && now().sf >= 1) reset(); };
  ui.slider('Surface angle', { min: 0, max: 180, step: 5, value: ang, fmt: v => v + '°' + (v === 0 ? ' floor' : v === 90 ? ' wall' : v === 180 ? ' ceiling' : '') }, v => { ang = v; turned = true; if (state !== 'on') reset(); });
  const gs = ui.slider('Magnet to steel gap', { min: 1, max: 14, step: .1, value: gap, unit: ' mm' }, v => { gap = v; change(); }); const ls = ui.slider('Extra load', { min: 0, max: 60, value: load, unit: ' lb' }, v => { load = v; change(); });
  ui.buttons(['Put it back', () => { x = -.8; reset(); if (now().sf < 1) { gs.set(2); if (now().sf < 1) ls.set(0); } }, 1]);
  const rf = ui.read('Magnet pull, per wheel'), rs = ui.read('Weight'), rm = ui.read('Safety factor', 'sun'), rw = ui.read('What gives first');

  // Free fall happens in world axes, so "down" is the same on the wall and the ceiling.
  const low = [[-HX, 0], [HX, 0], [-HX, .87], [HX, .87]], corner = r => { let y = 9, cx = 0; for (const [a, b] of low) { const v = a * Math.sin(r) + b * Math.cos(r); if (v < y) { y = v; cx = a * Math.cos(r) - b * Math.sin(r); } } return [cx, y]; };
  const step = dt => {
    const h = now(), a = shown * rad;
    if (state === 'on' || state === 'slip') {
      shown += (ang - shown) * Math.min(1, dt * 6); const c = Math.cos(shown * rad), n = Math.sin(shown * rad);
      if (state === 'on') { x += dir * .22 * dt; if (Math.abs(x) > .95) dir = -Math.sign(x); R.wheels.forEach(w => { w.rotation.z -= dir * .22 * dt / R.radius; }); if (h.sf < 1 && Math.abs(ang - shown) < 1) { state = h.mode === 'pull' ? 'air' : 'slip'; vel.set(0, 0); slip = 0; } }
      else { slip += Math.max(.25, (h.slide - .8 * MU * Math.max(h.N, 0)) / W()) * 5 * dt; x -= slip * dt; }
      lift = lerp(lift, .012 + gap * .009, Math.min(1, dt * 10)); G.rotation.z = shown * rad; R.rotation.z = shown * rad; R.position.set(x * c - lift * n, x * n + lift * c, 0);
      if (state === 'slip' && (x < -HALF + .1 || R.position.y + corner(R.rotation.z)[1] < FLOOR)) { state = 'air'; vel.set(-slip * c, -slip * n); slip = 0; }
    } else {
      vel.y -= 5 * dt; R.position.x += vel.x * dt; R.position.y += vel.y * dt; let k = corner(R.rotation.z);
      if (R.position.y + k[1] <= FLOOR) { // on the ground: tip about the lowest corner until it lies flat
        vel.set(0, 0); const goal = shown < 80 ? 0 : Math.PI, e = goal - R.rotation.z; slip = Math.min(3, slip + 4 * dt); const turn = Math.sign(e) * Math.min(Math.abs(e), slip * dt); R.rotation.z += turn;
        const k2 = corner(R.rotation.z); R.position.x += Math.abs(turn) > 0 && Math.abs(k2[0] - k[0]) < .3 ? k[0] - k2[0] : 0; R.position.y = FLOOR - k2[1]; if (Math.abs(e) < 1e-3) state = 'down';
      }
    }
    // Follow the surface: look up at a ceiling, down on a floor.
    if (turned) { s.o.el += (lerp(.42, -.02, shown / 180) - s.o.el) * Math.min(1, dt * 4); if (Math.abs(ang - shown) < .5) turned = false; }
    film.scale.y = lift; bell.visible = load > 0; bell.scale.setScalar(.65 + load / 100);
    const p = pull(gap), bad = h.sf < 1; mag.forEach(m => { m.visible = state === 'on'; m.setLength(.1 + .32 * p / 700, .08, .07); });
    dot.setAttribute('cx', PX(gap)); dot.setAttribute('cy', PY(p)); dot.setAttribute('fill', bad ? C.coral : C.sun); const ny = PY(h.need); needL.setAttribute('y1', ny); needL.setAttribute('y2', ny); needT.setAttribute('y', h.need > 0 ? ny - 6 : 56); needT.setAttribute('fill', h.need > 0 ? '#ff917a' : C.mint); needT.textContent = h.need > 0 ? `needs ${h.need.toFixed(0)} N` : 'holds without magnets';
    rf(p.toFixed(0) + ' N'); rs(W().toFixed(0) + ' N'); rm(bad ? h.sf.toFixed(2) + '×, it fell' : h.sf > 20 ? 'over 20' : h.sf.toFixed(1) + '×', h.sf < 1.5); rw(h.sf === Infinity ? 'Nothing' : h.mode === 'pull' ? 'Magnets pull off' : 'Wheels slide');
  };
  step(.001); s.render(); loop(s.view, dt => { step(dt); s.render(); });
}
