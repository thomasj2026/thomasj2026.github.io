import { THREE } from '../stage.js';
import { part, cyl, Q } from './parts.js';
import { look, rbox } from '../looks.js';
import { loadCad } from '../cad.js';
// Shaft position of a propeller along x: the middle of its round end face. A three-blade bounding box is not centred on the shaft.
function hub(geometry, out) {
  const p = geometry.attributes.position, b = new THREE.Box3().setFromBufferAttribute(p), end = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).x < b.min.x + .002) end.expandByPoint(v);
  end.getCenter(out); out.x = (b.min.x + b.max.x) / 2;
}
// Split the long slivers of the CAD mesh on the bow, so shading can vary smoothly across them.
function refine(g, max = .06) {
  const P = Array.from(g.attributes.position.array), out = []; const len = (t, a, b) => Math.hypot(t[a] - t[b], t[a + 1] - t[b + 1], t[a + 2] - t[b + 2]);
  const cut = (t, d) => { const e = [len(t, 0, 3), len(t, 3, 6), len(t, 6, 0)], m = Math.max(...e); if (d > 9 || m < max || Math.max(t[0], t[3], t[6]) < .55) { out.push(...t); return; } const i = e.indexOf(m) * 3, a = t.slice(i, i + 3), b = t.slice((i + 3) % 9, (i + 3) % 9 + 3), c = t.slice((i + 6) % 9, (i + 6) % 9 + 3), h = a.map((v, k) => (v + b[k]) / 2); cut([...a, ...h, ...c], d + 1); cut([...h, ...b, ...c], d + 1); };
  for (let i = 0; i < P.length; i += 9) { // forward of the motor bays the hull is convex, so every face can be turned to look outward
    const t = P.slice(i, i + 9), [a, b, c, d, e, f, g1, h, k] = t, nx = (e - b) * (k - c) - (f - c) * (h - b), ny = (f - c) * (g1 - a) - (d - a) * (k - c), nz = (d - a) * (h - b) - (e - b) * (g1 - a);
    if (Math.min(a, d, g1) > -.1 && nx * ((a + d + g1) / 3 - .3) * .3 + ny * (b + e + h) / 3 + nz * (c + f + k) / 3 < 0) t.push(...t.splice(3, 3)); cut(t, 0);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.computeVertexNormals();
}
// Fair the shading of the hull skin: sample normals evenly over the surface, blur them over a few centimetres, read them back at each corner.
function fair(g, r = .03) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, at = v => Math.floor(v / r);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let t = 0; t < P.length; t += 9) {
    A.fromArray(P, t); B.fromArray(P, t + 3).sub(A); D.fromArray(P, t + 6).sub(A); n.crossVectors(B, D); const area = n.length() / 2; if (area < 1e-9) continue; n.normalize();
    const m = Math.min(24, Math.ceil(Math.sqrt(area) / (r * .4))), w = area / (m * m);
    for (let i = 0; i < m; i++) for (let j = 0; j < m - i; j++) { p.copy(A).addScaledVector(B, (i + .33) / m).addScaledVector(D, (j + .33) / m); const k = key(at(p.x), at(p.y), at(p.z)); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(p.x, p.y, p.z, n.x * w, n.y * w, n.z * w); }
  }
  const seen = new Map();
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2], id = `${x * 1e4 | 0},${y * 1e4 | 0},${z * 1e4 | 0},${Math.round(a * 3)},${Math.round(b * 3)},${Math.round(c * 3)}`; let o = seen.get(id);
    if (!o) {
      n.set(a, b, c).multiplyScalar(1e-6); const X = at(x), Y = at(y), Z = at(z);
      for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) { const q = cells.get(key(X + u, Y + v, Z + w)); if (q) for (let k = 0; k < q.length; k += 6) { const l = Math.hypot(q[k + 3], q[k + 4], q[k + 5]) || 1; if ((q[k + 3] * a + q[k + 4] * b + q[k + 5] * c) / l < .4) continue; const e = Math.exp(-((q[k] - x) ** 2 + (q[k + 1] - y) ** 2 + (q[k + 2] - z) ** 2) * 2.5 / (r * r)); n.x += q[k + 3] * e; n.y += q[k + 4] * e; n.z += q[k + 5] * e; } }
      n.normalize(); seen.set(id, o = [n.x, n.y, n.z]);
    }
    N[i] = o[0]; N[i + 1] = o[1]; N[i + 2] = o[2];
  }
}
// Hand-laid fibreglass under green gloss paint: slightly wavy, wet below the waterline, with the team's mark on the bow as in the photo.
function skin(u) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#14533f', roughness: .36, clearcoat: .75, clearcoatRoughness: .16, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vO,vW;uniform float uWet,uLine;uniform sampler2D uMark;uniform mat3 normalMatrix;
float h3(vec3 p){p=fract(p*.3183+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float lump(vec3 p){return n3(p*9.)*.0045+n3(p*26.)*.0011+n3(p*vec3(70.,18.,70.))*uWet*.0006;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wl=smoothstep(.1,-.01,vW.y-uLine+.05*n3(vO*14.)),wet=max(wl,uWet*smoothstep(.15,.6,n3(vO*vec3(24.,5.,24.))+uWet*.5));
diffuseColor.rgb*=(.84+.32*n3(vO*5.))*(1.-.35*wet);
{float g=smoothstep(.05,.0,abs(vO.y-.03))*n3(vO*40.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.085,.06),g*.55);}
{vec2 q=vec2(.5-vO.z/.2,(vO.y-.085)/.215);float a=texture2D(uMark,q).a*step(.55,vO.x)*step(.02,q.x)*step(q.x,.98)*step(.02,q.y)*step(q.y,.98);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.84),a*.95);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor+.1*n3(vO*60.),.14,wet*.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float e=.004,c=lump(vO);vec3 g=vec3(lump(vO+vec3(e,0,0))-c,lump(vO+vec3(0,e,0))-c,lump(vO+vec3(0,0,e))-c)/e;normal=normalize(normal-normalMatrix*g*faceDirection);}`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nclearcoatNormal=normal;');
  };
  return m;
}
export async function vessel() { // hull, mast and propellers from the project's CAD; bolts, dry box and cable added from the photo
  const g = new THREE.Group(), c = new THREE.Vector3(); g.props = [];
  const [groups, mark] = await Promise.all([loadCad('ripc-vessel.bin'), new THREE.TextureLoader().loadAsync(new URL('../../../models/kanaloa-mark.png' + new URL(import.meta.url).search, import.meta.url).href)]); mark.anisotropy = 8;
  g.u = { uWet: { value: .2 }, uLine: { value: -9 }, uMark: { value: mark } }; // uWet 0..1: how freshly soaked the hull is; uLine: height of the water around it
  const paint = skin(g.u), dark = look.rubber('#14181a', { roughness: .7 }), motor = look.anodized({ color: '#2a3036', side: THREE.DoubleSide }), alu = look.aluminium({ side: THREE.DoubleSide }), mast = look.plastic('#7d9490', { roughness: .42 }), bronze = look.brass({ color: '#a8803c', roughness: .36, side: THREE.DoubleSide });
  const finish = [motor, dark, bronze, alu, bronze, paint, null, alu, paint, mast]; dark.side = THREE.DoubleSide;
  groups.forEach(({ name, geometry }, i) => {
    if (!finish[i]) return; // the battery box is sealed inside the hull
    // Same placement as the URDF hull mesh: yawed 90 deg and moved to (0.446, 0, 0.0127); then ROS (x, y, z) -> three (x, z, -y).
    geometry.rotateZ(Q).translate(.446, 0, .0127).rotateX(-Q); if (finish[i] === paint) { refine(geometry); fair(geometry); }
    if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
    const m = part(geometry, finish[i]); m.userData.cad = i;
    if (name.startsWith('prop')) { hub(geometry, c); geometry.translate(-c.x, -c.y, -c.z); m.position.copy(c); g.props.push(m); }
    g.add(m);
  });
  // Bolts on the CAD flange's own hole pattern, 25 mm apart.
  const at = [[.564, .316], [.606, .287], [.638, .265], [.669, .243], [.709, .213], [.729, .198], [.77, .167], [.79, .152], [.831, .121], [.851, .106], [.888, .075], [.902, .056], [.911, .034], [.916, .011]].flatMap(([x, z]) => [[x, z], [x, -z]]);
  for (let i = 0; i < 43; i++) at.push([-.593 + i * .02545, .394], [-.593 + i * .02545, -.394]); for (let i = -14; i <= 14; i++) at.push([-.6316, i * .02545]);
  const bolts = new THREE.InstancedMesh(cyl(.0062, .006, 6), look.steel({ color: '#7f8688', roughness: .42 }), at.length), o = new THREE.Object3D(); at.forEach(([x, z], i) => { o.position.set(x, .025, z); o.rotation.y = i * 1.7; o.updateMatrix(); bolts.setMatrixAt(i, o.matrix); }); bolts.castShadow = bolts.receiveShadow = true; g.add(bolts);
  // Clear dry box on the crown, amber gasket and latches, and the coax from the mast into the hull.
  const lid = look.glass('#d9d2b4', { opacity: .55, roughness: .16 }), amber = look.plastic('#8a6a2c', { roughness: .45 }), bx = .47, by = .398;
  g.add(part(rbox(.105, .02, .15, .009), amber, [bx, by + .01, 0]), part(rbox(.112, .007, .157, .003), dark, [bx, by + .023, 0]), part(rbox(.103, .024, .148, .009, 3), lid, [bx, by + .037, 0]), part(rbox(.06, .012, .05, .002), look.pcb(), [bx, by + .03, -.02]), part(rbox(.03, .016, .03, .003), look.plastic('#c9c6ba'), [bx + .005, by + .032, .035]));
  for (const z of [-.045, .045]) g.add(part(rbox(.01, .024, .022, .003), amber, [bx + .056, by + .02, z]));
  g.add(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.64, .245, .104], [-.662, .2, .108], [-.665, .15, .13], [-.645, .1, .15], [-.62, .085, .152]].map(p => new THREE.Vector3(...p))), 24, .0042, 8), dark), part(cyl(.0115, .02, 14), look.anodized(), [-.628, .086, .152], [0, 0, Q]));
  g.parts = { paint, lid }; return g;
}
