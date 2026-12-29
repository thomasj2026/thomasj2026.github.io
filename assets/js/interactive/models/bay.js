// Waimea Bay on the north shore of Oʻahu, shaped after photos taken from the road above it: the long curve of sand, the jumping rock,
// the green hill behind the beach and the palm-lined point with the church tower. An impression, not a survey: it is about a third of real size.
import { THREE } from '../stage.js';
import { sea } from './sea.js';
import { M, part, box, cyl, Q } from './parts.js';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
const { sin, cos, PI, abs, min, max, hypot, floor, exp } = Math, ss = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); }, noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
export const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let k = 0; k < n; k++) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= .5; } return s; };
export const SUN = [-.5, .6, .72];

const shore = z => 4 + 16 * sin(PI * min(1, max(0, (12 - z) / 95))); // x of the waterline along the beach
const beachIn = (x, z) => x - shore(z), pointIn = (x, z) => min(-79 - z + 3.4 * (fbm(x * .12, 2) - .5), x + 60 + 6 * (fbm(z * .15, 9) - .5));
export const inland = (x, z) => max(beachIn(x, z), pointIn(x, z)); // metres from the water, negative in the sea
export function ground(x, z) {
  const a = beachIn(x, z), b = pointIn(x, z), d = max(a, b); if (d < 0) return max(-7, d * .085 - .012 * d * d * ss(0, 14, -d) - .05);
  const sand = 1.5 * (1 - exp(-d * .1)) + .05 * (fbm(x * .7, z * .7) - .5) * ss(1, 6, d), rock = 1.7 * ss(0, 2.2, b) + .9 * (fbm(x * .5, z * .5) - .5) * ss(0, 3, b), f = fbm(x * .045, z * .045, 5);
  const hill = 25 * ss(30, 78, a + 10 * (f - .5)) * ss(14, -30, z), back = 21 * ss(-34, 62, x) * ss(4, 34, b), bluff = 6.6 * ss(13.5, 20, z) * ss(-1, 5, x);
  return (b > a ? rock : sand) + max(hill, back) * (.72 + .56 * f) + bluff;
}

function texture(n, f, u) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, u); t.anisotropy = 8; return t; }
function land(n) {
  const X0 = -90, X1 = 100, Z0 = -150, Z1 = 36, g = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Q), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), K = h => new THREE.Color(h), S = { dry: K('#e9cfa0'), wet: K('#a98556'), floor: K('#e6d9ae'), rock: K('#3b332c'), g1: K('#2f5220'), g2: K('#4d6029'), g3: K('#24451d'), dirt: K('#8a6844') };
  const zw = v => mix(Z1, Z0, v ** 1.25); // finer near the visitor
  for (let i = 0; i < p.count; i++) {
    const x = mix(X0, X1, p.getX(i) + .5), z = zw(.5 - p.getZ(i)), a = beachIn(x, z), b = pointIn(x, z), d = max(a, b), y = ground(x, z); p.setXYZ(i, x, y, z); uv.setXY(i, x / 3, z / 3); const f = fbm(x * .22, z * .22);
    if (d < .9) c.copy(S.wet).lerp(S.floor, ss(-.4, -3, d)); else c.copy(S.wet).lerp(S.dry, ss(.9, 3.4, d + 1.4 * (f - .5)));
    if (b > -3 && b > a - 3) { const k = S.rock.clone().lerp(S.g1, ss(3, 7, d + 3 * (f - .5))); c.lerp(k, ss(-3, -.4, b) * ss(-3, 0, b - a)); }
    const v = max(ss(25, 32, a + 9 * (f - .5)) * ss(16, 9, z), ss(15, 18, z) * ss(0, 4, a), ss(1.9, 2.9, y + .8 * (f - .5)) * ss(16, 9, z) * ss(18, 24, a)); if (v > 0) { const q = fbm(x * .1 + 5, z * .1, 5), t = S.g3.clone().lerp(S.g1, ss(.3, .5, q)).lerp(S.g2, ss(.48, .68, q)); const gully = ss(.62, .72, fbm(x * .16, y * .55 + 3)); t.lerp(S.dirt, gully * .3); c.lerp(t, v); }
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); { const nn = g.attributes.normal; if (nn.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } }
  const grain = texture(256, (x, s) => { const d = x.createImageData(s, s); for (let i = 0; i < d.data.length; i += 4) { const v = 238 + (hash(i, 3) - .5) * 34 - (hash(i, 8) > .985 ? 46 : 0); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }, 1);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: .95, envMapIntensity: 0 })); m.receiveShadow = true; return m;
}
// Terrain height and distance from the shore, for the colour and foam of the water.
function bed() { const n = 200, x0 = -90, z0 = -110, s = 150, d = new Uint16Array(n * n * 2), H = THREE.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + (i + .5) / n * s, z = z0 + (j + .5) / n * s; d[(j * n + i) * 2] = H(ground(x, z)); d[(j * n + i) * 2 + 1] = H(max(-60, min(60, inland(x, z)))); } const t = new THREE.DataTexture(d, n, n, THREE.RGFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { tex: t, at: new THREE.Vector4(x0, z0, 1 / s, 1 / s) }; }

const n3 = (x, y, z, n) => (fbm(x + z * .61, y + z * .47, n) + fbm(y * .9 - x * .37 + 11, z * 1.1 + x * .29 + 5, n)) / 2;
function crag(r, sy, seed, n = 14) { const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const id = Math.round(x * 5e3) + ',' + Math.round(y * 5e3) + ',' + Math.round(z * 5e3), hit = seen.get(id); if (hit) { p.setXYZ(i, ...hit); continue; } const s = seed * 3.1, a = n3(x * 1.8 + s, y * 1.8, z * 1.8, 3), b = abs(n3(x * 4 + s, y * 4, z * 4, 3) - .47), c = abs(n3(x * 9, y * 9 + s, z * 9, 2) - .37), k = .58 + .95 * a - 1.3 * max(0, .1 - b) + .26 * c; y = min(y, .7 + .3 * a); const o = [x * k * r[0], y * k * r[1] * sy, z * k * r[2]]; seen.set(id, o); p.setXYZ(i, ...o); } g.deleteAttribute('uv'); return g; }
function boulders(list, m) { const g = mergeGeometries(list.map(([x, y, z, a, b, c, s, n]) => crag([a, b, c], 1, s, n).rotateY(s * 2.4).translate(x, y, z))); g.computeVertexNormals(); const p = g.attributes.position, col = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { const y = p.getY(i), f = fbm(p.getX(i) * 1.3, p.getZ(i) * 1.3 + y); k.set('#231d1a').lerp(new THREE.Color('#6b5746'), ss(.4, .72, f) * ss(.3, 2.6, y)); if (y < .35) k.multiplyScalar(.55); for (let j = 0; j < 3; j++) col.set([k.r, k.g, k.b], (i + j) * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return part(g, m); }

function palm() { // trunk with the crown in vertex colours
  const c = new THREE.CatmullRomCurve3([[0, -.3, 0], [.25, 1.6, 0], [.75, 3.4, .05], [1.05, 5, 0]].map(q => new THREE.Vector3(...q))), t = new THREE.TubeGeometry(c, 12, .1, 7).toNonIndexed(), pos = [], col = [], K = (h, n) => { const k = new THREE.Color(h); for (let i = 0; i < n; i++) col.push(k.r, k.g, k.b); }; t.deleteAttribute('uv'); pos.push(...t.attributes.position.array); K('#8d7a62', t.attributes.position.count);
  for (let f = 0; f < 15; f++) { const a = f / 15 * 2 * PI + .3 * hash(f, 1), up = .55 + .75 * hash(f, 5) - (f % 3 === 0 ? .55 : 0), L = 1.7 + .5 * hash(f, 2), at = s => [cos(a) * s * L * (1 - .1 * s), up * s * 1.1 - 1.55 * s * s, sin(a) * s * L * (1 - .1 * s)]; const px = -sin(a), pz = cos(a), sh = hash(f, 7) > .5 ? '#5f8a34' : '#47732b';
    for (let i = 1; i < 20; i++) { const s = i / 20, o = at(s), q = at(s + .055), w = .42 * sin(PI * min(1, s * .92 + .1)) + .04; for (const e of [-1, 1]) { pos.push(1.05 + o[0], 5 + o[1], o[2], 1.05 + q[0], 5 + q[1], q[2], 1.05 + q[0] + px * w * e, 5 + q[1] - w * .45, q[2] + pz * w * e); K(s > .75 ? '#86a044' : sh, 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function bush() { // a crown of loose leaves over a few rounded lobes, lit as if it were solid
  const pos = [], nor = [], col = []; let q = 5; const r = () => hash(++q, 1.7);
  for (const [x, y, z, s, n] of [[0, .62, 0, .72, 130], [.55, .38, .2, .5, 72], [-.5, .42, .28, .52, 72], [.08, .36, -.5, .52, 64]]) for (let i = 0; i < n; i++) { const h = 1 - 1.75 * (i + .5) / n, a = i * 2.4, w = Math.sqrt(max(0, 1 - h * h)), N = [cos(a) * w, h, sin(a) * w], R = s * (.82 + .32 * r()), c = [x + N[0] * R, y + N[1] * R, z + N[2] * R], L = .095 + .1 * r(), f = r() * 6.3, k = (.5 + .5 * ss(-.7, .8, h)) * (.72 + .5 * r()); for (let e = 0; e < 3; e++) { const b = f + e * 2.1, u = L * (e ? 1 : 1.35); pos.push(c[0] + cos(b) * u, c[1] + sin(b) * u * .8, c[2] + sin(b * 1.7 + a) * u); nor.push(N[0], N[1] + .35, N[2]); col.push(k, k, k * .9); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function scatter(geo, m, spots) { const o = new THREE.InstancedMesh(geo, m, spots.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); spots.forEach(([x, z, s, a, k, y], i) => { e.set(0, a, 0); M4.compose(new THREE.Vector3(x, (y ?? ground(x, z)) - .06, z), q.setFromEuler(e), new THREE.Vector3(s, s, s)); o.setMatrixAt(i, M4); if (k) o.setColorAt(i, c.set(k)); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }

function sky() {
  return new THREE.Mesh(new THREE.SphereGeometry(330, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, sun: { value: new THREE.Vector3(...SUN).normalize() } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float t;uniform vec3 sun;
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*ns(p);p=p*2.07+vec2(5.3,1.7);a*=.5;}return s;}
void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 k=mix(vec3(.50,.74,.88),vec3(.09,.32,.72),pow(smoothstep(0.,.62,h),.7));
vec2 p=vec2(atan(n.x,-n.z)*2.5+t*.003,h*6.2/(1.+h));float q=fb(p+3.),e=fb(p+3.+vec2(-.05,.16)),c=smoothstep(.50,.62,q-.06*smoothstep(.35,.8,h));c*=smoothstep(.0,.07,h);float lit=clamp(.70+(q-e)*2.6,0.,1.);k=mix(k,mix(vec3(.50,.58,.67),vec3(1.05,1.03,.99),lit),c*.93);
float a=degrees(acos(clamp(dot(n,-sun),-1.,1.))),r=(a-40.2)/2.4;if(r>0.&&r<1.){vec3 w=clamp(abs(fract((1.-r)*.78+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);k+=w*.17*sin(r*3.1416)*smoothstep(0.,.05,h)*smoothstep(-.1,.35,n.x);}
gl_FragColor=vec4(k,1.);}` }));
}

export function bay(small) {
  const g = new THREE.Group(), rnd = (i => () => hash(++i, 4.2))(1), rockM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, flatShading: true, envMapIntensity: 0 }), leaf = new THREE.MeshLambertMaterial({ color: '#fff', vertexColors: true, side: THREE.DoubleSide }), frond = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, envMapIntensity: 0 });
  g.sky = sky(); g.add(g.sky, land(small ? 130 : 200));
  const b = bed(), w = sea(420, small ? 130 : 200, '#0c86a0', '#9fcfe4', { zenith: '#2f79c4', sun: SUN, sunColor: '#fff0d0', crest: '#3fc3bd', bed: b }); w.amp = 1.1; g.add(w); g.water = w;
  // The jumping rock, with boulders trailing off toward the sand
  g.add(boulders([[1.5, .5, -7, 5.4, 4.1, 3.3, 1.3, 36], [7, .3, -6.2, 4.6, 3.5, 3, 2.9, 32], [-3.6, .1, -7.6, 3, 2.4, 2.2, 4.1, 18], [11, 0, -5.4, 2.8, 2, 2, 5.7, 16], [4, 0, -4, 3, 1.7, 1.8, 7.7, 14], [-6.6, -.3, -7.2, 1.6, 1.3, 1.3, 8.8, 10], [13.6, .1, -4.4, 1.5, 1, 1.2, 9.4, 10]], rockM));
  // Lava shelf round the far point
  g.add(boulders(Array.from({ length: small ? 18 : 34 }, (_, i) => { const x = -62 + i * (small ? 4 : 2.2) + 2 * rnd(), z = -79 + 3 * (rnd() - .5) + (x < -56 ? -4 * rnd() : 0); return [x, -.1, z, 1.4 + rnd(), .9 + .6 * rnd(), 1.2 + rnd(), i * 1.7, 5]; }), rockM));
  const greens = ['#4d7a2c', '#5f8a34', '#3a6426', '#6f8d3c', '#2f5722', '#7d8a45'], pick = () => greens[rnd() * greens.length | 0], hill = [], N = small ? 700 : 2000; let guard = 0;
  while (hill.length < N && guard++ < 14000) { const x = -56 + rnd() * 130, z = -128 + rnd() * 132, a = beachIn(x, z), p = pointIn(x, z); if (max(a - 29, p - 3.5) > 4 * rnd()) hill.push([x, z, 1.1 + 1.9 * rnd() * rnd() + (p > a ? .4 : 0), rnd() * 6, pick()]); }
  const scrub = scatter(bush(), leaf, hill); scrub.castShadow = scrub.receiveShadow = false; g.add(scrub);
  const palms = []; for (let i = 0; i < (small ? 14 : 30); i++) { const x = -54 + rnd() * 62, z = -85 - rnd() * 7; palms.push([x, z, .8 + .55 * rnd(), rnd() * 6]); } for (const [x, z, s, a] of [[37, -7, 1.15, 2.4], [39.5, -9, 1.3, .4], [36, -13, 1.05, 3.6], [44, -34, 1.2, 1], [46, -38, 1.35, 4], [41, -52, 1.1, 2], [30, -72, 1.2, 5], [24, -78, 1, 1.4]]) palms.push([x, z, s, a]); g.add(scatter(palm(), frond, palms));
  // Church tower on the point
  const wall = M('#d9cbb0', { roughness: .9, envMapIntensity: 0 }), dark = M('#4a4038', { envMapIntensity: 0 }), red = M('#a4553a', { roughness: .8, envMapIntensity: 0 }), T = new THREE.Group(); T.add(part(box(2.6, 9, 2.6), wall, [0, 4.5, 0]), part(box(3, .3, 3), wall, [0, 9.1, 0]), part(new THREE.ConeGeometry(2.3, 1.1, 4).rotateY(PI / 4), red, [0, 9.8, 0])); for (const s of [-1, 1]) T.add(part(box(.55, 1.5, 2.7), dark, [s * .6, 7.8, 0]), part(box(2.7, 1.5, .55), dark, [0, 7.8, s * .6])); T.position.set(-8, ground(-8, -90), -90); T.rotation.y = .3; g.add(T);
  // Lifeguard tower, flags, umbrellas, towels and boards on the sand
  const wood = M('#9c7b55', { roughness: .85, envMapIntensity: 0 }), yel = M('#e8b52e', { envMapIntensity: 0 }), rd = M('#d2402c', { envMapIntensity: 0, side: THREE.DoubleSide }), L = new THREE.Group(); for (const x of [-.9, .9]) for (const z of [-.9, .9]) L.add(part(cyl(.07, 2.2, 8), wood, [x, 1, z])); L.add(part(box(2.4, .1, 2.4), wood, [0, 2, 0]), part(box(1.9, 1.3, 1.9), yel, [0, 2.75, 0]), part(box(2.6, .1, 2.6), rd, [0, 3.55, 0]), part(box(1.92, .5, 1.3), dark, [-.02, 2.95, 0]), part(box(.7, .06, 2.4), wood, [-1.7, 1, 0], [0, 0, .8])); L.position.set(31, ground(31, -56), -56); g.add(L);
  const cone = new THREE.ConeGeometry(1, .42, 10, 1, true).translate(0, 1.65, 0), pole = cyl(.025, 1.7, 6).translate(0, .8, 0), towel = box(.8, .03, 1.7), hues = ['#ff6b4a', '#ffb81c', '#2fa7a0', '#f3efe4', '#2f6fb0', '#e8559a'], sp = [], tw = []; for (let i = 0; i < 34; i++) { const z = 2 - i * 2.05, x = shore(z) + 5 + 10 * rnd(); if (hypot(x - 36, z + 30) < 8 || hypot(x - 24, z + 14) < 5) continue; sp.push([x, z, .9 + .25 * rnd(), rnd() * 6, hues[rnd() * 6 | 0]]); tw.push([x + .9, z + .4, 1, rnd() * 3, hues[rnd() * 6 | 0], ground(x + .9, z + .4) + .09]); }
  const flat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8, side: THREE.DoubleSide, envMapIntensity: 0 }); g.add(scatter(cone, flat, sp), scatter(pole, wall, sp.map(q => q.slice(0, 4))), scatter(towel, flat, tw));
  const bs = new THREE.SphereGeometry(1, 20, 10).scale(.27, .04, 1.25); for (const [x, z, a, c] of [[20.5, -10.5, .4, '#f6f1e2'], [21.4, -10.2, .5, '#ffb81c'], [28, -24, 1.2, '#2fa7a0'], [31.8, -37, 2, '#ff6b4a']]) { const o = part(bs, M(c, { roughness: .25 }), [x, ground(x, z) + .07, z], [0, a, .03]); g.add(o); }
  for (const [x, z] of [[17.5, -6], [22.5, -33]]) g.add(part(cyl(.03, 2.4, 6), wall, [x, ground(x, z) + 1.1, z]), part(new THREE.PlaneGeometry(.8, .5), rd, [x + .4, ground(x, z) + 2, z]));
  // Shrubs on the bluff the first view looks over
  const near = []; for (let i = 0; i < 70; i++) { const x = 5 + rnd() * 14, z = 14.5 + rnd() * 5; near.push([x, z, .6 + .7 * rnd(), rnd() * 6, pick()]); } g.add(scatter(bush(), leaf, near));
  g.update = t => { w.update(t); g.sky.material.uniforms.t.value = t; }; return g;
}
