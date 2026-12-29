import { THREE } from '../stage.js';
// Swell as [direction x, direction z, wavelength m, height m]. The GPU moves the surface; height(x, z, t) is the same swell for whatever floats on it.
const SWELL = [[.86, .5, 7.4, .034], [.35, -.94, 5.1, .024], [.98, -.2, 3.3, .016], [-.42, .91, 2.2, .009], [.7, .72, 1.35, .0055], [.2, -.98, .85, .003]].map(([x, z, l, a]) => { const k = 2 * Math.PI / l; return [x * k, z * k, .72 * Math.sqrt(9.81 * k), a]; });
const f = v => { const s = v.toFixed(5); return v < 0 ? `(${s})` : s; };
const RISE = SWELL.map(([x, z, w, a]) => `h+=${f(2 * a)}*(exp(sin(p.x*${f(x)}+p.y*${f(z)}+t*${f(w)})-1.)-.4658);`).join(''), SLOPE = SWELL.map(([x, z, w, a]) => `{float q=p.x*${f(x)}+p.y*${f(z)}+t*${f(w)};d+=vec2(${f(x)},${f(z)})*(${f(2 * a)}*exp(sin(q)-1.)*cos(q));}`).join('');
// Small ripples and foam lace, drawn once into a tiling texture: rg slope, b lace, a height.
let tile; function ripples() {
  if (tile) return tile; const n = 256, d = new Uint8Array(n * n * 4), H = new Float32Array(n * n); let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, W = [];
  for (let i = 0; i < 46; i++) { const k = 2 + rnd() ** 1.6 * 22, a = -.7 + (rnd() - .5) * 2.6; W.push([Math.round(k * Math.cos(a)), Math.round(k * Math.sin(a)), rnd() * 6.283, 1 / (2 + k) ** 1.25]); }
  const S = Array.from({ length: n }, (_, i) => Math.sin(i / n * 2 * Math.PI)), sn = (i, p) => { const v = ((i + p) % n + n) % n | 0; return S[v]; };
  for (const [kx, ky, ph, a] of W) { const p = ph / 6.283 * n | 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) H[y * n + x] += a * (1 - 1.6 * Math.abs(sn(kx * x + ky * y, p))); }
  const P = Array.from({ length: 150 }, () => [rnd() * n, rnd() * n]), at = (x, y) => H[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 1e9, b = 1e9; const wx = x + 9 * sn(3 * y + x, 40), wy = y + 9 * sn(3 * x - y, 90); for (const [px, py] of P) { let u = Math.abs(((wx - px) % n + n) % n), v = Math.abs(((wy - py) % n + n) % n); u = Math.min(u, n - u); v = Math.min(v, n - v); const q = u * u + v * v; if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    const e = Math.sqrt(b) - Math.sqrt(a), i = (y * n + x) * 4; d[i] = Math.max(0, Math.min(255, 128 + 300 * (at(x + 1, y) - at(x - 1, y)))); d[i + 1] = Math.max(0, Math.min(255, 128 + 300 * (at(x, y + 1) - at(x, y - 1)))); d[i + 2] = 255 * Math.exp(-e * .28); d[i + 3] = Math.max(0, Math.min(255, 128 + 70 * at(x, y)));
  }
  tile = new THREE.DataTexture(d, n, n); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.magFilter = THREE.LinearFilter; tile.minFilter = THREE.LinearMipmapLinearFilter; tile.generateMipmaps = true; tile.anisotropy = 8; tile.needsUpdate = true; return tile;
}
const black = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
// sky is the colour near the horizon that the water mirrors. o: zenith colour, sun direction and colour, crest colour, and bed (from bay.js):
// the sea floor, which makes shallows clear and turquoise and lets waves run up the sand.
export function sea(size, seg = 90, color = '#125a72', sky = '#c98a5c', o = {}) {
  const g = new THREE.PlaneGeometry(2, 2, seg, seg); g.rotateX(-Math.PI / 2); const q = g.attributes.position, warp = v => size / 2 * v * (.16 + .84 * v * v); for (let i = 0; i < q.count; i++) q.setXYZ(i, warp(q.getX(i)), 0, warp(q.getZ(i))); // finer near the middle
  const K = c => new THREE.Color(c), u = { uT: { value: 0 }, uAmp: { value: 1 }, uSky: { value: K(sky) }, uZen: { value: K(o.zenith || '#12395a') }, uSun: { value: new THREE.Vector3(...(o.sun || [-.62, .1, -.78])).normalize() }, uSunC: { value: K(o.sunColor || '#ff9a4a') }, uCrest: { value: K(o.crest || '#2f8f8c') }, uTile: { value: ripples() },
    uFoam: { value: black() }, uFoamAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uRefl: { value: black() }, uReflM: { value: new THREE.Matrix4() }, uRip: { value: 1 }, uTint: { value: K('#ffffff') } }; if (o.bed) { u.uBed = { value: o.bed.tex }; u.uBedAt = { value: o.bed.at }; }
  const mt = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, envMapIntensity: 0, transparent: !!o.bed });
  mt.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uT,uAmp;varying vec3 vSea;`)
      .replace('#include <begin_vertex>', `vec3 transformed=position;vec2 p=(modelMatrix*vec4(position,1.)).xz;{float h=0.,t=uT;${RISE}transformed.y+=uAmp*h;vSea=vec3(p.x,h*uAmp,p.y);}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uT,uAmp,uRip;uniform vec3 uSky,uZen,uSun,uSunC,uCrest,uTint;uniform sampler2D uTile,uFoam,uRefl;uniform vec4 uFoamAt;uniform mat4 uReflM;varying vec3 vSea;${o.bed ? 'uniform sampler2D uBed;uniform vec4 uBedAt;' : ''}
vec3 heaven(vec3 r){float h=max(r.y,0.),s=max(dot(r,uSun),0.);return mix(uSky,uZen,smoothstep(0.,.55,h))+uSunC*(pow(s,7.)*.55)*exp(-h*3.);}`)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
      .replace('#include <normal_fragment_maps>', `vec2 p=vSea.xz,d=vec2(0.);float t=uT,far=length(vViewPosition);${SLOPE}d*=uAmp;
vec4 a1=texture2D(uTile,p*.19+t*vec2(.021,.013)),a2=texture2D(uTile,p.yx*.43+t*vec2(-.034,.027)),a3=texture2D(uTile,p*.045+t*vec2(-.006,.008));
vec2 rip=(a1.rg-.5)*.5+(a2.rg-.5)*.34+(a3.rg-.5)*.4;float calm=uRip*(.42+.38*min(uAmp,2.4))/(1.+far*.018);d+=rip*calm;
vec3 wn=normalize(vec3(-d.x,1.,-d.y));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `{vec3 V=normalize(cameraPosition-vSea),R=reflect(-V,wn);R.y=abs(R.y);float nv=max(dot(wn,V),.03),F=.02+.98*pow(1.-nv,5.);F*=1./(1.+.35*uAmp*F);
float sh=mix(.35,1.,getShadowMask());vec3 lit=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.004));
float up=clamp(.5+vSea.y*3.2+(a1.a-.5)*.7,0.,1.);vec3 body=diffuseColor.rgb*(.30+.28*sh)+uCrest*(.03+.20*up*up)*sh*(1.+1.6*pow(max(dot(-V,uSun),0.),3.));
${o.bed ? `vec2 bd=texture2D(uBed,(p-uBedAt.xy)*uBedAt.zw).rg;float run=.05*sin(t*.8+p.y*.21+3.*a3.a),dep=max(vSea.y+run-bd.r,0.);body=mix(vec3(.24,.66,.60),vec3(.035,.42,.46),smoothstep(.1,1.6,dep));body=mix(body,vec3(.010,.145,.27),smoothstep(1.2,6.3,dep))*(.42+.58*sh)*(.86+.3*up);body*=1.-.28*smoothstep(.55,.8,texture2D(uTile,p*.021).a)*smoothstep(.8,2.,dep);` : ''}
body*=uTint;vec3 mir=heaven(R);vec4 rc=uReflM*vec4(p.x,0.,p.y,1.);vec2 ru=rc.xy/rc.w+d*vec2(.10,.05);vec4 rf=texture2D(uRefl,ru);if(rc.w>0.&&ru.x>0.&&ru.x<1.&&ru.y>0.&&ru.y<1.)mir=mix(mir,rf.rgb,rf.a);
float g=pow(max(dot(R,uSun),0.),260.)*3.+pow(max(dot(R,uSun),0.),30.)*.16;outgoingLight=mix(body,mir,F)+uSunC*g*sh*(1.-.6*rf.a);
float lace=texture2D(uTile,p*.62+rip*.09).b*.62+texture2D(uTile,p.yx*1.7+.3-rip*.05).b*.38;vec2 fu=p-uFoamAt.xy;float fm=texture2D(uFoam,p*uFoamAt.z).r*smoothstep(.5,.36,max(abs(fu.x),abs(fu.y))*uFoamAt.z)*uFoamAt.w;
${o.bed ? `float wv=fract(bd.g*.13+t*.075+.5*a3.a+.04*sin(p.y*.3)),near=smoothstep(-9.,-1.5,bd.g);fm+=near*(smoothstep(.80,.97,wv)*smoothstep(1.,.985,wv)*.9+.25*smoothstep(.45,.95,wv))+.95*smoothstep(.16,.0,dep);` : 'fm+=smoothstep(.10,.2,vSea.y*(.6+.8*a3.a))*.55*exp(-far*.03);'}
float froth=smoothstep(1.-fm,1.36-fm*.7,lace+fm*.42);outgoingLight=mix(outgoingLight+uCrest*.16*min(fm,1.),min(lit*.5+uSky*.3,vec3(1.1))*vec3(.92,.98,1.)*(.8+.35*lace),clamp(froth,0.,.94));${o.bed ? 'diffuseColor.a=clamp(max(max(1.-exp(-dep*.75),F*.9),froth),0.,1.)*smoothstep(0.,.02,dep);' : ''}}
#include <opaque_fragment>`);
  };
  const m = new THREE.Mesh(g, mt); m.receiveShadow = true; m.frustumCulled = false; m.sky = u.uSky.value; m.u = u; m.amp = 1;
  m.height = (x, z, t) => { let h = 0; for (const [kx, kz, w, a] of SWELL) h += 2 * a * (Math.exp(Math.sin(x * kx + z * kz + t * w) - 1) - .4658); return m.amp * h; };
  m.update = t => { u.uT.value = t; u.uAmp.value = m.amp; };
  return m;
}
