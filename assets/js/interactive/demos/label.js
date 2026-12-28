// Small text label that always faces the camera. scale is the text height in scene units.
import { THREE, C } from '../stage.js';
export function label(txt, color = C.foam, scale = .16) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = '600 44px Archivo, sans-serif', tex = new THREE.CanvasTexture(cv);
  g.font = font; cv.width = Math.ceil(g.measureText(txt).width) + 24; cv.height = 64;
  const draw = () => { g.clearRect(0, 0, cv.width, 64); g.font = font; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, cv.width / 2, 33); tex.needsUpdate = true; }; draw(); document.fonts?.ready.then(draw);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false, toneMapped: false }));
  s.scale.set(scale * 1.45 * cv.width / 64, scale * 1.45, 1); s.renderOrder = 9; return s;
}
