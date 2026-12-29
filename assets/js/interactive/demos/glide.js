// A push-and-glide trot on slippery ground, with no graphics code. A simplified stand-in for the trained policy: a point mass whose feet can only push
// or brake with friction times weight. These rules and numbers come from the project's code: diagonal leg clocks at 1.5 + |speed| Hz, the speed target
// gaining 0.5 μg and braking at 0.9 μg using the estimated friction, and the command kept within 0.5 m/s of the present speed.
// Turning while sliding follows its carving rule: turning sideways and braking share one friction budget, and at least half the budget keeps braking.
// yaw turns +x toward -z. The rest is assumed.
// Shoves and drops: a shove changes the body's sideways speed at once, and friction alone takes it away. A drop is a free fall onto springy legs, and the feet can only
// grip with friction times the load on them at that moment. The feet step to the capture point, u·sqrt(height / g). The model has no way to tip over.
export const G = 9.81, HX = .1934, HY = .142, FOOT = .022, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (v, to, k) => v + (to - v) * Math.min(1, k);
export function glide(mu = .12) {
  const S = { mu, cmd: 0, u: 0, spin: 0, h: 0, vh: 0, c: 0, vc: 0, load: 1, ground: 1, lift: 0, hang: 0, rr: 0, vr: 0, pr: 0, vp: 0, upset: false, since: 0, steady: null, air: false, fell: 0, turn: 0, w: 0, yaw: 0, z: 0, turned: 0, roll: 0, guess: .5, v: 0, vt: 0, x: 0, phase: 0, brace: 0, sliding: false, acc: 0, slid: 0, last: 0, from: 0, y: .31, pitch: 0, feet: [[HX, -HY, 0], [HX, HY, .5], [-HX, -HY, .5], [-HX, HY, 0]].map(([x, z, o]) => ({ hx: x, hz: z, z, o, x, y: 0, vg: 0, state: 'stand' })) };
  const tick = h => {
    // Up and down: lifted, let go, caught by the legs
    if (S.hang > 0) { S.hang -= h; S.h = ease(S.h, S.lift, 7 * h); S.air = true; S.vh = 0; S.load = 0; if (S.hang <= 0) { S.fell = S.h; S.steady = null; S.upset = true; S.since = 0; } }
    else if (S.air) { S.vh -= G * h; S.h += S.vh * h; S.load = 0; if (S.h <= 0) { S.h = 0; S.air = false; S.vc = S.vh; S.vh = 0; S.vp += S.v * .25; } }
    else { const ac = -256 * S.c - 17 * S.vc; S.vc += ac * h; S.c = clamp(S.c + S.vc * h, -.15, .03); S.load = clamp(1 + ac / G, 0, 6); }
    S.ground = ease(S.ground, S.air ? 0 : S.c < -.03 ? .25 : 1, (S.air ? 14 : 6) * h); if (!S.air) { S.vr += (-190 * S.rr - 13 * S.vr) * h; S.vp += (-190 * S.pr - 13 * S.vp) * h; S.rr = clamp(S.rr + S.vr * h, -.3, .3); S.pr = clamp(S.pr + S.vp * h, -.25, .25); }
    if (S.upset && !S.air) { S.since += h; if (Math.abs(S.u) < .04 && Math.abs(S.rr) + Math.abs(S.pr) < .015 && Math.abs(S.c) < .006 && Math.abs(S.spin) < .05 && (S.sliding || Math.abs(S.v - S.vt) < .2)) { S.upset = false; S.steady = S.since; } }
    const cmd = clamp(S.cmd, Math.min(S.v, 0) - .5, Math.max(S.v, 0) + .5), lim = Math.max(.02, S.guess) * G, up = Math.abs(cmd) > Math.abs(S.vt) && cmd * S.vt >= 0, rate = up ? Math.min(.5 * lim, 2) : Math.min(.9 * lim, 5); S.vt += clamp(cmd - S.vt, -rate * h, rate * h);
    const was = S.sliding; S.sliding = Math.abs(S.cmd) < .2 && Math.abs(S.v) > (was ? .02 : .35); if (S.sliding && !was) { S.slid = S.turned = 0; S.from = S.v; } if (was && !S.sliding) S.last = S.slid;
    const hold = S.mu * G * S.load, lat = Math.min(.7 * hold, Math.abs(S.u) / h), grip = Math.max(1e-6, Math.sqrt(hold ** 2 - lat ** 2)); S.u -= Math.sign(S.u) * lat * h; S.spin -= clamp(S.spin, -3 * hold * h, 3 * hold * h); const budget = S.sliding ? .95 * grip : grip, cap = budget * (S.sliding ? Math.sqrt(.75) : .8) / Math.max(1e-3, Math.abs(S.v)); S.w = ease(S.w, S.sliding || Math.abs(S.v) > .2 ? clamp(S.turn, -cap, cap) : 0, 12 * h); S.w = clamp(S.w, -cap, cap);
    const along = Math.sqrt(Math.max(0, budget ** 2 - (S.v * S.w) ** 2)); let want = (S.vt - S.v) * 8; if (S.sliding) want = -Math.sign(S.v) * along; const a = clamp(want, -along, along), slip = S.sliding ? 0 : clamp((want - a) * .12, -.8, .8), v0 = S.v; S.v += a * h; if (S.sliding && v0 * S.v < 0) S.v = 0; S.acc = ease(S.acc, a, 10 * h); S.yaw += (S.w + S.spin) * h; S.x += (S.v * Math.cos(S.yaw) + S.u * Math.sin(S.yaw)) * h; S.z += (S.u * Math.cos(S.yaw) - S.v * Math.sin(S.yaw)) * h; if (S.sliding) S.turned += S.w * h; if (S.sliding) S.slid += Math.abs(S.v) * h;
    // Friction only shows while feet slide or push close to their limit, so at rest the guess stays where it was
    S.guess = clamp(ease(S.guess, S.mu, (S.air ? 0 : h) * (S.sliding ? 5 : 1.4 * Math.abs(S.v) > .1 ? 1.4 * clamp(Math.abs(a) / grip, 0, 1) + .12 : 0)), .02, 1.5);
    const f = Math.min(4, 1.5 + Math.max(Math.abs(S.vt), Math.min(2, 2 * Math.abs(S.u)))), go = S.ground * ss(.05, .3, Math.max(Math.abs(S.vt), Math.abs(cmd) > .2 ? Math.abs(S.v) + .1 : 0, S.sliding ? 0 : 1.6 * Math.abs(S.u) - .05)); S.phase = (S.phase + f * h) % 1; S.brace = ease(S.brace, S.sliding ? 1 : 0, 9 * h);
    const reach = clamp(S.u * Math.sqrt(.31 / G), -.15, .15), splay = 1 + clamp(-S.c * 1.6, 0, .25) * (1.3 - Math.min(1, S.mu)) + .12 * (1 - S.ground), vs = S.v + slip, A = clamp(vs / (4 * f), -.16, .16), rise = .06 * ss(.12, .5, S.guess) + .003;
    for (const q of S.feet) {
      const p = (S.phase + q.o) % 1, push = p < .5; let r, y = 0; const side = -S.w * q.hx / (4 * f); if (push) r = A * (1 - 4 * p); else { const u = 2 * p - 1; r = -A * (2 * u ** 3 - 3 * u * u + 1) - 2 * A * (u ** 3 - 2 * u * u + u) + A * (3 * u * u - 2 * u ** 3) - 2 * A * (u ** 3 - u * u); y = rise * Math.sin(Math.PI * u) ** 2 * go; }
      const b = S.brace, dir = Math.sign(S.v || S.from || 1), hold = (q.hx * dir > 0 ? .085 : .02) * dir, x = q.hx + r * go * (1 - b) + hold * b - .015, was = q.x; q.x = x; q.y = y * (1 - b); q.lean = ease(q.lean ?? 0, reach, (push ? 5 : 22) * h); q.z = q.hz * (1 + .1 * b) * splay + q.lean * (1 - .6 * b) + (A ? r / A : 0) * clamp(side, -.05, .05) * go * (1 - b); q.vg = S.air ? 0 : Math.hypot(S.v + (x - was) / h, S.u); q.state = S.air ? 'air' : b > .5 || (Math.abs(S.u) > .12 && q.y < .012) ? 'slide' : go < .3 ? 'stand' : push ? 'push' : q.y > .012 ? 'air' : 'glide';
    }
    S.y = ease(S.y, .31 - .035 * S.brace, 10 * h) ; S.pitch = ease(S.pitch, clamp(S.acc * .035, -.05, .05) + .045 * S.brace * Math.sign(S.v || 1), 8 * h); S.roll = ease(S.roll, clamp(-S.v * S.w * .06, -.13, .13), 8 * h); S.tall = S.y + S.c + .02 * (1 - S.ground) * (S.air ? 1 : 0); S.bob = .005 * go * (1 - S.brace) * Math.cos(4 * Math.PI * S.phase);
  };
  // dv: sideways m/s, + to the robot's right. at: how far ahead of the middle it lands, which also turns the robot a little
  S.shove = (dv, at = .05) => { S.u += dv; S.vr += dv * 1.9; S.spin -= dv * at * 9; S.upset = true; S.since = 0; S.steady = null; };
  S.drop = (height, tilt = .1) => { S.lift = height; S.hang = 1.1; S.rr = tilt; S.pr = -tilt * .6; S.vr = S.vp = 0; };
  // Where a slide from here would end, as [x, z] points
  S.ahead = (n = 40) => { let v = S.v, x = S.x, z = S.z, y = S.yaw; const b = .95 * S.mu * G, h = Math.abs(v) / b / n * 1.4, out = [[x, z]]; for (let i = 0; i < n && v * S.v > 0; i++) { const c = b * Math.sqrt(.75) / Math.max(1e-3, Math.abs(v)), w = clamp(S.turn, -c, c), a = Math.sqrt(Math.max(0, b * b - (v * w) ** 2)); y += w * h; x += v * Math.cos(y) * h; z -= v * Math.sin(y) * h; v -= Math.sign(S.v) * a * h; out.push([x, z]); } return out; };
  S.step = dt => { if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n; i++) tick(dt / n); }; S.bob = 0; S.tall = S.y; return S;
}
