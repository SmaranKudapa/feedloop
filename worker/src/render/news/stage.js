// The Moo News stage: a little 3D town drawn in headless Chrome (three.js, bundled by esbuild in render.ts).
// It runs a resolved plan (every time is a number, see timeline.ts) and draws any moment of it: window.frame(t).
// Everything is computed from t alone, so frames can be drawn in any order and always come out the same.
import * as T from 'three';
import { RoundedBoxGeometry as RB } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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

// ------------------------------------------------------------------ faces
const faceMats = {};
const INK = '#17131c';
function eyes(x, r, dx, dy, pr, brow) { for (const s of [-1, 1]) { const ex = 128 + s * 50, ey = 108; x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 7; x.beginPath(); x.ellipse(ex, ey, r * 0.86, r * 1.1, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(ex + dx, ey + dy, pr, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex + dx + 5, ey + dy - 6, 4.5, 0, 7); x.fill(); x.strokeStyle = '#3a2418'; x.lineWidth = 12; x.beginPath(); x.moveTo(ex - s * 24, 52 - brow); x.lineTo(ex + s * 24, 52 + brow); x.stroke(); } }
const shut = (x, up) => { x.strokeStyle = INK; x.lineWidth = 10; for (const s of [-1, 1]) { x.beginPath(); up ? x.arc(128 + s * 50, 120, 23, 3.3, 6.1) : x.arc(128 + s * 50, 100, 22, 0.3, 2.84); x.stroke(); } };
const mouth = {
  smile: (x) => { x.fillStyle = '#5b1424'; x.beginPath(); x.arc(128, 168, 38, 0.1, 3.04); x.closePath(); x.fill(); x.stroke(); },
  wavy: (x) => { x.beginPath(); x.moveTo(92, 200); x.quadraticCurveTo(110, 180, 128, 198); x.quadraticCurveTo(146, 214, 166, 194); x.stroke(); },
  open: (x) => { x.fillStyle = '#5b1424'; x.beginPath(); x.ellipse(128, 194, 33, 27, 0, 0, 7); x.fill(); x.stroke(); },
  o: (x) => { x.fillStyle = '#5b1424'; x.beginPath(); x.ellipse(128, 198, 13, 16, 0, 0, 7); x.fill(); x.stroke(); },
  flat: (x) => { x.beginPath(); x.moveTo(98, 194); x.lineTo(158, 194); x.stroke(); },
  smirk: (x) => { x.beginPath(); x.moveTo(94, 192); x.quadraticCurveTo(140, 214, 170, 176); x.stroke(); },
  soft: (x) => { x.beginPath(); x.arc(128, 172, 24, 0.3, 2.84); x.stroke(); },
  frown: (x) => { x.beginPath(); x.arc(128, 220, 28, 3.5, 5.92); x.stroke(); },
};
const FACE = {
  happy: (x) => { eyes(x, 30, 0, 0, 15, 0); x.lineWidth = 9; mouth.smile(x); }, deadpan: (x) => { eyes(x, 29, 0, 0, 13, 0); x.lineWidth = 9; mouth.flat(x); },
  worry: (x) => { eyes(x, 31, 0, 0, 14, 12); x.lineWidth = 9; mouth.wavy(x); }, scared: (x) => { eyes(x, 38, 0, 0, 13, 14); x.lineWidth = 9; mouth.open(x); },
  awe: (x) => { eyes(x, 42, 0, 0, 14, 10); x.lineWidth = 9; mouth.o(x); }, smirk: (x) => { eyes(x, 29, 9, 2, 15, -7); x.lineWidth = 9; mouth.smirk(x); },
  angry: (x) => { eyes(x, 29, 0, 3, 14, -14); x.lineWidth = 9; mouth.frown(x); }, sad: (x) => { eyes(x, 30, 0, 6, 15, 14); x.lineWidth = 9; mouth.frown(x); },
  calm: (x) => { shut(x, false); x.lineWidth = 9; mouth.soft(x); }, relief: (x) => { shut(x, true); x.lineWidth = 9; mouth.smile(x); },
  side_l: (x) => { eyes(x, 30, -14, 2, 14, 0); x.lineWidth = 9; mouth.flat(x); }, side_r: (x) => { eyes(x, 30, 14, 2, 14, 0); x.lineWidth = 9; mouth.flat(x); }, look_up: (x) => { eyes(x, 30, 0, -16, 14, 4); x.lineWidth = 9; mouth.o(x); },
  strain: (x) => { x.fillStyle = 'rgba(235,60,50,.6)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 82, 170, 34, 28, 0, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 11; x.beginPath(); x.moveTo(128 + s * 78, 84); x.lineTo(128 + s * 30, 106); x.lineTo(128 + s * 78, 128); x.stroke(); } x.lineWidth = 9; mouth.wavy(x); },
  asleep: (x) => { shut(x, false); x.lineWidth = 9; mouth.o(x); },
};
function faceMat(k) { if (!FACE[k]) k = 'deadpan'; if (faceMats[k]) return faceMats[k]; const c = cv(256, 256), x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; FACE[k](x); return (faceMats[k] = new T.MeshPhongMaterial({ map: tex(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2, shininess: 10 })); }

// ------------------------------------------------------------------ people
const ITEMS = {
  mic: () => G(cyl(0.06, 0.4, '#23232b', 0, 0, 0), ball(0.12, '#6a6f7d', 0, 0.26, 0)), clipboard: () => G(box(0.55, 0.7, 0.05, '#8a5632', 0, 0.2, 0), box(0.46, 0.58, 0.06, '#fbf8ef', 0, 0.18, 0.01, 0.02)),
  phone: () => G(box(0.26, 0.48, 0.05, '#1c1e27', 0, 0.12, 0), box(0.21, 0.4, 0.06, '#8fd0ff', 0, 0.12, 0.01, 0.02, 0.6)), flashlight: () => G(cyl(0.08, 0.4, '#2b2d36', 0, 0, 0), cyl(0.12, 0.12, '#ffe9a0', 0, 0.24, 0, 1)),
  coffee: () => G(cyl(0.12, 0.34, '#f3efe6', 0, 0.1, 0, 0, 0.15), cyl(0.15, 0.06, '#6b4028', 0, 0.3, 0)), medal: () => G(cyl(0.2, 0.05, '#f0b429', 0, -0.1, 0.02).rotateX(Math.PI / 2), box(0.12, 0.5, 0.03, '#c5282f', 0, 0.25, 0, 0.01)),
  meter: () => G(box(0.34, 0.6, 0.14, '#23262f', 0, 0.16, 0), box(0.26, 0.2, 0.15, '#7bf0a0', 0, 0.28, 0.01, 0.02, 0.8), ball(0.1, '#111', 0, 0.54, 0)), rope: () => { const g = G(); for (let i = 0; i < 3; i++) { const m = sh(new T.Mesh(new T.TorusGeometry(0.24 + i * 0.02, 0.05, 8, 24), M('#c99a5b'))); m.position.z = i * 0.07; g.add(m); } return g; },
  box: () => box(0.8, 0.6, 0.6, '#c59a66', 0, 0, 0.1), screw: () => G(cyl(0.09, 0.06, '#c9ccd6', 0, 0.2, 0), cyl(0.04, 0.34, '#aeb2c0', 0, 0, 0)), donut: () => { const m = sh(new T.Mesh(new T.TorusGeometry(0.17, 0.08, 10, 22), M('#f08bb4'))); return G(m); },
  trophy: () => G(cyl(0.16, 0.1, '#6b4028', 0, -0.1, 0), cyl(0.05, 0.2, '#f0b429', 0, 0.05, 0), cyl(0.12, 0.3, '#f0b429', 0, 0.28, 0, 0, 0.22)), paper: () => box(0.4, 0.55, 0.02, '#fbf8ef', 0, 0.12, 0, 0.01),
};
const HATS = {
  helmet: () => G(box(1.12, 0.36, 1.08, '#f0b429', 0, 1, 0, 0.16), box(1.3, 0.1, 1.44, '#f0b429', 0, 0.84, 0.02, 0.05), box(0.3, 0.3, 0.06, '#c5282f', 0, 1.02, 0.56, 0.03)),
  police: () => G(box(1.06, 0.24, 1.02, '#1f2a4a', 0, 0.98, 0, 0.1), box(1.16, 0.14, 1.12, '#26335a', 0, 1.14, 0, 0.06), box(0.9, 0.08, 0.4, '#11131a', 0, 0.86, 0.6, 0.04), box(0.2, 0.2, 0.05, '#f0b429', 0, 1.06, 0.56, 0.03)),
  hardhat: () => G(box(1.1, 0.4, 1.06, '#ff8a2a', 0, 1, 0, 0.2), box(1.2, 0.08, 1.4, '#ff8a2a', 0, 0.82, 0.08, 0.04)), cap: () => G(box(1.08, 0.34, 1.04, '#c5282f', 0, 0.95, 0, 0.14), box(0.9, 0.08, 0.5, '#c5282f', 0, 0.8, 0.68, 0.04)),
  headband: () => box(1.03, 0.16, 0.98, '#e8493f', 0, 0.78, 0, 0.05), chef: () => G(cyl(0.5, 0.4, '#ffffff', 0, 1.08, 0), ball(0.6, '#ffffff', 0, 1.42, 0)), santa: () => G(box(1.1, 0.22, 1.06, '#ffffff', 0, 0.88, 0, 0.1), cone(0.54, 0.9, '#c5282f', 0, 1.4, 0), ball(0.15, '#ffffff', 0, 1.9, 0)),
  crown: () => { const g = G(cyl(0.5, 0.24, '#f0b429', 0, 1.02, 0)); for (let i = 0; i < 5; i++) g.add(cone(0.12, 0.3, '#f0b429', Math.sin(i * 1.257) * 0.42, 1.26, Math.cos(i * 1.257) * 0.42)); return g; },
};
function person(o) {
  const shirt = o.shirt ?? '#3c78d8', pants = o.pants ?? '#2b3350', skin = o.skin ?? '#e8b48c', hair = o.hair ?? '#3a2418', p = G(), j = {};
  const limb = (x, y, c, c2, len) => { const g = G(box(0.5, len, 0.5, c, 0, -len / 2 + 0.05, 0, 0.09), box(0.52, 0.24, 0.54, c2, 0, -len + 0.1, 0, 0.08)); g.position.set(x, y, 0); return g; };
  j.lL = limb(-0.27, 1.05, pants, '#1b1b22', 1.08); j.lR = limb(0.27, 1.05, pants, '#1b1b22', 1.08); j.aL = limb(-0.81, 2, shirt, skin, 1.08); j.aR = limb(0.81, 2, shirt, skin, 1.08);
  j.torso = box(1.08, 1.12, 0.56, shirt, 0, 1.55, 0, 0.1);
  const h = G(box(0.98, 0.92, 0.92, skin, 0, 0.46, 0, 0.24)); h.position.y = 2.12; j.h = h;
  const fp = new T.Mesh(new T.PlaneGeometry(0.86, 0.86), faceMat('deadpan')); fp.position.set(0, 0.45, 0.466); h.add(fp); j.face = (k) => { fp.material = faceMat(k); };
  const st = o.style ?? 'spiky';
  if (o.hat && HATS[o.hat]) { h.add(HATS[o.hat]()); if (st === 'long') h.add(box(1.08, 0.9, 0.28, hair, 0, 0.4, -0.42, 0.12)); else if (st !== 'bald') h.add(box(1.02, 0.36, 0.24, hair, 0, 0.56, -0.4, 0.1)); } else if (st === 'bun') { h.add(box(1.06, 0.4, 1, hair, 0, 0.84, -0.04, 0.18), ball(0.3, hair, 0, 1.14, -0.2)); } else if (st === 'long') h.add(box(1.1, 0.36, 1.04, hair, 0, 0.86, -0.03, 0.14), box(1.1, 1.1, 0.3, hair, 0, 0.45, -0.42, 0.12)); else if (st === 'flat') h.add(box(1.06, 0.32, 1.02, hair, 0, 0.88, 0, 0.12), box(1.04, 0.4, 0.26, hair, 0, 0.62, -0.4, 0.1)); else if (st === 'spiky') { h.add(box(1.08, 0.34, 1.04, hair, 0, 0.88, -0.03, 0.13), box(1.08, 0.5, 0.3, hair, 0, 0.62, -0.4, 0.12)); [[-0.32, 1.08, 0.2, 0.4], [0.02, 1.16, 0.16, 0], [0.34, 1.08, 0.12, -0.4]].forEach((q) => { const b = box(0.36, 0.36, 0.5, hair, q[0], q[1], q[2], 0.1); b.rotation.z = q[3]; h.add(b); }); }
  if (o.beard) h.add(box(0.9, 0.3, 0.2, hair, 0, 0.06, 0.4, 0.1));
  if (o.glasses) for (const s of [-1, 1]) { const r = new T.Mesh(new T.TorusGeometry(0.17, 0.03, 8, 20), M('#23232b')); r.position.set(s * 0.17, 0.52, 0.5); h.add(r); }
  if (o.wear === 'suit') p.add(box(0.34, 0.7, 0.05, '#f7f4ec', 0, 1.74, 0.27, 0.02), box(0.14, 0.6, 0.06, '#c5282f', 0, 1.7, 0.28, 0.02)); if (o.wear === 'vest') p.add(box(1.12, 0.14, 0.6, '#f5e663', 0, 1.35, 0, 0.03, 0.2), box(1.12, 0.14, 0.6, '#f5e663', 0, 1.75, 0, 0.03, 0.2)); if (o.wear === 'apron') p.add(box(0.8, 1.1, 0.06, '#f7f4ec', 0, 1.35, 0.28, 0.03)); if (o.wear === 'badge') p.add(box(0.2, 0.22, 0.05, '#f0b429', -0.28, 1.8, 0.28, 0.03));
  if (o.text) p.add(at(board(0.74, 0.5, o.text, '#ffffff', '#1d1a18'), 0, 1.6, 0.292));
  if (o.hold && ITEMS[o.hold]) { const it = ITEMS[o.hold](); it.position.set(0, -1.06, 0.26); it.rotation.x = Math.PI / 2.2; j.aR.add(it); j.item = it; }
  j.belly = ball(0.6, shirt); j.belly.visible = false;
  p.add(j.belly, j.lL, j.lR, j.aL, j.aR, j.torso, h); p.j = j; p.H = 3.35; p.R = 1; return p;
}
// ------------------------------------------------------------------ animals
function animal(kind, o) {
  const D = { cow: ['#f4f1ea', '#2a2622', '#eba0a6'], calf: ['#b5713d', '#f4f1ea', '#e8b9a0'], cat: ['#d9d4cc', '#8a8178', '#f0a3a8'], dog: ['#c98a4b', '#7a4d2e', '#2a2622'], pig: ['#f3b3b8', '#e58f98', '#e58f98'], goat: ['#eae4d6', '#8a7a62', '#c9a48a'], horse: ['#8a5632', '#3a2418', '#6b4028'], raccoon: ['#8b8f98', '#2b2d36', '#2b2d36'], bear: ['#5a3c28', '#3a2618', '#c9a48a'] }[kind] ?? ['#c98a4b', '#7a4d2e', '#2a2622'];
  const c = o.color ?? D[0], c2 = o.color2 ?? D[1], snoutC = D[2], big = ['cow', 'horse', 'bear'].includes(kind), small = ['cat', 'raccoon'].includes(kind);
  const hd = G(box(0.95, 0.95, 0.9, c, 0, 0, 0, 0.18)), g = G(), j = { h: hd };
  if (kind === 'cow' || kind === 'calf') hd.add(box(0.5, 0.5, 0.5, c2, -0.26, 0.27, 0.21, 0.12)); if (kind === 'raccoon') hd.add(box(0.98, 0.3, 0.2, c2, 0, 0.14, 0.37, 0.06));
  const ears = { cow: 'side', calf: 'side', goat: 'side', dog: 'flop', cat: 'point', raccoon: 'point', horse: 'point', pig: 'point', bear: 'round' }[kind];
  for (const s of [-1, 1]) {
    if (ears === 'side') hd.add(box(0.4, 0.18, 0.12, c2, s * 0.64, 0.2, -0.1, 0.04)); if (ears === 'flop') hd.add(box(0.16, 0.6, 0.36, c2, s * 0.54, 0.12, 0, 0.06)); if (ears === 'point') { const e = cone(0.2, 0.4, kind === 'pig' ? c2 : c, s * 0.3, 0.62, 0); e.rotation.z = -s * 0.15; hd.add(e); } if (ears === 'round') hd.add(ball(0.2, c2, s * 0.38, 0.5, 0));
    if (kind === 'cow' || kind === 'goat') hd.add(box(0.12, 0.3, 0.12, '#d8c9a0', s * 0.3, 0.58, -0.1, 0.04));
  }
  // eyes: 'open' (default), 'shut', 'wide', 'side' (looks away), set by face()
  const sn = { cow: [0.84, 0.44, 0.34], calf: [0.8, 0.42, 0.32], pig: [0.46, 0.34, 0.24], dog: [0.5, 0.36, 0.36], horse: [0.6, 0.6, 0.5], goat: [0.5, 0.4, 0.34], bear: [0.5, 0.36, 0.3] }[kind];
  if (sn) hd.add(box(...sn, snoutC, 0, -0.26, 0.45 + sn[2] / 4, 0.1)); else hd.add(box(0.16, 0.1, 0.08, snoutC, 0, -0.12, 0.47, 0.03));
  if (sn && kind !== 'dog') for (const s of [-1, 1]) hd.add(box(0.08, 0.12, 0.04, '#a8606a', s * sn[0] * 0.24, -0.24, 0.45 + sn[2] * 0.75, 0.02)); if (kind === 'dog') hd.add(box(0.2, 0.14, 0.08, '#1b1b22', 0, -0.14, 0.45 + sn[2] * 0.76, 0.04));
  if (small) for (const s of [-1, 1]) for (const k of [0, 1]) { const w = box(0.42, 0.025, 0.02, '#3a3530', s * 0.5, -0.12 - k * 0.12, 0.46, 0); w.rotation.z = s * (k ? -0.12 : 0.08); hd.add(w); }
  const mo = box(0.3, 0.26, 0.06, '#5b1424', 0, small ? -0.32 : -0.44, sn ? 0.45 + sn[2] * 0.72 : 0.45, 0.06); mo.visible = false; hd.add(mo);
  const E = []; for (const s of [-1, 1]) { const e = ball(0.18, '#ffffff', s * 0.25, 0.16, 0.45), q = ball(0.085, '#101014', s * 0.24, 0.16, 0.525), l = box(0.34, 0.06, 0.06, '#3a2f28', s * 0.25, 0.14, 0.5, 0.02); e.scale.z = q.scale.z = 0.5; hd.add(e, q, l); E.push([e, q, l, s]); }
  j.face = (k) => { const closed = ['calm', 'relief', 'asleep'].includes(k), wide = ['scared', 'awe'].includes(k), dx = k === 'side_l' ? -0.07 : k === 'side_r' ? 0.07 : 0, dy = k === 'look_up' ? 0.08 : 0; for (const [e, q, l, s] of E) { e.visible = q.visible = !closed; l.visible = closed || k === 'angry'; l.position.y = closed ? 0.14 : 0.34; l.rotation.z = k === 'angry' ? s * 0.35 : 0; e.scale.setScalar(wide ? 1.25 : 1); e.scale.z = 0.5; q.position.x = s * 0.24 + dx; q.position.y = 0.16 + dy; } mo.visible = ['scared', 'open', 'shout', 'happy'].includes(k); mo.scale.y = k === 'shout' ? 1.5 : 1; };
  hd.position.set(0, 2.35, 1.5);
  g.add(box(1.3, 1.2, 2.3, c, 0, 1.55, 0, 0.16), hd); if (kind === 'cow') g.add(box(0.3, 0.6, 0.9, c2, 0.53, 1.8, 0.25, 0.12), box(0.3, 0.7, 0.7, c2, -0.53, 1.45, -0.5, 0.12)); if (kind === 'calf') g.add(box(1.32, 0.5, 0.7, c2, 0, 1.3, 0.3, 0.12));
  j.legs = []; for (const x of [-0.42, 0.42]) for (const z of [-0.8, 0.8]) { const l = G(box(0.36, 1.0, 0.36, c, 0, -0.43, 0, 0.06), box(0.4, 0.22, 0.4, c2, 0, -0.94, 0, 0.05)); l.position.set(x, 1.05, z); g.add(l); j.legs.push(l); }
  const tail = small ? cyl(0.13, 1.3, c, 0, 2.3, -1.25) : box(0.12, 0.8, 0.12, c2, 0, 1.6, -1.2, 0.04); tail.rotation.x = small ? -0.35 : 0.3; g.add(tail); j.tail = tail;
  if (o.tie) g.add(box(0.24, 0.2, 0.1, '#c5282f', 0, 1.84, 1.2, 0.04), box(0.3, 0.62, 0.07, '#d6323a', 0, 1.45, 1.19, 0.05)); if (o.hat && HATS[o.hat]) { const hh = HATS[o.hat](); hh.position.y = -0.46; hd.add(hh); } if (o.text) g.add(at(board(0.9, 0.5, o.text), 0, 1.3, 1.18));
  const s = { calf: 0.68, cat: 0.42, dog: 0.55, pig: 0.6, goat: 0.62, raccoon: 0.44, bear: 1.15, horse: 1.15 }[kind] ?? 1;
  const w = G(g); g.scale.setScalar(s); g.position.z = -0.6 * s; w.j = j; w.animal = true; w.inner = g; w.base = s; w.H = 3.1 * s; w.R = 1.1 * s; return w;
}
// ------------------------------------------------------------------ props (all stand on y = 0, front is +z)
const wheels = (g, xs, zs, r) => { for (const z of zs) for (const s of [-1, 1]) { const w = cyl(r, 0.36, '#1d1d22', s * xs, r, z); w.rotation.z = Math.PI / 2; const q = cyl(r * 0.45, 0.38, '#c9ccd6', s * (xs + 0.01), r, z); q.rotation.z = Math.PI / 2; g.add(w, q); } return g; };
const PROPS = {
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
  sign: (o) => G(cyl(0.07, 2.2, '#8a8f9c', 0, 1.1, 0), box(2.3, 1.3, 0.08, '#2b2d36', 0, 2.6, -0.03, 0.04), at(board(2.2, 1.2, o.text ?? 'SIGN', o.color ?? '#f7f4ec', o.color2 ?? '#1d1a18', 0.15), 0, 2.6, 0.03)), arrow_sign: (o) => { const a = plate(2.8, 1.3, (x, w, h) => { x.fillStyle = o.color ?? '#ffd23f'; x.beginPath(); const L = o.dir === 'left' ? -1 : 1, X = (v) => (L > 0 ? v : w - v); x.moveTo(X(10), h * 0.28); x.lineTo(X(w * 0.62), h * 0.28); x.lineTo(X(w * 0.62), 6); x.lineTo(X(w - 8), h / 2); x.lineTo(X(w * 0.62), h - 6); x.lineTo(X(w * 0.62), h * 0.72); x.lineTo(X(10), h * 0.72); x.closePath(); x.fill(); if (o.text) fitText(x, o.text, X(w * 0.36), h / 2, w * 0.5, h * 0.36, '#1d1a18'); }, 0.8); return G(cyl(0.07, 2, '#8a8f9c', 0, 1, 0), at(a, 0, 2.5, 0.06)); },
  lights_text: (o) => at(plate(5.6, 1.8, (x, w, h) => { x.shadowColor = o.color ?? '#ffd97a'; x.shadowBlur = 26; fitText(x, o.text ?? 'LIGHTS', w / 2, h / 2, w * 0.9, h * 0.85, o.color ?? '#ffe9b0', 260); }, 1.6, 1024), 0, 1.2, 0), screen: (o) => G(box(3.4, 2, 0.14, '#17181f', 0, 2.4, 0, 0.06), at(board(3.2, 1.8, o.text ?? '', o.color ?? '#123a5a', '#ffffff', 0.7), 0, 2.4, 0.08), cyl(0.1, 1.4, '#17181f', 0, 0.7, -0.05)),
  timer: (o) => G(box(2.2, 1.1, 0.2, '#17181f', 0, 3, 0, 0.08), at(board(2, 0.9, o.text ?? '0:00', '#17181f', '#ff5a3b', 1), 0, 3, 0.11), cyl(0.07, 2.5, '#17181f', 0, 1.25, 0)),
  hole: () => { const g = G(cyl(1.9, 0.03, '#17120e', 0, 0.02, 0, 0, 1.9, 30)); for (let i = 0; i < 14; i++) { const r = sh(new T.Mesh(new T.IcosahedronGeometry(0.26 + (i % 3) * 0.08, 0), M(i % 2 ? '#7a5a3a' : '#6a4c30'))); r.position.set(Math.sin(i * 0.449) * 2, 0.1, Math.cos(i * 0.449) * 2); g.add(r); } return g; },
  bundle: (o) => G(box(1.3, 0.9, 3.2, o.color ?? '#5b6472', 0, 0.45, 0, 0.36), ...[-0.9, 0, 0.9].map((z) => box(1.36, 0.96, 0.12, '#c99a5b', 0, 0.45, z, 0.05))), mattress: () => G(box(2.6, 0.5, 4, '#fbf8ef', 0, 0.3, 0, 0.18), box(2.62, 0.12, 4.02, '#9fc3d8', 0, 0.3, 0, 0.05)), medal_stand: () => G(box(1.4, 1.4, 1.2, '#f0b429', 0, 0.7, 0, 0.05), box(1.4, 0.9, 1.2, '#c9ccd6', -1.4, 0.45, 0, 0.05), box(1.4, 0.6, 1.2, '#c98a4b', 1.4, 0.3, 0, 0.05)),
  bowl: () => cyl(0.35, 0.2, '#3c78a8', 0, 0.1, 0, 0, 0.45), bucket: () => cyl(0.35, 0.7, '#9aa0b0', 0, 0.35, 0, 0, 0.45), house: (o) => { const c = o.color ?? '#d9c3a0', g = G(box(5, 4.4, 4, c, 0, 2.2, 0, 0.08)); for (let i = 0; i < 4; i++) g.add(box(5.7 - i * 1.3, 0.6, 4.6, '#6b4a3a', 0, 4.7 + i * 0.58, 0, 0.08)); g.add(box(1.1, 2.1, 0.2, '#6b4028', 0, 1.05, 2.02, 0.05)); for (const s of [-1, 1]) g.add(box(1.24, 1.24, 0.14, '#f7ecd2', s * 1.55, 2.9, 2, 0.03), box(1, 1, 0.18, '#ffcf6b', s * 1.55, 2.9, 2.01, 0.02, 0.9)); return g; },
  reindeer: () => { const g = G(box(0.4, 0.45, 1, '#ffe9b0', 0, 1, 0, 0.1, 0.9), box(0.3, 0.6, 0.3, '#ffe9b0', 0, 1.4, 0.5, 0.1, 0.9), box(0.32, 0.3, 0.5, '#ffe9b0', 0, 1.8, 0.62, 0.1, 0.9)); for (const x of [-0.14, 0.14]) for (const z of [-0.36, 0.36]) g.add(cyl(0.05, 0.8, '#ffe9b0', x, 0.4, z, 0.9)); return g; },
  trophy: () => { const t = ITEMS.trophy(); t.scale.setScalar(3); t.position.y = 0.45; return G(t); }, rug: (o) => box(4, 0.05, 2.8, o.color ?? '#8c3b3b', 0, 0.03, 0, 0), stairs: () => G(...[0, 1, 2, 3].map((i) => box(2.4, 0.35, 0.6, '#b9b3a8', 0, 0.18 + i * 0.35, -i * 0.6, 0.02))), fence: () => { const g = G(); for (let i = -2; i < 3; i++) g.add(box(0.2, 1.4, 0.2, '#8a6a48', i * 1.2, 0.7, 0, 0.03)); g.add(box(5, 0.16, 0.1, '#8a6a48', 0, 1.1, 0, 0.02), box(5, 0.16, 0.1, '#8a6a48', 0, 0.6, 0, 0.02)); return g; },
};
/** A prop designed in the plan: simple shapes, sizes and places. */
function designed(parts) { const g = G(); for (const p of parts.slice(0, 40)) { const [w, h, d] = p.size, c = p.color, e = p.glow ? 1 : 0; const m = p.shape === 'ball' ? ball(w / 2, c, 0, 0, 0, e) : p.shape === 'cyl' ? cyl(w / 2, h, c, 0, 0, 0, e) : p.shape === 'cone' ? cone(w / 2, h, c) : p.shape === 'text' ? board(w, h, p.text ?? '', c, p.color2 ?? '#1d1a18', e) : box(w, h, d ?? w, c, 0, 0, 0, 0.05, e); if (p.shape === 'ball') m.scale.set(1, h / w, (d ?? w) / w); m.position.set(...p.at); if (p.rot) m.rotation.set(...p.rot.map((r) => (r * Math.PI) / 180)); g.add(m); } return g; }

// ------------------------------------------------------------------ places. Each: open towards the camera (+z), action around (0, 0, 0)
const windowOf = (cowIn, off = 0) => (x, w, h) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, windowOf.sky[0]); g.addColorStop(1, windowOf.sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = windowOf.sky[2]; x.beginPath(); x.ellipse(w * 0.4, h * 1.02, w * 0.9, h * 0.3, 0, 0, 7); x.fill(); if (!cowIn) return; x.translate(off, 0); const B = (c, a, b, d, e, r) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, d, e, r); x.fill(); }; B('#f4f1ea', 120, h - 300, 272, 300, 60); B('#2a2622', 120, h - 300, 110, 130, 50); for (const s of [-1, 1]) { B('#2a2622', 256 + s * 170 - 46, h - 268, 92, 44, 20); B('#d8c9a0', 256 + s * 78 - 15, h - 352, 30, 62, 12); } for (const s of [-1, 1]) { x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 5; x.beginPath(); x.arc(256 + s * 62, h - 198, 36, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); x.arc(256 + s * 60, h - 196, 16, 0, 7); x.fill(); } B('#eba0a6', 150, h - 120, 212, 120, 40); x.fillStyle = '#a8606a'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(256 + s * 48, h - 70, 13, 18, 0, 0, 7); x.fill(); } };
windowOf.sky = ['#4f9fd8', '#c4e6f2', '#5f9a4a'];
/** The window the witness cow looks through. */
function cowWindow(g, x, y, z) { const v = plate(1.9, 2.5, windowOf(true), 0.35); g.add(box(2.2, 2.8, 0.1, '#e9e4d8', x, y, z, 0.02), at(v, x, y, z + 0.07), box(0.1, 2.5, 0.06, '#e9e4d8', x + 0.78, y, z + 0.1, 0), box(1.9, 0.1, 0.06, '#e9e4d8', x, y + 1, z + 0.1, 0)); g.cowPane = v; g.cowOff = 0; }
const setPane = (g, show, off) => { const key = show ? off : 'none'; if (!g.cowPane || g.paneKey === key) return; g.paneKey = key; const t = g.cowPane.material.map; windowOf(show, off)(t.image.getContext('2d'), t.image.width, t.image.height); t.needsUpdate = true; };
function room(o) { const g = G(box(40, 0.3, 40, o.floor, 0, -0.15, 12, 0), box(40, 9.4, 0.3, o.wall, 0, 4.7, -7.15, 0), box(0.3, 9.4, 40, o.side, -8.15, 4.7, 12.7, 0), box(0.3, 9.4, 40, o.side, 8.15, 4.7, 12.7, 0), box(16, 1.4, 0.12, o.trim, 0, 0.7, -6.95, 0)); for (const s of [-1, 1]) g.add(box(0.12, 1.4, 20, o.trim, s * 7.95, 0.7, 3, 0)); const c = box(40, 0.2, 40, o.ceil ?? '#efe9dc', 0, 9.4, 12, 0); c.castShadow = false; g.add(c); if (o.planks) for (let i = 0; i < 13; i++) g.add(box(0.03, 0.01, 34, o.planks, -7.5 + i * 1.25, 0.005, 10, 0)); g.wallC = o.wall; g.indoor = true; return g; }
const tufts = (g, n, col) => { for (let i = 0; i < n; i++) { const b = cone(0.06, 0.3, col[i % 2], -12 + rnd() * 24, 0.14, -8 + rnd() * 14); if (Math.abs(b.position.x) < 5 && Math.abs(b.position.z) < 3) continue; g.add(b); } };
const hills = (g, a, b) => { for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.SphereGeometry(9, 24, 14), M(i % 2 ? a : b)); m.scale.y = 0.32 + 0.1 * (i % 3); m.position.set(-44 + i * 11, -0.6, -46 - (i % 3) * 6); g.add(m); } };
const SETS = {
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
  for (const p of P.props) { const a = p.parts?.length ? designed(p.parts) : G((PROPS[p.kind] ?? PROPS.box)(p)); const b = new T.Box3().setFromObject(a), z = b.getSize(V(0, 0, 0)); a.H = Math.max(0.4, b.max.y); a.R = Math.max(z.x, z.z) / 2; a.visible = false; props[p.id] = a; S.add(a); }
  witness = animal('cow', { tie: true }); witness.visible = false; S.add(witness);
  buildPaper();
  const pc = cv(256, 256), x = pc.getContext('2d'); for (const [a, b, q] of [[128, 128, 92], [80, 120, 62], [176, 116, 64], [108, 82, 58], [152, 170, 62], [96, 168, 56]]) { const g = x.createRadialGradient(a, b, 4, a, b, q); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.6, 'rgba(240,240,235,.5)'); g.addColorStop(1, 'rgba(240,240,235,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }
  const pt = tex(pc); for (let i = 0; i < 60; i++) { const m = new T.Sprite(new T.SpriteMaterial({ map: pt, transparent: true, depthWrite: false, rotation: rnd() * 6 })); m.d = { a: rnd() * 6.283, e: rnd() * 0.95 - 0.12, v: 0.4 + rnd(), s: 1.1 + rnd() * 1.7, w: rnd() * 0.25 }; m.visible = false; S.add(m); puffs.push(m); }
  for (let i = 0; i < 40; i++) { const m = box(0.42, 0.03, 0.3, '#ffffff', 0, 0, 0, 0); m.d = { x: rnd() * 2 - 1, z: rnd() * 2 - 1, vx: rnd() * 6 - 3, vy: 4 + rnd() * 5, vz: rnd() * 5 - 1, r: rnd() * 6 }; m.material = new T.MeshPhongMaterial({ color: ['#c5282f', '#f0b429', '#3c78a8', '#f7f4ec', '#3aa17e'][i % 5] }); m.visible = false; S.add(m); bits.push(m); }
  return true;
};
function buildPaper() {
  const r = P.reveal; if (!r) return;
  const m = plate(3.5, 4.5, (x, w, h) => { x.fillStyle = '#f6efdd'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2a2622'; x.lineWidth = 5; x.strokeRect(24, 24, w - 48, h - 48); fitText(x, 'TRUE STORY', w / 2, 122, w - 130, 130, '#d63a30', 122); x.fillStyle = '#2a2622'; x.fillRect(50, 196, w - 100, 7); fitText(x, r.headline.toUpperCase(), w / 2, 430, w - 130, 410, '#1d1a18', 118); x.fillStyle = '#ffd21f'; x.beginPath(); x.roundRect(74, 676, w - 148, 214, 24); x.fill(); fitText(x, r.fact, w / 2, 783, w - 210, 180, '#1d1a18', 66); fitText(x, `reported by ${r.source}`, w / 2, 950, w - 150, 60, '#3d372f', 46); x.fillStyle = '#b9ae98'; for (let i = 0; i < 4; i++) x.fillRect(74, 1000 + i * 32, (w - 148) * (i === 3 ? 0.6 : 1), 12); }, 0, 900);
  m.material = new T.MeshBasicMaterial({ map: m.material.map, depthTest: false, transparent: true }); m.renderOrder = 50; const back = new T.Mesh(new T.PlaneGeometry(3.62, 4.62), new T.MeshBasicMaterial({ color: '#cbbf9f', depthTest: false, transparent: true })); back.renderOrder = 49; paper = G(back, m); paper.visible = false; cam.add(paper);
}
// ---- one actor's state at time t: its place in the shot, then every act so far, in order
const ZERO = { y: 0, turn: 0, scale: 1, puff: 1, roll: 0, pitch: 0, yaw: 0, tilt: 0, walk: 0, shake: 0, wave: 0, nod: 0, no: 0, vis: true, pose: 'stand', spin: 0 };
function state(pl, acts, t) {
  const s = { ...ZERO, x: pl.at[0], z: pl.at[1], y: pl.y ?? 0, turn: pl.turn ?? 0, scale: pl.scale ?? 1, puff: pl.puff ?? 1, pose: pl.pose ?? 'stand', face: pl.face ?? 'deadpan', yaw: pl.look ?? 0, vis: !pl.hidden, roll: pl.roll ?? 0 };
  for (const a of acts) {
    if (t < a.t) continue; const u = t - a.t, k = a.dur > 0 ? cl(u / a.dur) : 1, live = u < a.dur, q = ss(k);
    switch (a.do) {
      case 'go': { const dx = a.to[0] - s.x, dz = a.to[1] - s.z; if (live && Math.hypot(dx, dz) > 0.1) { s.walk = 1; const f = (Math.atan2(dx, dz) * 180) / Math.PI; s.turn = f; } else if (a.end !== undefined) s.turn = a.end; s.x += dx * k; s.z += dz * k; break; }
      case 'slide': s.x += (a.to[0] - s.x) * q; s.z += (a.to[1] - s.z) * q; break;
      case 'fly': s.x += (a.to[0] - s.x) * q; s.y += (a.to[1] - s.y) * q; s.z += (a.to[2] - s.z) * q; break;
      case 'turn': s.turn += (a.to - s.turn) * q; break; case 'grow': s.scale += (a.to - s.scale) * q; break; case 'puff': s.puff += (a.to - s.puff) * q; break; case 'look': s.yaw += (a.to - s.yaw) * q; break;
      case 'shake': if (live) s.shake = a.to ?? 1; break; case 'jump': if (live) s.y += Math.sin(k * Math.PI) * (a.to ?? 1.2); break; case 'bounce': if (live) s.y += Math.abs(Math.sin(u * 9)) * (a.to ?? 0.35); break; case 'spin': s.spin += (a.to ?? 360) * q; break;
      case 'fall': s.pitch += -90 * (k * k); break; case 'tip': s.roll += (a.to ?? 90) * (k * k); break; case 'launch': s.y += 26 * u * Math.min(1, u * 3); if (s.y > 24) s.vis = false; break; case 'drop': s.vis = true; s.y += (1 - k * k) * 11; break; case 'sink': s.y -= (a.to ?? 3) * q; break;
      case 'show': s.vis = true; break; case 'hide': s.vis = false; break; case 'face': s.face = a.to; break; case 'pose': s.pose = a.to; break; case 'wave': if (live) s.wave = 1; break; case 'nod': if (live) s.nod = Math.sin(u * 11); break; case 'no': if (live) s.no = Math.sin(u * 12); break;
    }
  }
  return s;
}
function dress(o, s, t, n) {
  o.visible = s.vis; const j = o.j; o.position.set(s.x + (s.shake ? 0.035 * s.shake * Math.sin(t * 73 + n) : 0), s.y, s.z); o.rotation.set((s.pitch * Math.PI) / 180, ((s.turn + s.spin) * Math.PI) / 180, (s.roll * Math.PI) / 180, 'YXZ'); o.scale.setScalar(s.scale);
  if (!j) return;
  j.face(s.face); const w = Math.sin(t * 9 + n);
  j.h.rotation.set(0.035 * Math.sin(t * 1.7 + n) + 0.22 * s.nod, (s.yaw * Math.PI) / 180 + 0.05 * Math.sin(t * 1.1 + n * 2) + 0.35 * s.no, 0.03 * Math.sin(t * 1.4 + n));
  if (o.animal) { j.legs.forEach((l, i) => { l.rotation.x = s.walk ? 0.5 * Math.sin(t * 10 + (i % 3 ? Math.PI : 0)) : 0; }); j.tail.rotation.z = 0.25 * Math.sin(t * 3 + n); o.inner.scale.set(o.base * (1 + (s.puff - 1) * 0.8), o.base, o.base); if (s.pose === 'lie') { j.legs.forEach((l) => { l.rotation.x = -1.4; }); o.position.y -= 0.62 * o.base * s.scale; } if (s.pose === 'sit') { o.rotation.x -= 0.3; o.position.y += 0.05; } if (s.walk) o.position.y += 0.05 * Math.abs(w); return; }
  const Z = (g, x = 0, y = 0, z = 0) => g.rotation.set(x, y, z);
  Z(j.lL); Z(j.lR); Z(j.aL, 0, 0, -0.08); Z(j.aR, 0, 0, 0.08); j.aL.position.set(-0.81, 2, 0); j.aR.position.set(0.81, 2, 0); j.h.position.y = 2.12; j.belly.visible = false; j.torso.visible = true; j.torso.scale.y = 1 + 0.012 * Math.sin(t * 2.6 + n);
  const item = !!j.item;
  switch (s.pose) {
    case 'sit': Z(j.lL, -1.5); Z(j.lR, -1.5); Z(j.aL, -1.2, 0, 0.08); Z(j.aR, -1.2, 0, -0.08); o.position.y += -0.24 * s.scale; break;
    case 'lie': o.rotation.x = -Math.PI / 2; o.position.y += 0.32 * s.scale; break; case 'arms_up': Z(j.aL, 0, 0, -2.75 + 0.1 * Math.sin(t * 9 + n)); Z(j.aR, 0, 0, 2.75 - 0.1 * Math.sin(t * 9 + n)); break;
    case 'panic': Z(j.aL, 0, 0, -2.5 + 0.35 * Math.sin(t * 17 + n)); Z(j.aR, 0, 0, 2.5 - 0.35 * Math.sin(t * 17 + n + 1)); break; case 'point_l': Z(j.aL, -0.2, 0, -1.5); break; case 'point_r': Z(j.aR, -0.2, 0, 1.5); break; case 'point': Z(j.aR, -1.5, 0, 0); break;
    case 'hold': Z(j.aL, -1.25, 0, 0.25); Z(j.aR, -1.25, 0, -0.25); break; case 'mic': Z(j.aR, -1.5, 0, -0.1); break; case 'think': Z(j.aR, -1.78, 0, -0.5); break; case 'crossed': Z(j.aL, -1.15, 0, 0.75); Z(j.aR, -1.05, 0, -0.75); break; case 'pull': Z(j.aL, -1.4, 0, 0.1); Z(j.aR, -1.4, 0, -0.1); Z(j.lL, 0.35); Z(j.lR, -0.35); break; case 'thumbs_up': Z(j.aR, -1.3, 0, 0.5); break;
    default: if (item) Z(j.aR, -0.9, 0, 0.05);
  }
  if (s.walk) { Z(j.lL, 0.75 * w); Z(j.lR, -0.75 * w); if (['stand', 'arms_up'].includes(s.pose) || !s.pose) { Z(j.aL, -0.65 * w, 0, -0.1); if (!item) Z(j.aR, 0.65 * w, 0, 0.1); } o.position.y += 0.07 * Math.abs(w); }
  if (s.wave) Z(j.aR, -0.2, 0, 2.6 + 0.3 * Math.sin(t * 13));
  if (s.puff > 1.02) { const k = s.puff, rx = 0.576 * k, ry = 0.55 * k, rz = 0.56 * k, cy = Math.max(1.5 - (k - 1) * 0.2, 0.25 + ry); j.belly.visible = true; j.torso.visible = k < 1.45; j.belly.scale.set(rx / 0.6, ry / 0.6, rz / 0.6); j.belly.position.set(0, cy, 0.05); j.h.position.y = Math.max(2.12, cy + ry - 0.07); const q = Math.max(0, rx - 0.64); j.aL.position.set(-0.81 - q, Math.max(2, cy + 0.25), 0); j.aR.position.set(0.81 + q, Math.max(2, cy + 0.25), 0); if (k > 1.15) { Z(j.aL, 0, 0, -2.55); Z(j.aR, 0, 0, 2.55); } }
}
const thing = (id) => actors[id] ?? props[id];
/** Where the camera stands: far enough to fit everything it is about, whatever its size, with room for the caption below. */
function shoot(shot, st, t) {
  const c = shot.cam, k = cl((t - shot.t0) / (shot.t1 - shot.t0)), box3 = new T.Box3();
  const ids = (Array.isArray(c.on) ? c.on : [c.on]).filter((i) => typeof i === 'string' && st[i]);
  // a still camera frames where they start and where they end up, so nobody walks out of the picture
  const spots = (id) => { if (c.follow) return [st[id]]; return [st['@' + id], st['$' + id]].map((s) => (s.y < -0.6 || s.y > 3 ? { ...s, y: 0 } : s)); }; // sinking into a hole or dropping in from above: the picture stays on the ground
  for (const id of ids) for (const s of spots(id)) { const o = thing(id), h = o.H * s.scale * (s.pose === 'sit' ? 0.93 : s.pose === 'lie' ? 0.35 : 1), r = Math.max(o.R * s.scale, 0.5 * s.puff * s.scale); const top = s.y + h + (s.puff > 1.2 ? (s.puff - 1) * 0.6 : 0); box3.expandByPoint(V(s.x - r, s.y + (c.size === 'close' ? h * 0.52 : c.size === 'extreme' ? h * 0.66 : 0), s.z)); box3.expandByPoint(V(s.x + r, top, s.z)); }
  if (box3.isEmpty()) { const p = Array.isArray(c.on) && typeof c.on[0] === 'number' ? c.on : [0, 1.6, 0]; box3.expandByPoint(V(p[0] - 1.6, p[1] - 1.4, p[2])); box3.expandByPoint(V(p[0] + 1.6, p[1] + 1.4, p[2])); }
  const size = box3.getSize(V(0, 0, 0)), mid = box3.getCenter(V(0, 0, 0)), fov = c.size === 'wide' ? 52 : 46, tan = Math.tan((fov * Math.PI) / 360), pad = { wide: 1.42, medium: 1.3, close: 1.22, extreme: 1.05 }[c.size] ?? 1.3;
  let d = Math.max((size.y * pad) / (2 * tan * 0.62), (size.x * (c.size === 'wide' ? 1.12 : 1.12)) / (2 * tan * (W / H))) + size.z / 2 + 0.6; if (c.size === 'wide') d = Math.max(d, 7.5);
  const m = { push: mix(1.12, 0.94, eo(k)), pull: mix(0.92, 1.16, eo(k)), snap: k < 0.12 ? 1.25 : 0.86, zoom: mix(1.15, 0.6, ss(k)) }[c.move] ?? mix(1.03, 0.99, k); d *= m;
  const a = { front: [0.1, 0.12], left: [-0.62, 0.12], right: [0.62, 0.12], low: [0.12, -0.12], high: [0.1, 0.62], top: [0.02, 1.25], behind: [Math.PI - 0.3, 0.22] }[c.from] ?? [0.1, 0.12]; let [ya, pi] = a; if (c.move === 'slide') ya += mix(-0.22, 0.22, k);
  const y = mid.y - (2 * tan * d) * 0.055, pos = V(mid.x + Math.sin(ya) * Math.cos(pi) * d, Math.max(0.55, y + Math.sin(pi) * d), mid.z + Math.cos(ya) * Math.cos(pi) * d);
  const g = sets[shot.set]; if (g.indoor) { pos.x = cl(pos.x, -7.4, 7.4); pos.y = Math.min(pos.y, 8.9); }
  cam.fov = fov; cam.up.set(0, 1, 0); if (c.move === 'shake') { pos.x += 0.09 * Math.sin(t * 47); pos.y += 0.07 * Math.sin(t * 39); }
  const boom = shot.fx.filter((f) => f.kind === 'boom' && t >= f.t).pop(); if (boom) { const q = 0.3 * Math.exp(-(t - boom.t) * 2.6); pos.x += q * Math.sin(t * 83); pos.y += q * Math.sin(t * 71); }
  cam.position.copy(pos); cam.lookAt(mid.x, y, mid.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
function effects(shot, t) {
  puffs.forEach((p) => { p.visible = false; }); bits.forEach((b) => { b.visible = false; });
  for (const f of shot.fx) { const u = t - f.t; if (u < 0) continue; const [x, y, z] = f.at;
    if (['gas', 'smoke', 'dust'].includes(f.kind)) { const col = { gas: ['#86c93c', '#a6df58'], smoke: ['#6a6a72', '#9a9aa2'], dust: ['#c9b48c', '#e0cfa8'] }[f.kind], big = f.size ?? 1; puffs.forEach((p, i) => { const d = p.d, w = u * 1.1 - d.w * 0.4; if (w <= 0) return; const r = eo(w / 1.6) * 4.6 * d.v * big, o = 0.95 * (1 - ss((w - 0.8) / 1.3)); if (o <= 0.01) return; p.visible = true; p.material.color.set(col[i % 2]); p.position.set(x + Math.cos(d.a) * r, Math.max(0.6, y + d.e * r), z + Math.sin(d.a) * r * 0.7); p.scale.setScalar(d.s * (0.4 + w) * big); p.material.opacity = o; }); }
    if (f.kind === 'confetti' || f.kind === 'papers') bits.forEach((b, i) => { const d = b.d; if (u > 3.2) return; b.visible = true; if (f.kind === 'papers') b.material.color.set('#fbf8ef'); b.position.set(x + d.x + d.vx * u, Math.max(0.05, y + d.vy * u - 3.4 * u * u), z + d.z + d.vz * u * 0.6); b.rotation.set(d.r + u * 7, u * 5, u * 3); });
  }
}
function render3d(t) {
  const i = Math.max(0, P.shots.findLastIndex((s) => t >= s.t0)), shot = P.shots[i], st = {};
  for (const k in sets) sets[k].visible = k === shot.set; for (const k in actors) actors[k].visible = false; for (const k in props) props[k].visible = false; witness.visible = false;
  let n = 0; for (const pl of [...shot.cast, ...shot.props]) { const o = thing(pl.id); if (!o) continue; const mine = shot.acts.filter((a) => a.who === pl.id); st[pl.id] = state(pl, mine, t); st['@' + pl.id] = state(pl, [], t); st['$' + pl.id] = state(pl, mine, shot.t1 - 0.01); dress(o, st[pl.id], t, n++ * 1.7); }
  const g = sets[shot.set], m = MOODS[shot.mood] ?? MOODS.day, dark = !!g.dark && shot.mood !== 'day';
  S.background = g.indoor ? new T.Color(g.wallC).multiplyScalar(0.8) : g.bg ? new T.Color(g.bg) : skyOf(shot.mood); stars.visible = ['night', 'eerie'].includes(shot.mood) && !g.indoor && !g.bg; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2] * (dark ? 0.9 : 1); sun.color.set(m.sun[0]); sun.intensity = m.sun[1];
  const f = shot.cam.on, fid = (Array.isArray(f) ? f : [f]).find((q) => st[q]), fp = fid ? st[fid] : { x: 0, z: 0 }; sun.target.position.set(fp.x, 0, fp.z); sun.position.set(fp.x + m.dir[0], m.dir[1], fp.z + m.dir[2]); lamp.intensity = m.lamp ?? (g.dark ? 14 : 5); lamp.position.set(fp.x + 1.4, 4.6 + (fp.y ?? 0), fp.z + 4.2);
  // the witness: in the window of a room, or standing far back outdoors; it leaves when the plan says so
  const cw = shot.witness; const gone = cw.leaves !== null && t > cw.leaves; const lk = cw.leaves === null ? 0 : cl((t - cw.leaves) / 0.9);
  if (g.cowPane) setPane(g, cw.show && lk < 1, gone ? -600 * ss(lk) : 0); else if (cw.show && g.cow && lk < 1) { const [x, z, r] = g.cow; dress(witness, { ...ZERO, x: x - (gone ? 14 * lk : 0), z, turn: gone ? -90 : (r * 180) / Math.PI, face: 'deadpan', walk: gone ? 1 : 0 }, t, 3); }
  effects(shot, t); shoot(shot, st, t);
  if (paper) { paper.visible = !!shot.paper; if (shot.paper) { const u = t - shot.t0, z = eo(u / 0.45), D = 6.2, hh = D * Math.tan((cam.fov * Math.PI) / 360); paper.position.set(0, hh * 0.13, -D); paper.scale.setScalar(((hh * 2 * (W / H) * 0.86) / 3.62) * mix(0.1, 1, z)); paper.rotation.set(mix(0.8, 0.03 * Math.sin(t * 1.8), z), mix(-6.28, -0.05 + 0.08 * Math.sin(t * 1.4), z), 0); } }
  R.render(S, cam); return { shot, st };
}
function caption(t) {
  for (const l of P.lines) {
    if (t < l.t0 || t > l.t1 + (l.cut ? 0 : 0.1)) continue; const n = l.words.findLastIndex((q) => t >= q.t); if (n < 0) continue; const { w, t: s, big } = l.words[n], a = cl((t - s) / 0.1), z = a < 0.6 ? mix(0.72, 1.08, a / 0.6) : mix(1.08, 1, (a - 0.6) / 0.4);
    g2.save(); g2.translate(W / 2, 1400); g2.font = (big ? 138 : 92) + 'px Cap'; const fit = Math.min(1, 960 / g2.measureText(w).width); g2.scale(z * fit, z * fit); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; g2.lineWidth = big ? 28 : 22; g2.strokeStyle = '#12101c'; g2.strokeText(w, 0, 5); g2.fillStyle = big ? '#ffe14a' : '#fff'; g2.fillText(w, 0, 0); g2.restore();
  }
}
window.frame = (t, q = 0.93) => {
  const { shot } = render3d(t); g2.drawImage(R.domElement, 0, 0);
  const v = g2.createRadialGradient(W / 2, H / 2, 760, W / 2, H / 2, 1300); v.addColorStop(0, 'rgba(20,10,30,0)'); v.addColorStop(1, 'rgba(20,10,30,.42)'); g2.fillStyle = v; g2.fillRect(0, 0, W, H);
  if (shot.card) { g2.fillStyle = '#0d0e14'; g2.fillRect(0, 0, W, H); fitText(g2, shot.card, W / 2, H * 0.44, 860, 620, '#f7f4ec', 150); }
  caption(t); return o2.toDataURL('image/jpeg', q);
};
/** Facts measured in the middle of each shot: is what it is about in the picture, and does anyone stand inside someone else? */
window.measure = () => P.shots.map((s) => {
  const t = (s.t0 + s.t1) / 2, { shot, st } = render3d(t); if (shot.card || shot.paper) return { framed: 1, clear: 1, hits: [] };
  const ids = (Array.isArray(shot.cam.on) ? shot.cam.on : [shot.cam.on]).filter((i) => st[i]?.vis && st[i].y < 9); const seen = ids.filter((id) => { const q = st[id], o = thing(id), p = V(q.x, q.y + o.H * q.scale * 0.7, q.z).project(cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1; });
  const who = shot.cast.map((c) => c.id).filter((i) => st[i]?.vis), hits = []; for (let a = 0; a < who.length; a++) for (let b = a + 1; b < who.length; b++) { const p = st[who[a]], q = st[who[b]], min = (actors[who[a]].R * p.scale + actors[who[b]].R * q.scale) * 0.72; if (Math.hypot(p.x - q.x, p.z - q.z) < min && Math.abs(p.y - q.y) < 2) hits.push(`${who[a]} and ${who[b]}`); }
  return { framed: ids.length ? seen.length / ids.length : 1, clear: hits.length ? 0 : 1, hits };
});
window.vocab = { sets: Object.keys(SETS), props: Object.keys(PROPS), faces: Object.keys(FACE), hats: Object.keys(HATS), items: Object.keys(ITEMS), moods: Object.keys(MOODS) };
