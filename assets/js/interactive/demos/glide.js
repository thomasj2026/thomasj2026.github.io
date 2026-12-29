// A push-and-glide trot on slippery ground, with no graphics code. A simplified stand-in for the trained policy: a point mass whose feet can only push
// or brake with friction times weight. These rules and numbers come from the project's code: diagonal leg clocks at 1.5 + |speed| Hz, the speed target
// gaining 0.5 μg and braking at 0.9 μg using the estimated friction, and the command kept within 0.5 m/s of the present speed.
// Turning while sliding follows its carving rule: turning sideways and braking share one friction budget, and at least half the budget keeps braking.
// yaw turns +x toward -z. The rest is assumed.
// Shoves and drops: a shove changes the body's sideways speed at once, and friction alone takes it away. A drop is a free fall onto springy legs, and the feet can only
// grip with friction times the load on them at that moment. The model has no way to tip over.
// A tilted landing on a slippery floor also kicks the robot sideways, and its first steps slip again.
// Legs after a shove or a landing: each foot carries its share of the load. It skids outward when its leg leans further than friction can hold (tan(lean) > μ), a spring
// at the hip pulls it back, and once it is too far from where it should be it takes a quick step there: under the hip, shifted to the capture point u·sqrt(height / g).
export const G = 9.81, HX = .1934, HY = .142, FOOT = .022, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (v, to, k) => v + (to - v) * Math.min(1, k);
export function glide(mu = .12) {
  const S = { mu, cmd: 0, u: 0, spin: 0, h: 0, vh: 0, c: 0, vc: 0, load: 1, ground: 1, lift: 0, hang: 0, rr: 0, vr: 0, pr: 0, vp: 0, upset: false, since: 0, steady: null, air: false, fell: 0, turn: 0, w: 0, yaw: 0, z: 0, turned: 0, roll: 0, guess: .5, v: 0, vt: 0, x: 0, phase: 0, brace: 0, sliding: false, acc: 0, slid: 0, last: 0, from: 0, y: .31, pitch: 0, feet: [[HX, -HY, 0], [HX, HY, .5], [-HX, -HY, .5], [-HX, HY, 0]].map(([x, z, o]) => ({ hx: x, hz: z, z, o, x, y: 0, vg: 0, state: 'stand', px: x, pz: z, py: 0, sx: 0, sz: 0, up: 0, rest: 0, ax: 0, az: 0, bx: 0, bz: 0, n: 1 })), wild: 0, low: 0 };
  const legs = h => {
    const mu = S.mu, stick = clamp(mu / .4, .1, 1), on = S.upset || S.air ? 1 : 0; S.wild = ease(S.wild, on, (on ? 40 : 7) * h); let sum = 0;
    const roll = S.rr + S.roll, pitch = S.pr + S.pitch, tall = Math.max(.14, S.tall), cap = Math.sqrt(.31 / G), dir = Math.sign(S.v || S.from || 1);
    for (const q of S.feet) {
      const sx = Math.sign(q.hx), sz = Math.sign(q.hz), b = S.brace, homeX = q.hx - .015 + (q.hx * dir > 0 ? .085 : .02) * dir * b, homeZ = q.hz * (1 + .1 * b);
      if (S.wild < .02) { q.px = q.x; q.pz = q.z; q.py = q.y; q.sx = q.sz = q.up = 0; continue; }
      if (S.air) { // hanging: the legs dangle and paddle. Falling: they reach down and out to meet the floor. The whole robot is tilted, so one corner is lower
        const hung = S.hang > 0, w = 9 * S.t + q.o * 6.28 + sx, tx = homeX + (hung ? .045 * Math.sin(w) - .02 * sx : .03 * sx), tz = homeZ + (hung ? -.022 * sz : .034 * sz); q.px = ease(q.px, tx, 12 * h); q.pz = ease(q.pz, tz, 12 * h);
        q.py = ease(q.py, q.px * Math.sin(pitch) - q.pz * Math.sin(roll) + (hung ? .022 * (1 + Math.cos(w)) : 0), 18 * h); q.sx = q.sz = 0; q.up = 0; q.rest = 0; continue;
      }
      const goX = homeX + clamp(S.v * .07 * stick, -.09, .09), goZ = sz * Math.max(.035, sz * (homeZ + clamp(S.u * cap * 1.15, -.15, .15)));
      if (q.up > 0) { // a quick step
        q.up -= h / q.T; const k = 1 - Math.max(0, q.up), e = k * k * (3 - 2 * k); q.px = q.ax + (goX - q.ax) * e; q.pz = q.az + (goZ - q.az) * e; q.py = q.H * Math.sin(Math.PI * k); if (q.up <= 0) { q.up = 0; q.py = 0; q.rest = 0; q.sx = .12 * S.v * (1 - stick) + .16 * S.skid * sx * Math.random(); q.sz = .25 * S.u * (1 - stick) + .42 * S.skid * sz * (.5 + Math.random()); } continue;
      }
      q.py = ease(q.py, 0, 32 * h); q.rest += h; q.n = clamp(S.load * (1 + 3.5 * roll * sz - 3 * pitch * sx), 0, 6);
      for (const [p, v, home, hip] of [['px', 'sx', homeX, q.hx], ['pz', 'sz', homeZ, q.hz]]) { const lean = (q[p] - hip) / tall, over = Math.max(0, Math.abs(lean) - mu), a = G * q.n * over * Math.sign(lean) * 4.5 - 26 * (1 - stick) * (q[p] - home) - Math.sign(q[v]) * Math.min(Math.abs(q[v]) / h, mu * G * q.n * 1.5) - 3 * q[v]; q[v] = clamp(q[v] + a * h, -2.2, 2.2); }
      q.px += (q.sx - S.v * stick) * h; q.pz += (q.sz - S.u * stick) * h; q.px = q.hx + clamp(q.px - q.hx, -.17, .17); q.pz = q.hz + clamp(q.pz - q.hz, -.16, .16); if (q.pz * sz < .03) q.pz = .03 * sz; sum += ((q.px - q.hx) ** 2 + (q.pz - q.hz) ** 2) / 4;
    }
    // Which foot steps next: the one furthest out of place, never two on the same side or the same end at once
    if (S.wild >= .02 && !S.air && S.c > -.075) { let best = null, far = S.sliding ? .07 : .035; for (const q of S.feet) { if (q.up > 0 || q.rest < .05) continue; if (S.feet.some(r => r !== q && r.up > 0 && (r.hx === q.hx || r.hz === q.hz))) continue; const gx = q.hx - .015 + clamp(S.v * .07 * stick, -.09, .09), sz = Math.sign(q.hz), gz = sz * Math.max(.035, sz * (q.hz + clamp(S.u * cap * 1.15, -.15, .15))), d = Math.hypot(q.px - gx, q.pz - gz); if (d > far) { far = d; best = q; } } if (best) { best.up = 1; best.ax = best.px; best.az = best.pz; best.T = clamp(.12 + far * .45, .13, .19); best.H = .035 + clamp(far * .3, 0, .035); } }
    S.low = ease(S.low, S.wild * (.31 - Math.sqrt(Math.max(.04, .0961 - sum)) + (S.air ? 0 : .03 * (1 - stick))), 16 * h);
  };
  const tick = h => {
    S.t = (S.t || 0) + h; S.skid = (S.skid || 0) * Math.exp(-h / .5);
    // Up and down: lifted, let go, caught by the legs
    if (S.hang > 0) { S.hang -= h; S.h = ease(S.h, S.lift, 7 * h); S.air = true; S.vh = 0; S.load = 0; if (S.hang <= 0) { S.fell = S.h; S.steady = null; S.upset = true; S.since = 0; } }
    else if (S.air) { S.vh -= G * h; S.h += S.vh * h; S.load = 0; if (S.h <= 0) { S.h = 0; S.air = false; S.vc = S.vh; S.vh = 0; S.vp += S.v * .25; const ice = 1 - clamp(S.mu / .4, .1, 1); S.skid = -S.vc * ice; S.u -= S.vc * S.rr * 1.3 * ice; } }
    else { const ac = -256 * S.c - 17 * S.vc; S.vc += ac * h; S.c = clamp(S.c + S.vc * h, -.15, .03); S.load = clamp(1 + ac / G, 0, 6); }
    S.ground = ease(S.ground, S.air ? 0 : S.c < -.03 ? .25 : 1, (S.air ? 14 : 6) * h); if (!S.air) { S.vr += (-190 * S.rr - 13 * S.vr) * h; S.vp += (-190 * S.pr - 13 * S.vp) * h; S.rr = clamp(S.rr + S.vr * h, -.3, .3); S.pr = clamp(S.pr + S.vp * h, -.25, .25); }
    if (S.upset && !S.air) { S.since += h; if (S.since > .3 && S.skid < .5 && S.feet.every(q => q.up > 0 ? Math.abs(S.v) > .2 : Math.hypot(q.sx, q.sz) < .3 && Math.abs(q.pz - q.hz) < .045 && (Math.abs(S.v) > .2 || Math.hypot(q.px - q.hx, q.pz - q.hz) < .06 + .06 * S.brace)) && Math.abs(S.u) < .04 && Math.abs(S.rr) + Math.abs(S.pr) < .015 && Math.abs(S.c) < .006 && Math.abs(S.spin) < .05 && (S.sliding || Math.abs(S.v - S.vt) < .2)) { S.upset = false; S.steady = S.since; } }
    const cmd = clamp(S.cmd, Math.min(S.v, 0) - .5, Math.max(S.v, 0) + .5), lim = Math.max(.02, S.guess) * G, up = Math.abs(cmd) > Math.abs(S.vt) && cmd * S.vt >= 0, rate = up ? Math.min(.5 * lim, 2) : Math.min(.9 * lim, 5); S.vt += clamp(cmd - S.vt, -rate * h, rate * h);
    const was = S.sliding; S.sliding = Math.abs(S.cmd) < .2 && Math.abs(S.v) > (was ? .02 : .35); if (S.sliding && !was) { S.slid = S.turned = 0; S.from = S.v; } if (was && !S.sliding) S.last = S.slid;
    const hold = S.mu * G * S.load, lat = Math.min(.7 * hold, Math.abs(S.u) / h), grip = Math.max(1e-6, Math.sqrt(hold ** 2 - lat ** 2)); S.u -= Math.sign(S.u) * lat * h; S.spin -= clamp(S.spin, -3 * hold * h, 3 * hold * h); const budget = S.sliding ? .95 * grip : grip, cap = budget * (S.sliding ? Math.sqrt(.75) : .8) / Math.max(1e-3, Math.abs(S.v)); S.w = ease(S.w, S.sliding || Math.abs(S.v) > .2 ? clamp(S.turn, -cap, cap) : 0, 12 * h); S.w = clamp(S.w, -cap, cap);
    const along = Math.sqrt(Math.max(0, budget ** 2 - (S.v * S.w) ** 2)); let want = (S.vt - S.v) * 8; if (S.sliding) want = -Math.sign(S.v) * along; const a = clamp(want, -along, along), slip = S.sliding ? 0 : clamp((want - a) * .12, -.8, .8), v0 = S.v; S.v += a * h; if (S.sliding && v0 * S.v < 0) S.v = 0; S.acc = ease(S.acc, a, 10 * h); S.yaw += (S.w + S.spin) * h; S.x += (S.v * Math.cos(S.yaw) + S.u * Math.sin(S.yaw)) * h; S.z += (S.u * Math.cos(S.yaw) - S.v * Math.sin(S.yaw)) * h; if (S.sliding) S.turned += S.w * h; if (S.sliding) S.slid += Math.abs(S.v) * h;
    // Friction only shows while feet slide or push close to their limit, so at rest the guess stays where it was
    S.guess = clamp(ease(S.guess, S.mu, (S.air ? 0 : h) * (S.sliding ? 5 : 1.4 * Math.abs(S.v) > .1 ? 1.4 * clamp(Math.abs(a) / grip, 0, 1) + .12 : 0)), .02, 1.5);
    const f = Math.min(4, 1.5 + Math.max(Math.abs(S.vt), Math.min(2, 2 * Math.abs(S.u)))), go = S.ground * ss(.05, .3, Math.max(Math.abs(S.vt), Math.abs(cmd) > .2 ? Math.abs(S.v) + .1 : 0, S.sliding ? 0 : 1.6 * Math.abs(S.u) - .05)); S.phase = (S.phase + f * h) % 1; S.brace = ease(S.brace, S.sliding ? 1 : 0, 9 * h);
    const stick = clamp(S.mu / .4, .1, 1), vs = S.v + slip, A = clamp(vs / (4 * f), -.16, .16), rise = .06 * ss(.12, .5, S.guess) + .003;
    legs(h); const W = S.wild;
    for (const q of S.feet) {
      const p = (S.phase + q.o) % 1, push = p < .5; let r, y = 0; const side = -S.w * q.hx / (4 * f); if (push) r = A * (1 - 4 * p); else { const u = 2 * p - 1; r = -A * (2 * u ** 3 - 3 * u * u + 1) - 2 * A * (u ** 3 - 2 * u * u + u) + A * (3 * u * u - 2 * u ** 3) - 2 * A * (u ** 3 - u * u); y = rise * Math.sin(Math.PI * u) ** 2 * go; }
      const b = S.brace, dir = Math.sign(S.v || S.from || 1), hold = (q.hx * dir > 0 ? .085 : .02) * dir, x = q.hx + r * go * (1 - b) + hold * b - .015, was = q.x, wasZ = q.z; q.x = x; q.y = y * (1 - b); q.z = q.hz * (1 + .1 * b) + (A ? r / A : 0) * clamp(side, -.05, .05) * go * (1 - b); if (W >= .02) { q.x += (q.px - q.x) * W; q.y += (q.py - q.y) * W; q.z += (q.pz - q.z) * W; } q.gx = S.v + (q.x - was) / h; q.gz = S.u + (q.z - wasZ) / h; q.vg = S.air ? 0 : Math.hypot(q.gx, q.gz); q.state = S.air ? 'air' : W > .4 ? (q.up > 0 || q.py > .012 ? 'air' : Math.hypot(S.v * (1 - stick) + q.sx, S.u * (1 - stick) + q.sz) > .12 ? 'slide' : 'push') : b > .5 || (Math.abs(S.u) > .12 && q.y < .012) ? 'slide' : go < .3 ? 'stand' : push ? 'push' : q.y > .012 ? 'air' : 'glide';
    }
    S.y = ease(S.y, .31 - .035 * S.brace, 10 * h) ; S.pitch = ease(S.pitch, clamp(S.acc * .035, -.05, .05) + .045 * S.brace * Math.sign(S.v || 1), 8 * h); S.roll = ease(S.roll, clamp(-S.v * S.w * .06, -.13, .13), 8 * h); S.tall = S.y + S.c - S.low + .02 * (1 - S.ground) * (S.air ? 1 : 0); S.bob = .005 * go * (1 - S.brace) * Math.cos(4 * Math.PI * S.phase);
  };
  // dv: sideways m/s, + to the robot's right. at: how far ahead of the middle it lands, which also turns the robot a little
  S.shove = (dv, at = .05) => { if (S.wild < .02) { S.wild = .03; for (const q of S.feet) { q.px = q.x; q.pz = q.z; q.py = q.y; q.up = 0; q.rest = 1; } } S.u += dv; S.vr += dv * 3; for (const q of S.feet) { const l = clamp(S.mu / .4, .1, 1); q.sz -= dv * (1 - l) * (.75 + .5 * Math.random()); q.sx += (Math.random() - .5) * .5 * (1 - l); } S.spin -= dv * at * 9; S.upset = true; S.since = 0; S.steady = null; };
  S.drop = (height, tilt = .1) => { S.lift = height; S.hang = 1.1; S.rr = tilt; S.pr = -tilt * .6; S.vr = S.vp = 0; };
  // Where a slide from here would end, as [x, z] points
  S.ahead = (n = 40) => { let v = S.v, x = S.x, z = S.z, y = S.yaw; const b = .95 * S.mu * G, h = Math.abs(v) / b / n * 1.4, out = [[x, z]]; for (let i = 0; i < n && v * S.v > 0; i++) { const c = b * Math.sqrt(.75) / Math.max(1e-3, Math.abs(v)), w = clamp(S.turn, -c, c), a = Math.sqrt(Math.max(0, b * b - (v * w) ** 2)); y += w * h; x += v * Math.cos(y) * h; z -= v * Math.sin(y) * h; v -= Math.sign(S.v) * a * h; out.push([x, z]); } return out; };
  S.step = dt => { if (!(dt > 0)) return; const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n; i++) tick(dt / n); }; S.bob = 0; S.tall = S.y; return S;
}
