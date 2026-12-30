// The Moo News stage: a little 3D town drawn in headless Chrome (three.js, bundled by esbuild in render.ts).
// It runs a resolved plan (every time is a number, see timeline.ts) and draws any moment of it: window.frame(t).
// Everything is computed from t alone, so frames can be drawn in any order and always come out the same.
import * as T from 'three';
import { RoundedBoxGeometry as RB } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { drawFace, FACES, feel, GAIT_NAMES, GESTURE_NAMES, POSES, rig, state, TOONS, ZERO } from './moves.js';

const W = 1080, H = 1920;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, eo = (x) => 1 - (1 - cl(x)) ** 3, mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new T.Vector3(x, y, z);
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// ------------------------------------------------------------------ building blocks
const mats = {};
const M = (c, e = 0) => (mats[c + '|' + e] ??= new T.MeshPhongMaterial({ color: c, shininess: 45, specular: 0x333333, emissive: e ? c : 0, emissiveIntensity: e }));
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.06, e = 0) => { const m = sh(new T.Mesh(r ? new RB(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), M(c, e))); m.position.set(x, y, z); return m; };
const cyl = (r, h, c, x = 0, y = 0, z = 0, e = 0, r2 = r, s = 22) => { const m = sh(new T.Mesh(new T.CylinderGeometry(r2, r, h, s), M(c, e))); m.position.set(x, y, z); return m; };
const ball = (r, c, x = 0, y = 0, z = 0, e = 0) => { const m = sh(new T.Mesh(new T.SphereGeometry(r, 22, 16), M(c, e))); m.position.set(x, y, z); return m; };
const cone = (r, h, c, x = 0, y = 0, z = 0) => { const m = sh(new T.Mesh(new T.ConeGeometry(r, h, 18), M(c))); m.position.set(x, y, z); return m; };
const G = (...a) => { const g = new T.Group(); if (a.length) g.add(...a); return g; };
const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
const tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function plate(w, h, draw, e = 0, pw = 512) { const c = cv(pw, Math.round((pw * h) / w)); draw(c.getContext('2d'), c.width, c.height); const t = tex(c); return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshPhongMaterial({ map: t, shininess: 8, transparent: true, ...(e ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: e } : {}) })); }
/** Text that always fits its box: wraps into lines and shrinks until it does. */
function fitText(x, text, X, Y, w, h, col, max = 200) {
  for (let px = max; px > 14; px -= 4) {
    x.font = px + 'px Cap'; const lines = []; let cur = '';
    for (const word of String(text).split(/\s+/)) { const n = cur ? cur + ' ' + word : word; if (x.measureText(n).width > w && cur) { lines.push(cur); cur = word; } else cur = n; }
    lines.push(cur);
    if (lines.length * px * 1.12 <= h && lines.every((l) => x.measureText(l).width <= w)) { x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, X, Y + (i - (lines.length - 1) / 2) * px * 1.12)); return; }
  }
}
const board = (w, h, text, bg = '#f7f4ec', fg = '#1d1a18', e = 0) => plate(w, h, (x, a, b) => { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, a - 4, b - 4, 18); x.fill(); fitText(x, text, a / 2, b / 2, a * 0.88, b * 0.84, fg); }, e, 640);

// ------------------------------------------------------------------ faces: every person has their own, drawn again whenever it changes
function liveFace() {
  const c = cv(384, 384), x = c.getContext('2d'); x.scale(1.5, 1.5); const m = new T.MeshPhongMaterial({ map: tex(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, shininess: 10 }); let was = '';
  return { m, set(f) { const k = Object.values(f).map((v) => Math.round(v * 20)).join(); if (k === was) return; was = k; drawFace(x, f); m.map.needsUpdate = true; } };
}
/** Comic marks above a head: a quick, clear way to show what someone thinks. */
const MARKS = { '!': ['!', '#ff3b30'], '?': ['?', '#3c8cff'], '!?': ['!?', '#ff9500'], '...': ['...', '#ffffff'], anger: ['', '#ff3b30'], zzz: ['zzz', '#a9c8ff'], heart: ['\u2665', '#ff3b5c'], idea: ['', '#ffd21f'], music: ['\u266a', '#ffffff'], sweat: ['', '#7fd0ff'], star: ['\u2605', '#ffd21f'] };
const markMats = {};
function markMat(k) {
  if (markMats[k]) return markMats[k]; const c = cv(256, 256), x = c.getContext('2d'), [t, col] = MARKS[k]; x.lineCap = x.lineJoin = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (k === 'anger') { for (const [w, q] of [[52, INK], [28, col]]) { x.strokeStyle = q; x.lineWidth = w; for (let i = 0; i < 4; i++) { x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 2); x.beginPath(); x.moveTo(18, -74); x.quadraticCurveTo(22, -22, 74, -18); x.stroke(); x.restore(); } } }
  else if (k === 'idea') { x.lineWidth = 12; x.strokeStyle = INK; x.fillStyle = col; x.beginPath(); x.arc(128, 104, 62, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#c9ccd6'; x.beginPath(); x.roundRect(98, 164, 60, 46, 10); x.fill(); x.stroke(); }
  else if (k === 'sweat') { x.fillStyle = col; x.strokeStyle = '#1f6bb0'; x.lineWidth = 12; x.beginPath(); x.moveTo(128, 34); x.quadraticCurveTo(212, 140, 128, 206); x.quadraticCurveTo(44, 140, 128, 34); x.fill(); x.stroke(); }
  else { const px = t.length > 2 ? 120 : t.length > 1 ? 160 : 210; x.font = `${px}px Cap, "DejaVu Sans"`; x.lineWidth = 30; x.strokeStyle = INK; x.strokeText(t, 128, 132); x.fillStyle = col; x.fillText(t, 128, 132); }
  return (markMats[k] = new T.SpriteMaterial({ map: tex(c), transparent: true, depthTest: false }));
}
const INK = '#17131c';

// ------------------------------------------------------------------ people
const ITEMS = {
  mic: () => G(cyl(0.06, 0.4, '#23232b', 0, 0, 0), ball(0.12, '#6a6f7d', 0, 0.26, 0)), clipboard: () => G(box(0.55, 0.7, 0.05, '#8a5632', 0, 0.2, 0), box(0.46, 0.58, 0.06, '#fbf8ef', 0, 0.18, 0.01, 0.02)),
  phone: () => G(box(0.26, 0.48, 0.05, '#1c1e27', 0, 0.12, 0), box(0.21, 0.4, 0.06, '#8fd0ff', 0, 0.12, 0.01, 0.02, 0.6)), flashlight: () => G(cyl(0.08, 0.4, '#2b2d36', 0, 0, 0), cyl(0.12, 0.12, '#ffe9a0', 0, 0.24, 0, 1)),
  coffee: () => G(cyl(0.12, 0.34, '#f3efe6', 0, 0.1, 0, 0, 0.15), cyl(0.15, 0.06, '#6b4028', 0, 0.3, 0)), medal: () => G(cyl(0.2, 0.05, '#f0b429', 0, -0.1, 0.02).rotateX(Math.PI / 2), box(0.12, 0.5, 0.03, '#c5282f', 0, 0.25, 0, 0.01)),
  meter: () => G(box(0.34, 0.6, 0.14, '#23262f', 0, 0.16, 0), box(0.26, 0.2, 0.15, '#7bf0a0', 0, 0.28, 0.01, 0.02, 0.8), ball(0.1, '#111', 0, 0.54, 0)), rope: () => { const g = G(); for (let i = 0; i < 3; i++) { const m = sh(new T.Mesh(new T.TorusGeometry(0.24 + i * 0.02, 0.05, 8, 24), M('#c99a5b'))); m.position.z = i * 0.07; g.add(m); } return g; },
  box: () => box(0.8, 0.6, 0.6, '#c59a66', 0, 0, 0.1), screw: () => G(cyl(0.09, 0.06, '#c9ccd6', 0, 0.2, 0), cyl(0.04, 0.34, '#aeb2c0', 0, 0, 0)), donut: () => { const m = sh(new T.Mesh(new T.TorusGeometry(0.17, 0.08, 10, 22), M('#f08bb4'))); return G(m); },
  trophy: () => G(cyl(0.16, 0.1, '#6b4028', 0, -0.1, 0), cyl(0.05, 0.2, '#f0b429', 0, 0.05, 0), cyl(0.12, 0.3, '#f0b429', 0, 0.28, 0, 0, 0.22)), paper: () => box(0.4, 0.55, 0.02, '#fbf8ef', 0, 0.12, 0, 0.01), lemon: () => { const b = ball(0.26, '#ffdc1f', 0, 0, 0.06), g = G(b, ball(0.07, '#ffdc1f', 0.27, 0, 0.06), ball(0.07, '#ffdc1f', -0.27, 0, 0.06)); b.scale.set(1.2, 0.95, 0.95); return g; },
};
const HATS = {
  helmet: () => G(box(1.12, 0.36, 1.08, '#f0b429', 0, 1, 0, 0.16), box(1.3, 0.1, 1.44, '#f0b429', 0, 0.84, 0.02, 0.05), box(0.3, 0.3, 0.06, '#c5282f', 0, 1.02, 0.56, 0.03)),
  police: () => G(box(1.06, 0.24, 1.02, '#1f2a4a', 0, 0.98, 0, 0.1), box(1.16, 0.14, 1.12, '#26335a', 0, 1.14, 0, 0.06), box(0.9, 0.08, 0.4, '#11131a', 0, 0.86, 0.6, 0.04), box(0.2, 0.2, 0.05, '#f0b429', 0, 1.06, 0.56, 0.03)),
  hardhat: () => G(box(1.1, 0.4, 1.06, '#ff8a2a', 0, 1, 0, 0.2), box(1.2, 0.08, 1.4, '#ff8a2a', 0, 0.82, 0.08, 0.04)), cap: () => G(box(1.08, 0.34, 1.04, '#c5282f', 0, 0.95, 0, 0.14), box(0.9, 0.08, 0.5, '#c5282f', 0, 0.8, 0.68, 0.04)),
  headband: () => box(1.03, 0.16, 0.98, '#e8493f', 0, 0.78, 0, 0.05), chef: () => G(cyl(0.5, 0.4, '#ffffff', 0, 1.08, 0), ball(0.6, '#ffffff', 0, 1.42, 0)), santa: () => G(box(1.1, 0.22, 1.06, '#ffffff', 0, 0.88, 0, 0.1), cone(0.54, 0.9, '#c5282f', 0, 1.4, 0), ball(0.15, '#ffffff', 0, 1.9, 0)),
  crown: () => { const g = G(cyl(0.5, 0.24, '#f0b429', 0, 1.02, 0)); for (let i = 0; i < 5; i++) g.add(cone(0.12, 0.3, '#f0b429', Math.sin(i * 1.257) * 0.42, 1.26, Math.cos(i * 1.257) * 0.42)); return g; },
};
/** Mustaches and beards. They sit around the mouth, never on it, so every expression stays readable. */
const lash = (c, w, h2, tilt, y, x = 0.17, z = 0.5) => [-1, 1].map((s) => { const b = box(w, h2, 0.12, c, s * x, y, z, Math.min(w, h2) * 0.45); b.rotation.z = -s * tilt; return b; });
const tips = (c, x, y, r, z = 0.5) => [-1, 1].map((s) => { const m = sh(new T.Mesh(new T.TorusGeometry(r, 0.035, 8, 16, Math.PI * 1.25), M(c))); m.position.set(s * x, y, z); m.rotation.set(0, s < 0 ? Math.PI : 0, -Math.PI / 2); return m; });
const jawline = (c, drop) => [box(0.98, 0.2 + drop, 0.2, c, 0, 0.02 - drop / 2, 0.4, 0.09), ...[-1, 1].map((s) => box(0.14, 0.62, 0.5, c, s * 0.47, 0.24, 0.2, 0.06))];
const FACIAL = {
  mustache: (c) => G(...lash(c, 0.34, 0.13, 0.22, 0.345)), pencil: (c) => G(...lash(c, 0.24, 0.05, 0.16, 0.345, 0.13)), walrus: (c) => G(...lash(c, 0.36, 0.22, 0.32, 0.33, 0.16)), handlebar: (c) => G(...lash(c, 0.32, 0.12, 0.05, 0.35, 0.16), ...tips(c, 0.36, 0.42, 0.085)),
  goatee: (c) => G(...lash(c, 0.24, 0.09, 0.2, 0.345, 0.12), box(0.3, 0.26, 0.16, c, 0, -0.03, 0.46, 0.07)), sideburns: (c) => G(...[-1, 1].map((s) => box(0.16, 0.6, 0.4, c, s * 0.46, 0.26, 0.28, 0.07))), beard: (c) => G(...jawline(c, 0.04), ...lash(c, 0.32, 0.11, 0.2, 0.345)), long_beard: (c) => G(...jawline(c, 0.1), box(0.72, 0.5, 0.2, c, 0, -0.3, 0.42, 0.1), box(0.42, 0.34, 0.18, c, 0, -0.62, 0.42, 0.09), ...lash(c, 0.34, 0.14, 0.3, 0.34)),
};
function person(o) {
  const shirt = o.shirt ?? '#3c78d8', pants = o.pants ?? '#2b3350', skin = o.skin ?? '#e8b48c', hair = o.hair ?? '#3a2418', p = G(), up = G(), body = G(), j = { up, body };
  // limbs bend: a group at the shoulder or hip, and one at the elbow or knee (L.lo)
  const limb = (x, y, up, lo, end, d) => { const g = G(box(0.5, 0.62, 0.5, up, 0, -0.24, 0, 0.09)), k = G(box(0.48, 0.52, 0.48, lo, 0, -0.24, 0, 0.09), box(0.52, 0.24, d, end, 0, -0.48, (d - 0.54) / 2, 0.08)), e = ball(0.245, up, 0, 0, 0); k.position.y = -0.5; k.add(e); g.add(k); g.lo = k; g.position.set(x, y, 0); return g; };
  j.lL = limb(-0.27, 1.05, pants, pants, '#1b1b22', 0.62); j.lR = limb(0.27, 1.05, pants, pants, '#1b1b22', 0.62); j.aL = limb(-0.81, 2, shirt, shirt, skin, 0.54); j.aR = limb(0.81, 2, shirt, shirt, skin, 0.54);
  j.thumb = box(0.16, 0.34, 0.18, skin, 0, -0.42, 0.34, 0.05); j.thumb.rotation.x = 0; j.aR.lo.add(j.thumb); j.fing = [j.aL, j.aR].map((l) => { const f = box(0.16, 0.36, 0.16, skin, 0, -0.74, 0.12, 0.05); l.lo.add(f); return f; });
  j.torso = box(1.08, 1.12, 0.56, shirt, 0, 1.55, 0, 0.1);
  const h = G(box(0.98, 0.92, 0.92, skin, 0, 0.46, 0, 0.24)); h.position.y = 2.12; j.h = h;
  j.look = liveFace(); const fp = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), j.look.m); fp.position.set(0, 0.45, 0.466); h.add(fp);
  // cartoon parts, hidden until a wild take: eyes on stalks, a jaw that drops to the chest, a neck that stretches
  j.pop = [-1, 1].map((s) => { const g = G(cyl(0.1, 1, '#ffffff', 0, 0, 0.5).rotateX(Math.PI / 2), ball(0.24, '#ffffff', 0, 0, 1), ball(0.085, '#101014', 0, 0, 1.21)); g.children[0].position.set(0, 0, 0.5); g.position.set(s * 0.19, 0.53, 0.42); g.visible = false; h.add(g); return g; });
  j.jaw = G(box(0.56, 1, 0.3, '#5b1424', 0, -0.5, 0, 0.06), box(0.7, 0.2, 0.42, skin, 0, -1, 0, 0.07), box(0.34, 0.6, 0.1, '#e8606e', 0, -0.62, 0.15, 0.04), box(0.46, 0.09, 0.08, '#ffffff', 0, -0.05, 0.14, 0.02)); j.jaw.position.set(0, 0.24, 0.44); j.jaw.visible = false; h.add(j.jaw); j.neck = cyl(0.2, 1, skin); j.neck.visible = false; body.add(j.neck);
  const st = o.style ?? 'spiky';
  if (o.hat && HATS[o.hat]) { j.hat = G(HATS[o.hat]()); h.add(j.hat); if (st === 'long') h.add(box(1.08, 0.9, 0.28, hair, 0, 0.4, -0.42, 0.12)); else if (st !== 'bald') h.add(box(1.02, 0.36, 0.24, hair, 0, 0.56, -0.4, 0.1)); } else if (st === 'bun') { h.add(box(1.06, 0.4, 1, hair, 0, 0.84, -0.04, 0.18), ball(0.3, hair, 0, 1.14, -0.2)); } else if (st === 'long') h.add(box(1.1, 0.36, 1.04, hair, 0, 0.86, -0.03, 0.14), box(1.1, 1.1, 0.3, hair, 0, 0.45, -0.42, 0.12)); else if (st === 'flat') h.add(box(1.06, 0.32, 1.02, hair, 0, 0.88, 0, 0.12), box(1.04, 0.4, 0.26, hair, 0, 0.62, -0.4, 0.1)); else if (st === 'spiky') { h.add(box(1.08, 0.34, 1.04, hair, 0, 0.88, -0.03, 0.13), box(1.08, 0.5, 0.3, hair, 0, 0.62, -0.4, 0.12)); [[-0.32, 1.08, 0.2, 0.4], [0.02, 1.16, 0.16, 0], [0.34, 1.08, 0.12, -0.4]].forEach((q) => { const b = box(0.36, 0.36, 0.5, hair, q[0], q[1], q[2], 0.1); b.rotation.z = q[3]; h.add(b); }); }
  if (o.facial && FACIAL[o.facial]) h.add(FACIAL[o.facial](o.facial_color ?? hair));
  if (o.glasses) for (const s of [-1, 1]) { const r = new T.Mesh(new T.TorusGeometry(0.17, 0.03, 8, 20), M('#23232b')); r.position.set(s * 0.17, 0.52, 0.5); h.add(r); }
  if (o.wear === 'suit') body.add(box(0.34, 0.7, 0.05, '#f7f4ec', 0, 1.74, 0.27, 0.02), box(0.14, 0.6, 0.06, '#c5282f', 0, 1.7, 0.28, 0.02)); if (o.wear === 'vest') body.add(box(1.12, 0.14, 0.6, '#f5e663', 0, 1.35, 0, 0.03, 0.2), box(1.12, 0.14, 0.6, '#f5e663', 0, 1.75, 0, 0.03, 0.2)); if (o.wear === 'apron') body.add(box(0.8, 1.1, 0.06, '#f7f4ec', 0, 1.35, 0.28, 0.03)); if (o.wear === 'badge') body.add(box(0.2, 0.22, 0.05, '#f0b429', -0.28, 1.8, 0.28, 0.03));
  if (o.text) body.add(at(board(0.74, 0.5, o.text, '#ffffff', '#1d1a18'), 0, 1.6, 0.292));
  if (o.hold && ITEMS[o.hold]) { const it = ITEMS[o.hold](); it.position.set(0, -0.56, 0.26); it.rotation.x = Math.PI / 2.2; j.aR.lo.add(it); j.item = it; }
  j.belly = ball(0.6, shirt); j.belly.visible = false;
  body.add(j.belly, j.aL, j.aR, j.torso, h); body.position.y = -1.02; up.position.y = 1.02; up.add(body); p.add(j.lL, j.lR, up); p.j = j; p.H = 3.35; p.R = 1; return p;
}
// ------------------------------------------------------------------ animals
function animal(kind, o) {
  const D = { cow: ['#f4f1ea', '#2a2622', '#eba0a6'], calf: ['#b5713d', '#f4f1ea', '#e8b9a0'], cat: ['#d9d4cc', '#8a8178', '#f0a3a8'], dog: ['#c98a4b', '#7a4d2e', '#2a2622'], pig: ['#f3b3b8', '#e58f98', '#e58f98'], goat: ['#eae4d6', '#8a7a62', '#c9a48a'], horse: ['#8a5632', '#3a2418', '#6b4028'], raccoon: ['#777b84', '#24252c', '#17171c'], bear: ['#5a3c28', '#3a2618', '#c9a48a'] }[kind] ?? ['#c98a4b', '#7a4d2e', '#2a2622'];
  const c = o.color ?? D[0], c2 = o.color2 ?? D[1], snoutC = D[2], big = ['cow', 'horse', 'bear'].includes(kind), small = ['cat', 'raccoon'].includes(kind);
  const hd = G(box(0.95, 0.95, 0.9, c, 0, 0, 0, 0.18)), g = G(), j = { h: hd };
  if (kind === 'cow' || kind === 'calf') hd.add(box(0.5, 0.5, 0.5, c2, -0.26, 0.27, 0.21, 0.12)); // a raccoon has to read as one at a glance (not a grey cat): black mask, white brows and snout, round ears, thick striped tail
  if (kind === 'raccoon') { hd.add(box(1.02, 0.42, 0.2, c2, 0, 0.13, 0.38, 0.08), box(0.56, 0.36, 0.26, '#eceae4', 0, -0.25, 0.48, 0.1)); for (const s of [-1, 1]) { const b = box(0.4, 0.12, 0.14, '#eceae4', s * 0.29, 0.38, 0.42, 0.05); b.rotation.z = -s * 0.22; hd.add(b, box(0.2, 0.34, 0.16, '#eceae4', s * 0.42, -0.16, 0.39, 0.06)); } }
  const ears = { cow: 'side', calf: 'side', goat: 'side', dog: 'flop', cat: 'point', raccoon: 'round', horse: 'point', pig: 'point', bear: 'round' }[kind];
  for (const s of [-1, 1]) {
    if (ears === 'side') { const e = G(box(0.4, 0.18, 0.12, c2, s * 0.17, 0, 0, 0.04)); e.position.set(s * 0.47, 0.2, -0.1); hd.add(e); (j.ears ??= []).push([e, s]); } if (ears === 'flop') hd.add(box(0.16, 0.6, 0.36, c2, s * 0.54, 0.12, 0, 0.06)); if (ears === 'point') { const e = cone(0.2, 0.4, kind === 'pig' ? c2 : c, s * 0.3, 0.62, 0); e.rotation.z = -s * 0.15; hd.add(e); } if (ears === 'round') hd.add(ball(kind === 'raccoon' ? 0.23 : 0.2, kind === 'raccoon' ? c : c2, s * 0.38, 0.5, 0)); if (kind === 'raccoon') hd.add(ball(0.14, '#eceae4', s * 0.38, 0.51, 0.13));
    if (kind === 'cow' || kind === 'goat') hd.add(box(0.12, 0.3, 0.12, '#d8c9a0', s * 0.3, 0.58, -0.1, 0.04));
  }
  // eyes: 'open' (default), 'shut', 'wide', 'side' (looks away), set by face()
  const sn = { cow: [0.84, 0.44, 0.34], calf: [0.8, 0.42, 0.32], pig: [0.46, 0.34, 0.24], dog: [0.5, 0.36, 0.36], horse: [0.6, 0.6, 0.5], goat: [0.5, 0.4, 0.34], bear: [0.5, 0.36, 0.3] }[kind];
  if (sn) hd.add(box(...sn, snoutC, 0, -0.26, 0.45 + sn[2] / 4, 0.1)); else hd.add(box(kind === 'raccoon' ? 0.22 : 0.16, kind === 'raccoon' ? 0.15 : 0.1, 0.08, snoutC, 0, -0.12, kind === 'raccoon' ? 0.62 : 0.47, 0.03));
  if (sn && kind !== 'dog') for (const s of [-1, 1]) hd.add(box(0.08, 0.12, 0.04, '#a8606a', s * sn[0] * 0.24, -0.24, 0.45 + sn[2] * 0.75, 0.02)); if (kind === 'dog') hd.add(box(0.2, 0.14, 0.08, '#1b1b22', 0, -0.14, 0.45 + sn[2] * 0.76, 0.04));
  if (kind === 'cat') for (const s of [-1, 1]) for (const k of [0, 1]) { const w = box(0.42, 0.025, 0.02, '#3a3530', s * 0.5, -0.12 - k * 0.12, 0.46, 0); w.rotation.z = s * (k ? -0.12 : 0.08); hd.add(w); }
  const mo = box(0.3, 0.26, 0.06, '#5b1424', 0, small ? -0.32 : -0.44, sn ? 0.45 + sn[2] * 0.72 : kind === 'raccoon' ? 0.6 : 0.45, 0.06); mo.visible = false; hd.add(mo);
  const E = []; for (const s of [-1, 1]) { const e = ball(0.18, '#ffffff', s * 0.25, 0.16, 0.45), q = ball(0.085, '#101014', s * 0.24, 0.16, 0.525), l = box(0.36, 0.08, 0.1, '#8a6a4e', s * 0.25, 0.14, 0.5, 0.02), b = box(0.36, 0.1, 0.12, '#8a6a4e', s * 0.25, 0.46, 0.5, 0.03); hd.add(e, q, l, b); E.push([e, q, l, b, s]); }
  const tearM = [-1, 1].map((s) => { const d = ball(0.07, '#7fd0ff', s * 0.36, 0, 0.55, 0.3); hd.add(d); return d; });
  j.feel = (f) => { for (const [e, q, l, b, s] of E) { const o = s < 0 ? f.oL : f.oR, k = cl(f.size / 30, 0.8, 1.55), open = o > 0.1; e.visible = q.visible = open; l.visible = !open; l.rotation.z = f.arc > 0 ? 0 : 0; const z = f.bulge ?? 0; e.position.z = 0.45 + z * 0.3; l.visible = !open && z < 0.03; e.scale.set(k * (1 + z * 0.4), k * Math.max(0.35, 0.3 + 0.7 * o) * (1 + z * 0.4), 0.5 + z * 1.7); const pk = cl(f.pupil / 14, 0.6, 1.3); q.scale.set(pk, pk * Math.min(1, 0.4 + o), 0.5); q.position.set(s * 0.24 + f.px * 0.0052, 0.16 - f.py * 0.0055, 0.525 + z * 0.62); b.visible = Math.abs(f.slant) + Math.abs(f.skew) > 4 || f.brow < -6; b.rotation.z = -s * f.slant * 0.03; b.position.y = Math.min(0.5, 0.41 + f.brow * 0.005 - (s * f.skew) * 0.006 + (k - 1) * 0.1); } mo.visible = f.gape > 6; mo.scale.set(0.7 + f.mouth / 70, Math.min(1.7, 0.35 + f.gape / 32) + (f.jawed ?? 0) * 2.6, 1); mo.position.y = (small ? -0.32 : -0.44) - f.gape * 0.0025 - (f.jawed ?? 0) * 0.32; tearM.forEach((d) => { const k = (f.t * 0.9) % 1; d.visible = f.tears > 0.2; d.position.y = 0.05 - k * 0.55; }); };
  hd.position.set(0, 2.35, 1.5); j.neck = cyl(0.26, 1, c); j.neck.visible = false; g.add(j.neck);
  g.add(box(1.3, 1.2, 2.3, c, 0, 1.55, 0, 0.16), hd); if (kind === 'cow') g.add(box(0.3, 0.6, 0.9, c2, 0.53, 1.8, 0.25, 0.12), box(0.3, 0.7, 0.7, c2, -0.53, 1.45, -0.5, 0.12)); if (kind === 'calf') g.add(box(1.32, 0.5, 0.7, c2, 0, 1.3, 0.3, 0.12));
  j.legs = []; for (const x of [-0.42, 0.42]) for (const z of [-0.8, 0.8]) { const l = G(box(0.36, 1.0, 0.36, c, 0, -0.43, 0, 0.06), box(0.4, 0.22, 0.4, c2, 0, -0.94, 0, 0.05)); l.position.set(x, 1.05, z); g.add(l); j.legs.push(l); }
  const tail = kind === 'raccoon' ? at(G(...[0, 1, 2, 3, 4, 5].map((k) => cyl(k === 5 ? 0.2 : 0.3, 0.3, k % 2 ? c2 : c, 0, k * 0.27, 0))), 0, 1.75, -1.2) : small ? cyl(0.13, 1.3, c, 0, 2.3, -1.25) : box(0.12, 0.8, 0.12, c2, 0, 1.6, -1.2, 0.04); tail.rotation.x = small ? -0.35 : 0.3; g.add(tail); j.tail = tail;
  if (o.tie) g.add(box(0.24, 0.2, 0.1, '#c5282f', 0, 1.84, 1.2, 0.04), box(0.3, 0.62, 0.07, '#d6323a', 0, 1.45, 1.19, 0.05)); if (o.hat && HATS[o.hat]) { const hh = HATS[o.hat](); hh.position.y = -0.46; hd.add(hh); } if (o.text) g.add(at(board(0.9, 0.5, o.text), 0, 1.3, 1.18));
  const s = { calf: 0.68, cat: 0.42, dog: 0.55, pig: 0.6, goat: 0.62, raccoon: 0.44, bear: 1.15, horse: 1.15 }[kind] ?? 1;
  const w = G(g); g.scale.setScalar(s); g.position.z = -0.6 * s; w.j = j; w.animal = true; w.inner = g; w.base = s; w.H = 3.1 * s; w.R = 1.1 * s; return w;
}
// ------------------------------------------------------------------ props (all stand on y = 0, front is +z)
const wheels = (g, xs, zs, r) => { for (const z of zs) for (const s of [-1, 1]) { const w = cyl(r, 0.36, '#1d1d22', s * xs, r, z); w.rotation.z = Math.PI / 2; const q = cyl(r * 0.45, 0.38, '#c9ccd6', s * (xs + 0.01), r, z); q.rotation.z = Math.PI / 2; g.add(w, q); } return g; };
const PROPS = {
  toilet: () => G(cyl(0.42, 0.75, '#f4f6f6', 0, 0.38, 0.2, 0, 0.32), cyl(0.68, 0.34, '#ffffff', 0, 0.92, 0.3), cyl(0.5, 0.03, '#9fd3e6', 0, 1.1, 0.34), box(1.35, 1.35, 0.5, '#ffffff', 0, 1.6, -0.5, 0.1), box(1.45, 0.14, 0.6, '#eef1f1', 0, 2.32, -0.5, 0.05), box(0.8, 0.7, 0.6, '#f4f6f6', 0, 0.6, -0.35, 0.08), box(0.3, 0.08, 0.08, '#9aa6ac', -0.42, 2.02, -0.22, 0.02)),
  cage: (o) => { const c = o.color ?? '#3c4650', g = G(box(4.6, 0.14, 3.4, '#b9a77c', 0, 0.07, 0, 0.02), box(4.8, 0.18, 3.6, c, 0, 4.1, 0, 0.03)); for (let i = 0; i < 9; i++) { const x = -2.24 + i * 0.56; g.add(cyl(0.045, 4, c, x, 2.05, 1.66), cyl(0.045, 4, c, x, 2.05, -1.66)); } for (let i = 1; i < 6; i++) for (const s of [-1, 1]) g.add(cyl(0.045, 4, c, s * 2.24, 2.05, -1.66 + i * 0.56)); if (o.text) g.add(box(4, 1.1, 0.12, '#2f5a45', 0, 4.8, 1.6, 0.05), at(board(3.8, 0.94, o.text, '#f7f4ec', '#1d1a18'), 0, 4.8, 1.68)); return g; },
  counter: (o) => G(box(3.6, 1.7, 1.2, o.color ?? '#a8763f', 0, 0.85, 0, 0.06), box(3.8, 0.14, 1.4, '#e9e2d2', 0, 1.77, 0, 0.04), box(0.9, 0.5, 0.7, '#39434b', 0.9, 2.1, 0, 0.08), box(0.7, 0.4, 0.08, '#8fd8b0', 0.9, 2.55, -0.2, 0.03, 0.5)), cart: () => { const g = G(box(1.5, 0.08, 2.1, '#9aa6b0', 0, 0.75, 0, 0.02), cyl(0.05, 1.6, '#d6453a', 0, 1.9, 1.25).rotateZ(Math.PI / 2)); for (let i = 0; i < 6; i++) g.add(box(0.05, 0.9, 0.05, '#9aa6b0', -0.75, 1.2, -1 + i * 0.4, 0), box(0.05, 0.9, 0.05, '#9aa6b0', 0.75, 1.2, -1 + i * 0.4, 0)); for (let i = 0; i < 4; i++) g.add(box(0.05, 0.9, 0.05, '#9aa6b0', -0.6 + i * 0.4, 1.2, -1.05, 0)); for (const y of [0.95, 1.65]) g.add(box(1.55, 0.05, 0.05, '#9aa6b0', 0, y, -1.05, 0), box(0.05, 0.05, 2.1, '#9aa6b0', -0.75, y, 0, 0), box(0.05, 0.05, 2.1, '#9aa6b0', 0.75, y, 0, 0)); for (const x of [-0.6, 0.6]) for (const z of [-0.8, 0.8]) g.add(cyl(0.05, 0.5, '#9aa6b0', x, 0.45, z), ball(0.15, '#1d1d22', x, 0.15, z)); return g; },
  anvil: () => G(box(1.7, 0.42, 0.8, '#4a4d58', 0, 1, 0, 0.08), cone(0.36, 0.8, '#4a4d58', 1.15, 1, 0).rotateZ(-Math.PI / 2), box(0.7, 0.5, 0.55, '#3c3f49', 0, 0.55, 0, 0.06), box(1.3, 0.3, 0.8, '#4a4d58', 0, 0.15, 0, 0.06)), bomb: () => G(ball(0.7, '#23232b', 0, 0.7, 0), cyl(0.2, 0.2, '#3a3a45', 0, 1.42, 0), cyl(0.04, 0.4, '#c99a5b', 0, 1.68, 0), ball(0.12, '#ffb52e', 0, 1.92, 0, 1)), dynamite: () => { const g = G(); for (const [x, z] of [[-0.2, 0], [0.2, 0], [0, 0.3]]) g.add(cyl(0.2, 1.2, '#d6323a', x, 0.6, z)); g.add(box(0.86, 0.16, 0.74, '#23232b', 0, 0.6, 0.1, 0.04), cyl(0.03, 0.4, '#c99a5b', 0, 1.38, 0.1), ball(0.1, '#ffb52e', 0, 1.62, 0.1, 1)); return g; }, trampoline: () => G(cyl(1.5, 0.12, '#23262f', 0, 0.7, 0), cyl(1.62, 0.16, '#3c78d8', 0, 0.66, 0), ...[0, 1, 2, 3].map((i) => cyl(0.07, 0.66, '#9aa0b0', Math.cos(i * 1.571 + 0.78) * 1.4, 0.33, Math.sin(i * 1.571 + 0.78) * 1.4))),
  desk: (o) => { const g = G(box(1.9, 0.1, 1.05, o.color ?? '#c9925a', 0, 1.27, 0, 0.04)); for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) g.add(cyl(0.05, 1.22, '#9aa0b0', s * 0.82, 0.61, z)); return g; },
  table: (o) => { const g = G(box(3, 0.14, 1.5, o.color ?? '#8a5632', 0, 1.27, 0, 0.05)); for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) g.add(box(0.16, 1.2, 0.16, '#5b3a22', s * 1.3, 0.6, z, 0.03)); return g; },
  chair: (o) => G(box(1.1, 0.12, 0.9, o.color ?? '#3b5f7d', 0, 0.68, 0, 0.05), box(1.1, 1.1, 0.1, o.color ?? '#3b5f7d', 0, 1.3, -0.5, 0.05), ...[-1, 1].flatMap((s) => [cyl(0.05, 0.65, '#9aa0b0', s * 0.45, 0.32, -0.35), cyl(0.05, 0.65, '#9aa0b0', s * 0.45, 0.32, 0.35)])),
  bed: (o) => G(box(3, 0.6, 4.4, '#8a5632', 0, 0.35, 0, 0.08), box(2.8, 0.45, 4.2, '#fbf8ef', 0, 0.82, 0, 0.18), box(2.86, 0.3, 2.9, o.color ?? '#3c78a8', 0, 0.98, 0.7, 0.14), box(1.1, 0.3, 0.7, '#ffffff', -0.7, 1.16, -1.5, 0.14), box(1.1, 0.3, 0.7, '#ffffff', 0.7, 1.16, -1.5, 0.14), box(3.1, 1.9, 0.2, '#6b4028', 0, 0.95, -2.25, 0.08)),
  sofa: (o) => { const c = o.color ?? '#c5663a'; return G(box(3.4, 0.6, 1.5, c, 0, 0.5, 0, 0.16), box(3.4, 1.2, 0.5, c, 0, 1.15, -0.65, 0.18), box(0.5, 1, 1.5, c, -1.6, 0.8, 0, 0.16), box(0.5, 1, 1.5, c, 1.6, 0.8, 0, 0.16)); },
  shelf: (o) => { const g = G(box(2.6, 4, 0.7, o.color ?? '#e9e2d2', 0, 2, -0.1, 0.05)); const C = ['#c5282f', '#3c78a8', '#f0b429', '#3aa17e', '#8a5632']; for (let r = 0; r < 4; r++) { g.add(box(2.4, 0.82, 0.1, '#6b5a48', 0, 0.55 + r * 0.95, 0.24, 0.02)); for (let k = 0; k < 4; k++) g.add(box(0.36, 0.45 + ((r + k) % 3) * 0.1, 0.3, C[(r * 2 + k) % 5], -0.85 + k * 0.56, 0.4 + r * 0.95 + ((r + k) % 3) * 0.05, 0.36, 0.04)); } return g; },
  lamp: () => G(cyl(0.35, 0.08, '#2e3040', 0, 0.04, 0), cyl(0.05, 2.8, '#2e3040', 0, 1.4, 0), cyl(0.55, 0.7, '#ffe2a0', 0, 3, 0, 0.9, 0.35)), hanging_lamp: () => G(cyl(0.03, 3, '#2e3040', 0, 7, 0), cone(0.8, 0.6, '#2e3040', 0, 5.4, 0), ball(0.24, '#fff0b0', 0, 5.1, 0, 1.6)),
  car: (o) => { const c = o.color ?? '#e0483e'; return wheels(G(box(2, 0.7, 4, c, 0, 0.8, 0, 0.18), box(1.7, 0.75, 2, c, 0, 1.45, -0.2, 0.18), box(1.72, 0.5, 1.5, '#9fd3f0', 0, 1.48, -0.2, 0.05, 0.15), box(1.4, 0.5, 2.04, '#9fd3f0', 0, 1.48, -0.2, 0.05, 0.15), box(0.4, 0.26, 0.1, '#fff3b0', -0.65, 0.9, 2, 0.04, 1.2), box(0.4, 0.26, 0.1, '#fff3b0', 0.65, 0.9, 2, 0.04, 1.2)), 0.95, [-1.2, 1.2], 0.45); },
  police_car: () => { const g = PROPS.car({ color: '#f4f4f6' }); g.add(box(2.04, 0.3, 1.6, '#1f2a4a', 0, 0.85, -0.1, 0.05), box(0.5, 0.2, 0.3, '#ff3b3b', -0.3, 1.94, -0.2, 0.05, 1.4), box(0.5, 0.2, 0.3, '#3b6bff', 0.3, 1.94, -0.2, 0.05, 1.4)); return g; },
  fire_truck: () => wheels(G(box(2.6, 1.7, 6, '#c5282f', 0, 1.5, 0, 0.14), box(2.62, 0.2, 6.02, '#f7f4ec', 0, 1.25, 0, 0.04), box(2.3, 0.8, 1.2, '#9fd3f0', 0, 1.95, 2.45, 0.05, 0.15), box(0.7, 0.24, 0.4, '#ff5a3b', -0.6, 2.46, 2.2, 0.05, 1.4), box(0.7, 0.24, 0.4, '#ff5a3b', 0.6, 2.46, 2.2, 0.05, 1.4), box(0.9, 0.16, 4, '#c9ccd6', 0, 2.5, -0.8, 0.04), box(0.5, 0.3, 0.1, '#fff3b0', -0.85, 0.95, 3, 0.04, 1.2), box(0.5, 0.3, 0.1, '#fff3b0', 0.85, 0.95, 3, 0.04, 1.2)), 1.2, [-1.8, 1.8], 0.6),
  ladder: () => { const g = G(box(0.14, 4.4, 0.14, '#d9dce6', -0.5, 2.2, 0, 0.03), box(0.14, 4.4, 0.14, '#d9dce6', 0.5, 2.2, 0, 0.03)); for (let i = 0; i < 7; i++) g.add(box(1, 0.1, 0.12, '#d9dce6', 0, 0.4 + i * 0.62, 0, 0.03)); return g; },
  rope_coil: () => { const g = G(); for (let i = 0; i < 4; i++) { const m = sh(new T.Mesh(new T.TorusGeometry(0.55 - i * 0.02, 0.1, 10, 28), M(i % 2 ? '#c99a5b' : '#b88848'))); m.rotation.x = Math.PI / 2; m.position.y = 0.12 + i * 0.16; g.add(m); } return g; },
  box: (o) => G(box(1.2, 1, 1.2, '#c59a66', 0, 0.5, 0, 0.04), box(1.22, 1.02, 0.2, '#e3c79a', 0, 0.5, 0, 0.02), ...(o.text ? [at(board(0.9, 0.4, o.text, '#c59a66'), 0, 0.5, 0.615)] : [])), crate: () => { const g = G(box(1.3, 1.3, 1.3, '#a8763f', 0, 0.65, 0, 0.03)); for (const y of [0.1, 0.65, 1.2]) g.add(box(1.36, 0.16, 1.36, '#8a5a2c', 0, y, 0, 0.02)); return g; },
  cone: () => G(box(0.8, 0.08, 0.8, '#ff7a1a', 0, 0.04, 0, 0.03), cone(0.32, 1.1, '#ff7a1a', 0, 0.62, 0), cyl(0.24, 0.2, '#ffffff', 0, 0.56, 0, 0, 0.18)), rock: (o) => { const m = sh(new T.Mesh(new T.IcosahedronGeometry(0.7, 0), M(o.color ?? '#8b8f98'))); m.position.y = 0.45; return G(m); }, bush: () => G(ball(0.7, '#4c9a4a', -0.4, 0.5, 0), ball(0.85, '#5aa655', 0.35, 0.6, 0)),
  tree: () => G(cyl(0.24, 1.8, '#7a4d2e', 0, 0.9), box(2.1, 1.5, 2.1, '#3f9b4b', 0, 2.3, 0, 0.2), box(1.4, 1.1, 1.4, '#55b85c', 0, 3.4, 0, 0.2)), plant: () => G(cyl(0.3, 0.5, '#c5663a', 0, 0.25, 0, 0, 0.4), ball(0.5, '#4c9a4a', 0, 0.95, 0), ball(0.36, '#5aa655', 0.2, 1.35, 0.1)),
  christmas_tree: () => { const g = G(cyl(0.2, 0.6, '#7a4d2e', 0, 0.3, 0), cone(1.4, 1.6, '#2f7a45', 0, 1.3, 0), cone(1.1, 1.4, '#2f7a45', 0, 2.2, 0), cone(0.75, 1.2, '#2f7a45', 0, 3, 0), ball(0.16, '#ffd23f', 0, 3.7, 0, 1.4)); for (let i = 0; i < 12; i++) g.add(ball(0.1, ['#ff4d4d', '#ffd23f', '#4dc3ff'][i % 3], Math.sin(i * 2.4) * (1.25 - i * 0.08), 0.8 + i * 0.2, Math.cos(i * 2.4) * (1.25 - i * 0.08), 1.2)); return g; },
  sign: (o) => G(cyl(0.07, 2.2, '#8a8f9c', 0, 1.1, 0), box(2.3, 1.3, 0.08, '#2b2d36', 0, 2.6, -0.03, 0.04), at(board(2.2, 1.2, o.text ?? 'SIGN', o.color ?? '#f7f4ec', ink(o.color ?? '#f7f4ec', o.color2), 0.15), 0, 2.6, 0.03)), arrow_sign: (o) => { const a = plate(2.8, 1.3, (x, w, h) => { x.fillStyle = o.color ?? '#ffd23f'; x.beginPath(); const L = o.dir === 'left' ? -1 : 1, X = (v) => (L > 0 ? v : w - v); x.moveTo(X(10), h * 0.28); x.lineTo(X(w * 0.62), h * 0.28); x.lineTo(X(w * 0.62), 6); x.lineTo(X(w - 8), h / 2); x.lineTo(X(w * 0.62), h - 6); x.lineTo(X(w * 0.62), h * 0.72); x.lineTo(X(10), h * 0.72); x.closePath(); x.fill(); if (o.text) fitText(x, o.text, X(w * 0.36), h / 2, w * 0.5, h * 0.36, '#1d1a18'); }, 0.8); return G(cyl(0.07, 2, '#8a8f9c', 0, 1, 0), at(a, 0, 2.5, 0.06)); },
  lights_text: (o) => at(plate(5.6, 1.8, (x, w, h) => { x.shadowColor = o.color ?? '#ffd97a'; x.shadowBlur = 26; fitText(x, o.text ?? 'LIGHTS', w / 2, h / 2, w * 0.9, h * 0.85, o.color ?? '#ffe9b0', 260); }, 1.6, 1024), 0, 1.2, 0), screen: (o) => G(box(3.4, 2, 0.14, '#17181f', 0, 2.4, 0, 0.06), at(board(3.2, 1.8, o.text ?? '', o.color ?? '#123a5a', '#ffffff', 0.7), 0, 2.4, 0.08), cyl(0.1, 1.4, '#17181f', 0, 0.7, -0.05)),
  timer: (o) => G(box(2.2, 1.1, 0.2, '#17181f', 0, 3, 0, 0.08), at(board(2, 0.9, o.text ?? '0:00', '#17181f', '#ff5a3b', 1), 0, 3, 0.11), cyl(0.07, 2.5, '#17181f', 0, 1.25, 0)),
  // the same hole seen from the room below: a rock ceiling with daylight coming through
  ceiling_hole: () => { const g = G(box(13, 3.6, 5.4, '#33261d', 0, 6.7, 0, 0.3), cyl(1.35, 0.06, '#ffe9b0', 0, 4.88, 0, 1)); for (let i = 0; i < 12; i++) { const r = sh(new T.Mesh(new T.IcosahedronGeometry(0.34 + (i % 3) * 0.09, 0), M(i % 2 ? '#6b4f38' : '#4a3628'))); r.position.set(Math.sin(i * 0.524) * 1.5, 4.86, Math.cos(i * 0.524) * 1.5); g.add(r); } return g; },
  hole: () => { const g = G(cyl(1.9, 0.03, '#17120e', 0, 0.02, 0, 0, 1.9, 30)); for (let i = 0; i < 14; i++) { const r = sh(new T.Mesh(new T.IcosahedronGeometry(0.26 + (i % 3) * 0.08, 0), M(i % 2 ? '#7a5a3a' : '#6a4c30'))); r.position.set(Math.sin(i * 0.449) * 2, 0.1, Math.cos(i * 0.449) * 2); g.add(r); } return g; },
  bundle: (o) => G(box(1.3, 0.9, 3.2, o.color ?? '#5b6472', 0, 0.45, 0, 0.36), ...[-0.9, 0, 0.9].map((z) => box(1.36, 0.96, 0.12, '#c99a5b', 0, 0.45, z, 0.05))), mattress: () => G(box(2.6, 0.5, 4, '#fbf8ef', 0, 0.3, 0, 0.18), box(2.62, 0.12, 4.02, '#9fc3d8', 0, 0.3, 0, 0.05)), medal_stand: () => G(box(1.4, 1.4, 1.2, '#f0b429', 0, 0.7, 0, 0.05), box(1.4, 0.9, 1.2, '#c9ccd6', -1.4, 0.45, 0, 0.05), box(1.4, 0.6, 1.2, '#c98a4b', 1.4, 0.3, 0, 0.05)),
  bowl: () => cyl(0.35, 0.2, '#3c78a8', 0, 0.1, 0, 0, 0.45), bucket: () => cyl(0.35, 0.7, '#9aa0b0', 0, 0.35, 0, 0, 0.45), house: (o) => { const c = o.color ?? '#d9c3a0', g = G(box(5, 4.4, 4, c, 0, 2.2, 0, 0.08)); for (let i = 0; i < 4; i++) g.add(box(5.7 - i * 1.3, 0.6, 4.6, '#6b4a3a', 0, 4.7 + i * 0.58, 0, 0.08)); g.add(box(1.1, 2.1, 0.2, '#6b4028', 0, 1.05, 2.02, 0.05)); for (const s of [-1, 1]) g.add(box(1.24, 1.24, 0.14, '#f7ecd2', s * 1.55, 2.9, 2, 0.03), box(1, 1, 0.18, '#ffcf6b', s * 1.55, 2.9, 2.01, 0.02, 0.9)); return g; },
  reindeer: () => { const g = G(box(0.4, 0.45, 1, '#ffe9b0', 0, 1, 0, 0.1, 0.9), box(0.3, 0.6, 0.3, '#ffe9b0', 0, 1.4, 0.5, 0.1, 0.9), box(0.32, 0.3, 0.5, '#ffe9b0', 0, 1.8, 0.62, 0.1, 0.9)); for (const x of [-0.14, 0.14]) for (const z of [-0.36, 0.36]) g.add(cyl(0.05, 0.8, '#ffe9b0', x, 0.4, z, 0.9)); return g; },
  trophy: () => { const t = ITEMS.trophy(); t.scale.setScalar(3); t.position.y = 0.45; return G(t); }, rug: (o) => box(4, 0.05, 2.8, o.color ?? '#8c3b3b', 0, 0.03, 0, 0), stairs: () => G(...[0, 1, 2, 3].map((i) => box(2.4, 0.35, 0.6, '#b9b3a8', 0, 0.18 + i * 0.35, -i * 0.6, 0.02))), fence: () => { const g = G(); for (let i = -2; i < 3; i++) g.add(box(0.2, 1.4, 0.2, '#8a6a48', i * 1.2, 0.7, 0, 0.03)); g.add(box(5, 0.16, 0.1, '#8a6a48', 0, 1.1, 0, 0.02), box(5, 0.16, 0.1, '#8a6a48', 0, 0.6, 0, 0.02)); return g; },
};
/** A prop designed in the plan: simple shapes, sizes and places. */
/** Letters that can be read on this colour: the asked-for ones when they stand out, else white or near black. */
function ink(bg, want) { const lum = (c) => { const n = parseInt(String(c).slice(1), 16), f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }, k = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), l = lum(bg); if (want && k(l, lum(want)) >= 3) return want; return k(l, 1) >= k(l, lum('#1d1a18')) ? '#ffffff' : '#1d1a18'; }
function designed(parts) { const g = G(); for (const p of parts.slice(0, 40)) { const [w, h, d] = p.size, c = p.color, e = p.glow ? 1 : 0; const m = p.shape === 'ball' ? ball(w / 2, c, 0, 0, 0, e) : p.shape === 'cyl' ? cyl(w / 2, h, c, 0, 0, 0, e) : p.shape === 'cone' ? cone(w / 2, h, c) : p.shape === 'text' ? board(w, h, p.text ?? '', c, ink(c, p.color2), e) : box(w, h, d ?? w, c, 0, 0, 0, 0.05, e); if (p.shape === 'ball') m.scale.set(1, h / w, (d ?? w) / w); m.position.set(...p.at); if (p.rot) m.rotation.set(...p.rot.map((r) => (r * Math.PI) / 180)); g.add(m); } return g; }

// ------------------------------------------------------------------ places. Each: open towards the camera (+z), action around (0, 0, 0)
const windowOf = (cowIn, off = 0) => (x, w, h) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, windowOf.sky[0]); g.addColorStop(1, windowOf.sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = windowOf.sky[2]; x.beginPath(); x.ellipse(w * 0.4, h * 1.02, w * 0.9, h * 0.3, 0, 0, 7); x.fill(); if (!cowIn) return; x.translate(off, 0); const B = (c, a, b, d, e, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, d, e, r); x.fill(); }; B('#f4f1ea', 120, h - 300, 272, 300, 60); B('#2a2622', 120, h - 300, 110, 130, 50); for (const s of [-1, 1]) { B('#2a2622', 256 + s * 170 - 46, h - 268, 92, 44, 20); B('#d8c9a0', 256 + s * 78 - 15, h - 352, 30, 62, 12); } for (const s of [-1, 1]) { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.arc(256 + s * 62, h - 198, 36, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.arc(256 + s * 60, h - 196, 16, 0, 7); x.fill(); } B('#eba0a6', 150, h - 120, 212, 120, 40); x.fillStyle = '#a8606a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 48, h - 70, 13, 18, 0, 0, 7); x.fill(); } };
windowOf.sky = ['#4f9fd8', '#c4e6f2', '#5f9a4a'];
/** The window the witness cow looks through. */
function cowWindow(g, x, y, z) { const v = plate(1.9, 2.5, windowOf(true), 0.35); g.add(box(2.2, 2.8, 0.1, '#e9e4d8', x, y, z, 0.02), at(v, x, y, z + 0.07), box(0.1, 2.5, 0.06, '#e9e4d8', x + 0.78, y, z + 0.1, 0), box(1.9, 0.1, 0.06, '#e9e4d8', x, y + 1, z + 0.1, 0)); g.cowPane = v; g.cowOff = 0; }
const setPane = (g, show, off) => { const key = show ? off : 'none'; if (!g.cowPane || g.paneKey === key) return; g.paneKey = key; const t = g.cowPane.material.map; windowOf(show, off)(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; };
function room(o) { const g = G(box(40, 0.3, 40, o.floor, 0, -0.15, 12, 0), box(40, 9.4, 0.3, o.wall, 0, 4.7, -7.15, 0), box(0.3, 9.4, 40, o.side, -8.15, 4.7, 12.7, 0), box(0.3, 9.4, 40, o.side, 8.15, 4.7, 12.7, 0), box(16, 1.4, 0.12, o.trim, 0, 0.7, -6.95, 0)); for (const s of [-1, 1]) g.add(box(0.12, 1.4, 20, o.trim, s * 7.95, 0.7, 3, 0)); const c = box(40, 0.2, 40, o.ceil ?? '#efe9dc', 0, 9.4, 12, 0); c.castShadow = false; g.add(c); if (o.planks) for (let i = 0; i < 13; i++) g.add(box(0.03, 0.01, 34, o.planks, -7.5 + i * 1.25, 0.005, 10, 0)); g.wallC = o.wall; g.indoor = true; return g; }
const tufts = (g, n, col) => { for (let i = 0; i < n; i++) { const b = cone(0.06, 0.3, col[i % 2], -12 + rnd() * 24, 0.14, -8 + rnd() * 14); if (Math.abs(b.position.x) < 5 && Math.abs(b.position.z) < 3) continue; g.add(b); } };
const hills = (g, a, b) => { for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.SphereGeometry(9, 24, 14), M(i % 2 ? a : b)); m.scale.y = 0.32 + 0.1 * (i % 3); m.position.set(-44 + i * 11, -0.6, -46 - (i % 3) * 6); g.add(m); } };
/** Shelf boards full of goods, as deep as they need to look full (shop). */
function goods(w, rows, cols, seed) { const g = G(box(w, 5.6, 0.12, '#4e5a63', 0, 2.8, -0.46, 0), box(0.14, 5.6, 1, '#39434b', -w / 2, 2.8, 0, 0.02), box(0.14, 5.6, 1, '#39434b', w / 2, 2.8, 0, 0.02)); for (let r = 0; r < rows; r++) { const y = 0.3 + r * (5.2 / rows); g.add(box(w, 0.12, 1, '#e9e4d8', 0, y, 0, 0.02), box(w, 0.2, 0.05, r % 2 ? '#f0b429' : '#d6453a', 0, y, 0.52, 0)); for (let k = 0; k < cols; k++) { const x = -w / 2 + (k + 0.5) * (w / cols), c = ['#d6453a', '#3c78a8', '#f0b429', '#3aa17e', '#f4efe4', '#8a5632'][(r * 2 + k + seed) % 6]; if ((r + k + seed) % 3 === 0) g.add(cyl(0.2, 0.62, c, x, y + 0.37, 0.1), cyl(0.2, 0.05, '#e9e4d8', x, y + 0.7, 0.1)); else g.add(box(w / cols * 0.72, 0.75, 0.5, c, x, y + 0.44, 0.1, 0.03), box(w / cols * 0.5, 0.26, 0.02, '#fbf8ef', x, y + 0.46, 0.36, 0)); } } return g; }
const SETS = {
  bathroom: () => { const g = room({ floor: '#cfd8da', wall: '#dfe9e8', side: '#cfdcdb', trim: '#7fb0b3', ceil: '#f4f7f6' }); for (let i = 0; i < 9; i++) g.add(box(0.03, 0.01, 22, '#b3c0c3', -7.2 + i * 1.8, 0.006, 4, 0), box(16, 0.01, 0.03, '#b3c0c3', 0, 0.006, -6 + i * 1.8, 0)); for (let y = 0; y < 3; y++) g.add(box(16, 0.03, 0.02, '#bccfce', 0, 2.6 + y * 1.5, -6.98, 0)); for (let x = -5; x < 6; x++) g.add(box(0.03, 5.4, 0.02, '#bccfce', x * 1.5, 4.2, -6.98, 0));
    // tub with a curtain on the left, sink and mirror on the right, all against the back wall
    g.add(box(4, 1.3, 2, '#fbfdfd', -4.3, 0.65, -5.6, 0.22), box(3.5, 0.1, 1.5, '#a9d8e6', -4.3, 1.27, -5.6, 0.04), cyl(0.05, 4.4, '#9aa6ac', -4.3, 6.2, -4.55).rotateZ(Math.PI / 2)); for (let i = 0; i < 7; i++) g.add(box(0.26, 3.5, 0.16, i % 2 ? '#e8a13c' : '#f4b95a', -6.1 + i * 0.27, 3.85, -4.55 + (i % 2) * 0.08, 0.06));
    g.add(box(2, 0.3, 1.2, '#fbfdfd', 3.5, 2.1, -6.2, 0.1), cyl(0.25, 2, '#eef3f3', 3.5, 1, -6.3), cyl(0.06, 0.5, '#9aa6ac', 3.5, 2.5, -6.55), box(0.12, 0.1, 0.5, '#9aa6ac', 3.5, 2.75, -6.35, 0.03), box(2.3, 2.9, 0.1, '#f7f4ec', 3.5, 5, -6.95, 0.05), box(2, 2.6, 0.12, '#a8c8d6', 3.5, 5, -6.92, 0.02, 0.12)); g.add(cyl(0.05, 1.7, '#9aa6ac', 6, 3.6, -6.8).rotateZ(Math.PI / 2), box(1.2, 1.7, 0.12, '#d6605a', 6, 2.8, -6.7, 0.05)); cowWindow(g, 0.2, 5, -6.96); return g; },
  zoo: () => { const g = G(box(160, 1, 160, '#7aa650', 0, -0.5, -20, 0), box(90, 0.05, 9, '#dcc9a0', 0, 0.02, 1.6, 0), box(4, 0.045, 30, '#dcc9a0', 0, 0.02, -14, 0)); hills(g, '#5d8a42', '#699648');
    // enclosures along the path: rock, bars, a name sign, with a gap in the middle where the path goes on to the gate
    const cageAt = (x, name, c) => { const q = G(box(7, 0.16, 4.6, '#c9b98c', 0, 0.02, 0, 0), box(7, 4, 0.4, c, 0, 2, -2.3, 0.05)); for (let i = 0; i < 4; i++) { const r = sh(new T.Mesh(new T.IcosahedronGeometry(0.7 + (i % 3) * 0.35, 0), M(i % 2 ? '#9a9286' : '#857d72'))); r.position.set(-2.6 + i * 1.75, 0.5, -1.4 + (i % 2) * 0.4); q.add(r); } for (let i = 0; i < 15; i++) q.add(cyl(0.05, 4, '#3c4a42', -3.5 + i * 0.5, 2, 2.3)); q.add(box(7.2, 0.16, 0.16, '#3c4a42', 0, 4, 2.3, 0.02), box(7.2, 0.16, 0.16, '#3c4a42', 0, 0.3, 2.3, 0.02), box(2.6, 0.9, 0.1, '#6b4a2e', 0, 4.7, 2.3, 0.04), at(board(2.4, 0.74, name, '#f4e9cc', '#3a2a1c'), 0, 4.7, 2.36)); q.position.set(x, 0, -7.2); g.add(q); };
    cageAt(-7.6, 'MONKEYS', '#7f9a6a'); cageAt(7.6, 'PENGUINS', '#7fa6b8'); cageAt(-15.6, 'BEARS', '#a08a66'); cageAt(15.6, 'TIGERS', '#a08a66');
    for (const x of [-3.4, 3.4]) g.add(box(0.9, 5.6, 0.9, '#b5533c', x, 2.8, -15, 0.06), ball(0.55, '#f0b429', x, 6, -15)); g.add(box(8, 1.6, 0.5, '#2f7a55', 0, 5.6, -15, 0.1), at(board(4, 1.3, 'ZOO', '#2f7a55', '#ffffff'), 0, 5.6, -14.72)); for (const x of [-12, -4, 4, 12]) { const t = PROPS.tree({}); t.position.set(x, 0, -11.4); g.add(t); } for (const [x, z] of [[-6.8, -2.6], [6.8, -2.6]]) { const b = PROPS.bush({}); b.position.set(x, 0, z); g.add(b); } tufts(g, 90, ['#5d8a42', '#8fbd62']); g.cow = [-3.2, -5.4, 0.4]; return g; },
  shop: () => { const g = room({ floor: '#d7cfbf', wall: '#e6dcc6', side: '#d6cab0', trim: '#8c7a5c', ceil: '#f2ecdf' }); for (let i = 0; i < 9; i++) g.add(box(0.03, 0.01, 22, '#c2b8a4', -7.2 + i * 1.8, 0.006, 4, 0), box(16, 0.01, 0.03, '#c2b8a4', 0, 0.006, -6 + i * 1.8, 0)); [[-5.5, 0], [5.5, 2]].forEach(([x, s]) => { const q = goods(4.6, 4, 7, s); q.position.set(x, 0, -6.3); g.add(q); }); const side = goods(5.4, 4, 8, 1); side.rotation.y = Math.PI / 2; side.position.set(-7.5, 0, -1.2); g.add(side);
    // the drinks fridge on the right, lit from inside
    g.add(box(1.3, 5.4, 3.6, '#39434b', 7.4, 2.7, -1.6, 0.05), box(0.06, 4.7, 3.2, '#bfe6f2', 6.74, 2.8, -1.6, 0.02, 0.35)); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) g.add(cyl(0.15, 0.7, ['#3aa17e', '#d6453a', '#f0b429', '#3c78a8'][(r + k) % 4], 6.62, 0.95 + r * 1.15, -2.9 + k * 0.52)); for (const x of [-4, 0, 4]) { const l = box(2.6, 0.08, 0.9, '#ffffff', x, 9.26, -1, 0, 0.9); l.castShadow = false; g.add(l); } cowWindow(g, 0, 4.6, -6.96); return g; },
  field: () => { const g = G(box(160, 1, 160, '#6b9a45', 0, -0.5, -20, 0)); hills(g, '#547f3a', '#5f8c40'); for (let i = -9; i < 10; i++) { g.add(box(0.22, 1.5, 0.22, '#8a6a48', i * 2.4, 0.75, -9, 0.03)); if (i < 9) g.add(box(2.18, 0.16, 0.1, '#8a6a48', i * 2.4 + 1.2, 1.15, -9, 0.02), box(2.18, 0.16, 0.1, '#8a6a48', i * 2.4 + 1.2, 0.65, -9, 0.02)); } tufts(g, 170, ['#547f3a', '#86b457']); const b = G(box(6, 4, 5, '#a8402e', 0, 2, 0, 0.05), box(6.6, 0.4, 5.6, '#e9e4d8', 0, 4.1, 0, 0.05), box(5, 1, 5.4, '#7a4d3a', 0, 4.7, 0, 0.05), box(2, 2.6, 0.2, '#e9e4d8', 0, 1.3, 2.52, 0.03)); b.position.set(-13, 0, -20); g.add(b); g.cow = [-4.6, -6.2, 0.5]; return g; },
  cave: () => { const g = G(box(60, 0.4, 60, '#54483d', 0, -0.2, 0, 0)); for (let i = 0; i < 60; i++) { const a = -0.2 + (i % 20) * 0.18, m = sh(new T.Mesh(new T.IcosahedronGeometry(2.4 + rnd() * 1.6, 0), M(['#5f5247', '#6b5c4e', '#4d4238'][i % 3]))); m.position.set(-Math.cos(a) * 10.5, 1 + Math.floor(i / 20) * 3.6, -Math.sin(a) * 9 - 1); m.rotation.set(rnd() * 6, rnd() * 6, 0); g.add(m); } for (let i = 0; i < 16; i++) { const c = cone(0.4 + rnd() * 0.3, 1.4 + rnd() * 2, '#6b5c4e', -7 + rnd() * 14, 10, -7 + rnd() * 5); c.rotation.x = Math.PI; g.add(c); } g.add(ball(0.28, '#7ff5ff', -5, 0.25, -4, 1), ball(0.2, '#7ff5ff', 5.6, 0.2, -3, 1), ball(0.24, '#c58bff', 5, 0.2, -4.6, 0.8)); g.cow = [4.6, -4.6, -0.5]; g.bg = '#1a1613'; g.dark = true; return g; },
  street: () => { const g = G(box(90, 1, 90, '#6d9a58', 0, -0.5, -20, 0), box(90, 0.06, 7, '#4a4c5a', 0, 0.03, 4, 0), box(90, 0.2, 2, '#b9b3a8', 0, 0.02, -0.6, 0)); for (let i = -12; i < 13; i++) g.add(box(1.8, 0.02, 0.22, '#f2e6b0', i * 4, 0.075, 4, 0)); const HC = ['#d9b58c', '#c56f5c', '#7fa2b9', '#d6a94e', '#97b07c']; for (let i = -3; i < 4; i++) { const h = PROPS.house({ color: HC[(i + 3) % 5] }); h.position.set(i * 7.4 + 3.7, 0, -8); g.add(h); const t = PROPS.tree({}); t.position.set(i * 7.4, 0, -5.4); g.add(t); } for (const x of [-9, 0, 9]) g.add(cyl(0.09, 4.6, '#2e3040', x + 3.2, 2.3, -1.2), box(0.5, 0.5, 0.5, '#ffd88a', x + 3.2, 4.8, -1.2, 0.1, 1.6)); g.cow = [-3.4, -3, 0.5]; return g; },
  store: () => { const g = room({ floor: '#b9b6ae', wall: '#e3ded2', side: '#d3cdbf', trim: '#8f8a7e', ceil: '#d9d4c8' }); [[-5.6, -5.6, 'shelf'], [-2.7, -5.6, 'shelf'], [5.8, -5.6, 'shelf'], [2.6, -5, 'bed'], [-6.2, -0.6, 'sofa'], [6.4, 0, 'plant'], [6.1, -2.4, 'lamp']].forEach(([x, z, p]) => { const o = PROPS[p]({}); o.position.set(x, 0, z); if (p === 'bed') { o.position.z = -4.4; } if (p === 'sofa') o.rotation.y = Math.PI / 2; g.add(o); }); for (let i = 0; i < 9; i++) { const a = plate(0.9, 0.6, (x, w, h) => { x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(0, h * 0.35); x.lineTo(w * 0.55, h * 0.35); x.lineTo(w * 0.55, 0); x.lineTo(w, h / 2); x.lineTo(w * 0.55, h); x.lineTo(w * 0.55, h * 0.65); x.lineTo(0, h * 0.65); x.fill(); }); a.rotation.x = -Math.PI / 2; a.position.set(-7 + i * 1.8, 0.02, 2.2); g.add(a); } for (const x of [-4, 0, 4]) { const l = box(2.6, 0.08, 0.9, '#ffffff', x, 9.26, -1, 0, 0.9); l.castShadow = false; g.add(l); } g.cow = [-0.1, -6, 0]; return g; },
  classroom: () => { const g = room({ floor: '#a06c40', wall: '#d3c4a4', side: '#bfae8c', trim: '#2c5a60', planks: '#7f522e' }); for (const [x, z] of [[-4.2, -3], [0, -3.4], [4.2, -3]]) { const d = PROPS.desk({}), c = PROPS.chair({}); d.position.set(x, 0, z); c.position.set(x, 0, z - 1); g.add(d, c); } g.add(box(5, 2.8, 0.14, '#8a5632', 1.6, 4.6, -6.95, 0.04), at(board(4.7, 2.5, '7 x 8 = ?', '#2f6b4f', '#eaf5ee'), 1.6, 4.6, -6.86)); cowWindow(g, -3.4, 4.4, -6.96); return g; },
  police_room: () => { const g = room({ floor: '#5b5f68', wall: '#77808c', side: '#69717c', trim: '#4a505a', ceil: '#4a505a' }); g.add(box(5.4, 2.6, 0.12, '#2b2f38', -1.4, 4.4, -6.95, 0.04)); cowWindow(g, 3.6, 4.4, -6.96); const m = plate(5, 2.3, (x, w, h) => { const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#46525f'); q.addColorStop(0.5, '#64727f'); q.addColorStop(1, '#3b4550'); x.fillStyle = q; x.fillRect(0, 0, w, h); }); g.add(at(m, -1.4, 4.4, -6.87), at(PROPS.hanging_lamp({}), 0, 1.2, 0)); g.dark = true; return g; },
  living_room: () => { const g = room({ floor: '#a8764a', wall: '#c9b795', side: '#b8a582', trim: '#7a5a3c', planks: '#8a5c36' }); [[-4.6, -5, 'sofa'], [1.6, -6.2, 'shelf'], [6.6, -5.4, 'plant'], [-7, -5.6, 'lamp']].forEach(([x, z, p]) => { const o = PROPS[p]({}); o.position.set(x, 0, z); g.add(o); }); g.add(box(7, 0.05, 4, '#8c4a3b', 0, 0.03, 0, 0)); cowWindow(g, 4.6, 4.4, -6.96); return g; },
  office: () => { const g = room({ floor: '#6f7680', wall: '#dcdad4', side: '#cfccc4', trim: '#9aa0a8' }); for (const x of [-5, 5]) { const d = PROPS.desk({ color: '#d9d4c8' }), c = PROPS.chair({ color: '#2b2d36' }); d.position.set(x, 0, -4); c.position.set(x, 0, -5); g.add(d, c, box(1, 0.7, 0.08, '#1c1e27', x, 1.8, -4, 0.04), box(0.1, 0.3, 0.1, '#1c1e27', x, 1.42, -4.05, 0.02)); } cowWindow(g, -1.6, 4.4, -6.96); g.add(at(PROPS.plant({}), 7, 0, -5.6)); return g; },
  stage: () => { const g = G(box(60, 0.4, 60, '#7a4d2e', 0, -0.2, 0, 0)); for (let i = 0; i < 26; i++) g.add(cyl(0.55, 14, i % 2 ? '#8c2430' : '#a32c3a', -12.5 + i, 7, -7 + Math.sin(i * 1.7) * 0.2)); g.cow = [5, -5, -0.4]; g.bg = '#3a1016'; g.dark = true; return g; },
  airport: () => { const g = room({ floor: '#c4c8cf', wall: '#dfe3e8', side: '#cfd4da', trim: '#8b95a1', ceil: '#eef1f4' }); g.add(box(5, 1.3, 0.2, '#17181f', 2.4, 6.6, -6.9, 0.05), at(board(4.8, 1.1, 'GATE 12  BOARDING', '#17181f', '#ffd23f', 0.8), 2.4, 6.6, -6.78)); for (const x of [-6, -4.8, 4.8, 6]) g.add(at(PROPS.chair({ color: '#2b3a55' }), x, 0, -5)); cowWindow(g, -2.6, 4.4, -6.96); return g; },
  town_square: () => { const g = SETS.street(); g.add(box(26, 0.04, 9, '#c9bfae', 0, 0.09, 3.4, 0)); return g; },
};

// ------------------------------------------------------------------ light
const MOODS = {
  day: { sky: ['#3f8fd0', '#8cc6ea', '#d8eef5'], hemi: ['#f4f1e6', '#7f8a5a', 1.6], sun: ['#fff0d0', 2.8], dir: [-6, 10, 8] }, sunset: { sky: ['#4a2c6e', '#d4587a', '#ffb45e'], hemi: ['#ffc9a8', '#7a4a50', 1.4], sun: ['#ffb86a', 3], dir: [-9, 6, 8] },
  night: { sky: ['#0b1040', '#27358c', '#4a55a8'], hemi: ['#8c9cff', '#40406a', 1.25], sun: ['#b9c6ff', 1.5], dir: [-6, 11, 8], lamp: 26 }, eerie: { sky: ['#0d1230', '#1f2a55', '#3b4a78'], hemi: ['#a9b8ea', '#5a5670', 1.35], sun: ['#aebcf0', 1.7], dir: [-7, 8, 5], lamp: 12 },
  alarm: { sky: ['#2a0a12', '#6a1a22', '#a8402e'], hemi: ['#ff9a88', '#5a2a2a', 1.1], sun: ['#ff8a70', 2.1], dir: [-6, 9, 8] }, cozy: { sky: ['#2b2350', '#7a4a6a', '#d98a5a'], hemi: ['#ffd9b0', '#7a5038', 1.45], sun: ['#ffd09a', 2.3], dir: [-6, 10, 8], lamp: 14 }, dim: { sky: ['#07080f', '#12141f', '#1c1f2c'], hemi: ['#9aa3c0', '#3a3a48', 1.0], sun: ['#ffd9a0', 1.9], dir: [2, 11, 4], lamp: 30 },
};
const skyTex = {}; const skyOf = (n) => (skyTex[n] ??= (() => { const c = cv(8, 512), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); MOODS[n].sky.forEach((k, i) => g.addColorStop(i / 2, k)); x.fillStyle = g; x.fillRect(0, 0, 8, 512); return tex(c); })());

// ------------------------------------------------------------------ the show
let R, S, cam, o2, g2, P, sets = {}, actors = {}, props = {}, hemi, sun, lamp, stars, paper, puffs = [], bits = [], witness;
window.boot = async (plan, fontB64) => {
  const ff = new FontFace('Cap', `url(data:font/ttf;base64,${fontB64})`); await ff.load(); document.fonts.add(ff);
  P = plan; o2 = cv(W, H); g2 = o2.getContext('2d');
  R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.95;
  S = new T.Scene(); cam = new T.PerspectiveCamera(46, W / H, 0.1, 400); S.add(cam);
  hemi = new T.HemisphereLight(); sun = new T.DirectionalLight(); lamp = new T.PointLight('#ffd9a0', 0, 20, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.5, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; S.add(hemi, sun, sun.target, lamp);
  { const n = 600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * 6.28, e = 0.06 + rnd() * 1.4; p.set([Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180], i * 3); } stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#dfe6ff', size: 3, sizeAttenuation: false })); S.add(stars); }
  for (const sh2 of P.shots) if (!sets[sh2.set]) { sets[sh2.set] = (SETS[sh2.set] ?? SETS.field)(); S.add(sets[sh2.set]); }
  for (const c of P.cast) { const a = c.kind === 'person' ? person(c) : animal(c.kind, c); a.visible = false; actors[c.id] = a; S.add(a); }
  for (const p of P.props) { const a = p.parts?.length ? designed(p.parts) : G((PROPS[p.kind] ?? PROPS.box)(p)); const b = new T.Box3().setFromObject(a), z = b.getSize(V(0, 0, 0)); a.H = Math.max(0.4, b.max.y); a.R = Math.max(z.x, z.z) / 2; a.mid = b.getCenter(V(0, 0, 0)); a.size = Math.max(z.x, z.y, z.z); a.floats = !!p.floats || ['ceiling_hole', 'hanging_lamp'].includes(p.kind); a.pieces = p.parts?.length ? pieces(a) : [0]; a.visible = false; props[p.id] = a; S.add(a); }
  // small things are carried in one hand, unless the plan says otherwise
  for (const s2 of P.shots) for (const a of s2.acts) if (a.do === 'grab' && !HANDS.includes(a.to)) a.to = props[a.on]?.size < 0.95 ? 'right' : 'both';
  witness = animal('cow', { tie: true }); witness.visible = false; S.add(witness);
  buildPaper();
  const pc = cv(256, 256), x = pc.getContext('2d'); for (const [a, b, q] of [[128, 128, 92], [80, 120, 62], [176, 116, 64], [108, 82, 58], [152, 170, 62], [96, 168, 56]]) { const g = x.createRadialGradient(a, b, 4, a, b, q); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.6, 'rgba(240,240,235,.5)'); g.addColorStop(1, 'rgba(240,240,235,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const pt = tex(pc); for (let i = 0; i < 60; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, rotation: rnd() * 6 })); m.d = { a: rnd() * 6.283, e: rnd() * 0.95 - 0.12, v: 0.4 + rnd(), s: 1.1 + rnd() * 1.7, w: rnd() * 0.25 }; m.visible = false; S.add(m); puffs.push(m); }
  for (let i = 0; i < 40; i++) { const m = box(0.42, 0.03, 0.3, '#ffffff', 0, 0, 0, 0); m.d = { x: rnd() * 2 - 1, z: rnd() * 2 - 1, vx: rnd() * 6 - 3, vy: 4 + rnd() * 5, vz: rnd() * 5 - 1, r: rnd() * 6 }; m.material = new T.MeshPhongMaterial({ color: ['#c5282f', '#f0b429', '#3c78a8', '#f7f4ec', '#3aa17e'][i % 5] }); m.visible = false; S.add(m); bits.push(m); }
  return true;
};
function buildPaper() {
  const r = P.reveal; if (!r) return;
  const m = plate(3.5, 4.5, (x, w, h) => { x.fillStyle = '#f6efdd'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2a2622'; x.lineWidth = 5; x.strokeRect(24, 24, w - 48, h - 48); fitText(x, 'TRUE STORY', w / 2, 122, w - 130, 130, '#d63a30', 122); x.fillStyle = '#2a2622'; x.fillRect(50, 196, w - 100, 7); fitText(x, r.headline.toUpperCase(), w / 2, 430, w - 130, 410, '#1d1a18', 118); x.fillStyle = '#ffd21f'; x.beginPath(); x.roundRect(74, 676, w - 148, 214, 24); x.fill(); fitText(x, r.fact, w / 2, 783, w - 210, 180, '#1d1a18', 66); fitText(x, (r.when ? `it happened in ${r.when} (${r.source})` : `reported by ${r.source}`), w / 2, 950, w - 150, 60, '#3d372f', 46); x.fillStyle = '#b9ae98'; for (let i = 0; i < 4; i++) x.fillRect(74, 1000 + i * 32, (w - 148) * (i === 3 ? 0.6 : 1), 12); }, 0, 900);
  m.material = new T.MeshBasicMaterial({ map: m.material.map, depthTest: false, transparent: true }); m.renderOrder = 50; const back = new T.Mesh(new T.PlaneGeometry(3.62, 4.62), new T.MeshBasicMaterial({ color: '#cbbf9f', depthTest: false, transparent: true })); back.renderOrder = 49; paper = G(back, m); paper.visible = false; cam.add(paper);
}
// ---- puts one actor where its state says (moves.js works out the state and every joint)
const D = Math.PI / 180, legLen = ([f, , b]) => 0.5 * Math.cos(f * D) + 0.58 * Math.cos((f - b) * D);
function dress(o, s, t, n, was) {
  o.visible = s.vis; const j = o.j, wob = (s.shake ? 0.035 * s.shake * Math.sin(t * 73 + n) : 0); o.rotation.order = 'YXZ'; o.position.set(s.x + wob, s.y, s.z); const sq = cl(s.sq, 0.08, 1.7), fat = s.wide > 1.01 ? s.wide : 1 / Math.sqrt(cl(sq, 0.55, 1.7)); o.scale.set(s.scale * fat, s.scale * sq, s.scale * fat); o.rotation.set(s.pitch * D, (s.turn + s.spin) * D, s.roll * D);
  if (!j) return;
  if (!o.mark) { o.mark = new T.Sprite(markMat('!')); o.mark.renderOrder = 40; S.add(o.mark); } o.mark.visible = false;
  if (s.emote && s.vis && MARKS[s.emote[0]]) { const [k, u, d] = s.emote, z = s.scale * (o.animal ? Math.max(0.75, o.base) : 1) * 1.05 * Math.min(1.25, Math.max(0.01, (u < 0.12 ? (u / 0.12) * 1.25 : 1 + 0.25 * Math.exp(-(u - 0.12) * 16)))) * cl((d - u) / 0.12, 0.01); o.mark.material = markMat(k); o.mark.visible = true; o.mark.scale.set(z, z, 1); o.mark.position.set(s.x + (k === 'zzz' || k === 'sweat' || k === 'anger' ? 0.6 : 0) * s.scale, s.y + (o.H + 0.62) * s.scale + 0.07 * Math.sin(u * 6), s.z + 0.2); o.mark.material.rotation = 0.1 * Math.sin(u * 7); }
  const f = feel(s.faces, t, n); let v = null;
  if (was) { const h = 1 / 0.08, vx = (s.x - was.x) * h, vz = (s.z - was.z) * h, a = s.turn * D; v = { x: vx * Math.cos(a) - vz * Math.sin(a), z: vx * Math.sin(a) + vz * Math.cos(a), y: (s.y - was.y) * h, turn: cl(s.turn + s.spin + s.yaw * 0.4 - was.turn - was.spin - was.yaw * 0.4, -60, 60) * h }; }
  // speed smears a cartoon body along the way it goes
  if (v) { const sp = Math.hypot(v.x, v.z), z = 1 + cl((sp - 8) * 0.035, 0, 0.7); o.scale.z *= z; o.scale.x /= Math.sqrt(z); const fall = 1 + cl((Math.abs(v.y) - 9) * 0.02, 0, 0.3); o.scale.y *= fall; }
  extras(o, s, t); if (s.pop > 0.03) f.noeyes = 1; if (s.jaw > 0.03 && !o.animal) { f.gape = 0; f.mouth = 0.1; f.curve = 0; }
  if (o.animal) return beast(o, s, t, n, v, f);
  j.look.set(f); const q = rig(s, t, n, v, !!j.item), R3 = (g, a, side) => { g.rotation.order = 'XZY'; g.rotation.set(-a[0] * D, side * -a[3] * D, side * a[1] * D); g.lo.rotation.x = -a[2] * D; };
  R3(j.aL, q.aL, -1); R3(j.aR, q.aR, 1); for (const [g, a, side] of [[j.lL, q.lL, -1], [j.lR, q.lR, 1]]) { g.rotation.set(-a[0] * D, 0, side * a[1] * D); g.lo.rotation.x = a[2] * D; }
  j.up.rotation.set(q.up[0] * D, q.up[1] * D, -q.up[2] * D); j.h.rotation.set(q.hd[0] * D, q.hd[1] * D, -q.hd[2] * D);
  const fell = q.lie ? -90 * q.lie : 0, ro = q.ro, plant = (1 - cl(q.air)) * (Math.max(legLen(q.lL), legLen(q.lR)) - 1.08); o.rotation.x += (fell + ro[3]) * D; o.rotation.y += ro[4] * D; o.rotation.z -= ro[5] * D; const a = s.turn * D; o.position.x += (ro[0] * Math.cos(a) + ro[2] * Math.sin(a)) * s.scale; o.position.z += (ro[2] * Math.cos(a) - ro[0] * Math.sin(a)) * s.scale; o.position.y += (q.y + plant + ro[1] + 0.32 * q.lie) * s.scale;
  j.pop.forEach((g) => { g.visible = s.pop > 0.03; const k = Math.max(0.05, s.pop); g.scale.set(1 + 0.35 * k, 1 + 0.35 * k, 1); g.children[0].scale.set(1, k * 0.62, 1); g.children[0].position.z = k * 0.31; g.children[1].position.z = k * 0.62; g.children[2].position.z = k * 0.62 + 0.21; }); j.jaw.visible = s.jaw > 0.03; j.jaw.scale.y = Math.max(0.05, s.jaw) * 0.92; if (j.hat) { j.hat.position.y = s.hat; j.hat.rotation.z = 0.25 * Math.sin(s.hat * 3); }
  const sh = q.sh; j.aL.position.set(-0.81, 2 + sh, 0); j.aR.position.set(0.81, 2 + sh, 0); j.h.position.y = 2.12; j.belly.visible = false; j.torso.visible = true; j.torso.scale.y = 1 + 0.012 * Math.sin(t * 2.6 + n); j.neck.visible = s.neck > 0.05; if (s.neck > 0.05) { j.h.position.y += s.neck / sq; j.neck.scale.y = s.neck / sq + 0.3; j.neck.position.y = 2.1 + s.neck / sq / 2; } j.thumb.visible = q.thumb === 1; j.fing[0].visible = q.finger === 1; j.fing[1].visible = q.finger === 2;
  if (s.puff > 1.02) { const k = s.puff, rx = 0.576 * k, ry = 0.55 * k, rz = 0.56 * k, cy = Math.max(1.5 - (k - 1) * 0.2, 0.25 + ry); j.belly.visible = true; j.torso.visible = k < 1.45; j.belly.scale.set(rx / 0.6, ry / 0.6, rz / 0.6); j.belly.position.set(0, cy, 0.05); j.h.position.y = Math.max(2.12, cy + ry - 0.07); const w = Math.max(0, rx - 0.64); j.aL.position.set(-0.81 - w, Math.max(2, cy + 0.25), 0); j.aR.position.set(0.81 + w, Math.max(2, cy + 0.25), 0); if (k > 1.15) { const z = 9 * Math.sin(t * 6 + n); R3(j.aL, [0, 146 + z, 10, 0], -1); R3(j.aR, [0, 146 - z, 10, 0], 1); } }
}
/** Steam from the ears, stars around the head, soot after a bang. */
const steamM = () => { const c = cv(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false }); };
const SOOT = new T.MeshPhongMaterial({ color: '#211d1c', shininess: 4 });
function extras(o, s, t) {
  const top = s.y + o.H * s.scale * cl(s.sq, 0.1, 1.5), hx = s.x + (o.animal ? Math.sin(s.turn * D) * 0.9 * o.base * s.scale : 0), hz = s.z + (o.animal ? Math.cos(s.turn * D) * 0.9 * o.base * s.scale : 0), z = s.scale * (o.animal ? Math.max(0.6, o.base) : 1);
  if (s.steam > 0.02 && !o.puffs) { o.puffs = Array.from({ length: 12 }, () => { const m = new T.Sprite((steamM.m ??= steamM())); S.add(m); return m; }); } (o.puffs ?? []).forEach((m, i) => { const k = (t * 1.9 + i / 6) % 1, side = i % 2 ? 1 : -1, a = s.turn * D; m.visible = s.vis && s.steam > 0.02; const d = (0.55 + k * 1.5) * side * z; m.position.set(hx + Math.cos(a) * d, top - 0.75 * z + k * 0.5 * z, hz - Math.sin(a) * d); m.scale.setScalar(Math.max(0.01, (0.25 + k * 0.75) * (1 - k * k) * s.steam * z)); });
  if (s.stars > 0.02 && !o.ring) { o.ring = [0, 1, 2, 3].map(() => { const m = new T.Sprite(markMat('star')); m.renderOrder = 41; S.add(m); return m; }); } (o.ring ?? []).forEach((m, i) => { const a = t * 5.2 + i * 1.571; m.visible = s.vis && s.stars > 0.02; m.position.set(hx + Math.cos(a) * 0.95 * z, top + 0.28 * z + 0.1 * Math.sin(a * 2), hz + Math.sin(a) * 0.95 * z); m.scale.setScalar(Math.max(0.01, 0.52 * s.stars * z)); });
  const black = s.soot > 0; if (!!o.black !== black) { o.black = black; o.traverse((m) => { if (!m.isMesh || m.material === o.j.look?.m || m.isSprite) return; const eye = m.material.color?.getHexString?.() === 'ffffff' && m.geometry.type === 'SphereGeometry'; if (black) { if (!eye && !m.material.map) { m.clean = m.material; m.material = SOOT; } } else if (m.clean) { m.material = m.clean; m.clean = null; } }); }
}
/** Animals: gait, head, ears, tail and a body that sits, lies, rears up and squashes. Gestures that need hands become a nod, a hop or a sway. */
function beast(o, s, t, n, v, f) {
  const j = o.j, w = Math.sin(t * 1.7 + n); f.bulge = s.pop; f.jawed = s.jaw; j.feel(f); j.h.position.y = 2.35 + s.neck / o.base; j.neck.visible = s.neck > 0.05; j.neck.scale.y = s.neck / o.base + 0.4; j.neck.position.set(0, 2 + s.neck / o.base / 2, 1.25); let pitch = 0.035 * w, turn = s.yaw * D + 0.05 * Math.sin(t * 1.1 + n * 2) + 0.45 * s.no, tilt = 0.03 * Math.sin(t * 1.4 + n), legs = [0, 0, 0, 0], y = 0, rear = 0, sway = 0; pitch += 0.3 * s.nod;
  const m = s.face; if (['sad', 'cry'].includes(m)) pitch += 0.32; if (['scared', 'shock', 'awe'].includes(m)) pitch -= 0.16; if (['confused', 'suspicious'].includes(m)) tilt += 0.28; if (m === 'angry') pitch += 0.18; if (m === 'proud') pitch -= 0.22;
  for (const [g, k] of s.over) { if (g.hd) { pitch += (g.hd[0] ?? 0) * D * k * 0.9; turn += (g.hd[1] ?? 0) * D * k; tilt += (g.hd[2] ?? 0) * D * k; } if (g.up) { rear -= Math.max(0, -(g.up[0] ?? 0)) * D * k * 0.7; sway += (g.up[2] ?? 0) * D * k; pitch += Math.max(0, g.up[0] ?? 0) * D * k * 0.5; } if (g.y) y += g.y * k; if (g.ro) { sway -= (g.ro[3] ?? 0) * -D * k; y += (g.ro[1] ?? 0) * k * 0.4; } }
  const pw = (p) => s.poses.reduce((a, [q, u], i) => (i === 0 ? (q === p ? 1 : 0) : mix(a, q === p ? 1 : 0, u > 8 ? 1 : ss(u / 0.35))), 0), lie = pw('lie') + pw('lounge'), sit = pw('sit') + pw('kneel'), up = pw('arms_up') + pw('surrender') + pw('stand_up') + pw('hips');
  if (s.gait) { const [name, d, k] = s.gait, ph = (d / o.base) * (name === 'run' ? 1.7 : 2.4), amp = name === 'run' ? 0.85 : name === 'sneak' ? 0.35 : 0.55; legs = legs.map((_, i) => amp * k * Math.sin(ph + (name === 'run' ? (i % 2 ? 0 : 2.4) : i === 0 || i === 3 ? 0 : Math.PI))); y += k * (name === 'run' ? 0.22 : 0.06) * Math.abs(Math.sin(ph)); rear += name === 'run' ? 0.1 * k * Math.sin(ph) : 0; pitch += 0.09 * k * Math.sin(ph * 2); sway += 0.03 * k * Math.sin(ph); if (name === 'sad') pitch += 0.35 * k; }
  if (s.spinLegs) { legs = legs.map((l, i) => mix(l, 1.1 * Math.sin(t * 36 + i * 1.57), s.spinLegs)); y += 0.14 * s.spinLegs; }
  if (s.flail) legs = legs.map((l, i) => l + s.flail * 0.7 * Math.sin(t * 22 + i * 1.9)); y -= 0.14 * cl(s.crouch);
  if (v) { pitch += cl(-v.y * 0.03, -0.3, 0.3); turn += cl(-v.turn * 0.0007, -0.3, 0.3); rear += cl(-v.z * 0.012, -0.1, 0.1); }
  legs = legs.map((l, i) => l * (1 - lie) - 1.4 * lie + (i % 2 ? 0 : -1.15 * sit) + (i % 2 ? -0.95 * up : 0.75 * up)); j.legs.forEach((l, i) => { l.rotation.x = l0(legs[i], i); }); y -= 0.62 * lie + 0.1 * sit; rear -= 0.36 * sit + 0.85 * up; y += 0.5 * up; pitch += 0.3 * sit + 0.7 * up;
  j.h.rotation.set(pitch, turn, -tilt); const sp = ['happy', 'laugh', 'love', 'proud'].includes(m) ? 13 : ['scared', 'worry'].includes(m) ? 22 : 3; j.tail.rotation.z = (sp > 20 ? 0.1 : 0.3) * Math.sin(t * sp + n); for (const [e, q] of j.ears ?? []) e.rotation.z = q * ((['sad', 'scared', 'worry', 'cry'].includes(m) ? -0.55 : ['shock', 'awe', 'happy'].includes(m) ? 0.35 : 0) + 0.06 * Math.sin(t * 2.3 + n) + 0.5 * Math.exp(-(((t + n) % 3.7) * 9)) * Math.sin(t * 40));
  o.inner.rotation.set(rear, 0, sway); o.inner.scale.set(o.base * (1 + (s.puff - 1) * 0.8), o.base, o.base); o.position.y += y * o.base * s.scale;
}
const l0 = (a) => a;
const thing = (id) => actors[id] ?? props[id];
/** Where the bottom of the people may come down to, as a share of the picture height from the top: the caption starts just below it. */
const FLOOR = 0.66;
/** Where the camera stands: far enough to fit everything it is about, whatever its size, with room for the caption below. */
function aim(c, shot, st, t) {
  const k = cl((t - shot.t0) / (shot.t1 - shot.t0)), box3 = new T.Box3();
  const ids = (Array.isArray(c.on) ? c.on : [c.on]).filter((i) => typeof i === 'string' && st[i]);
  // a still camera frames where they start and where they end up, so nobody walks out of the picture
  const spots = (id) => { if (c.live && st[id].inHand) return [{ ...st[id], y: st[id].y + thing(id).mid.y - thing(id).H / 2 }]; if (c.live) return [st[id]]; if (c.follow) return [st[id]]; const from = st['@' + id], to = st['$' + id]; return (Math.abs(from.x) > 3.3 && Math.abs(to.x) < 3.3 && to.y < 3 ? [to] : [from, to]).map((s) => (s.y < -0.6 || s.y > 3 ? { ...s, y: 0 } : s)); }; // sinking into a hole or dropping in from above: the picture stays on the ground
  for (const id of ids) for (const s of spots(id)) { const o = thing(id), h = o.H * s.scale * (['sit', 'lounge', 'crouch', 'kneel'].includes(s.pose) ? 0.93 : s.pose === 'lie' ? 0.35 : 1), r = Math.max(o.R * s.scale, 0.5 * s.puff * s.scale); const top = s.y + h + (s.puff > 1.2 ? (s.puff - 1) * 0.6 : 0); box3.expandByPoint(V(s.x - r, s.y + (props[id] || (c.live && o.animal) ? 0 : c.size === 'close' ? h * 0.52 : c.size === 'extreme' ? h * 0.66 : 0), s.z)); box3.expandByPoint(V(s.x + r, top, s.z)); }
  if (c.live) for (const id of ids) if (props[id]) { props[id].updateMatrixWorld(true); box3.union(new T.Box3().setFromObject(props[id])); }
  if (box3.isEmpty()) { const p = Array.isArray(c.on) && typeof c.on[0] === 'number' ? c.on : [0, 1.6, 0]; box3.expandByPoint(V(p[0] - 1.6, p[1] - 1.4, p[2])); box3.expandByPoint(V(p[0] + 1.6, p[1] + 1.4, p[2])); }
  const size = box3.getSize(V(0, 0, 0)), mid = box3.getCenter(V(0, 0, 0)), fov = c.size === 'wide' ? 52 : 46, tan = Math.tan((fov * Math.PI) / 360), pad = { wide: 1.42, medium: 1.3, close: 1.22, extreme: 1.05 }[c.size] ?? 1.3;
  let d = Math.max((size.y * pad) / (2 * tan * 0.62), (size.x * (c.size === 'wide' ? 1.04 : 1.1)) / (2 * tan * (W / H))) + size.z / 2 + 0.6; if (c.size === 'wide') d = Math.max(d, 6.8);
  const m = { push: mix(1.12, 0.94, eo(k)), pull: mix(0.92, 1.16, eo(k)), snap: k < 0.12 ? 1.25 : 0.86, zoom: mix(1.15, 0.6, ss(k)) }[c.move] ?? mix(1.03, 0.99, k); d *= m;
  const a = { front: [0.1, 0.12], left: [-0.62, 0.12], right: [0.62, 0.12], low: [0.12, -0.12], high: [0.1, 0.62], top: [0.02, 1.25], behind: [Math.PI - 0.3, 0.22] }[c.from] ?? [0.1, 0.12]; let [ya, pi] = a; if (c.move === 'slide') ya += mix(-0.22, 0.22, k);
  // the bottom of what it is about sits just above the caption (FLOOR of the picture height from the top), so the people fill the frame instead of the floor
  const y = Math.max(mid.y - (2 * tan * d) * 0.055, box3.min.y + (FLOOR - 0.5) * 2 * tan * d), pos = V(mid.x + Math.sin(ya) * Math.cos(pi) * d, Math.max(0.55, y + Math.sin(pi) * d), mid.z + Math.cos(ya) * Math.cos(pi) * d);
  const g = sets[shot.set]; if (g.indoor) { pos.x = cl(pos.x, -7.4, 7.4); pos.y = Math.min(pos.y, 8.9); }
  return { pos, look: V(mid.x, y, mid.z), fov };
}
/** The shot's camera, and its zooms: on a word it punches in on the one thing that makes the joke, and stays there until the next one. */
function shoot(shot, st, t) {
  const c = shot.cam; let v = aim(c, shot, st, t);
  for (const z of shot.zoom ?? []) { if (t < z.t) break; const w = aim({ size: z.size, on: z.on, from: z.from ?? c.from, live: true }, shot, st, t), k = eo((t - z.t) / 0.2); v = { pos: v.pos.clone().lerp(w.pos, k), look: v.look.clone().lerp(w.look, k), fov: mix(v.fov, w.fov, k) }; }
  const { pos, look, fov } = v; cam.fov = fov; cam.up.set(0, 1, 0); if (c.move === 'shake') { pos.x += 0.09 * Math.sin(t * 47); pos.y += 0.07 * Math.sin(t * 39); }
  const boom = shot.fx.filter((f) => f.kind === 'boom' && t >= f.t).pop(); if (boom) { const q = 0.3 * Math.exp(-(t - boom.t) * 2.6); pos.x += q * Math.sin(t * 83); pos.y += q * Math.sin(t * 71); }
  cam.position.copy(pos); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
function effects(shot, t) {
  puffs.forEach((p) => { p.visible = false; }); bits.forEach((b) => { b.visible = false; });
  for (const f of shot.fx) { const u = t - f.t; if (u < 0) continue; const [x, y, z] = f.at;
    if (['gas', 'smoke', 'dust'].includes(f.kind)) { const col = { gas: ['#86c93c', '#a6df58'], smoke: ['#6a6a72', '#9a9aa2'], dust: ['#c9b48c', '#e0cfa8'] }[f.kind], big = f.size ?? 1; puffs.forEach((p, i) => { const d = p.d, w = u * 1.1 - d.w * 0.4; if (w <= 0) return; const r = eo(w / 1.6) * 4.6 * d.v * big, o = 0.95 * (1 - ss((w - 0.8) / 1.3)); if (o <= 0.01) return; p.visible = true; p.material.color.set(col[i % 2]); p.position.set(x + Math.cos(d.a) * r, Math.max(0.6, y + d.e * r), z + Math.sin(d.a) * r * 0.7); p.scale.setScalar(d.s * (0.4 + w) * big); p.material.opacity = o; }); }
    if (f.kind === 'confetti' || f.kind === 'papers') bits.forEach((b, i) => { const d = b.d; if (u > 3.2) return; b.visible = true; if (f.kind === 'papers') b.material.color.set('#fbf8ef'); b.position.set(x + d.x + d.vx * u, Math.max(0.05, y + d.vy * u - 3.4 * u * u), z + d.z + d.vz * u * 0.6); b.rotation.set(d.r + u * 7, u * 5, u * 3); });
  }
}
const HANDS = ['right', 'left', 'both'];
/** The separate pieces a built thing consists of (how high the lowest point of each is above the thing's own): more than one means it hangs apart. */
function pieces(g) {
  g.updateMatrixWorld(true); const b = g.children.map((c) => new T.Box3().setFromObject(c).expandByScalar(0.09)), own = b.map((_, i) => i), root = (i) => (own[i] === i ? i : root(own[i]));
  for (let i = 0; i < b.length; i++) for (let k = 0; k < i; k++) if (b[i].intersectsBox(b[k])) own[root(i)] = root(k);
  const low = {}; b.forEach((x, i) => { const q = root(i); low[q] = Math.min(low[q] ?? 1e9, x.min.y); }); const min = Math.min(...Object.values(low)); return Object.values(low).map((y) => y - min);
}
/** Which hand a thing is in right now, or null. */
const grip = (shot, id, t) => { const a = shot.acts.filter((q) => q.on === id && ['grab', 'toss'].includes(q.do) && t >= q.t).pop(); return a?.do === 'grab' && a.to !== 'both' && actors[a.who]?.j?.aL?.lo && t - a.t > 0.18 ? a : null; };
/** Puts what is held in one hand into that hand, wherever the arm is. */
function inHand(shot, st, t) {
  for (const pl of shot.props) { const a = st[pl.id]?.vis && grip(shot, pl.id, t); if (!a) continue; const o = props[pl.id], who = actors[a.who], l = who.j[a.to === 'left' ? 'aL' : 'aR'].lo, k = ss((t - a.t - 0.18) / 0.16); who.updateMatrixWorld(true);
    const h = l.localToWorld(V(0, -0.6, 0.14 + Math.min(0.35, o.size * 0.4))), m = o.mid.clone().multiply(o.scale).applyEuler(o.rotation), f = who.rotation.y; h.x += Math.sin(f) * 0.2; h.z += Math.cos(f) * 0.2; o.position.lerp(h.sub(m), k); st[pl.id] = { ...st[pl.id], x: o.position.x, y: o.position.y, z: o.position.z, inHand: true }; }
}
/** Things that hang in the air with nothing under or behind them. */
function floating(shot) {
  const bad = new Set(), set = sets[shot.set], tied = new Set((shot.links ?? []).flatMap((l) => [l.from, l.to]));
  for (const pl of shot.props) { const o = props[pl.id]; if (o.floats) continue; const p = o.pieces, carried = shot.acts.some((a) => a.on === pl.id && a.do === 'grab'); if (p.length > 1 && (carried || p.some((y) => y > 0.12))) bad.add(`"${pl.id}" is built from pieces that don't touch each other, so parts of it float`); }
  for (const t of [shot.t0 + 0.03, (shot.t0 + shot.t1) / 2, shot.t1 - 0.06]) {
    const { st } = render3d(t); let solid = null;
    for (const pl of shot.props) { const o = props[pl.id], s = st[pl.id]; if (!s?.vis || o.floats || tied.has(pl.id) || s.inHand) continue; if (shot.acts.some((a) => (a.who === pl.id && ['fly', 'launch', 'drop', 'jump', 'bounce', 'boing', 'fall', 'tip', 'spin'].includes(a.do)) || (a.on === pl.id && ['grab', 'toss'].includes(a.do) && t >= a.t))) continue;
      o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o).expandByScalar(0.12); if (b.min.y <= 0.05) continue;
      if (!solid) { solid = []; set.updateMatrixWorld(true); set.traverse((m) => { if (m.isMesh) solid.push(new T.Box3().setFromObject(m)); }); }
      const rest = shot.props.filter((q) => q.id !== pl.id && st[q.id]?.vis && !st[q.id].inHand).map((q) => new T.Box3().setFromObject(props[q.id])); if (![...rest, ...solid].some((q) => q.intersectsBox(b))) bad.add(`"${pl.id}" hangs in the air${t < shot.t0 + 0.1 && shot.acts.some((a) => a.on === pl.id) ? ' until it is picked up' : ''}`); }
  }
  return [...bad];
}
/** A thing somebody picked up, carries, or has thrown: it follows their hands, then flies to where it was thrown. */
function held(shot, pl, t) {
  const a = shot.acts.filter((q) => q.on === pl.id && ['grab', 'toss'].includes(q.do) && t >= q.t).pop(); if (!a) return null; const who = shot.cast.find((c) => c.id === a.who); if (!who) return null;
  const mine = shot.acts.filter((q) => q.who === a.who), own = state(pl, shot.acts.filter((q) => q.who === pl.id), t), o = thing(pl.id), hand = (tt) => { const h = state(who, mine, tt), r = h.turn * D, big = Math.min(1.1, o.R * own.scale), d = (0.72 + big) * h.scale; return { x: h.x + Math.sin(r) * d, y: h.y + Math.max(0.25, 1.5 - (o.H * own.scale) / 2) * h.scale, z: h.z + Math.cos(r) * d, turn: h.turn }; };
  if (a.do === 'grab') { const k = ss((t - a.t - 0.18) / 0.25), h = hand(t); return { ...own, x: mix(own.x, h.x, k), y: mix(own.y, h.y, k), z: mix(own.z, h.z, k), turn: mix(own.turn, h.turn, k) }; }
  const g = hand(a.t + 0.12), u = t - a.t - 0.12, k = cl(u / a.dur), to = a.to; if (u < 0) return { ...own, ...hand(t) }; const v = u - a.dur; return { ...own, x: mix(g.x, to[0], k), z: mix(g.z, to[1], k), y: mix(g.y, 0, k * k) + 3.2 * k * (1 - k) + (v > 0 ? 0.3 * Math.exp(-v * 6) * Math.abs(Math.sin(v * 13)) : 0), spin: 360 * k, turn: g.turn };
}
/** Ropes: from the hands of whoever pulls to what they pull, and between any two things the plan ties together. */
const ropes = [], handOf = (o) => { const p = V(0, 0, 0); for (const l of [o.j.aL.lo, o.j.aR.lo]) p.add(l.localToWorld(V(0, -0.5, 0.12))); return p.multiplyScalar(0.5); };
function tie(shot, st) {
  for (const r of ropes) r.visible = false; const want = []; for (const c of shot.cast) { const s = st[c.id]; if (!s?.vis || s.pose !== 'pull') continue; const on = shot.acts.filter((a) => a.who === c.id && a.do === 'pose' && a.t <= s.at).pop()?.on ?? c.on; if (on && st[on] && on !== c.id) want.push([c.id, on, true]); } for (const l of shot.links ?? []) if (st[l.from]?.vis && st[l.to]?.vis) want.push([l.from, l.to, false]);
  want.forEach(([a, b, pull], i) => {
    const A = thing(a), B = thing(b), end = (o, s, hand) => { o.updateMatrixWorld(true); if (hand && o.j?.aL?.lo) return handOf(o); if (o.animal) return V(s.x + Math.sin(s.turn * D) * 0.95 * o.base * s.scale, s.y + 2 * o.base * s.scale, s.z + Math.cos(s.turn * D) * 0.95 * o.base * s.scale); return V(s.x, s.y + o.H * s.scale * 0.5, s.z); };
    const p = end(A, st[a], pull || !A.animal), q = end(B, st[b], false), d = p.distanceTo(q); if (pull && d < 0.9) return; const m = p.clone().lerp(q, 0.5); m.y -= pull ? 0.03 * d : Math.min(0.9, 0.16 * d); const g = new T.TubeGeometry(new T.QuadraticBezierCurve3(p, m, q), 14, 0.075, 7);
    if (!ropes[i]) { ropes[i] = sh(new T.Mesh(g, M('#c99a5b'))); S.add(ropes[i]); } else { ropes[i].geometry.dispose(); ropes[i].geometry = g; } ropes[i].visible = true;
  });
}
function render3d(t) {
  if (S) for (const k in actors) { const a = actors[k]; if (a.mark) a.mark.visible = false; for (const m of [...(a.puffs ?? []), ...(a.ring ?? [])]) m.visible = false; }
  const i = Math.max(0, P.shots.findLastIndex((s) => t >= s.t0)), shot = P.shots[i], st = {};
  for (const k in sets) sets[k].visible = k === shot.set; for (const k in actors) actors[k].visible = false; for (const k in props) props[k].visible = false; witness.visible = false;
  let n = 0; for (const pl of [...shot.cast, ...shot.props]) { const o = thing(pl.id); if (!o) continue; const mine = shot.acts.filter((a) => a.who === pl.id); st[pl.id] = held(shot, pl, t) ?? state(pl, mine, t); st['@' + pl.id] = state(pl, [], t); st['$' + pl.id] = held(shot, pl, shot.t1 - 0.01) ?? state(pl, mine, shot.t1 - 0.01); dress(o, st[pl.id], t, n++ * 1.7, o.j ? state(pl, mine, Math.max(shot.t0, t - 0.08)) : null); }
  const g = sets[shot.set], m = MOODS[shot.mood] ?? MOODS.day, dark = !!g.dark && shot.mood !== 'day';
  S.background = g.indoor ? new T.Color(g.wallC).multiplyScalar(0.8) : g.bg ? new T.Color(g.bg) : skyOf(shot.mood); stars.visible = ['night', 'eerie'].includes(shot.mood) && !g.indoor && !g.bg; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2] * (dark ? 0.9 : 1); sun.color.set(m.sun[0]); sun.intensity = m.sun[1];
  const f = shot.cam.on, fid = (Array.isArray(f) ? f : [f]).find((q) => st[q]), fp = fid ? st[fid] : { x: 0, z: 0 }; sun.target.position.set(fp.x, 0, fp.z); sun.position.set(fp.x + m.dir[0], m.dir[1], fp.z + m.dir[2]); lamp.intensity = m.lamp ?? (g.dark ? 14 : 5); lamp.position.set(fp.x + 1.4, 4.6 + (fp.y ?? 0), fp.z + 4.2);
  // the witness: in the window of a room, or standing far back outdoors; it leaves when the plan says so
  const cw = shot.witness; const gone = cw.leaves !== null && t > cw.leaves; const lk = cw.leaves === null ? 0 : cl((t - cw.leaves) / 0.9);
  if (g.cowPane) setPane(g, cw.show && lk < 1, gone ? -600 * ss(lk) : 0); else if (cw.show && g.cow && lk < 1) { const [x, z, r] = g.cow; dress(witness, { ...ZERO, x: x - (gone ? 14 * lk : 0), z, turn: gone ? -90 : (r * 180) / Math.PI, gait: gone ? ['walk', 14 * lk, 1] : null }, t, 3); }
  for (const c of shot.cast) if (st[c.id]) st[c.id].at = t; inHand(shot, st, t); tie(shot, st); effects(shot, t); shoot(shot, st, t);
  if (paper) { paper.visible = !!shot.paper; if (shot.paper) { const u = t - shot.t0, z = eo(u / 0.45), D = 6.2, hh = D * Math.tan((cam.fov * Math.PI) / 360); paper.position.set(0, hh * 0.13, -D); paper.scale.setScalar(((hh * 2 * (W / H) * 0.86) / 3.62) * mix(0.1, 1, z)); paper.rotation.set(mix(0.8, 0.03 * Math.sin(t * 1.8), z), mix(-6.28, -0.05 + 0.08 * Math.sin(t * 1.4), z), 0); } }
  R.render(S, cam); return { shot, st };
}
/** The words of a line in short groups (up to 3, a group ends at a comma or full stop), so a viewer reads a phrase, not one flashing word. */
const CHUNK = 3;
function chunks(l) {
  if (l.chunks) return l.chunks; const out = []; let cur = [];
  l.words.forEach((q, i) => { cur.push(i); const stop = /[.,!?;:]$/.test(l.raw?.[i] ?? ''); if (cur.length >= CHUNK || stop || i === l.words.length - 1) { out.push(cur); cur = []; } });
  return (l.chunks = out);
}
function caption(t) {
  for (const l of P.lines) {
    if (t < l.t0 || t > l.t1) continue; const n = l.words.findLastIndex((q) => t >= q.t); if (n < 0) continue;
    const group = chunks(l).find((c) => c.includes(n)), y = P.shots.some((s) => s.paper && t >= s.t0 && t < s.t1) ? 1535 : 1440; // under the newspaper, not on it
    g2.save(); g2.textBaseline = 'middle'; g2.lineJoin = 'round';
    const size = (q) => (q.big ? 112 : 88), widths = group.map((i) => { const q = l.words[i]; g2.font = size(q) + 'px Cap'; return g2.measureText(q.w).width; }), gap = 46, total = widths.reduce((a, b) => a + b, 0) + gap * (group.length - 1), fit = Math.min(1, 980 / total);
    let x = W / 2 - (total * fit) / 2;
    group.forEach((i, k) => {
      const q = l.words[i], said = t >= q.t, a = cl((t - q.t) / 0.1), z = !said ? 1 : a < 0.6 ? mix(0.85, 1.05, a / 0.6) : mix(1.05, 1, (a - 0.6) / 0.4), w = widths[k] * fit;
      g2.save(); g2.translate(x + w / 2, y); g2.scale(z * fit, z * fit); g2.font = size(q) + 'px Cap'; g2.textAlign = 'center'; g2.globalAlpha = said ? 1 : 0.55;
      g2.lineWidth = q.big ? 24 : 20; g2.strokeStyle = '#12101c'; g2.strokeText(q.w, 0, 5); g2.fillStyle = q.big ? '#ffe14a' : '#fff'; g2.fillText(q.w, 0, 0); g2.restore(); x += w + gap * fit;
    });
    g2.restore();
  }
}
window.frame = (t, q = 0.93) => {
  const { shot } = render3d(t); g2.drawImage(R.domElement, 0, 0);
  const v = g2.createRadialGradient(W / 2, H / 2, 760, W / 2, H / 2, 1300); v.addColorStop(0, 'rgba(20,10,30,0)'); v.addColorStop(1, 'rgba(20,10,30,.42)'); g2.fillStyle = v; g2.fillRect(0, 0, W, H);
  if (shot.card) { g2.fillStyle = '#0d0e14'; g2.fillRect(0, 0, W, H); fitText(g2, shot.card, W / 2, H * 0.44, 860, 620, '#f7f4ec', 150); }
  caption(t); return o2.toDataURL('image/jpeg', q);
};
/** How plainly a phone viewer sees the one thing a joke depends on: the longest time in its shots that it is big, in the picture, above the caption and not covered. */
function plain(clue) {
  let best = 0; for (const i of clue.shots) { const s = P.shots[i]; let run = 0, last = null;
    for (let t = s.t0 + 0.04; t < s.t1; t += 0.12) { const { st } = render3d(t), o = thing(clue.id), q = st[clue.id]; let ok = false;
      if (o && q?.vis) { o.updateMatrixWorld(true); const b = new T.Box3(), m = []; o.traverse((x) => { if (x.isMesh && x.visible) { m.push(x); b.union(new T.Box3().setFromObject(x)); } }); let x0 = 1, x1 = -1, y0 = 1, y1 = -1; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const p = V(x, y, z).project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
        x0 = Math.max(-1, x0); x1 = Math.min(1, x1); y0 = Math.max(-0.4, y0); y1 = Math.min(1, y1); if ((x1 - x0) / 2 >= 0.24 && (y1 - y0) / 2 >= 0.08 || (y1 - y0) / 2 >= 0.24) { let hit = 0, all = 0; const ray = new T.Raycaster(), mine = new Set(m), solid = []; for (const k in actors) if (actors[k].visible) solid.push(actors[k]); for (const k in props) if (props[k].visible) solid.push(props[k]);
          for (const u of [0.3, 0.5, 0.7]) for (const w of [0.3, 0.5, 0.7]) { ray.setFromCamera(new T.Vector2(mix(x0, x1, u), mix(y0, y1, w)), cam); const h = ray.intersectObjects(solid, true).find((e) => e.object.visible); if (!h) continue; all++; if (mine.has(h.object)) hit++; } ok = all > 0 && hit / all >= 0.6; } }
      if (ok) { run += last === null ? 0 : t - last; last = t; best = Math.max(best, run); } else { run = 0; last = null; } } } return best;
}
window.obvious = () => (P.clues ?? []).map((c) => ({ ...c, secs: plain(c) }));
/** Facts measured in the middle of each shot: is what it is about in the picture, and does anyone stand inside someone else? */
window.measure = () => P.shots.map((s) => {
  const t = (s.t0 + s.t1) / 2, { shot, st } = render3d(t); if (shot.card || shot.paper) return { framed: 1, clear: 1, hits: [], lost: [], named: 0, air: [] };
  const near = (shot.zoom ?? []).filter((z) => z.t <= t).pop()?.on ?? shot.cam.on, ids = (Array.isArray(near) ? near : [near]).filter((i) => st[i]?.vis && st[i].y < 9); const seen = ids.filter((id) => { const q = st[id], o = thing(id), p = V(q.x, q.y + o.H * q.scale * 0.7, q.z).project(cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1; });
  const who = shot.cast.map((c) => c.id).filter((i) => st[i]?.vis), hits = []; for (let a = 0; a < who.length; a++) for (let b = a + 1; b < who.length; b++) { const p = st[who[a]], q = st[who[b]], min = (actors[who[a]].R * p.scale + actors[who[b]].R * q.scale) * 0.72; if (Math.hypot(p.x - q.x, p.z - q.z) < min && Math.abs(p.y - q.y) < 2) hits.push(`${who[a]} and ${who[b]}`); }
  // what the narrator names: in the picture on its word, or a moment later in the shot
  const lost = (s.shows ?? []).filter((w) => ![w.t, (w.t + s.t1) / 2, s.t1 - 0.06].some((u) => { const { st: q } = render3d(u), a = q[w.id], o = a && thing(w.id); if (!a?.vis) return false; const top = a.y + o.H * a.scale * cl(a.sq ?? 1, 0.1, 1.5); if (top < 0.02) return false; const y = Math.abs(a.roll) > 150 ? a.y - o.H * a.scale * 0.8 : Math.max(0.05, a.y + o.H * a.scale * 0.55), p = V(a.x, y, a.z).project(cam); return Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98 && p.z < 1; })).map((w) => `"${w.word}" (${w.id})`);
  return { framed: ids.length ? seen.length / ids.length : 1, clear: hits.length ? 0 : 1, hits, lost, named: (s.shows ?? []).length, air: floating(shot) };
});
window.vocab = { sets: Object.keys(SETS), props: Object.keys(PROPS), faces: Object.keys(FACES), poses: Object.keys(POSES), gestures: GESTURE_NAMES, gaits: GAIT_NAMES, toons: TOONS, marks: Object.keys(MARKS), hats: Object.keys(HATS), items: Object.keys(ITEMS), moods: Object.keys(MOODS) };
