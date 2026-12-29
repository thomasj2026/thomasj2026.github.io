// The vessel opened up: cut it, peel its hull layers, spread it apart, or step through its parts. Text comes from the project page, poster and build photos.
import { THREE, C, stage3d, loop, controls, clamp, lerp, still } from '../stage.js';
import { cutaway } from '../models.js';
// id, name, text, hull layer to peel to (3 = no hull), boxes open, anchor on the cut face for hull layers
const PARTS = [
  ['paint', 'Painted hull', 'The outside of a hull shaped to roll itself upright. Two halves meet at the bolted flange.', 0, 1, [.2, .392]],
  ['glass', 'Fiberglass and epoxy', '10 oz fiberglass cloth set in marine-grade epoxy. FEA across several layups led to a factor of safety of 5 in 4-foot waves.', 1, 1, [-.02, .386]],
  ['foam', 'XPS foam core', 'A light, stiff foam core that shapes the hull and keeps it buoyant, with the fiberglass laid over it.', 2, 1, [-.3, .345]],
  ['seal', 'Seal and gasket', 'A bolted flange squeezes a gasket all the way around the hull to keep water out.', 0, 1],
  ['mast', 'Antenna mast', 'Carries the antenna for the radio link to shore.', 0, 1],
  ['sensors', 'Localization sensors', 'Each watertight case holds a custom PCB with a Teensy 4.1, a ZED-F9P GPS receiver and a BNO055 IMU. Their data is fused by the EKF.', 3, 1],
  ['computing', 'Computing box', 'An aluminum box for the computer, network, motor controllers and voltage converters.', 3, 0],
  ['battery', 'Battery box', 'The heaviest parts sit at the bottom of the hull, which is what rolls it back upright.', 3, 0],
  ['plate', 'Cooling plate', 'An aluminum plate set into the bottom of the hull. It passes heat from the electronics to the water, with no pump or fan.', 3, 1],
  ['motors', 'Motors and propellers', 'Two motors side by side at the stern. Running them at different speeds turns the vessel.', 3, 1],
  ['nuc', 'ASUS NUC', 'The onboard computer that runs the ROS 2 autonomy software.', 3, 1],
  ['teensy', 'Teensy 4.1', 'A microcontroller on a custom board that sends commands to the motor controllers.', 3, 1],
  ['escs', 'Motor controllers (ESCs)', 'One for each motor. They turn battery power into the three-phase power the motors need.', 3, 1],
  ['fan', 'Cooling fan', 'Blows air over the motor controllers through a 3D-printed duct.', 3, 1],
  ['breakers', 'ESC breakers', 'Cut power to a motor controller if it draws too much current.', 3, 1],
  ['bus', 'ESC bus bars', 'Split the main battery feed between the two motor controllers.', 3, 1],
  ['prism', 'Ubiquiti Prism radio', 'The long-range link between the vessel and the team on shore.', 3, 1],
  ['router', 'GL.iNet router', 'Joins the computer and radio into one network.', 3, 1],
  ['poe', 'PoE injector', 'Powers the radio through its network cable.', 3, 1],
  ['stabilizer', 'Stabilizing converter', 'Holds a steady voltage for the electronics as the batteries drain and the motors pull current.', 3, 1],
  ['bucks', 'Buck converters', 'Step the battery voltage down to 19, 12 and 5 V for the different devices.', 3, 1],
  ['batteries', 'Batteries', 'Lithium packs, strapped to a 3D-printed mounting board. The boxes can hold up to 14.', 3, 1],
  ['mainbus', 'Main bus bars', 'The point where all battery power joins before it is shared out.', 3, 1],
  ['fuse', '200 A T-fuse', 'Protects the whole power system from a short circuit.', 3, 1],
].map(([id, name, say, hull, open, at]) => ({ id, name, say, hull, open: !!open, at }));
const INNER = new Set(PARTS.slice(10).map(p => p.id));
const css = `.cx-l{position:absolute;inset:0;pointer-events:none;font:600 14px Archivo,sans-serif}.cx-l svg{position:absolute;inset:0;width:100%;height:100%}.cx-l button{position:absolute;top:0;pointer-events:auto;padding:4px 9px;border-radius:6px;background:rgba(6,24,42,.82);color:#eaf4f5;white-space:nowrap;font:inherit;border:0;cursor:pointer}.cx-l button:hover{background:#17405a}.cx-l button[aria-pressed=true]{background:${C.sun};color:#06182a}.cx-c{position:absolute;left:14px;bottom:14px;width:min(340px,calc(100% - 28px));padding:13px 16px 14px;border-radius:9px;background:rgba(6,24,42,.88);color:#dbe8ec;font:450 15.5px/1.42 Archivo,sans-serif;pointer-events:none}.cx-c b{display:block;margin-bottom:3px;font-size:18px;font-weight:680;color:#fff}`;

export default async function (root) {
  const s = stage3d(root, { dist: 2.4, el: .3, az: 1.22, target: [.06, .06, 0], min: .7, max: 7, bg: '#0c2a38' }), ui = controls(root), phone = s.view.clientWidth < 760; s.r.localClippingEnabled = true; if (phone) s.o.dist = 3;
  const K = await cutaway(); s.scene.add(K); const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.ShadowMaterial({ opacity: .4 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.scene.add(floor);
  s.scene.add(new THREE.HemisphereLight('#eef6f7', '#6b7f86', 1.1)); const front = new THREE.DirectionalLight('#fff', 1.1); front.position.set(1.5, 1.4, 5); s.scene.add(front);
  const st = document.createElement('style'); st.textContent = css; const lay = document.createElement('div'); lay.className = 'cx-l'; lay.innerHTML = '<svg aria-hidden="true"></svg>'; const card = document.createElement('div'); card.className = 'cx-c'; card.setAttribute('aria-live', 'polite'); s.view.append(st, lay, card); const svg = lay.firstChild;
  let hull = 0, open = true, cutT = 1, cut = still ? 1 : 0, sprT = 0, spr = 0, sel = null, dirty = true;
  // Labels: each has a point on its part and a place in the left or right column.
  const box = new THREE.Box3(), v = new THREE.Vector3(), labels = PARTS.map(p => {
    const b = document.createElement('button'), l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'), d = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); b.type = 'button'; b.textContent = p.name; b.addEventListener('click', () => pick(p.id)); l.setAttribute('fill', 'none'); d.setAttribute('r', 3.5); svg.append(l, d); lay.append(b); K.spread(0); box.setFromObject(K.parts[p.id][0]); const c = box.getCenter(new THREE.Vector3()); if (p.id === 'mast') c.set(-.64, .7, .104); if (p.id === 'motors') c.set(-.47, -.2, .12); if (p.id === 'seal') c.set(.8, .013, -.02); if (p.id === 'plate') c.set(.24, -.3, .17); if (p.id === 'computing') c.set(.36, .02, .257); if (p.id === 'battery') c.set(.2, -.2, .178); if (p.id === 'sensors') c.set(-.42, .04, .05); if (p.id === 'bus') c.y = -.06; return { p, b, l, d, c, y: null };
  });
  const seen = p => { if (INNER.has(p.id)) return open && hull === 3; if (p.id === 'paint') return hull < 1; if (p.id === 'glass') return hull < 2; if (p.id === 'foam') return hull < 3; if (p.id === 'seal') return hull < 3; if (hull < 3 && cut < .6 && ['computing', 'battery', 'sensors', 'plate'].includes(p.id)) return false; return true; };
  const place = () => {
    const W = s.view.clientWidth, H = s.view.clientHeight, two = [[], []], z = lerp(.42, 0, cut); s.cam.updateMatrixWorld();
    for (const q of labels) { const on = seen(q.p); if (on) { const up = K.parts[q.p.id][0].userData.up; v.copy(q.c); if (q.p.at) v.set(q.p.at[0], q.p.at[1], clamp(z, -.1, .12)); v.x += up[0] * spr; v.y += up[1] * spr; v.project(s.cam); q.px = (v.x + 1) / 2 * W; q.py = (1 - v.y) / 2 * H; } const show = on && q.py > 4 && q.py < H - 4 && !(phone && q.p.id !== sel); q.b.style.display = q.l.style.display = show && !phone ? '' : 'none'; q.d.style.display = show ? '' : 'none'; if (show) { q.d.setAttribute('cx', q.px); q.d.setAttribute('cy', q.py); const hot = q.p.id === sel; q.d.setAttribute('fill', hot ? C.sun : '#eaf4f5'); q.b.setAttribute('aria-pressed', hot); q.l.setAttribute('stroke', hot ? C.sun : 'rgba(234,244,245,.55)'); q.l.setAttribute('stroke-width', hot ? 2 : 1.2); if (!phone) two[q.px < W * .47 ? 0 : 1].push(q); } }
    if (phone) return; const GAP = 33, foot = card.offsetHeight + 24;
    two.forEach((L, side) => { L.sort((a, b) => a.py - b.py); const top = 14, end = H - (side ? 40 : foot + 32), g = Math.min(GAP, (end - top) / Math.max(1, L.length - 1)); L.forEach((q, i) => { q.ty = clamp(q.py - 14, top + i * g, end - (L.length - 1 - i) * g); if (i) q.ty = Math.max(q.ty, L[i - 1].ty + g); }); for (let i = L.length - 2; i >= 0; i--) L[i].ty = Math.min(L[i].ty, L[i + 1].ty - g);
      for (const q of L) { const w = q.w ||= q.b.offsetWidth, x = side ? W - w - 34 : 14, e = side ? x : x + w; q.b.style.transform = `translate(${x.toFixed(1)}px,${q.ty.toFixed(1)}px)`; q.l.setAttribute('points', `${e},${q.ty + 14} ${side ? e - 14 : e + 14},${q.ty + 14} ${q.px},${q.py}`); } });
  };
  const HULL = ['0', '1', '2', '3'], hc = ui.choice('Peel the hull to', [['0', 'Paint'], ['1', 'Fiberglass'], ['2', 'Foam core'], ['3', 'No hull']], '0', q => { hull = +q; apply(); }), bc = ui.choice('Boxes', [['1', 'Open'], ['0', 'Closed']], '1', q => { open = q === '1'; apply(); });
  const cc = ui.slider('Cut through the hull', { min: 0, max: 100, step: 1, value: 100, unit: '%' }, q => { cutT = q / 100; }), sc = ui.slider('Spread the layers apart', { min: 0, max: 100, step: 1, value: 0, unit: '%' }, q => { sprT = q / 100; });
  const apply = () => { K.show(hull, open); if (sel && !seen(PARTS.find(p => p.id === sel))) tell(null); dirty = true; };
  const tell = id => { sel = id; const p = PARTS.find(q => q.id === id); card.innerHTML = ''; const b = document.createElement('b'); b.textContent = p ? p.name : 'Look inside'; card.append(b, p ? p.say : phone ? 'Tap a part, or press Next part to step through all of them.' : 'Click a part or its label, or press Next part to step through all of them.'); K.light(id || ''); dirty = true; };
  const pick = id => tell(id === sel ? null : id);
  // Next and Previous open the vessel up as far as each part needs.
  const go = d => { const i = PARTS.findIndex(p => p.id === sel), p = PARTS[(i + d + PARTS.length + (i < 0 && d < 0 ? 1 : 0)) % PARTS.length]; turn(p.hull, p.open); if (p.hull < 3) cc.set(100); tell(p.id); }, turn = (h, o) => { hull = h; open = o; hc.set(HULL[h]); bc.set(o ? '1' : '0'); apply(); };
  ui.buttons(['Next part', () => go(1), 1], ['Previous', () => go(-1)], ['Start over', () => { turn(0, true); cc.set(100); sc.set(0); tell(null); Object.assign(s.o, { az: 1.22, el: .3, dist: phone ? 3 : 2.4 }); }]);
  // Click a part to pick it. A drag still turns the view.
  let at = null; s.cv.addEventListener('pointerdown', e => { at = [e.clientX, e.clientY]; }); s.cv.addEventListener('pointerup', e => { if (!at || Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 6) return; const z = lerp(.42, 0, cut); for (const h of s.ray(e).intersectObject(K, true)) { if (h.object.userData.cap || h.object.material.transparent) continue; let o = h.object, on = true; while (o && o !== K) { on &&= o.visible; if (o.userData.id) break; o = o.parent; } const id = o?.userData.id; if (!on || !id || ['paint', 'glass', 'foam', 'seal'].includes(id) && h.point.z > z) continue; if (PARTS.some(p => p.id === id)) pick(id); return; } });
  const main = s.render; s.render = () => { const o = s.o, d = o.dist, y = o.target.y; o.dist = d * (1 + .72 * spr) * (hull === 3 ? (phone ? .88 : .82) : 1); o.target.y = y + (hull === 3 ? -.12 : .04 * spr); main(); o.dist = d; o.target.y = y; place(); };
  const ease = (a, b, dt) => Math.abs(a - b) < .001 ? b : a + (b - a) * (1 - Math.exp(-dt * 5));
  const step = dt => { cut = ease(cut, cutT, dt); spr = ease(spr, sprT, dt); K.cut(cut < .002 ? 9 : lerp(.42, 0, cut)); K.spread(spr); floor.position.y = -.42 - .75 * spr; };
  tell(null); apply(); step(.001); s.render(); loop(s.view, dt => { step(dt); s.render(); });
}
