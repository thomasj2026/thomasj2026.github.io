// A push-and-glide trot on slippery ground, with no graphics code. A simplified stand-in for the trained policy: a point mass whose feet can only push
// or brake with friction times weight. These rules and numbers come from the project's code: diagonal leg clocks at 1.5 + |speed| Hz, the speed target
// gaining 0.5 μg and braking at 0.9 μg using the estimated friction, and the command kept within 0.5 m/s of the present speed. The rest is assumed.
export const G = 9.81, HX = .1934, HY = .142, FOOT = .022, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = (v, to, k) => v + (to - v) * Math.min(1, k);
export function glide(mu = .12) {
  const S = { mu, cmd: 0, guess: .5, v: 0, vt: 0, x: 0, phase: 0, brace: 0, sliding: false, acc: 0, slid: 0, last: 0, from: 0, y: .31, pitch: 0, feet: [[HX, -HY, 0], [HX, HY, .5], [-HX, -HY, .5], [-HX, HY, 0]].map(([x, z, o]) => ({ hx: x, z, o, x, y: 0, vg: 0, state: 'stand' })) };
  const tick = h => {
    const cmd = clamp(S.cmd, Math.min(S.v, 0) - .5, Math.max(S.v, 0) + .5), lim = Math.max(.02, S.guess) * G, up = Math.abs(cmd) > Math.abs(S.vt) && cmd * S.vt >= 0, rate = up ? Math.min(.5 * lim, 2) : Math.min(.9 * lim, 5); S.vt += clamp(cmd - S.vt, -rate * h, rate * h);
    const was = S.sliding; S.sliding = Math.abs(S.cmd) < .2 && Math.abs(S.v) > (was ? .02 : .35); if (S.sliding && !was) { S.slid = 0; S.from = S.v; } if (was && !S.sliding) S.last = S.slid;
    let want = (S.vt - S.v) * 8; const grip = S.mu * G; if (S.sliding) want = -Math.sign(S.v) * .95 * grip; const a = clamp(want, -grip, grip), slip = S.sliding ? 0 : clamp((want - a) * .12, -.8, .8), v0 = S.v; S.v += a * h; if (S.sliding && v0 * S.v < 0) S.v = 0; S.acc = ease(S.acc, a, 10 * h); S.x += S.v * h; if (S.sliding) S.slid += Math.abs(S.v) * h;
    // Friction only shows while feet slide or push close to their limit, so at rest the guess stays where it was
    S.guess = clamp(ease(S.guess, S.mu, h * (S.sliding ? 5 : 1.4 * Math.abs(S.v) > .1 ? 1.4 * clamp(Math.abs(a) / grip, 0, 1) + .12 : 0)), .02, 1.5);
    const f = Math.min(4, 1.5 + Math.abs(S.vt)), go = ss(.05, .3, Math.max(Math.abs(S.vt), Math.abs(cmd) > .2 ? Math.abs(S.v) + .1 : 0)); S.phase = (S.phase + f * h) % 1; S.brace = ease(S.brace, S.sliding ? 1 : 0, 9 * h);
    const vs = S.v + slip, A = clamp(vs / (4 * f), -.16, .16), rise = .06 * ss(.12, .5, S.guess) + .003;
    for (const q of S.feet) {
      const p = (S.phase + q.o) % 1, push = p < .5; let r, y = 0; if (push) r = A * (1 - 4 * p); else { const u = 2 * p - 1; r = -A * (2 * u ** 3 - 3 * u * u + 1) - 2 * A * (u ** 3 - 2 * u * u + u) + A * (3 * u * u - 2 * u ** 3) - 2 * A * (u ** 3 - u * u); y = rise * Math.sin(Math.PI * u) ** 2 * go; }
      const b = S.brace, dir = Math.sign(S.v || S.from || 1), hold = (q.hx * dir > 0 ? .085 : .02) * dir, x = q.hx + r * go * (1 - b) + hold * b - .015, was = q.x; q.x = x; q.y = y * (1 - b); q.vg = S.v + (x - was) / h; q.state = b > .5 ? 'slide' : go < .3 ? 'stand' : push ? 'push' : q.y > .012 ? 'air' : 'glide';
    }
    S.y = ease(S.y, .31 - .035 * S.brace, 10 * h) ; S.pitch = ease(S.pitch, clamp(S.acc * .035, -.05, .05) + .045 * S.brace * Math.sign(S.v || 1), 8 * h); S.bob = .005 * go * (1 - S.brace) * Math.cos(4 * Math.PI * S.phase);
  };
  S.step = dt => { const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n; i++) tick(dt / n); }; S.bob = 0; return S;
}
