// A push-and-glide trot on slippery ground, with no graphics code. A simplified stand-in for the trained policy: a point mass whose feet can only push
// or brake with friction times weight. These rules and numbers come from the project's code: diagonal leg clocks at 1.5 + |speed| Hz, the speed target
// gaining 0.5 μg and braking at 0.9 μg using the estimated friction, and the command kept within 0.5 m/s of the present speed.
// Turning while sliding follows its carving rule: turning sideways and braking share one friction budget, and at least half the budget keeps braking.
// yaw turns +x toward -z. The rest is assumed.
export const G = 9.81, HX = .1934, HY = .142, FOOT = .022, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (v, to, k) => v + (to - v) * Math.min(1, k);
export function glide(mu = .12) {
  const S = { mu, cmd: 0, turn: 0, w: 0, yaw: 0, z: 0, turned: 0, roll: 0, guess: .5, v: 0, vt: 0, x: 0, phase: 0, brace: 0, sliding: false, acc: 0, slid: 0, last: 0, from: 0, y: .31, pitch: 0, feet: [[HX, -HY, 0], [HX, HY, .5], [-HX, -HY, .5], [-HX, HY, 0]].map(([x, z, o]) => ({ hx: x, hz: z, z, o, x, y: 0, vg: 0, state: 'stand' })) };
  const tick = h => {
    const cmd = clamp(S.cmd, Math.min(S.v, 0) - .5, Math.max(S.v, 0) + .5), lim = Math.max(.02, S.guess) * G, up = Math.abs(cmd) > Math.abs(S.vt) && cmd * S.vt >= 0, rate = up ? Math.min(.5 * lim, 2) : Math.min(.9 * lim, 5); S.vt += clamp(cmd - S.vt, -rate * h, rate * h);
    const was = S.sliding; S.sliding = Math.abs(S.cmd) < .2 && Math.abs(S.v) > (was ? .02 : .35); if (S.sliding && !was) { S.slid = S.turned = 0; S.from = S.v; } if (was && !S.sliding) S.last = S.slid;
    const grip = S.mu * G, budget = S.sliding ? .95 * grip : grip, cap = budget * (S.sliding ? Math.sqrt(.75) : .8) / Math.max(1e-3, Math.abs(S.v)); S.w = ease(S.w, S.sliding || Math.abs(S.v) > .2 ? clamp(S.turn, -cap, cap) : 0, 12 * h); S.w = clamp(S.w, -cap, cap);
    const along = Math.sqrt(Math.max(0, budget ** 2 - (S.v * S.w) ** 2)); let want = (S.vt - S.v) * 8; if (S.sliding) want = -Math.sign(S.v) * along; const a = clamp(want, -along, along), slip = S.sliding ? 0 : clamp((want - a) * .12, -.8, .8), v0 = S.v; S.v += a * h; if (S.sliding && v0 * S.v < 0) S.v = 0; S.acc = ease(S.acc, a, 10 * h); S.yaw += S.w * h; S.x += S.v * Math.cos(S.yaw) * h; S.z -= S.v * Math.sin(S.yaw) * h; if (S.sliding) S.turned += S.w * h; if (S.sliding) S.slid += Math.abs(S.v) * h;
    // Friction only shows while feet slide or push close to their limit, so at rest the guess stays where it was
    S.guess = clamp(ease(S.guess, S.mu, h * (S.sliding ? 5 : 1.4 * Math.abs(S.v) > .1 ? 1.4 * clamp(Math.abs(a) / grip, 0, 1) + .12 : 0)), .02, 1.5);
    const f = Math.min(4, 1.5 + Math.abs(S.vt)), go = ss(.05, .3, Math.max(Math.abs(S.vt), Math.abs(cmd) > .2 ? Math.abs(S.v) + .1 : 0)); S.phase = (S.phase + f * h) % 1; S.brace = ease(S.brace, S.sliding ? 1 : 0, 9 * h);
    const vs = S.v + slip, A = clamp(vs / (4 * f), -.16, .16), rise = .06 * ss(.12, .5, S.guess) + .003;
    for (const q of S.feet) {
      const p = (S.phase + q.o) % 1, push = p < .5; let r, y = 0; const side = -S.w * q.hx / (4 * f); if (push) r = A * (1 - 4 * p); else { const u = 2 * p - 1; r = -A * (2 * u ** 3 - 3 * u * u + 1) - 2 * A * (u ** 3 - 2 * u * u + u) + A * (3 * u * u - 2 * u ** 3) - 2 * A * (u ** 3 - u * u); y = rise * Math.sin(Math.PI * u) ** 2 * go; }
      const b = S.brace, dir = Math.sign(S.v || S.from || 1), hold = (q.hx * dir > 0 ? .085 : .02) * dir, x = q.hx + r * go * (1 - b) + hold * b - .015, was = q.x; q.x = x; q.y = y * (1 - b); q.z = q.hz * (1 + .1 * b) + (A ? r / A : 0) * clamp(side, -.05, .05) * go * (1 - b); q.vg = S.v + (x - was) / h; q.state = b > .5 ? 'slide' : go < .3 ? 'stand' : push ? 'push' : q.y > .012 ? 'air' : 'glide';
    }
    S.y = ease(S.y, .31 - .035 * S.brace, 10 * h) ; S.pitch = ease(S.pitch, clamp(S.acc * .035, -.05, .05) + .045 * S.brace * Math.sign(S.v || 1), 8 * h); S.roll = ease(S.roll, clamp(-S.v * S.w * .06, -.13, .13), 8 * h); S.bob = .005 * go * (1 - S.brace) * Math.cos(4 * Math.PI * S.phase);
  };
  // Where a slide from here would end, as [x, z] points
  S.ahead = (n = 40) => { let v = S.v, x = S.x, z = S.z, y = S.yaw; const b = .95 * S.mu * G, h = Math.abs(v) / b / n * 1.4, out = [[x, z]]; for (let i = 0; i < n && v * S.v > 0; i++) { const c = b * Math.sqrt(.75) / Math.max(1e-3, Math.abs(v)), w = clamp(S.turn, -c, c), a = Math.sqrt(Math.max(0, b * b - (v * w) ** 2)); y += w * h; x += v * Math.cos(y) * h; z -= v * Math.sin(y) * h; v -= Math.sign(S.v) * a * h; out.push([x, z]); } return out; };
  S.step = dt => { const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n; i++) tick(dt / n); }; S.bob = 0; return S;
}
