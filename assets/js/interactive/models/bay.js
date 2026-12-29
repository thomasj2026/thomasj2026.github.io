// Waimea Bay on the north shore of Oʻahu, lit for the time of day, shaped after photos taken from the road above it: the long curve of sand, the jumping rock,
// the green hill behind the beach and the palm-lined point with the church tower. An impression, not a survey: it is about a third of real size.
// The sky, trees, rock, sand and grass come from photos and scans by Poly Haven (public domain, see assets/models/bay/CREDITS.txt).
import { THREE } from '../stage.js';
import { sea } from './sea.js';
import { M, part, box, cyl, Q } from './parts.js';
const base = new URL('../../../models/bay/', import.meta.url), ver = new URL(import.meta.url).search;
const photo = async (f, srgb = true, tile = true) => { const x = await new THREE.TextureLoader().loadAsync(base + f + ver); x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (tile) x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; return x; };
const { sin, cos, PI, abs, min, max, hypot, floor, exp } = Math, ss = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); }, noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
const shoreX = z => shore(z); export { shoreX };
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

function land(n, T) {
  const X0 = -90, X1 = 100, Z0 = -150, Z1 = 36, g = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Q), p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), kind = new Float32Array(p.count * 2), c = new THREE.Color(), K = h => new THREE.Color(h), S = { dry: K('#f0cd98'), wet: K('#a98458'), floor: K('#e0d2a8'), rock: K('#3a332d'), g1: K('#22370f'), g2: K('#2f4214'), g3: K('#182a0d'), dirt: K('#7d6242') };
  const zw = v => mix(Z1, Z0, v ** 1.25); // finer near the visitor
  for (let i = 0; i < p.count; i++) {
    const x = mix(X0, X1, p.getX(i) + .5), z = zw(.5 - p.getZ(i)), a = beachIn(x, z), b = pointIn(x, z), d = max(a, b), y = ground(x, z); p.setXYZ(i, x, y, z); uv.setXY(i, x / 2.4, z / 2.4); const f = fbm(x * .22, z * .22);
    if (d < .9) c.copy(S.wet).lerp(S.floor, ss(-.4, -3, d)); else c.copy(S.wet).lerp(S.dry, ss(.9, 3.4, d + 1.4 * (f - .5)));
    if (b > -3 && b > a - 3) { const k = S.rock.clone().lerp(S.g1, ss(3, 7, d + 3 * (f - .5))); c.lerp(k, ss(-3, -.4, b) * ss(-3, 0, b - a)); }
    const v = max(ss(25, 32, a + 9 * (f - .5)) * ss(16, 9, z), ss(15, 18, z) * ss(0, 4, a), ss(1.9, 2.9, y + .8 * (f - .5)) * ss(16, 9, z) * ss(18, 24, a)); if (v > 0) { const q = fbm(x * .1 + 5, z * .1, 5), t = S.g3.clone().lerp(S.g1, ss(.3, .5, q)).lerp(S.g2, ss(.48, .68, q)); const gully = ss(.62, .72, fbm(x * .16, y * .55 + 3)); t.lerp(S.dirt, gully * .3); c.lerp(t, v); }
    col.set([c.r, c.g, c.b], i * 3); kind[i * 2] = max(v, ss(-1, 1, b) * ss(-1, 1, b - a)); kind[i * 2 + 1] = ss(3.2, .8, d) * (b > a ? 0 : 1);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); { const nn = g.attributes.normal; if (nn.getY(0) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.computeVertexNormals(); } }
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 2));
  // Photo detail over the painted colours: two scales of sand or grass so the tiling does not show, and a film of water where waves reach
  const film = { value: new THREE.Color().setRGB(.42, .62, .80) }, mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: 0, normalMap: T.sandN, normalScale: new THREE.Vector2(.85, .85) });
  mt.onBeforeCompile = s => { s.uniforms.tS = { value: T.sand }; s.uniforms.tG = { value: T.grass }; s.uniforms.uFilm = film; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 kind;varying vec2 vKind;varying vec3 vLand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=kind;vLand=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tS,tG;uniform vec3 uFilm;varying vec2 vKind;varying vec3 vLand;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{vec2 q=vLand.xz;vec3 a=texture2D(tS,q*.31).rgb/vec3(.33,.25,.19),b=texture2D(tS,q.yx*.043+.3).rgb/vec3(.33,.25,.19);vec3 c=texture2D(tG,q*.42).rgb/vec3(.20,.16,.05),e=texture2D(tG,q.yx*.061).rgb/vec3(.20,.16,.05);float la=dot(a,vec3(.33)),lb=dot(b,vec3(.33));vec3 sand=vec3(mix(1.,la,.8)*mix(1.,lb,.9));diffuseColor.rgb*=mix(sand,clamp(mix(vec3(1.),c,.7)*mix(vec3(1.),e,.5),.4,1.7),vKind.x);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.34,vKind.y);')
      .replace('#include <opaque_fragment>', '{vec3 V=normalize(vViewPosition);float F=pow(1.-max(dot(normal,V),0.),4.);outgoingLight=mix(outgoingLight,uFilm,F*.55*vKind.y);}\n#include <opaque_fragment>'); };
  const m = new THREE.Mesh(g, mt); m.receiveShadow = true; m.film = film.value; return m;
}
// Terrain height and distance from the shore, for the colour and foam of the water.
function bed() { const n = 200, x0 = -90, z0 = -110, s = 150, d = new Uint16Array(n * n * 2), H = THREE.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + (i + .5) / n * s, z = z0 + (j + .5) / n * s; d[(j * n + i) * 2] = H(ground(x, z)); d[(j * n + i) * 2 + 1] = H(max(-60, min(60, inland(x, z)))); } const t = new THREE.DataTexture(d, n, n, THREE.RGFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { tex: t, at: new THREE.Vector4(x0, z0, 1 / s, 1 / s) }; }

// A scanned boulder, turned and stretched into the jumping rock and the lava shelf. The lava photo is projected from three sides, so it never stretches.
async function boulder(file) { const b = await (await fetch(base + file + ver)).arrayBuffer(), [nv, ni] = new Uint32Array(b, 0, 2), k = new Float32Array(b, 8, 1)[0], q = new Int16Array(b, 12, nv * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q, v => v * k), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 12 + nv * 6 + (4 - nv * 6 % 4) % 4, ni), 1)); g.translate(0, -.32, 0); g.computeVertexNormals(); return g; }
function lava(T, far) { // far: one texture read instead of twelve, for rocks that are always distant
  const m = new THREE.MeshStandardMaterial({ color: '#a89a90', roughness: .9, envMapIntensity: 0 });
  m.customProgramCacheKey = () => 'lava' + !!far; m.onBeforeCompile = s => { s.uniforms.tR = { value: T.rock }; s.uniforms.tN = { value: T.rockN }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt,vUp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=M*instanceMatrix;\n#endif\nvAt=(M*vec4(transformed,1.)).xyz;vUp=normalize(mat3(M)*(objectNormal/vec3(dot(M[0].xyz,M[0].xyz),dot(M[1].xyz,M[1].xyz),dot(M[2].xyz,M[2].xyz))));}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tR,tN;varying vec3 vAt,vUp;vec3 tri(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}')
      .replace('#include <color_fragment>', `vec3 wg=pow(abs(normalize(vUp)),vec3(4.));wg/=wg.x+wg.y+wg.z;vec3 rk=${far ? 'texture2D(tR,vec2(vAt.x+vAt.z*.6,vAt.y*1.2+vAt.z*.5)*.23).rgb*1.25' : 'tri(tR,vAt*.23,wg)*.65+tri(tR,vAt*.071+.4,wg)*.6'};float gl=dot(rk,vec3(.3,.5,.2));rk=mix(vec3(gl),rk,.8);
float wet=smoothstep(1.,.25,vAt.y+.35*(gl*6.-1.));diffuseColor.rgb*=rk*2.1*mix(1.,.36,wet)*mix(.75,1.15,smoothstep(.2,3.6,vAt.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.06,.018),.55*smoothstep(.75,.3,vAt.y)*wet*smoothstep(.1,.5,vUp.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.35,wet);')
      .replace('#include <normal_fragment_maps>', far ? '' : '{vec3 b=(tri(tN,vAt*.23,wg)-vec3(.5,.5,1.))*1.5+(tri(tN,vAt*.071+.4,wg)-vec3(.5,.5,1.))*1.3;normal=normalize(normal+(viewMatrix*vec4(b.x*(1.-wg.x)+b.y*wg.x*.0,b.y,b.x*wg.x+b.y*wg.y,0.)).xyz);}'); };
  return m;
}
function stones(geo, m, list) { const o = new THREE.InstancedMesh(geo, m, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach(([x, y, z, a, b, c, r], i) => { e.set(r * .7 % .5 - .2, r * 2.4, r * 1.3 % .5 - .25); M4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(a, b, c)); o.setMatrixAt(i, M4); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }

function palm() { // trunk with the crown in vertex colours
  const c = new THREE.CatmullRomCurve3([[0, -.3, 0], [.25, 1.6, 0], [.75, 3.4, .05], [1.05, 5, 0]].map(q => new THREE.Vector3(...q))), t = new THREE.TubeGeometry(c, 12, .1, 7).toNonIndexed(), pos = [], col = [], K = (h, n) => { const k = new THREE.Color(h); for (let i = 0; i < n; i++) col.push(k.r, k.g, k.b); }; t.deleteAttribute('uv'); pos.push(...t.attributes.position.array); K('#8d7a62', t.attributes.position.count);
  for (let f = 0; f < 19; f++) { const a = f * 2.4 + .3 * hash(f, 1), up = .75 + 1.05 * hash(f, 5) - (f % 3 === 0 ? 1 : 0), L = 1.75 + .5 * hash(f, 2), at = s => [cos(a) * s * L * (1 - .1 * s), up * s * 1.05 - (1.2 + .35 * hash(f, 9)) * s * s, sin(a) * s * L * (1 - .1 * s)]; const px = -sin(a), pz = cos(a), sh = f % 3 === 0 ? '#7d7f3c' : hash(f, 7) > .5 ? '#4c7029' : '#3a5f22';
    for (let i = 0; i < 9; i++) { const o = at(i / 9), q = at((i + 1) / 9), w = .022 * (1 - i / 10); pos.push(1.05 + o[0] - px * w, 5 + o[1], o[2] - pz * w, 1.05 + o[0] + px * w, 5 + o[1], o[2] + pz * w, 1.05 + q[0], 5 + q[1], q[2]); K('#8d9550', 3); }
    for (let i = 2; i < 40; i++) { const s = i / 40, o = at(s), q = at(s + .018), z = at(min(1.05, s + .13)), w = (.5 * sin(PI * min(1, s * .86 + .12)) + .03) * (.85 + .3 * hash(i, f)); for (const e of [-1, 1]) { const dr = w * (.42 + .5 * hash(f, i + e)); pos.push(1.05 + o[0], 5 + o[1], o[2], 1.05 + q[0], 5 + q[1], q[2], 1.05 + z[0] + px * w * e, 5 + z[1] - dr, z[2] + pz * w * e); K(hash(i, f + 3) > .8 ? '#6f8638' : sh, 3); } } }
  for (let i = 0; i < 6; i++) { const n = new THREE.IcosahedronGeometry(.13, 1); n.deleteAttribute('uv'); n.translate(1.05 + .2 * cos(i * 1.1), 4.86 - .05 * (i % 2), .2 * sin(i * 1.1)); pos.push(...n.attributes.position.array); K(i % 2 ? '#7d7a35' : '#5e4a2c', n.attributes.position.count); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// Trees are photos of scanned trees on cards that turn to face the camera. The top half of the picture is colour and the bottom half is the cut-out.
const CELL = [[3.5, 2.3], [3.2, 2.3], [3.5, 2.1], [2.9, 2.55], [2.7, 2.55], [3.5, 2.4], [3.1, 2], [3.4, 2.6]], TOP = [.7, .68, .58, 1, 1, .64, .66, .8]; // half width and centre height of each picture, metres
function grove(tex, list, fog) { // list: [x, z, scale, cell, tint, sink]
  const n = list.length, g = new THREE.InstancedBufferGeometry(), at = new Float32Array(n * 4), pic = new Float32Array(n * 4), tint = new Float32Array(n * 3), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  list.sort((a, b) => b[1] - a[1]);
  list.forEach(([x, z, s, k, col, sink = 0], i) => { const [R, cy] = CELL[k]; at.set([x, ground(x, z) + (cy - R - sink) * s, z, R * s], i * 4); pic.set([k % 4, k >> 2, hash(i, 6) > .5 ? 1 : -1, TOP[k]], i * 4); c.set(col); tint.set([c.r, c.g, c.b], i * 3); }); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('pic', new THREE.InstancedBufferAttribute(pic, 4)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { t: { value: 0 }, uTint: { value: new THREE.Color('#ffffff') }, map: { value: tex }, fogC: { value: fog.color }, fogA: { value: new THREE.Vector2(fog.near, fog.far) } },
    vertexShader: 'attribute vec4 at,pic;attribute vec3 tint;uniform float t;varying vec2 vU;varying vec3 vT;varying float vF,vH;void main(){float py=position.y*pic.w;vec2 d=normalize(cameraPosition.xz-at.xz);vec3 r=vec3(d.y,0.,-d.x);float sway=sin(t*1.1+at.x*.7+at.z*.4)*.018*at.w*py*py;vec3 p=at.xyz+r*(position.x*at.w+sway)+vec3(0.,py*2.*at.w,0.);vec4 v=viewMatrix*vec4(p,1.);vF=-v.z;vH=py;vT=tint;vU=vec2((pic.x+.5+position.x*pic.z*.485)/4.,(pic.y+1.-.012-py*.976)/2.);gl_Position=projectionMatrix*v;}',
    fragmentShader: `uniform sampler2D map;uniform vec3 fogC,uTint;uniform vec2 fogA;varying vec2 vU;varying vec3 vT;varying float vF,vH;void main(){vec2 u=vec2(vU.x,1.-vU.y*.5);float a=pow(texture2D(map,u-vec2(0.,.5)).r,.4545);vec2 q=fwidth(vU)*vec2(2048.,1024.);float lod=max(0.,log2(max(q.x,q.y)));a*=1.+lod*.3;a=clamp((a-.5)/max(fwidth(a),.0001)+.5,0.,1.);if(a<.02)discard;
vec3 k=texture2D(map,u).rgb*vT*mix(.42,1.12,smoothstep(.12,.62,vH));gl_FragColor=vec4(k*1.25*uTint,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb=mix(gl_FragColor.rgb,pow(fogC,vec3(.4545)),smoothstep(fogA.x,fogA.y,vF)*.9);}` })); m.frustumCulled = false; return m;
}
function scatter(geo, m, spots) { const o = new THREE.InstancedMesh(geo, m, spots.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(); spots.forEach(([x, z, s, a, k, y], i) => { e.set(0, a, 0); M4.compose(new THREE.Vector3(x, (y ?? ground(x, z)) - .06, z), q.setFromEuler(e), new THREE.Vector3(s, s, s)); o.setMatrixAt(i, M4); if (k) o.setColorAt(i, c.set(k)); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; }

function sky(tex) { // photo of a trade-wind sky, turned so its sun sits where the scene's sun is
  return new THREE.Mesh(new THREE.SphereGeometry(330, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 }, map: { value: tex }, lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, cl: { value: new THREE.Vector3() }, gw: { value: new THREE.Vector3() }, sd: { value: new THREE.Vector3(0, 1, 0) }, day: { value: 1 }, star: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform float t,day,star;uniform vec3 lo,hi,cl,gw,sd;uniform sampler2D map;
void main(){vec3 n=normalize(d);float e=asin(clamp(n.y,-1.,1.))*57.2958,u=atan(n.x,-n.z)/6.283185+t*.00012;vec3 k=texture2D(map,vec2(fract(u),clamp((e+2.29)/65.92,.045,.995))).rgb,ph=k;
float bl=smoothstep(.06,.34,k.b-k.r);k=mix(pow(k*1.22,vec3(.8)),k*vec3(.62,1.22,1.30),bl);k=mix(k,vec3(.74,.87,.94),.8*exp(-max(e,0.)*.2));
if(day<.999){float s=max(dot(n,sd),0.),cd=(1.-smoothstep(.04,.30,ph.b-ph.r))*smoothstep(0.,7.,e),L=dot(ph,vec3(.33));vec3 a=mix(lo,hi,pow(smoothstep(-1.,36.,e),.7));a+=gw*(pow(s,5.)*.22+pow(s,60.)*.3)*(1.-star*.55);
a=mix(a,cl*(.42+.72*L)+gw*pow(s,9.)*.25*(1.-star*.6),cd*mix(.8,.6,star));
if(star>.01){vec3 q=n*150.,c=floor(q);float r=fract(sin(dot(c,vec3(127.1,311.7,74.7)))*43758.5);a+=vec3(.95,.97,1.)*star*(1.-cd)*step(.985,r)*smoothstep(.34,.05,length(fract(q)-.5))*(.35+.65*fract(r*913.))*smoothstep(1.,14.,e);
vec2 m=vec2(dot(n,normalize(cross(sd,vec3(0.,1.,0.)))),n.y-sd.y);a=mix(a,vec3(.97,.96,.90)*(.9+.1*sin(m.x*170.+1.+2.*sin(m.y*120.))*sin(m.y*150.+1.7*sin(m.x*90.))),star*smoothstep(.0215,.0195,length(m))*step(0.,dot(n,sd)));}
else a=mix(a,min(gw*1.15+.25,vec3(1.)),smoothstep(.9990,.9994,s)*.95);k=mix(a,k,day);}
gl_FragColor=vec4(k,1.);}` }));
}
function ridge() { // Kaʻena side of the coast, far off in the haze
  const p = [], ix = [], n = 90; for (let i = 0; i <= n; i++) { const u = i / n, a = -1.75 + 1.65 * u, h = (20 * ss(1, .2, u) + 3) * (.5 + .9 * fbm(i * .09, 4, 5)) * ss(0, .3, 1 - u), x = 300 * sin(a), z = -300 * cos(a); p.push(x, -2, z, x, h, z); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: new THREE.Vector3(.72, .85, .92) }, b: { value: new THREE.Vector3(.55, .70, .81) } }, vertexShader: 'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(a,b,smoothstep(0.,16.,h)),1.);}' }));
}

export async function bay(small, fog) {
  const [skyT, trees, rock, rockN, sand, sandN, grass, stone, pebble] = await Promise.all([photo('sky.jpg', false, false), photo('trees.webp', true, false), photo('rock.jpg'), photo('rock-n.jpg', false), photo('sand.jpg'), photo('sand-n.jpg', false), photo('grass.jpg'), boulder('rock.bin'), boulder('rock-far.bin')]), P = { rock, rockN, sand, sandN, grass }; skyT.wrapS = THREE.RepeatWrapping; skyT.generateMipmaps = false; skyT.minFilter = THREE.LinearFilter;
  const g = new THREE.Group(), rnd = (i => () => hash(++i, 4.2))(1), rockM = lava(P), frond = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide, envMapIntensity: 0 });
  g.sky = sky(skyT); const far = ridge(), sand0 = land(small ? 130 : 220, P); g.add(g.sky, far, sand0);
  const b = bed(), w = sea(420, small ? 130 : 200, '#0c86a0', '#9fcfe4', { zenith: '#2f79c4', sun: SUN, sunColor: '#fff0d0', crest: '#3fc3bd', bed: b }); w.amp = 1.1; g.add(w); g.water = w;
  // The jumping rock, with boulders trailing off toward the sand
  g.add(stones(stone, rockM, [[1.2, .2, -7, 6.2, 6.6, 4.8, .4], [5.8, 0, -6.2, 5.2, 5.6, 4.4, 2.1], [-3, -.2, -7.8, 4.2, 4.3, 3.6, 3.6], [9.4, -.2, -5.6, 3.6, 2.9, 3, 4.7], [3.2, -.4, -4.2, 4, 2.3, 2.6, 5.9], [-6.4, -.5, -7.2, 2.2, 1.9, 2, 7.3], [12.4, -.3, -4.7, 2.1, 1.6, 1.9, 8.2], [14.6, 0, -3.6, 1.2, .9, 1.1, 9.6]]));
  // Lava shelf round the far point
  const shelf = stones(pebble, lava(P, true), Array.from({ length: small ? 26 : 52 }, (_, i) => { const x = -62 + i * (small ? 2.9 : 1.45) + 1.4 * rnd(), z = -79 + 3 * (rnd() - .5) + (x < -56 ? -4 * rnd() : 0); return [x, -.25, z, 1.5 + 1.3 * rnd(), 1 + .9 * rnd(), 1.5 + 1.2 * rnd(), i * 1.7]; })); shelf.castShadow = false; g.add(shelf);
  const greens = ['#ffffff', '#e8f0d0', '#d2e6c0', '#f6efc4', '#bfd6ae', '#e4d9a6'], pick = () => greens[rnd() * greens.length | 0], thick = () => [0, 1, 2, 5, 6, 6, 1][rnd() * 7 | 0], hill = [], N = small ? 1200 : 2700; let guard = 0;
  while (hill.length < N && guard++ < 24000) { const x = -56 + rnd() * 130, z = -128 + rnd() * 132, a = beachIn(x, z), p = pointIn(x, z), e = max(a - 28, p - 3.5); if (e > 4 * rnd() && ground(x - 1.5, z + 3) < ground(x, z) + .5) hill.push([x, z, .5 + .55 * rnd() * rnd() + (p > a ? .12 : 0), thick(), pick(), .12]); }
  for (let i = 0; i < 46; i++) { const z = 4 - i * 2.1, x = shore(z) + 27.5 + 3 * rnd(); if (z > -88) hill.push([x, z, .75 + .45 * rnd(), [3, 7, 3, 4][i % 4], pick(), 0], [x + 1.4, z + 1, .5 + .2 * rnd(), thick(), pick(), .1]); } // trees shading the top of the beach
  const woods = grove(trees, hill, fog); g.add(woods);
  const palms = []; for (let i = 0; i < (small ? 14 : 30); i++) { const x = -54 + rnd() * 62, z = -85 - rnd() * 7; palms.push([x, z, .8 + .55 * rnd(), rnd() * 6]); } for (const [x, z, s, a] of [[37, -7, 1.15, 2.4], [39.5, -9, 1.3, .4], [36, -13, 1.05, 3.6], [44, -34, 1.2, 1], [46, -38, 1.35, 4], [41, -52, 1.1, 2], [30, -72, 1.2, 5], [24, -78, 1, 1.4]]) palms.push([x, z, s, a]); const trees2 = scatter(palm(), frond, palms); trees2.castShadow = !small; g.add(trees2);
  // Church tower on the point
  const wall = M('#d9cbb0', { roughness: .9, envMapIntensity: 0 }), dark = M('#4a4038', { envMapIntensity: 0 }), red = M('#a4553a', { roughness: .8, envMapIntensity: 0 }), T = new THREE.Group(); T.add(part(box(2.6, 9, 2.6), wall, [0, 4.5, 0]), part(box(3, .3, 3), wall, [0, 9.1, 0]), part(new THREE.ConeGeometry(2.3, 1.1, 4).rotateY(PI / 4), red, [0, 9.8, 0])); for (const s of [-1, 1]) T.add(part(box(.55, 1.5, 2.7), dark, [s * .6, 7.8, 0]), part(box(2.7, 1.5, .55), dark, [0, 7.8, s * .6])); T.position.set(-8, ground(-8, -90), -90); T.rotation.y = .3; g.add(T);
  // Lifeguard tower, flags, umbrellas, towels and boards on the sand
  const wood = M('#9c7b55', { roughness: .85, envMapIntensity: 0 }), yel = M('#e8b52e', { envMapIntensity: 0 }), rd = M('#d2402c', { envMapIntensity: 0, side: THREE.DoubleSide }), L = new THREE.Group(); for (const x of [-.9, .9]) for (const z of [-.9, .9]) L.add(part(cyl(.07, 2.2, 8), wood, [x, 1, z])); L.add(part(box(2.4, .1, 2.4), wood, [0, 2, 0]), part(box(1.9, 1.3, 1.9), yel, [0, 2.75, 0]), part(box(2.6, .1, 2.6), rd, [0, 3.55, 0]), part(box(1.92, .5, 1.3), dark, [-.02, 2.95, 0]), part(box(.7, .06, 2.4), wood, [-1.7, 1, 0], [0, 0, .8])); L.position.set(31, ground(31, -56), -56); g.add(L);
  const cone = (() => { const p = [], c = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, b = (i + 1) / 16 * 2 * PI, k = (i >> 1) % 2 ? 1 : .0; let r0 = 0, y0 = 1.94; for (const [r, y] of [[.36, 1.89], [.7, 1.76], [1, 1.54]]) { const v = (q, u, w) => p.push(cos(q) * u, w, sin(q) * u); v(a, r0, y0); v(b, r, y); v(a, r, y); if (r0) { v(a, r0, y0); v(b, r0, y0); v(b, r, y); } for (let n = 0; n < (r0 ? 6 : 3); n++) c.push(...(k ? [1, 1, 1] : [.82, .82, .82])); r0 = r; y0 = y; } } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); o.computeVertexNormals(); return o; })(), pole = cyl(.025, 1.7, 6).translate(0, .8, 0), towel = box(.8, .03, 1.7), hues = ['#ff6b4a', '#ffb81c', '#2fa7a0', '#f3efe4', '#2f6fb0', '#e8559a'], sp = [], tw = []; for (let i = 0; i < 34; i++) { const z = 2 - i * 2.05, x = shore(z) + 5 + 10 * rnd(); if (hypot(x - 36, z + 30) < 8 || hypot(x - 24, z + 14) < 5) continue; sp.push([x, z, .9 + .25 * rnd(), rnd() * 6, hues[rnd() * 6 | 0]]); tw.push([x + .9, z + .4, 1, rnd() * 3, hues[rnd() * 6 | 0], ground(x + .9, z + .4) + .09]); }
  const flat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .8, side: THREE.DoubleSide, envMapIntensity: 0 }); const cloth = flat.clone(); cloth.vertexColors = true; g.add(scatter(cone, cloth, sp), scatter(pole, wall, sp.map(q => q.slice(0, 4))), scatter(towel, flat, tw));
  const bs = new THREE.SphereGeometry(1, 20, 10).scale(.27, .04, 1.25); for (const [x, z, a, c] of [[20.5, -10.5, .4, '#f6f1e2'], [21.4, -10.2, .5, '#ffb81c'], [28, -24, 1.2, '#2fa7a0'], [31.8, -37, 2, '#ff6b4a']]) { const o = part(bs, M(c, { roughness: .25 }), [x, ground(x, z) + .07, z], [0, a, .03]); g.add(o); }
  for (const [x, z] of [[17.5, -6], [22.5, -33]]) g.add(part(cyl(.03, 2.4, 6), wall, [x, ground(x, z) + 1.1, z]), part(new THREE.PlaneGeometry(.8, .5), rd, [x + .4, ground(x, z) + 2, z]));
  // Shrubs on the bluff the first view looks over
  const near = []; for (let i = 0; i < 70; i++) { const x = 5 + rnd() * 14, z = 14.5 + rnd() * 5; near.push([x, z, .3 + .25 * rnd(), thick(), pick(), .1]); } const front = grove(trees, near, fog); g.add(front);
  // Colours for the hour, from daylight.js. Things drawn without lights get their colours here.
  const rgb = (v, c, k = 1) => { const q = c.clone().convertLinearToSRGB(); return v.set(q.r * k, q.g * k, q.b * k); }, a0 = new THREE.Vector3(.72, .85, .92), b0 = new THREE.Vector3(.55, .70, .81);
  g.light = o => {
    const u = g.sky.material.uniforms, r = far.material.uniforms; rgb(u.lo.value, o.low); rgb(u.hi.value, o.high); rgb(u.cl.value, o.cloud); rgb(u.gw.value, o.glow); u.sd.value.copy(o.sun); u.day.value = o.day; u.star.value = o.star;
    rgb(r.a.value, o.low, .92).lerp(a0, o.day); rgb(r.b.value, o.fog, .9).lerp(b0, o.day); fog.color.copy(o.fog); w.u.uSky.value.copy(o.edge); w.u.uZen.value.copy(o.top); w.u.uSun.value.copy(o.sun); w.u.uSunC.value.copy(o.glow); w.u.uTint.value.copy(o.tint); w.u.uCrest.value.set('#3fc3bd').multiply(o.tint);
    for (const q of [woods, front]) q.material.uniforms.uTint.value.copy(o.tint).convertLinearToSRGB().lerp(o.tint, .68); // lifted, so shaded leaves are not darker than the hill behind them
    rockM.emissive.copy(o.hemi).multiplyScalar(.022 * (1 - o.day));
    sand0.film.setRGB(.42, .62, .80).multiply(o.tint); dark.emissive.set('#ffb45e'); dark.emissiveIntensity = o.lamp * 1.6;
  };
  g.update = t => { w.update(t); for (const o of [g.sky, woods, front]) o.material.uniforms.t.value = t; }; return g;
}
