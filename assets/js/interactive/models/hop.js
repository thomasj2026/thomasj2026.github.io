// The hopping biped from https://github.com/thomasj2026/Concurrent-Optimization (hopper/web/hopper.js), MIT licence, trimmed to what the demo runs.
// Link weights follow DRAFT (Nguyen, Coelho, Kim, MIT licence, arXiv 2609.38405). Changed here: a fallen robot's motors switch off and its body and knees touch the floor.
// Hopping biped: sizes -> masses, springs, motors -> MuJoCo model -> hop controller.
// SI units throughout. x forward, z up, y left. Joint angles are positive about +y (nose down).
export const G = 9.81;
export const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const f = (x, n = 6) => (Math.abs(x) < 1e-9 ? 0 : +x.toFixed(n)).toString();

export const DEFAULT = {
  // leg
  leg: 'two', knee: 'back', thigh: 0.15, shank: 0.15, foot: 0.10, crouch: 0.80, link_mass: 1,
  // hip: legs out to the side at rest (rad), how much further out they reach in the air, and where the knee motor sits
  splay: -0.17, reach: 0.2, knee_at: 'knee',
  // body
  body_l: 0.20, body_w: 0.11, body_h: 0.08, payload: 0.2,
  // tail
  tail: 'rod', tail_l: 0.25, tail_tip: 0.04, tail_up: 0,
  // the tail's second joint: resting angle to the side, how far it swings each way (rad), and hops per full swing
  tail_joints: 'both', tail_side: 0, tail_swing: 0.35, tail_beat: 2,
  // spring: how stiff the whole leg is, times (weight / leg length), and how much a real spring carries
  stiffness: 22, damping: 0.06, spring: 'none', spring_share: 0.6,
  // motors: names from the motor table; belt = extra reduction after the motor
  ab_motor: 'RobStride 05', ab_belt: 1, hip_motor: 'RobStride 05', knee_motor: 'RobStride 00', tail_motor: 'AKE60-8', side_motor: 'GIM3505-8', hip_belt: 1, knee_belt: 1, tail_belt: 1, side_belt: 1,
  // what it should do
  speed: 0.5, height: 0.06,
  // control
  place_gain: 0.10, pitch_kp: 1.0, pitch_kd: 1.0, tail_gain: 0.75, delay_ms: 2, friction: 0.8,
};

// ab = leg out to the side, hip = leg forward and back, tail = up and down, side = tail side to side
export const JOINTS = ['hip', 'knee', 'tail', 'side', 'ab'];
export const uses = (R, j) => j === 'tail' ? R.has : j === 'side' ? R.two : true;

// ---------- motors ----------
export function reflected(m) {                 // rotor inertia seen at the output, kg m2
  if (m.J) return m.J * m.ratio ** 2;
  return 27.2 * (m.d / 2) ** 4 * m.ratio ** 2;
}
export function withBelt(m, b = 1) {
  // an extra reducer isn't free: weigh the pair by the trend for finished geared modules
  const mass = b > 1.001 ? Math.max(m.mass * 1.1, 0.0653 * (m.peak * b) ** 0.666) : m.mass;
  return { ...m, mass, peak: m.peak * b, rated: m.rated * b, w0: m.rpm * TAU / 60 / b, arm: reflected(m) * b * b };
}

// ---------- geometry ----------
// The linked foot stays at a fixed angle to the thigh, so a three-part leg moves like a two-part one:
// (thigh + foot) acts as one link of length A turned by off, the shank is B.
export function legGeometry(P) {
  const three = P.leg === 'three', c3 = three ? -0.45 : 0, L3 = three ? P.foot : 0;
  const ex = P.thigh + L3 * Math.cos(c3), ez = L3 * Math.sin(c3);
  const A = Math.hypot(ex, ez), off = Math.atan2(ez, ex), B = P.shank;
  const sgn = three || P.knee === 'front' ? 1 : -1;
  const max = three ? Math.sqrt(A * A + B * B + 2 * A * B * Math.cos(0.25)) : A + B;
  let r0 = P.crouch * (three ? Math.sqrt(A * A + B * B + 2 * A * B * Math.cos(0.9)) : max);
  r0 = clamp(r0, Math.abs(A - B) * 1.15 + 0.02 * A, max * 0.985);
  return { A, B, off, sgn, c3, L3, r0, max, min: Math.abs(A - B) + 0.05 * (A + B) };
}
export function ik(g, r, psi) {                // leg length and angle -> hip, knee
  r = clamp(r, g.min, g.max * 0.995);
  const c = clamp((r * r - g.A ** 2 - g.B ** 2) / (2 * g.A * g.B), -1, 1), ph = g.sgn * Math.acos(c);
  const th = psi - Math.atan2(g.B * Math.sin(ph), g.A + g.B * Math.cos(ph));
  return [th - g.off, ph + g.off];
}
export function fk(g, qh, qk) {
  const ph = qk - g.off, r = Math.sqrt(g.A ** 2 + g.B ** 2 + 2 * g.A * g.B * Math.cos(ph));
  return { r, psi: qh + g.off + Math.atan2(g.B * Math.sin(ph), g.A + g.B * Math.cos(ph)),
    dr: -g.A * g.B * Math.sin(ph) / r, dpsi: g.B * (g.B + g.A * Math.cos(ph)) / (r * r) };
}

// ---------- masses ----------
export const linkMass = { thigh: L => 28.3 * L ** 2.69, shank: L => 9.25 * L ** 2.38, foot: L => 9.25 * L ** 2.38 };
export const TAILS = { none: 'No tail', rod: 'Rod with a tip weight', taper: 'Thick, tapered', whip: 'Two parts, springy joint', wheel: 'Reaction wheel' };
const TRUNK = 654;                              // kg/m3, Draft's measured median with battery, computer and wiring

export function build(P, motors) {
  const pick = (n, b) => withBelt(typeof n === 'object' ? n : motors.find(m => m.name === n) || motors[0], b);
  const g = legGeometry(P), hip = pick(P.hip_motor, P.hip_belt), knee = pick(P.knee_motor, P.knee_belt), tail = pick(P.tail_motor, P.tail_belt), side = pick(P.side_motor, P.side_belt), ab = pick(P.ab_motor, P.ab_belt), low = P.knee_at !== 'hip';
  const has = P.tail !== 'none', arm = has && P.tail !== 'wheel', two = arm && P.tail_joints !== 'up', L = P.thigh + P.shank;
  const m = {
    trunk: TRUNK * P.body_l * P.body_w * P.body_h, payload: P.payload,
    thigh: linkMass.thigh(P.thigh) * P.link_mass, shank: linkMass.shank(P.shank) * P.link_mass, foot: P.leg === 'three' ? linkMass.foot(P.foot) * P.link_mass : 0,
    motors: 2 * ab.mass + 2 * hip.mass + 2 * knee.mass + (has ? tail.mass : 0) + (two ? side.mass : 0),
  };
  m.legs = 2 * (m.thigh + m.shank + m.foot);
  const base = m.trunk + m.payload + m.legs + m.motors;
  m.tip = has ? P.tail_tip * base : 0;                                   // tip weight as a share of the rest
  m.tail = !has ? 0 : P.tail === 'taper' ? 9.25 * P.tail_l ** 2.38 * 1.6 * P.link_mass : P.tail === 'wheel' ? 0.15 * m.tip : 9.25 * P.tail_l ** 2.38 * 0.25 * P.link_mass;
  m.total = base + m.tip + m.tail;
  // put the hips under the balance point, tail included
  // tail joints, front to back: body, tube, up-down motor, tube, side motor, tail
  const tube = 0.05 * L, tubeT = 0.08 * L, gap = two ? tail.d / 2 + tubeT + side.d / 2 : arm ? tail.d / 2 + tubeT : 0;
  const tx = -(P.body_l / 2) - (arm ? tubeT + tail.d / 2 : 0), t = P.tail_up, far = P.tail === 'taper' ? 0.95 : 1;
  const armT = P.tail === 'wheel' ? 0 : P.tail_l * Math.cos(t), gapT = gap * Math.cos(t), sm = two ? side.mass : 0;
  const comT = { rod: 0.5, taper: 0.36, whip: 0.5, wheel: 0, none: 0 }[P.tail];
  const upper = m.trunk + m.payload + m.tail + m.tip + (has ? tail.mass : 0) + sm;
  const cx = (has ? tail.mass * tx + sm * (tx - gapT) + m.tail * (tx - gapT - comT * armT) + m.tip * (tx - gapT - armT * far) : 0) / upper;
  const l = P.tail_l, tl = !has ? { arm: 0, I: 0, Iy: 0 } : !arm ? { arm: 0, I: m.tip * (l / 2) ** 2, Iy: 0 } : {
    arm: sm * gap + m.tail * (gap + comT * l) + m.tip * (gap + far * l),                                      // weight times distance, about the up-down joint
    I: sm * gap ** 2 + m.tail * (gap ** 2 + gap * l + l * l / 3) + m.tip * (gap + l) ** 2, Iy: m.tail * l * l / 3 + m.tip * (far * l) ** 2 };
  const q0 = ik(g, g.r0, 0), kx = low ? -2 * knee.mass * P.thigh * Math.sin(ik(g, g.r0 * 0.93, 0)[0]) / upper : 0;   // knee motors stick out behind or ahead of the hips
  const hx = clamp(cx + kx, -P.body_l * 0.5, P.body_l * 0.5);
  // the side joint's axis runs along the body at yab; the leg hangs off beside it
  const yab = P.body_w / 2 + 0.42 * ab.d, off = ab.d / 2 + tube + hip.h / 2, yk = low ? 0 : hip.h / 2 + tube + knee.h / 2;
  const stand = g.r0 * Math.cos(P.splay) - (off + yk) * Math.sin(P.splay);
  // the leg spring, scaled with weight and leg length
  const k = P.stiffness * m.total * G / g.r0;                             // both legs together, N/m
  const rm = g.r0 * 0.93, q = ik(g, rm, 0), j = fk(g, q[0], q[1]);
  const kKnee = (k / 2) * j.dr ** 2;                                      // one knee, N m/rad, at mid squeeze
  const real = P.spring === 'none' ? 0 : P.spring === 'series' ? kKnee : kKnee * P.spring_share;
  const T = Math.sqrt(g.r0 / G);
  const beat = TAU / (Math.max(0.5, P.tail_beat) * (Math.PI * Math.sqrt(m.total / k) * 0.9 + 2 * Math.sqrt(2 * P.height / G)));   // swing rate, rad/s
  // what the swing would do to a robot that is free to turn: angular momentum shared between tail and body
  const D = two ? hx - tx + gap : 0, yb = yab + off, Ib = m.trunk * (P.body_l ** 2 + P.body_w ** 2) / 12 + 2 * ab.mass * yab * yab + (2 * hip.mass + 2 * knee.mass + m.legs) * yb * yb;
  const turn = two ? P.tail_swing * (m.tip * far * l * (D + far * l) + m.tail * (D * l / 2 + l * l / 3)) / (Ib + m.tip * (D + far * l) ** 2 + m.tail * (D * D + D * l + l * l / 3) + sm * D * D) : 0;
  return { P, g, m, ab, low, yab, off: off + yk, yk, stand, iab: 4 + (has ? 1 : 0) + (two ? 1 : 0), hip, knee, tail, side, has, two, tube, tubeT, gap, tx, tl, beat, turn, hx, lean: cx + kx - hx, k, kKnee, real, q0, T, dt: clamp(0.0005 * T / 0.175, 0.00015, 0.001), L, legI: legInertia(P, g, m, low ? knee.mass : 0, hip.mass, off) };
}
function legInertia(P, g, m, mk, mh, off) {
  const r = g.r0, hip = m.thigh * P.thigh ** 2 / 3 + mk * P.thigh ** 2 + m.shank * (0.55 * r) ** 2 + m.foot * r * r;
  return { hip, ab: hip + (mh + mk + m.legs / 2) * off * off, knee: m.shank * P.shank ** 2 / 3 + m.foot * P.shank ** 2 };
}

// the body's outside: a box with its long edges cut and both ends drawn in. Four rings of eight corners, back to front
export function shell(P) {
  const L = P.body_l / 2, W = P.body_w / 2, H = P.body_h / 2, c = Math.min(W, H) * 0.55, e = Math.min(0.12 * P.body_l, 0.9 * H);
  return [[-L, 0.72], [-L + e, 1], [L - e, 1], [L, 0.72]].map(([x, k]) => [[W, H - c], [W - c, H], [c - W, H], [-W, H - c], [-W, c - H], [c - W, -H], [W - c, -H], [W, c - H]].map(([y, z]) => [x, y * k, z * k]));
}

// ---------- MuJoCo model ----------
export function mjcf(R, { free = false, turn = false } = {}) { // turn: free to move sideways and to turn, but held upright
  const { P, g, m, hip, knee, tail, hx, has, tube, tubeT, gap, tx, ab, low, yab } = R, Bl = P.body_l / 2, Bw = P.body_w / 2, Bh = P.body_h / 2;
  const s = 0.045 * R.L + 0.004, z0 = R.stand + s, tr = R.dt * 10;
  // an actuator the way Draft draws them: a housing with a dark face set into each end. ax is the axis it turns about
  const act = (M, name, pos, ax = 'y') => { const e = ax === 'y' ? ' euler="90 0 0"' : ax === 'x' ? ' euler="0 90 0"' : '', p = pos.map(v => f(v)).join(' ');
    return `<geom name="${name}" type="cylinder" size="${f(M.d / 2)} ${f(M.h / 2)}" pos="${p}"${e} mass="${f(M.mass)}" rgba="${MOT}"/><geom name="${name}_face" type="cylinder" size="${f(M.d * 0.41)} ${f(M.h / 2 + 0.004 * M.d)}" pos="${p}"${e} mass="0" rgba="${FACE}"/>`; };
  const rod = (len, r, mass, name, col, z = 0) => `<geom name="${name}" type="capsule" size="${f(r)}" fromto="0 0 ${f(-z)} 0 0 ${f(-len)}" mass="${f(mass)}" rgba="${col}"/>`;
  const MOT = '0.2 0.35 0.76 1', FACE = '0.07 0.11 0.27 1', LEG = '0.93 0.94 0.97 1', ACC = '0.7 0.79 0.97 1', PAD = '0.33 0.35 0.4 1';
  const rt = 0.055 * P.thigh + 0.002, rs = 0.045 * P.shank + 0.0015;
  // white tubes that join the motors, and the hinge pins. Their weight is already in the link weights.
  const pipe = (name, a, b, r, col = LEG) => `<geom name="${name}" type="cylinder" size="${f(r)}" fromto="${a.map(v => f(v)).join(' ')} ${b.map(v => f(v)).join(' ')}" mass="0" rgba="${col}"/>`;
  const strut = (name, a, b, r) => `<geom name="${name}" type="capsule" size="${f(r)}" fromto="${a.map(v => f(v)).join(' ')} ${b.map(v => f(v)).join(' ')}" mass="0" rgba="${LEG}"/>`;
  // a one-way hinge: a cross tube on the upper link, held on a dark pin between the two prongs of the lower one
  const eye = (n, r, z) => pipe(n + '_tube', [0, -1.15 * r, -z], [0, 1.15 * r, -z], 1.55 * r);
  const fork = (n, r) => [-1, 1].map(q => strut(`${n}_prong_${q < 0 ? 'a' : 'b'}`, [0, q * 1.95 * r, 0], [0, 0, -3.4 * r], 0.62 * r)).join('') + pipe(n + '_pin', [0, -2.9 * r, 0], [0, 2.9 * r, 0], 0.75 * r, MOT);
  const side = (n, y) => {
    const sg = Math.sign(y), rh = Math.min(rt * 1.4, hip.d * 0.3), ya = ab.d / 2 + tube + hip.h / 2;
    const ser = P.spring === 'series';
    return `
   ${act(ab, 'ab_motor_' + n, [hx, y, 0], 'x')}
   <body name="hip_${n}" pos="${f(hx)} ${f(y)} 0">
    <joint name="ab_${n}" axis="${sg} 0 0" armature="${f(ab.arm, 9)}" damping="${f(ab.peak * 0.001, 7)}" limited="true" range="-45 70"/>
    ${pipe('hip_tube_' + n, [0, sg * ab.d * 0.4, 0], [0, sg * (ya - hip.h / 2), 0], rh)}${act(hip, 'hip_motor_' + n, [0, sg * ya, 0])}
   <body name="thigh_${n}" pos="0 ${f(sg * (ya + R.yk))} 0">
    <joint name="hip_${n}" axis="0 1 0" armature="${f(hip.arm, 9)}" damping="${f(hip.peak * 0.001, 7)}"/>
    ${low ? '' : act(knee, 'knee_motor_' + n, [0, 0, 0]) + pipe('knee_drive_tube_' + n, [0, -sg * (knee.h / 2 + tube), 0], [0, -sg * knee.h / 2, 0], rh)}
    ${rod(P.thigh, rt, m.thigh, 'thigh_' + n, LEG)}${low ? act(knee, 'knee_motor_' + n, [0, 0, -P.thigh]).replace('<geom', '<geom contype="1"') : eye('knee_' + n, rt, P.thigh)}
    ${ser ? `<body name="winder_${n}"><inertial pos="0 0 0" mass="0.000001" diaginertia="1e-9 1e-9 1e-9"/><joint name="winder_${n}" axis="0 1 0" armature="${f(knee.arm, 9)}" damping="${f(knee.peak * 0.001, 7)}"/></body>` : ''}
    <body name="shank_${n}" pos="0 0 ${f(-P.thigh)}">
     <joint name="knee_${n}" axis="0 1 0" armature="${f(ser ? 0 : knee.arm, 9)}" damping="${f(knee.peak * 0.0005, 7)}"${P.spring === 'parallel' ? ` stiffness="${f(R.real)}" springref="${f(R.q0[1] * 180 / Math.PI)}"` : ''}/>
     ${low ? '' : fork('knee_' + n, rt)}${rod(P.shank, rs, m.shank, 'shank_' + n, LEG, low ? 0 : Math.min(3.4 * rt, 0.4 * P.shank))}${P.leg === 'three' ? eye('ankle_' + n, rs, P.shank) : ''}
     ${P.leg === 'three' ? `<body name="foot_${n}" pos="0 0 ${f(-P.shank)}">
      <joint name="ankle_${n}" axis="0 1 0"/>
      ${fork('ankle_' + n, rs)}${rod(P.foot, rs * 0.9, m.foot, 'foot_' + n, LEG, Math.min(3.4 * rs, 0.4 * P.foot))}
      <geom name="toe_${n}" class="touch" size="${f(s)}" pos="0 0 ${f(-P.foot)}"/>
     </body>` : `<geom name="toe_${n}" class="touch" size="${f(s)}" pos="0 0 ${f(-P.shank)}"/>`}
    </body>
   </body>
   </body>`;
  };
  const y = yab;
  const col = '0.96 0.45 0.16 1', q = -(Math.PI / 2 - 0) + 0; // tail bodies point back when their joint is at zero
  let T = '';
  if (has) {
    const r = 0.03 * P.tail_l + 0.002, rho = 7850, rb = Math.cbrt(m.tip / rho * 3 / (4 * Math.PI));
    const seg = (x0, x1, rad, mass, nm) => `<geom name="${nm}" type="capsule" size="${f(rad)}" fromto="${f(x0)} 0 0 ${f(x1)} 0 0" mass="${f(mass)}" rgba="${col}"/>`;
    const tip = x => `<geom name="tail_tip" class="touch" size="${f(rb)}" pos="${f(x)} 0 0" mass="${f(m.tip)}" rgba="${col}"/>`;
    let inner = '';
    if (P.tail === 'rod') inner = seg(0, -P.tail_l, r, m.tail, 'tail_a') + tip(-P.tail_l);
    if (P.tail === 'taper') inner = [0.42, 0.27, 0.18, 0.13].map((w, i) => seg(-P.tail_l * i / 4, -P.tail_l * (i + 1) / 4, r * [2.6, 2, 1.5, 1.1][i], m.tail * w, 'tail_' + 'abcd'[i])).join('') + tip(-P.tail_l * 0.95);
    if (P.tail === 'whip') {
      const I2 = (m.tip + m.tail / 6) * (P.tail_l / 2) ** 2, kw = I2 * (9 / R.T) ** 2 * 0.25;
      inner = seg(0, -P.tail_l / 2, r, m.tail / 2, 'tail_a') + `<body name="tail_end" pos="${f(-P.tail_l / 2)} 0 0"><joint name="tail_flex" axis="0 1 0" stiffness="${f(kw, 7)}" damping="${f(0.3 * Math.sqrt(kw * I2), 8)}"/>${seg(0, -P.tail_l / 2, r * 0.7, m.tail / 2, 'tail_b')}${tip(-P.tail_l / 2)}</body>`;
    }
    if (P.tail === 'wheel') {
      const Rw = P.tail_l / 2;
      inner = Array.from({ length: 12 }, (_, i) => { const a = TAU * i / 12, b = TAU * (i + 1) / 12; return `<geom name="wheel_${i}" type="capsule" size="${f(Rw * 0.08)}" fromto="${f(Rw * Math.cos(a))} 0 ${f(Rw * Math.sin(a))} ${f(Rw * Math.cos(b))} 0 ${f(Rw * Math.sin(b))}" mass="${f(m.tip / 12)}" rgba="${col}"/>`; }).join('') + `<geom name="spoke" type="capsule" size="${f(Rw * 0.05)}" fromto="${f(-Rw)} 0 0 ${f(Rw)} 0 0" mass="${f(m.tail)}" rgba="${col}"/>`;
    }
    const lim = a => ` limited="true" range="${-a} ${a}"`, sd = R.side, rp = Math.min(rt * 1.3, tail.d * 0.3);
    if (P.tail === 'wheel') {
      const zw = Bh + P.tail_l / 2;
      T = `
   ${pipe('tail_post', [-Bl, 0, 0], [-Bl, 0, zw - tail.d / 2], rp)}${act(tail, 'tail_motor', [-Bl, 0, zw])}
   <body name="tail" pos="${f(-Bl)} ${f(tail.h / 2 + 0.01)} ${f(zw)}">
    <joint name="tail" axis="0 1 0" armature="${f(tail.arm, 9)}" damping="${f(tail.peak * 0.001, 7)}"/>
    ${inner}
   </body>`;
    } else T = `
   ${pipe('tail_tube_1', [-Bl, 0, 0], [-Bl - tubeT, 0, 0], rp)}${act(tail, 'tail_motor', [tx, 0, 0])}
   <body name="tail_base" pos="${f(tx)} 0 0">
    <joint name="tail" axis="0 1 0" armature="${f(tail.arm, 9)}" damping="${f(tail.peak * 0.001, 7)}"${lim(69)}/>
    ${pipe('tail_tube_2', [-tail.d / 2, 0, 0], [-tail.d / 2 - tubeT, 0, 0], rp)}
    ${R.two ? act(sd, 'side_motor', [-gap, 0, 0], 'z') : ''}
    <body name="tail" pos="${f(-gap)} 0 0">
     ${R.two ? `<joint name="tail_side" axis="0 0 1" armature="${f(sd.arm, 9)}" damping="${f(sd.peak * 0.001, 7)}"${lim(80)}/>` : ''}
     ${inner}
    </body>
   </body>`;
  }
  const ser = P.spring === 'series', M = (n, j, x) => `<motor name="${n}" joint="${j}" ctrlrange="${f(-x.peak)} ${f(x.peak)}"/>`;
  return `<mujoco model="hopping_biped">
 <compiler angle="degree" eulerseq="xyz"/>
 <option timestep="${f(R.dt, 7)}" integrator="implicitfast" gravity="0 0 -9.81"/>
 <default>
  <geom contype="0" conaffinity="0" friction="${f(P.friction)} 0.005 0.0001" solref="${f(tr, 6)} 1"/>
  <default class="touch"><geom type="sphere" contype="1" conaffinity="0" mass="0.000001" rgba="${PAD}"/></default>
 </default>
 <asset><mesh name="shell" vertex="${shell(P).flat(2).map(v => f(v)).join(' ')}"/></asset>
 <worldbody>
  <light pos="0 -2 4" dir="0 0.4 -1" directional="true"/>
  <geom name="floor" type="plane" size="0 0 1" contype="0" conaffinity="1" friction="${f(P.friction)} 0.005 0.0001"/>
  <body name="body" pos="0 0 ${f(z0)}">
   ${free ? '<freejoint name="root"/>' : `<joint name="x" type="slide" axis="1 0 0"/>${turn ? '<joint name="y" type="slide" axis="0 1 0"/>' : ''}<joint name="z" type="slide" axis="0 0 1"/>${turn ? '<joint name="yaw" type="hinge" axis="0 0 1"/>' : ''}<joint name="pitch" type="hinge" axis="0 1 0"/>`}
   <geom name="trunk" contype="1" type="box" size="${f(Bl)} ${f(Bw)} ${f(Bh)}" mass="${f(m.trunk + m.payload)}" rgba="0 0 0 0"/>
   <geom name="shell" type="mesh" mesh="shell" mass="0" rgba="${ACC}"/>
   ${side('l', y)}${side('r', -y)}${T}
  </body>
 </worldbody>
${P.leg === 'three' ? ` <equality>${['l', 'r'].map(n => `<joint joint1="ankle_${n}" joint2="knee_${n}" polycoef="${f(g.c3)} -1 0 0 0" solref="${f(R.dt * 4, 6)} 1"/>`).join('')}</equality>\n` : ''}${ser ? ` <tendon>${['l', 'r'].map(n => `<fixed name="spring_${n}" stiffness="${f(R.real)}" springlength="0" damping="${f(R.real * 0.0015, 7)}"><joint joint="knee_${n}" coef="1"/><joint joint="winder_${n}" coef="-1"/></fixed>`).join('')}</tendon>\n` : ''} <actuator>
  ${M('hip_l', 'hip_l', hip)}${M('knee_l', ser ? 'winder_l' : 'knee_l', knee)}
  ${M('hip_r', 'hip_r', hip)}${M('knee_r', ser ? 'winder_r' : 'knee_r', knee)}${has ? '\n  ' + M('tail', 'tail', tail) : ''}${R.two ? M('tail_side', 'tail_side', R.side) : ''}${M('ab_l', 'ab_l', ab)}${M('ab_r', 'ab_r', ab)}
 </actuator>
</mujoco>`;
}

// ---------- controller: a three-part hopping controller on a virtual spring leg ----------
// Size-free gains, found by searching over many sizes, legs, springs and tails at once (tune.mjs)
// one set for light legs (knee motor beside the hip), one for heavy legs (knee motor on the knee)
export const K_HIP = { wp: 3.0654, zp: 2.783, wt: 1.9156, wf: 0.1228, zt: 3.4033, place: 0.1725, vi: 0.1242, spin: 0.3746, swing: 1.2922, tuck: 0.9886, wl: 11.6212, zl: 0.5102, push: 0.1145, tf: 0.5199, vf: 0.1634, ws: 19.713, zs: 0.4372, ff: 0.0001 };
export const K_KNEE = { wp: 3.9232, zp: 2.4756, wt: 5.0677, wf: 0.1448, zt: 5.1707, place: 0.2851, vi: 0.1051, spin: 0.2626, swing: 0.7264, tuck: 0.4281, wl: 8.3503, zl: 0.4531, push: 0.1799, tf: 0.3193, vf: 0.4728, ws: 15.4275, zs: 0.3037, ff: 0.2744 };
const gains = R => R.K ??= { ...(R.low ? K_KNEE : K_HIP), ...R.P.K }; // a design can bring its own gains

export class Controller {
  constructor(R) {
    this.R = R; const P = R.P, K = gains(R);
    this.phase = 'flight'; this.t = 0; this.tTD = 0; this.Ts = Math.PI * Math.sqrt(R.m.total / R.k) * 0.9; this.vz = 0;
    this.push = 0.35 * Math.min(P.height / R.g.r0, 1) * R.g.r0 * 0.6; this.apex = 0; this.squeezed = false; this.v = 0; this.queue = []; this.vi = 0; this.Fz = 0;
    const w = K.wl / R.T, I = R.legI;
    this.kpH = (I.hip + R.hip.arm) * w * w; this.kdH = K.zl * (I.hip + R.hip.arm) * w;
    this.kpK = (I.knee + R.knee.arm) * w * w; this.kdK = K.zl * (I.knee + R.knee.arm) * w;
    this.D = 2 * P.damping * Math.sqrt(R.k * R.m.total) / 2;             // per leg
    const Ib = (R.m.trunk + R.m.payload) * ((P.body_l ** 2 + P.body_h ** 2) / 12 + R.hx ** 2) + 2 * (R.ab.mass * R.ab.d ** 2 + R.hip.mass * R.hip.d ** 2 + (R.low ? 0 : R.knee.mass * R.knee.d ** 2)) / 8;
    const It = R.tl.I;
    this.Ib = Ib; this.It = It + (R.has ? R.tail.arm : 0);
    const wp = K.wp / R.T, Iall = this.Ib + (P.tail === 'wheel' ? 0 : It * 0.5); this.wRef = 0;
    this.kpP = P.pitch_kp * Iall * wp * wp; this.kdP = P.pitch_kd * K.zp * Iall * wp;
    const wt = K.wt / R.T; this.wt = wt;
    this.log = [];
  }
  // s: {x,z,pitch, vx,vz,wp, hip:[l,r], knee:[], dhip:[], dknee:[], wind:[], dwind:[], tail, dtail, contact}
  step(s, dt) {
    const { R } = this, { P, g } = R, K = gains(R); this.t += dt;
    const leg = [0, 1].map(i => fk(g, s.hip[i], s.knee[i]));
    const rd = [0, 1].map(i => leg[i].dr * s.dknee[i]), pd = [0, 1].map(i => s.dhip[i] + leg[i].dpsi * s.dknee[i]);
    const r = (leg[0].r + leg[1].r) / 2, rdot = (rd[0] + rd[1]) / 2;
    this.v += (s.vx - this.v) * Math.min(1, dt / (K.vf * R.T));
    let ev = null;
    if (this.phase === 'flight') {
      if (s.vz < 0 && this.vz >= 0) { this.apex = s.z - g.r0 - (R.toe || 0); ev = 'apex'; this.vi = clamp(this.vi + K.vi * R.T * (this.v - P.speed), -0.25 * g.r0, 0.25 * g.r0); this.push = clamp(this.push + K.push * (P.height - this.apex) * Math.min(1, 0.5 * g.r0 / Math.max(P.height, 0.02 * g.r0)), -0.12 * g.r0, 0.35 * g.r0); }
      if (s.contact && this.t - this.tLO > 0.15 * R.T || s.contact && this.tLO === undefined) { this.phase = 'stance'; const Tf = 2 * Math.sqrt(2 * P.height / G); this.wRef = clamp(this.wRef - K.spin * s.pitch / Tf, -1.2 / Tf, 1.2 / Tf); this.tTD = this.t; this.squeezed = false; ev = 'down'; }
    } else {
      if (rdot > 0 && this.t - this.tTD > 0.2 * this.Ts) this.squeezed = true;
      if ((!s.contact || r > Math.min(g.r0 + this.push * 0.9, g.max * 0.985)) && this.squeezed || (!s.contact && this.t - this.tTD > 0.5 * R.T)) { this.phase = 'flight'; this.tLO = this.t; this.from = [r, (leg[0].psi + leg[1].psi) / 2 + s.pitch]; this.Ts += 0.3 * (this.t - this.tTD - this.Ts); ev = 'up'; }
    }
    this.vz = s.vz;
    const u = { hip: [0, 0], knee: [0, 0], tail: 0, ab: [0, 0] }, ks = R.real, wa = 9 / R.T, Ia = R.legI.ab + R.ab.arm; let out2 = 0;
    const bodyT = -this.kpP * s.pitch - this.kdP * (s.wp - (this.phase === 'stance' ? this.wRef : 0));                 // torque wanted on the body
    if (this.phase === 'stance') {
      this.Fz = 0;
      for (const i of [0, 1]) {
        const ext = this.squeezed ? this.push : 0, room = g.max * 0.985;
        let F = (R.k / 2) * (g.r0 + ext - leg[i].r) - this.D * rd[i];
        F = clamp(F, 0, 6 * R.m.total * G / 2);
        if (leg[i].r > room) F = 0;
        this.Fz += F;
        // the floor pushes up beside the side joint, so that joint has to push the foot back down: force times how far out the foot is
        u.ab[i] = -F * Math.cos(s.ab[i]) * (R.off * Math.cos(s.ab[i]) + leg[i].r * Math.sin(s.ab[i]));
        const lim = 0.6 * P.friction * F * leg[i].r;
        const H = clamp(-bodyT / 2 + (P.steer ? (i ? -1 : 1) * this.grip(s) : 0), -lim, lim);
        u.hip[i] = H; u.knee[i] = F * leg[i].dr + H * leg[i].dpsi;
      }
    } else {
      const xf = clamp(this.v * this.Ts / 2 + P.place_gain * R.T * 10 * K.place * (this.v - P.speed) + this.vi, -0.5 * g.r0, 0.5 * g.r0);
      // swing on a smooth path, so starting and stopping the leg doesn't throw the body around
      const Tf = Math.max(2 * Math.sqrt(2 * P.height / G), 0.6 * R.T), a = clamp((this.t - (this.tLO ?? -9)) / (K.swing * Tf), 0, 1), w = a * a * (3 - 2 * a);
      const goal = -Math.asin(clamp(xf / g.r0, -0.7, 0.7)), from = this.from || [g.r0, goal];
      const tuck = clamp(K.tuck * P.height, 0, 0.25 * g.r0) * Math.sin(Math.PI * a) ** 2;
      out2 = P.reach * Math.sin(Math.PI * clamp((this.t - (this.tLO ?? -9)) / (1.7 * Math.sqrt(2 * P.height / G)), 0, 1)) ** 2;
      const q = ik(g, from[0] + (g.r0 - from[0]) * w - tuck, from[1] + (goal - from[1]) * w - s.pitch);
      for (const i of [0, 1]) {
        u.hip[i] = this.kpH * (q[0] - s.hip[i]) - this.kdH * s.dhip[i];
        u.knee[i] = this.kpK * (q[1] - s.knee[i]) - this.kdK * s.dknee[i];
      }
    }
    const lean = P.steer ? clamp((this.Ts / 2 + STEER.side * R.T) * s.vy / g.r0, -.2, .2) : 0; // step towards the side it is drifting to
    for (const i of [0, 1]) u.ab[i] += Ia * (wa * wa * (P.splay + out2 + (P.steer ? (i ? -1 : 1) * lean : 0) - s.ab[i]) - 2 * wa * s.dab[i]);
    if (R.has) {
      const home = P.tail === 'wheel' ? 0 : P.tail_up, c = P.tail === 'wheel' ? 0 : 1;
      const w = this.phase === 'flight' ? K.wf * this.wt : this.wt;
      const hold = -c * this.It * w * w * (s.tail - home) - K.zt * this.It * (P.tail === 'wheel' ? 0.15 : 1) * w * s.dtail;
      // carry the tail against the push of the legs: its weight times how hard the body is pushed up
      const grav = R.tl.arm * Math.cos(s.tail + s.pitch) * (this.phase === 'stance' ? this.Fz / R.m.total : 0);
      u.tail = hold + grav + (this.phase === 'flight' ? -P.tail_gain * (K.tf * bodyT + K.ff * (u.hip[0] + u.hip[1])) : 0);
    }
    if (R.two && P.steer) u.side = this.steer(s, ev);
    else if (R.two) {                            // side joint: follow a smooth swing, with the torque it needs fed forward
      const a = P.tail_swing * Math.min(1, this.t / (6 * R.T)), b = R.beat, w = 10 / R.T, ph = b * this.t;
      u.side = (R.tl.Iy + R.side.arm) * (w * w * (P.tail_side + a * Math.sin(ph) - s.side) + 2 * w * (a * b * Math.cos(ph) - s.dside) - a * b * b * Math.sin(ph));
    }
    // turn wanted joint torque into motor torque, through whichever spring is fitted
    const out = [];
    for (const i of [0, 1]) {
      let tk = u.knee[i], wk = s.dknee[i];
      if (P.spring === 'parallel') tk -= -ks * (s.knee[i] - R.q0[1]);
      if (P.spring === 'series') {
        const lim = 1.2 * R.knee.peak, want = clamp(tk, -lim, lim), qm = s.knee[i] + want / ks, w = K.ws / R.T;
        tk = want + R.knee.arm * w * w * (qm - s.wind[i]) + K.zs * R.knee.arm * w * (s.dknee[i] - s.dwind[i]); wk = s.dwind[i];
      }
      out.push(limit(u.hip[i], s.dhip[i], R.hip), limit(tk, wk, R.knee));
    }
    if (R.has) out.push(limit(u.tail, s.dtail, R.tail)); if (R.two) out.push(limit(u.side, s.dside, R.side));
    out.push(limit(u.ab[0], s.dab[0], R.ab), limit(u.ab[1], s.dab[1], R.ab));
    this.queue.push(out);
    const n = Math.round(P.delay_ms / 1000 / dt);
    while (this.queue.length > n + 1) this.queue.shift();
    return { ctrl: this.queue[0], ev, r, want: u };
  }
}
// ---------- steering with the tail (added for the site) ----------
// In the air nothing outside turns the robot, so when the tail sweeps one way the body turns the other way. The next hop brings the tail back:
// the feet hold the body while the tail is set moving on the ground, and it then coasts back without turning the body.
const STEER = {lim: 0.5421, step: 0.4255, side: 0.05785, grip: 9.05, damp: 1.185, track: 1.473, kick: 3.273, still: 0.5867}; // found by a random search over turns at 0.5 to 2.5 m/s
Object.assign(Controller.prototype, {
  grip(s) { // hip torque, left minus right, that holds the heading the robot landed with
    const { R } = this, I = this.Iz ??= R.P.tail_swing * R.tl.Iy / Math.max(1e-6, R.turn), w = STEER.grip / R.T; if (this.landed === undefined) this.landed = s.yaw;
    const M = -I * (w * w * (s.yaw - this.landed) + STEER.damp * w * s.dyaw) + (this.push3 || 0); return -M * R.g.r0 / (2 * (R.yab + R.off));
  },
  steer(s, ev) {
    const { R } = this, P = R.P, rho = R.turn / P.tail_swing, I = R.tl.Iy + R.side.arm, Tf = 2 * Math.sqrt(2 * P.height / G), LIM = STEER.lim, w = STEER.track / R.T;
    if (ev === 'down' || !this.go) { // plan the next flight
      this.landed = s.yaw; const need = clamp(P.steer.heading - s.yaw, -STEER.step, STEER.step), d = -Math.sign(need), far = Math.min(LIM, Math.abs(need) / rho / 2), room = d * LIM - s.side;
      if (Math.abs(need) < .02) this.go = { kind: 'back', to: 0 }; else if (d * room > .35 || d * room > Math.abs(need) / rho * .6) this.go = { kind: 'turn', to: s.side + d * Math.min(Math.abs(room), Math.abs(need) / rho) }; else this.go = { kind: 'back', to: -d * far };
      if (!P.steer.on) this.go = { kind: 'back', to: 0 };
    }
    const o = this.go; if (ev === 'up') { this.off = [this.t, s.side, s.dside]; }
    if (this.phase === 'stance' || !this.off) { const v = o.kind === 'turn' ? 0 : (o.to - s.side) / Tf; const t = I * w * STEER.kick * (v - s.dside); this.push3 = t; return t; }
    const a = clamp((this.t - this.off[0]) / (.9 * Tf), 0, 1), L = .9 * Tf;
    if (o.kind === 'turn') { const D = o.to - this.off[1], q = this.off[1] + D * a * a * (3 - 2 * a), v = a < 1 ? D * 6 * a * (1 - a) / L : 0, c = a < 1 ? D * (6 - 12 * a) / L / L : 0; return I * (c + w * w * (q - s.side) + 1.6 * w * (v - s.dside)); }
    return I * (2 * w * s.dyaw / Math.max(.05, rho) * .5 * STEER.still); // coast: only cancel any turning of the body
  },
});
export function limit(t, w, m) {               // straight torque-speed line, like Draft's motor model
  const hi = clamp(m.peak * (1 - w / m.w0), 0, m.peak), lo = -clamp(m.peak * (1 + w / m.w0), 0, m.peak);
  return clamp(t, lo, hi);
}

// ---------- running it ----------
export class Sim {
  constructor(mj, R, opt) {
    this.mj = mj; this.R = R; this.xml = mjcf(R, opt); this.model = mj.MjModel.from_xml_string(this.xml); this.data = new mj.MjData(this.model);
    const J = n => { const id = mj.mj_name2id(this.model, 3, n); return id < 0 ? null : [this.model.jnt_qposadr[id], this.model.jnt_dofadr[id]]; };
    this.j = {}; for (const n of ['x', 'y', 'yaw', 'z', 'pitch', 'hip_l', 'hip_r', 'knee_l', 'knee_r', 'ab_l', 'ab_r', 'ankle_l', 'ankle_r', 'winder_l', 'winder_r', 'tail', 'tail_side', 'tail_flex']) this.j[n] = J(n);
    this.toes = ['l', 'r'].map(n => mj.mj_name2id(this.model, 5, 'toe_' + n));
    this.every = Math.max(1, Math.round(0.001 / R.dt)); this.n = 0; R.toe = 0;
    this.reset();
  }
  reset() {
    const { data, R, j } = this, q = data.qpos, set = (n, v) => { if (j[n]) q[j[n][0]] = v; };
    this.mj.mj_resetData(this.model, data);
    set('z', R.P.height); for (const n of 'lr') { set('ab_' + n, R.P.splay); set('hip_' + n, R.q0[0]); set('knee_' + n, R.q0[1]); set('winder_' + n, R.q0[1]); set('ankle_' + n, R.g.c3 - R.q0[1]); }
    set('tail', R.P.tail === 'wheel' ? 0 : R.P.tail_up); set('tail_side', R.P.tail_side);
    data.qvel[j.x[1]] = R.P.speed;
    this.c = new Controller(R); this.c.v = R.P.speed; this.n = 0; this.out = new Float64Array(8); this.mj.mj_forward(this.model, data); this.stats = new Stats(R); this.z0 = R.g.r0 + this.pad();
  }
  down() { const p = this.data.geom_xpos, h = this.pad() * 1.02; return p[3 * this.toes[0] + 2] < h || p[3 * this.toes[1] + 2] < h; }
  pad() { return 0.045 * this.R.L + 0.004; }
  state() {
    const q = this.data.qpos, v = this.data.qvel, j = this.j, Q = n => j[n] ? q[j[n][0]] : 0, V = n => j[n] ? v[j[n][1]] : 0;
    const w = Q('yaw'), c = Math.cos(w), n = Math.sin(w); return { y: Q('y'), yaw: w, dyaw: V('yaw'), vy: c * V('y') - n * V('x'), x: Q('x'), z: Q('z') + this.R.g.r0, pitch: Q('pitch'), vx: c * V('x') + n * V('y'), vz: V('z'), wp: V('pitch'), hip: [Q('hip_l'), Q('hip_r')], knee: [Q('knee_l'), Q('knee_r')],
      dhip: [V('hip_l'), V('hip_r')], dknee: [V('knee_l'), V('knee_r')], wind: [Q('winder_l'), Q('winder_r')], dwind: [V('winder_l'), V('winder_r')], tail: Q('tail'), dtail: V('tail'), side: Q('tail_side'), dside: V('tail_side'), ab: [Q('ab_l'), Q('ab_r')], dab: [V('ab_l'), V('ab_r')], contact: this.down() };
  }
  step() {
    if (this.n++ % this.every === 0) {
      const s = this.state(), o = this.c.step(s, this.every * this.R.dt); this.out = o.ctrl; this.last = { s, ...o };
      const u = this.data.ctrl; for (let i = 0; i < o.ctrl.length; i++) u[i] = this.stats.fell ? 0 : o.ctrl[i];
      this.stats.add(this, s, o);
    }
    this.mj.mj_step(this.model, this.data);
    return !this.stats.fell;
  }
  run(sec) { const n = Math.round(sec / this.R.dt); for (let i = 0; i < n; i++) if (!this.step()) break; return this.stats.summary(); }
  free() { this.data.delete(); this.model.delete(); }
}
export class Stats {
  constructor(R) { this.R = R; this.t = 0; this.hops = []; this.fell = false; this.n = 0; this.sq = { hip: 0, knee: 0, tail: 0, side: 0, ab: 0 }; this.pk = { hip: 0, knee: 0, tail: 0, side: 0, ab: 0 }; this.wk = { hip: 0, knee: 0, tail: 0, side: 0, ab: 0 }; this.sat = 0; this.E = 0; this.pitch = 0; this.dots = []; this.gmax = 0; this.minr = 9; this.stance = 0; this.x0 = null; }
  add(sim, s, o) {
    const R = this.R, dt = sim.every * R.dt; this.t += dt;
    const w = [s.dhip[0], R.P.spring === 'series' ? s.dwind[0] : s.dknee[0], s.dtail, s.dside, s.dab[0]], u = [o.ctrl[0], o.ctrl[1], R.has ? o.ctrl[4] : 0, R.two ? o.ctrl[5] : 0, o.ctrl[R.iab]], nm = JOINTS, M = [R.hip, R.knee, R.tail, R.side, R.ab];
    if (Math.abs(s.pitch) > 1.2 || s.z < 0.45 * R.g.r0 || !isFinite(s.z)) this.fell = true;
    if (o.ev === 'apex') this.hops.push({ t: this.t, x: s.x, h: sim.c.apex });
    if (this.t < Math.max(0.8, 16 * R.T)) { this.x0 = s.x; this.t0 = this.t; return; }
    this.n++;
    let sat = 0;
    nm.forEach((k, i) => { const a = Math.abs(u[i]); this.sq[k] += a * a; this.pk[k] = Math.max(this.pk[k], a); this.wk[k] = Math.max(this.wk[k], Math.abs(w[i])); if (i < 2) { const lim = M[i].peak * clamp(1 - Math.max(0, w[i] * Math.sign(u[i])) / M[i].w0, 0, 1); if (a > 0.985 * lim) sat = 1; } this.E += (i < 2 || i === 4 ? 2 : 1) * Math.max(0, u[i] * w[i]) * dt; });
    this.sat += sat; this.pitch = Math.max(this.pitch, Math.abs(s.pitch)); if (sim.c.phase === 'stance') { this.stance++; this.minr = Math.min(this.minr, o.r); }
    this.last = s;
  }
  summary() {
    const R = this.R, T = this.t - (this.t0 || 0), hs = this.hops.filter(h => h.t > Math.max(0.8, 16 * R.T)), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), h = mean(hs.map(x => x.h));
    const dx = this.last ? this.last.x - this.x0 : 0, rms = k => Math.sqrt(this.sq[k] / (this.n || 1));
    return { fell: this.fell, lasted: this.t, speed: T > 0 ? dx / T : 0, height: h, spread: hs.length > 1 ? Math.sqrt(mean(hs.map(x => (x.h - h) ** 2))) : 0, rate: hs.length > 1 ? (hs.length - 1) / (hs[hs.length - 1].t - hs[0].t) : 0,
      peak: this.pk, rms: { hip: rms('hip'), knee: rms('knee'), tail: rms('tail'), side: rms('side'), ab: rms('ab') }, wmax: this.wk, limited: this.sat / (this.n || 1), cot: dx > 0.02 ? this.E / (R.m.total * G * dx) : NaN, pitch: this.pitch, squeeze: 1 - this.minr / R.g.r0, stance: this.stance / (this.n || 1) };
  }
}


export const MOTORS = [{"name": "RobStride 05", "peak": 5.5, "rated": 1.6, "rpm": 480.0, "mass": 0.191, "ratio": 7.75, "d": 0.046, "h": 0.044, "J": 1.165e-05}, {"name": "GIM3505-8", "peak": 1.79, "rated": 0.67, "rpm": 400.0, "mass": 0.084, "ratio": 8.0, "d": 0.043, "h": 0.023600000000000003, "J": 6.009999999999999e-07}, {"name": "GIM4305-10", "peak": 3.82, "rated": 1.05, "rpm": 402.0, "mass": 0.14, "ratio": 10.0, "d": 0.053, "h": 0.026, "J": 9.999999999999999e-06}, {"name": "EduLite 05", "peak": 6.0, "rated": 1.8, "rpm": 430.0, "mass": 0.242, "ratio": 9.0, "d": 0.046, "h": 0.044, "J": 7.609999999999999e-06}, {"name": "AKE60-8", "peak": 12.5, "rated": 5.0, "rpm": 240.0, "mass": 0.26, "ratio": 8.0, "d": 0.069, "h": 0.025, "J": 6.474e-05}, {"name": "RobStride 00", "peak": 14.0, "rated": 5.0, "rpm": 315.0, "mass": 0.31, "ratio": 10.0, "d": 0.057, "h": 0.051, "J": 9.999999999999999e-06}, {"name": "AK70-10", "peak": 24.8, "rated": 8.3, "rpm": 480.0, "mass": 0.521, "ratio": 10.0, "d": 0.089, "h": 0.05025, "J": 7.535e-05}];
