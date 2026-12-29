// Light over the bay by the visitor's own clock. now() gives the hour, light(h) the colours, sun or moon direction and strengths for it.
// Add ?time=18:30 to the address to preview another time. Sunrise and sunset follow the season at Waimea's latitude.
import { THREE } from '../stage.js';
const RISE = 6.5, SET = 18.3, mix = (a, b, t) => a + (b - a) * t;
export function now() { const q = new URLSearchParams(location.search).get('time'), m = q && q.match(/^(\d{1,2})(?::(\d{2}))?$/); if (m) return Math.min(23.99, +m[1] + (+m[2] || 0) / 60); const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
// Clock hour to the hour in the table below, where the sun rises at 6.5 and sets at 18.3.
function solar(h) { const d = new Date(), n = (d - new Date(d.getFullYear(), 0, 0)) / 864e5, dec = -.409 * Math.cos(2 * Math.PI * (n + 10) / 365), half = Math.acos(-Math.tan(21.64 * Math.PI / 180) * Math.tan(dec)) * 12 / Math.PI, a = 12.4 - half, b = 12.4 + half; return h < a ? h * RISE / a : h > b ? 24 - (24 - h) * (24 - SET) / (24 - b) : mix(RISE, SET, (h - a) / (b - a)); }
const FIELDS = ['key', 'hemi', 'ground', 'fill', 'fog', 'edge', 'top', 'glow', 'tint', 'low', 'high', 'cloud'], NUM = ['keyI', 'hemiI', 'fillI', 'day', 'star', 'lamp', 'expo'];
// hour: main light, sky light, bounce from the sand, fill, haze, horizon and zenith the water mirrors, glitter, tint of everything painted without lights, sky low, sky high, clouds;
// then strengths of the three lights, share of the photo sky, stars, lamps and exposure
const T = [
  [0, '#a9c2ff', '#33508a', '#1a2234', '#35568f', '#101f38', '#1a2f52', '#060d20', '#5f76a8', '#2b3d61', '#1d3052', '#070d22', '#2c3c5c', .8, 1.5, .7, 0, 1, 1, 1.12],
  [5.1, '#a9c2ff', '#33508a', '#1a2234', '#35568f', '#101f38', '#1a2f52', '#060d20', '#5f76a8', '#2b3d61', '#1d3052', '#070d22', '#2c3c5c', .8, 1.5, .7, 0, 1, 1, 1.12],
  [5.9, '#d8a6b4', '#7484b8', '#4d414c', '#7a86b8', '#8f809a', '#c98f8a', '#2c4278', '#d9866a', '#6e6d94', '#f2a582', '#2d457c', '#c88ca2', .9, 1.25, .8, 0, .25, .5, 1.05],
  [6.8, '#ffb878', '#b9bcdc', '#8c6c5a', '#a8b4dc', '#dcbba8', '#f2c49c', '#4f7cb8', '#ffb070', '#d0b0a0', '#ffd4a6', '#5c89c2', '#ffd0b0', 2.4, 1, .6, .2, 0, 0, 1],
  [8.6, '#fff0dc', '#cfe2ee', '#b89a70', '#a9cfe6', '#b2d2e2', '#a8d2e4', '#2f79c4', '#fff0d0', '#fbf6ec', '#d2e8f0', '#4a94d4', '#ffffff', 3.1, 1.15, .7, 1, 0, 0, .98],
  [15.6, '#fff0d6', '#cfe2ee', '#b89a70', '#a9cfe6', '#a9cfe3', '#9fcfe4', '#2f79c4', '#fff0d0', '#ffffff', '#d2e8f0', '#4a94d4', '#ffffff', 3.3, 1.2, .7, 1, 0, 0, .98],
  [17.2, '#ffcb8a', '#ccced8', '#a87a50', '#b4bcd4', '#dcc6a8', '#f2cc9a', '#4a80ba', '#ffc070', '#f2d3aa', '#ffdca2', '#6299cc', '#ffe2ba', 3, 1.05, .6, .4, 0, 0, .98],
  [18.1, '#ff9150', '#b494aa', '#6e463a', '#8f86b4', '#cc8a6e', '#f2915a', '#40508c', '#ff8440', '#b98276', '#ffa05a', '#4a5694', '#ff9880', 2.3, 1.2, .8, 0, 0, .1, 1.04],
  [18.9, '#a08cc8', '#56629a', '#2e293c', '#5c68a4', '#4c4668', '#90586f', '#161f48', '#c4604e', '#4c4a70', '#bc6670', '#1e2958', '#704e78', .85, 1.3, .75, 0, .45, .8, 1.1],
  [19.7, '#a9c2ff', '#33508a', '#1a2234', '#35568f', '#101f38', '#1a2f52', '#060d20', '#5f76a8', '#2b3d61', '#1d3052', '#070d22', '#2c3c5c', .8, 1.5, .7, 0, 1, 1, 1.12],
  [24, '#a9c2ff', '#33508a', '#1a2234', '#35568f', '#101f38', '#1a2f52', '#060d20', '#5f76a8', '#2b3d61', '#1d3052', '#070d22', '#2c3c5c', .8, 1.5, .7, 0, 1, 1, 1.12]];
const MOON = [-.5, .13, -.86];
export function light(clock) {
  const h = solar(clock), i = Math.max(0, T.findIndex(r => r[0] > h) - 1), a = T[i], b = T[i + 1], f = (h - a[0]) / (b[0] - a[0]), o = { hour: h };
  FIELDS.forEach((k, j) => { o[k] = new THREE.Color(a[j + 1]).lerp(new THREE.Color(b[j + 1]), f); }); NUM.forEach((k, j) => { o[k] = mix(a[j + 13], b[j + 13], f); });
  // The sun climbs from behind the hills, stands over the visitor in the afternoon and sets past the far point, where the moon then hangs
  const u = Math.min(1, Math.max(0, (h - RISE) / (SET - RISE))), s = Math.sin(Math.PI * u), sun = [.85 * Math.cos(Math.PI * u), .74 * s + .02, mix(-.75, .72, s ** .6)], n = h > SET ? Math.min(1, (h - SET) / 1.2) : h < RISE ? Math.min(1, (RISE - h) / 1.2) : 0;
  o.sun = new THREE.Vector3(...sun.map((v, j) => mix(v, MOON[j], n))).normalize(); o.keyAt = o.sun.clone(); o.keyAt.y = Math.max(.3, o.keyAt.y); o.keyAt.normalize(); o.night = n; return o;
}
