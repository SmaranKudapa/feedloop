// One Million Studios stage: a Roblox-looking 3D scene drawn in headless Chrome (three.js, bundled by esbuild in render.ts).
// It runs a resolved plan (plan.ts timeline(): every time is a number) and draws any moment of it with window.frame(t).
// Everything is computed from t alone, so frames can be drawn in any order and always come out the same.
// Layout (the owner's NAS Group shorts): black frame, the scene in a letterbox band, the title above it in the first
// shot, captions under it in the speaker's colour, code cards sliding into the black bars, and a closing line at the end.
import * as T from 'three';
import { RoundedBoxGeometry as RB } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const W = 1080, H = 1920;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const eo = (x) => 1 - (1 - cl(x)) ** 3, back = (x) => { x = cl(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; }, mix = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new T.Vector3(x, y, z);
const COL = { diggy: '#4aa8ff', noob: '#ffd43b' };
/** Bands: where the 3D picture sits on the 1080x1920 frame. */
const BAND = { wide: { y: 690, h: 608 }, tall: { y: 470, h: 980 } };
const TALL = new Set(['board', 'board_close', 'board_angle']);

// ------------------------------------------------------------------ materials and shapes
const mats = {};
const M = (c, o = {}) => (mats[c + JSON.stringify(o)] ??= new T.MeshPhongMaterial({ color: c, shininess: 9, specular: 0x141414, ...o }));
const sh = (m) => { m.castShadow = m.receiveShadow = true; return m; };
const box = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.05, o) => { const m = sh(new T.Mesh(r ? new RB(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new T.BoxGeometry(w, h, d), M(c, o))); m.position.set(x, y, z); return m; };
const cyl = (r, h, c, x = 0, y = 0, z = 0, r2 = r, seg = 24) => { const m = sh(new T.Mesh(new T.CylinderGeometry(r2, r, h, seg), M(c))); m.position.set(x, y, z); return m; };
const G = (...a) => { const g = new T.Group(); if (a.length) g.add(...a); return g; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; };

/** Roblox studs: one tile of 4x4 studs, white so the material colour tints it. */
function studs(n) {
  const c = cv(256, 256), x = c.getContext('2d'); x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = 32 + i * 64, cy = 32 + j * 64; x.fillStyle = 'rgba(0,0,0,0.16)'; x.beginPath(); x.arc(cx + 3, cy + 4, 20, 0, 7); x.fill();
    const g = x.createRadialGradient(cx - 6, cy - 7, 2, cx, cy, 21); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d4d4d4'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 19, 0, 7); x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.08)'; x.lineWidth = 2; x.strokeRect(i * 64 + 1, j * 64 + 1, 62, 62);
  }
  return tex(c, [n / 4, n / 4]);
}
const studMats = {};
const studded = (w, d, c, x, y, z, h = 0.6) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), [M(c), M(c), studMats[c + w + d] ??= new T.MeshPhongMaterial({ color: c, map: studs(Math.max(w, d)), shininess: 14 }), M(c), M(c), M(c)]); m.receiveShadow = true; m.castShadow = true; m.position.set(x, y - h / 2, z); return m; };

// ------------------------------------------------------------------ fonts and text helpers
const font = (px, f = 'Cap') => `${px}px ${f}, "DejaVu Sans", sans-serif`;
function wrap(x, text, w) { const out = []; let cur = ''; for (const word of String(text).split(/\s+/)) { const n = cur ? cur + ' ' + word : word; if (x.measureText(n).width > w && cur) { out.push(cur); cur = word; } else cur = n; } if (cur) out.push(cur); return out; }
function rrect(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }

// ------------------------------------------------------------------ faces
const FACE = {};
function drawFace(kind, style, open, ink) {
  const key = kind + style + open; if (FACE[key]) return FACE[key];
  const c = cv(256, 256), x = c.getContext('2d'); x.clearRect(0, 0, 256, 256); x.lineCap = x.lineJoin = 'round';
  x.fillStyle = ink; x.strokeStyle = ink;
  const eye = (cx, cy) => {
    if (style === 'happy') { // Diggy: "^ ^"
      if (kind === 'shock' || kind === 'worried') { x.lineWidth = 0; x.beginPath(); x.ellipse(cx, cy, 15, 22, 0, 0, 7); x.fill(); return; }
      if (kind === 'annoyed' || kind === 'sleepy' || kind === 'smug') { x.lineWidth = 13; x.beginPath(); x.moveTo(cx - 20, cy); x.lineTo(cx + 20, cy); x.stroke(); return; }
      x.lineWidth = 13; x.beginPath(); x.moveTo(cx - 22, cy + 10); x.lineTo(cx, cy - 12); x.lineTo(cx + 22, cy + 10); x.stroke(); return;
    }
    const big = kind === 'shock' ? 1.35 : 1, sq = kind === 'sleepy' ? 0.35 : kind === 'annoyed' || kind === 'smug' ? 0.6 : 1;
    x.beginPath(); x.ellipse(cx, cy, 12 * big, 24 * big * sq, 0, 0, 7); x.fill();
  };
  const ey = style === 'happy' ? 152 : 104; eye(92, ey); eye(164, ey);
  if (kind === 'annoyed') { x.lineWidth = 9; x.beginPath(); x.moveTo(70, 70); x.lineTo(112, 82); x.moveTo(186, 70); x.lineTo(144, 82); x.stroke(); }
  if (kind === 'worried' || kind === 'sad') { x.lineWidth = 9; x.beginPath(); x.moveTo(72, 80); x.lineTo(112, 68); x.moveTo(184, 80); x.lineTo(144, 68); x.stroke(); }
  x.lineWidth = 10;
  if (style === 'happy') { x.translate(128, 198); x.scale(0.75, 0.75); x.translate(-128, -170); } // Diggy's mouth sits low, under his eyes
  if (kind === 'shock') { x.beginPath(); x.ellipse(128, 178, 18, open ? 26 : 20, 0, 0, 7); x.fill(); }
  else if (kind === 'sad' || kind === 'worried') { x.beginPath(); x.arc(128, 206, 34, 1.15 * Math.PI, 1.85 * Math.PI); x.stroke(); if (open) { x.beginPath(); x.ellipse(128, 182, 14, 9, 0, 0, 7); x.fill(); } }
  else if (kind === 'annoyed') { x.beginPath(); x.moveTo(100, 180); x.lineTo(156, 176); x.stroke(); if (open) { x.beginPath(); x.ellipse(128, 182, 16, 10, 0, 0, 7); x.fill(); } }
  else if (kind === 'smug') { x.beginPath(); x.moveTo(98, 176); x.quadraticCurveTo(136, 192, 162, 166); x.stroke(); }
  else if (open) { x.beginPath(); x.moveTo(88, 160); x.quadraticCurveTo(128, 220, 168, 160); x.closePath(); x.fill(); if (style !== 'happy') { x.fillStyle = '#c83a3a'; x.beginPath(); x.ellipse(128, 190, 16, 7, 0, 0, 7); x.fill(); } }
  else if (kind === 'grin') { x.beginPath(); x.moveTo(84, 156); x.quadraticCurveTo(128, 214, 172, 156); x.closePath(); x.fill(); }
  else if (style === 'happy') { /* Diggy shows only his eyes when he is quiet, like the original */ }
  else { x.lineWidth = 8; x.beginPath(); x.arc(128, 140, 46, 0.24 * Math.PI, 0.76 * Math.PI); x.stroke(); }
  return (FACE[key] = tex(c));
}

// ------------------------------------------------------------------ R6 characters (sizes in studs, like Roblox)
const LOOK = {
  diggy: { head: '#1e1f24', torso: '#17181c', arm: '#17181c', leg: '#121316', face: 'happy', ink: '#cfd8e2' },
  noob: { head: '#fff53a', torso: '#2a8f4c', arm: '#fff53a', leg: '#2459c9', face: 'classic', ink: '#141414' },
};
function robloxHead() { // the default Roblox head: 1.2 studs wide and tall, round edges top and bottom
  const P = [V(0, -0.6, 0)]; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); P.push(V(0.47 + Math.cos(a) * 0.13, -0.47 + Math.sin(a) * 0.13, 0)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); P.push(V(0.47 + Math.cos(a) * 0.13, 0.47 + Math.sin(a) * 0.13, 0)); } P.push(V(0, 0.6, 0));
  const g = new T.LatheGeometry(P.map((p) => new T.Vector2(p.x, p.y)), 40); g.computeVertexNormals(); return g;
}
let bucketM; function bucketMat() {
  if (bucketM) return bucketM; const c = cv(512, 128), x = c.getContext('2d'); x.fillStyle = '#8a929d'; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'; x.fillRect(i * 32, 0, 32, 128); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(i * 32, 0, 2, 128); }
  x.fillStyle = '#3d8fd9'; x.fillRect(0, 10, 512, 16); x.fillRect(0, 98, 512, 16); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(0, 10, 512, 3); x.fillRect(0, 98, 512, 3);
  return (bucketM = new T.MeshPhongMaterial({ map: tex(c), shininess: 40, specular: 0x555555 }));
}
function capText() { const c = cv(256, 56), x = c.getContext('2d'); x.font = 'bold 40px "DejaVu Sans"'; x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ROBLOX', 128, 30); return tex(c); }
function r6(who) {
  const L = LOOK[who], root = G(), body = G(); root.add(body);
  const torso = box(2, 2, 1, L.torso, 0, 3, 0, 0.035); body.add(torso);
  if (who === 'diggy') { // suit: white shirt, red tie, lapels
    const shirt = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-0.42, 0.98), new T.Vector2(0.42, 0.98), new T.Vector2(0, -0.1)])), M('#f2f2f2')); shirt.position.set(0, 3, 0.515); body.add(shirt);
    const tie = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-0.1, 0.92), new T.Vector2(0.1, 0.92), new T.Vector2(0.14, 0.1), new T.Vector2(0, -0.05), new T.Vector2(-0.14, 0.1)])), M('#d22b2b')); tie.position.set(0, 3, 0.52); body.add(tie);
  }
  const head = G(), hm = sh(new T.Mesh(robloxHead(), M(L.head))); hm.position.y = 0.6; head.add(hm); head.position.set(0, 4, 0); body.add(head);
  const faceM = new T.MeshBasicMaterial({ map: drawFace('smile', L.face, 0, L.ink), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const fp = new T.Mesh(new T.CylinderGeometry(0.612, 0.612, 1.0, 24, 1, true, -0.85, 1.7), faceM); fp.position.set(0, 0.6, 0); head.add(fp);
  if (who === 'diggy') { // metal bucket helmet (staves and blue bands) with blue horns
    const b = sh(new T.Mesh(new T.CylinderGeometry(0.76, 0.7, 0.86, 32, 1), [bucketMat(), M('#7c8591'), M('#7c8591')])); b.position.y = 1.12; head.add(b);
    for (const s of [-1, 1]) { const h = G(); const p1 = cyl(0.13, 0.55, '#58b4ff', 0, 0.22, 0, 0.18), p2 = cyl(0.03, 0.55, '#8fd0ff', 0, 0.68, 0, 0.13); p2.rotation.z = -s * 0.55; p2.position.x = s * 0.14; h.add(p1, p2); h.position.set(s * 0.74, 1.12, 0); h.rotation.z = -s * 0.85; head.add(h); }
  } else { // red cap, brim to the front
    head.add(box(1.28, 0.36, 1.24, '#d42a28', 0, 1.2, 0, 0.16), box(1.12, 0.07, 0.62, '#c42422', 0, 1.04, 0.8, 0.04));
    const lab = new T.Mesh(new T.PlaneGeometry(0.9, 0.2), new T.MeshBasicMaterial({ map: capText(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); lab.position.set(0, 1.22, 0.625); head.add(lab); // ROBLOX on the cap
  }
  const limb = (x, y, c) => { const g = G(box(1, 2, 1, c, 0, -1, 0, 0.035)); g.position.set(x, y, 0); return g; };
  const aP = limb(1.5, 4, L.arm), aN = limb(-1.5, 4, L.arm), lP = limb(0.5, 2, L.leg), lN = limb(-0.5, 2, L.leg); body.add(aP, aN, lP, lN);
  root.userData = { who, body, head, aP, aN, lP, lN, faceM, L };
  return root;
}

/** Poses: angles in radians. aP/aN = arm on the +x / -x side [forward raise (negative = up in front), outward]. */
const ZERO = { aP: [0, 0], aN: [0, 0], lP: 0, lN: 0, head: [0, 0, 0], lean: 0, twist: 0, lift: 0 };
const wob = (u, f, a) => Math.sin(u * f) * a;
function movePose(move, u, D, side) {
  // side: +1 = the board / the other character is towards +x
  const p = JSON.parse(JSON.stringify(ZERO)), out = side >= 0 ? 'aP' : 'aN', inn = side >= 0 ? 'aN' : 'aP', so = side >= 0 ? 1 : -1;
  p.aP = [wob(u, 1.7, 0.04), 0.05]; p.aN = [wob(u + 1, 1.7, 0.04), -0.05]; p.head = [wob(u, 1.3, 0.02), 0, 0];
  const k = ss(u / 0.25) * ss((D - u) / 0.25 + 0.0001);
  switch (move) {
    case 'talk': p.aP = [-0.45 + wob(u, 5.2, 0.22), 0.15]; p.head = [wob(u, 6.5, 0.06), wob(u, 1.9, 0.08), 0]; break;
    case 'point': p[out] = [-1.45 * k, so * 0.45 * k]; p.head[1] = so * 0.2; break;
    case 'point_board': p[out] = [-0.35 * k, so * 2.35 * k]; p.head[1] = so * 0.45 * k; p.twist = so * 0.15 * k; break;
    case 'wave': p[out] = [-0.2, so * (2.55 + wob(u, 13, 0.32)) * k]; break;
    case 'facepalm': p[inn] = [-2.5 * k, so * 0.5 * k]; p.head = [0.28 * k, 0, 0]; break;
    case 'shrug': p.aP = [-0.5 * k, 0.75 * k]; p.aN = [-0.5 * k, -0.75 * k]; p.head = [0, 0, 0.22 * k]; p.lift = 0.08 * k; break;
    case 'think': p[out] = [-1.55 * k, -so * 0.3 * k]; p.head = [-0.18 * k, so * 0.15, 0.1 * k]; break;
    case 'cheer': { const b = Math.abs(Math.sin(u * 7)); p.aP = [-0.1, (2.7 + b * 0.2) * k]; p.aN = [-0.1, -(2.7 + b * 0.2) * k]; p.lift = b * 0.45 * k; break; }
    case 'throw': { const w = u < 0.35 ? ss(u / 0.35) * 1.3 : mix(1.3, -2.3, eo((u - 0.35) / 0.18)); const r = u > 0.9 ? ss((u - 0.9) / 0.4) : 0; p[out] = [mix(w, -0.2, r), so * 0.35]; p.twist = so * (u < 0.35 ? -0.25 : 0.2) * (1 - r); break; }
    case 'nod': p.head = [Math.abs(Math.sin(u * 8)) * 0.28 * k, 0, 0]; break;
    case 'shake_head': p.head = [0, wob(u, 11, 0.42) * k, 0]; break;
    case 'cross_arms': p.aP = [-1.25 * k, -0.62 * k]; p.aN = [-1.15 * k, 0.62 * k]; p.head = [0, 0, 0.12 * k]; break;
    case 'scratch_head': p[out] = [-2.75 * k, so * (0.25 + wob(u, 14, 0.12)) * k]; p.head = [0, 0, -so * 0.18 * k]; break;
    case 'jump': { const b = Math.max(0, Math.sin(u * 6)); p.lift = b * 1.1 * k; p.aP = [-0.4, 1.4 * b]; p.aN = [-0.4, -1.4 * b]; p.lP = -0.5 * b; p.lN = 0.3 * b; break; }
    case 'clap': { const c = Math.abs(Math.sin(u * 9)); p.aP = [-1.3 * k, -0.15 - 0.45 * c]; p.aN = [-1.3 * k, 0.15 + 0.45 * c]; break; }
    case 'type': p.aP = [-1.05 + wob(u, 16, 0.12), -0.18]; p.aN = [-1.05 + wob(u + 0.5, 16, 0.12), 0.18]; p.head = [0.25, 0, 0]; break;
    case 'shock': p.aP = [-0.6 * k, 1.25 * k]; p.aN = [-0.6 * k, -1.25 * k]; p.lean = -0.16 * k; p.head = [-0.15 * k, 0, 0]; break;
    default: break;
  }
  return p;
}
const lerpPose = (a, b, k) => ({ aP: [mix(a.aP[0], b.aP[0], k), mix(a.aP[1], b.aP[1], k)], aN: [mix(a.aN[0], b.aN[0], k), mix(a.aN[1], b.aN[1], k)], lP: mix(a.lP, b.lP, k), lN: mix(a.lN, b.lN, k), head: a.head.map((v, i) => mix(v, b.head[i], k)), lean: mix(a.lean, b.lean, k), twist: mix(a.twist, b.twist, k), lift: mix(a.lift, b.lift, k) });
function applyPose(ch, p) {
  const u = ch.userData; u.aP.rotation.set(p.aP[0], 0, p.aP[1]); u.aN.rotation.set(p.aN[0], 0, p.aN[1]); u.lP.rotation.x = p.lP; u.lN.rotation.x = p.lN;
  u.head.rotation.set(p.head[0], p.head[1], p.head[2]); u.body.rotation.set(p.lean, p.twist, 0); u.body.position.y = p.lift;
}

// ------------------------------------------------------------------ the world
function world() {
  const g = G();
  const sky = cv(16, 512), sx = sky.getContext('2d'), gr = sx.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#5aa6ee'); gr.addColorStop(0.5, '#9fcdf3'); gr.addColorStop(0.8, '#d6e8f6'); gr.addColorStop(1, '#e6eef4'); sx.fillStyle = gr; sx.fillRect(0, 0, 16, 512);
  const dome = new T.Mesh(new T.SphereGeometry(400, 32, 16), new T.MeshBasicMaterial({ map: tex(sky), side: T.BackSide, fog: false })); g.add(dome);
  g.add(box(600, 0.4, 600, '#4c9a3c', 0, -0.6, -60, 0)); // flat Roblox grass
  g.add(studded(40, 26, '#2b6fd6', 0, 0, 2)); // the blue studded platform everyone stands on
  for (const s of [-1, 1]) g.add(studded(0.9, 26.9, '#efe2ad', s * 20.45, 0.45, 2, 0.9), studded(41.8, 0.9, '#efe2ad', 0, 0.45, -11.45 + (s + 1) * 13.45, 0.9)); // cream studded rim
  for (const [x, z] of [[-19.6, -10.6], [19.6, -10.6], [-12, -10.9], [12, -10.9]]) g.add(box(1.8, 1.2, 1.6, '#f2cd2c', x, 0.6, z, 0.03)); // yellow blocks on the rim
  g.add(box(600, 1.2, 8, '#9aa3ab', 0, -0.2, -20, 0)); // a grey road behind the stage
  // rolling green hills and a far wall, faded by the haze
  for (const [x, z, w, h, d] of [[-70, -70, 90, 9, 40], [40, -80, 110, 12, 40], [-10, -120, 160, 18, 40], [95, -55, 40, 7, 30], [-110, -45, 40, 6, 30]]) g.add(box(w, h, d, '#5aa845', x, h / 2 - 0.4, z, 0.6));
  const C = ['#e8433a', '#f2cd2c', '#2fb35a', '#2b6fd6', '#a35cff', '#ff8a2a'];
  for (let i = 0; i < 9; i++) { const x = -52 + i * 13 + ((i * 37) % 5), z = -36 - ((i * 53) % 14), h = 3 + ((i * 29) % 6); g.add(box(4, h, 4, C[i % 6], x, h / 2 - 0.4, z, 0.03)); }
  for (let i = 0; i < 6; i++) g.add(box(3, 0.8, 3, C[(i + 1) % 6], -14 + i * 5.5, 1 + i * 1.3, -26, 0.03)); // an obby
  // a striped pillar like the lobby's
  for (const sx2 of [-23.5, 23.5]) for (let k = 0; k < 7; k++) g.add(box(1.4, 1.4, 1.4, ['#2b6fd6', '#3f8fe0', '#59a9ee', '#8cc7f5', '#2fb35a', '#7dcf52', '#f2cd2c'][k], sx2, 0.3 + k * 1.4, -9.5, 0));
  const tree = (x, z, s = 1) => { const t = G(cyl(0.35 * s, 3.2 * s, '#8a6a4a', x, 1.2 * s, z, 0.35 * s, 12)); const b = sh(new T.Mesh(new T.SphereGeometry(2.1 * s, 24, 16), M('#3f9b3f'))); b.position.set(x, 4.1 * s, z); t.add(b); return t; };
  for (const [x, z, s] of [[-27, -16, 1.1], [28, -15, 1.2], [-36, -5, 1], [36, -3, 1], [-18, -42, 1.5], [16, -46, 1.4], [46, -28, 1.3], [-48, -30, 1.3], [60, -40, 1.6], [-64, -38, 1.5]]) g.add(tree(x, z, s));
  return g;
}

/** The whiteboard: its face is a live canvas the plan draws on (items and red arrows). */
const BW = 14, BH = 7.5, BX = 0, BY = 5.25, BZ = -3.2, PX = 100; // PX canvas pixels per stud
function whiteboard() {
  const g = G(box(BW + 0.8, BH + 0.8, 0.4, '#f7f7f7', 0, 0, -0.25, 0.04)), c = cv(BW * PX, BH * PX);
  const t0 = tex(c), m = new T.MeshPhongMaterial({ map: t0, emissive: 0xffffff, emissiveMap: t0, emissiveIntensity: 0.26, shininess: 12, specular: 0x1a1a1a }), face = new T.Mesh(new T.PlaneGeometry(BW, BH), m); face.receiveShadow = true; g.add(face);
  for (const s of [-1, 1]) g.add(box(0.45, BY + 0.2, 0.45, '#cfd6de', s * (BW / 2 - 0.6), -(BY) / 2 - 0.1, -0.35, 0.06));
  g.add(box(BW * 0.5, 0.2, 0.5, '#c4ccd6', 0, -BH / 2 - 0.3, 0.1, 0.05)); // marker tray
  for (const s of [-1, 1]) g.add(cyl(0.16, 9, '#6e4a2c', s * (BW / 2 - 2.2), BH / 2 + 4.3, -0.5, 0.16, 10)); // wooden poles rising above, as in the original
  g.position.set(BX, BY, BZ); g.userData = { c, m };
  return g;
}
const slot = (at) => [PX * (1.45 + at[0] * 2.78), PX * (1.15 + at[1] * 1.75)]; // board canvas pixel of a grid place
const slotWorld = (at) => { const [px, py] = slot(at); return V(BX - BW / 2 + px / PX, BY + BH / 2 - py / PX, BZ + 0.08); };

// ------------------------------------------------------------------ items (Explorer-style chips and board pictures)
const ICON = {
  Script: ['page', '#7d8590'], LocalScript: ['page', '#3b6bd6', 'person'], ModuleScript: ['page', '#a052d6', 'arrow'], RemoteEvent: ['bolt', '#f08a24'], RemoteFunction: ['bolt', '#a052d6'], BindableEvent: ['bolt', '#e8c22a'],
  Part: ['cube', '#a3a8b0'], Model: ['cubes', '#a3a8b0'], Folder: ['folder', '#e8b74a'], Player: ['person', '#3b8bff'], Humanoid: ['person', '#3fae4f'], Tool: ['tool', '#7d8590'], Sound: ['note', '#3b8bff'],
  ScreenGui: ['screen', '#3fae4f'], TextButton: ['btn', '#3b8bff'], TextLabel: ['txt', '#3b8bff'], Frame: ['frame', '#3b8bff'], IntValue: ['val', '#3b6bd6'], StringValue: ['val', '#a052d6'], BoolValue: ['val', '#3fae4f'],
  Attachment: ['dot', '#3fae4f'], ProximityPrompt: ['key', '#7d8590'], ClickDetector: ['cursor', '#7d8590'], Camera: ['cam', '#7d8590'], ReplicatedStorage: ['store', '#3b8bff'], ServerScriptService: ['store', '#7d8590'], ServerStorage: ['store', '#7d8590'],
  StarterGui: ['screen', '#3fae4f'], StarterPlayer: ['person', '#3b8bff'], Workspace: ['globe', '#3b8bff'], DataStore: ['db', '#3fae4f'], server: ['server', '#5b6472'], client: ['screen', '#3b8bff'],
};
function icon(x, kind, X, Y, s) {
  const [shape, col, extra] = ICON[kind] ?? ['page', '#7d8590']; x.save(); x.translate(X, Y); x.scale(s / 40, s / 40); x.lineJoin = 'round'; x.lineWidth = 3; x.fillStyle = col; x.strokeStyle = col;
  const page = () => { x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(6, 2); x.lineTo(26, 2); x.lineTo(34, 10); x.lineTo(34, 38); x.lineTo(6, 38); x.closePath(); x.fill(); x.stroke(); x.fillStyle = col; for (let i = 0; i < 4; i++) x.fillRect(11, 13 + i * 6, i === 3 ? 10 : 18, 3); };
  if (shape === 'page') { page(); if (extra === 'person') { x.fillStyle = col; x.beginPath(); x.arc(30, 28, 5, 0, 7); x.fill(); x.fillRect(23, 33, 14, 6); } if (extra === 'arrow') { x.fillStyle = col; x.fillRect(24, 26, 12, 12); } }
  else if (shape === 'bolt') { x.beginPath(); x.moveTo(22, 2); x.lineTo(8, 22); x.lineTo(19, 22); x.lineTo(14, 38); x.lineTo(32, 15); x.lineTo(21, 15); x.closePath(); x.fill(); }
  else if (shape === 'cube' || shape === 'cubes') { x.fillStyle = col; x.beginPath(); x.moveTo(20, 4); x.lineTo(36, 12); x.lineTo(36, 30); x.lineTo(20, 38); x.lineTo(4, 30); x.lineTo(4, 12); x.closePath(); x.fill(); x.strokeStyle = '#ffffff'; x.beginPath(); x.moveTo(4, 12); x.lineTo(20, 20); x.lineTo(36, 12); x.moveTo(20, 20); x.lineTo(20, 38); x.stroke(); }
  else if (shape === 'folder') { x.fillRect(3, 10, 34, 24); x.fillRect(3, 6, 14, 6); }
  else if (shape === 'person') { x.beginPath(); x.arc(20, 12, 8, 0, 7); x.fill(); x.beginPath(); x.roundRect(6, 22, 28, 16, 6); x.fill(); }
  else if (shape === 'screen' || shape === 'frame' || shape === 'btn' || shape === 'txt') { x.strokeRect(4, 7, 32, 22); if (shape === 'screen') x.fillRect(15, 31, 10, 5); if (shape === 'btn') x.fillRect(10, 14, 20, 8); if (shape === 'txt') { x.font = 'bold 18px "DejaVu Sans"'; x.fillText('T', 14, 25); } }
  else if (shape === 'val') { x.font = 'bold 22px "DejaVu Sans"'; x.fillText('#', 10, 30); }
  else if (shape === 'store' || shape === 'server' || shape === 'db') { for (let i = 0; i < 3; i++) { x.beginPath(); x.roundRect(5, 5 + i * 11, 30, 9, 3); x.fill(); } x.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) x.fillRect(28, 8 + i * 11, 3, 3); }
  else if (shape === 'note') { x.fillRect(22, 6, 4, 24); x.beginPath(); x.arc(17, 30, 7, 0, 7); x.fill(); }
  else { x.beginPath(); x.arc(20, 20, 13, 0, 7); x.fill(); }
  x.restore();
}
/** Draws one item centred at (X, Y) on a 2D canvas, at scale k. Returns its half width and height. */
function drawItem(x, it, X, Y, k = 1, glow = 0) {
  x.save(); x.translate(X, Y); x.scale(k, k);
  const label = it.label ?? (ICON[it.kind] ? it.kind : ''), kind = it.kind; let hw = 0, hh = 0;
  if (kind === 'button') { x.font = font(44); const w = Math.max(220, x.measureText(label || 'BUTTON').width + 60); hw = w / 2; hh = 46; x.fillStyle = '#1fa2ff'; rrect(x, -hw, -hh, w, hh * 2, 22); x.fill(); x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke(); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label || 'BUTTON', 0, 2); }
  else if (kind === 'coin') { hw = hh = 56; const g = x.createRadialGradient(-14, -16, 6, 0, 0, 56); g.addColorStop(0, '#fff1a0'); g.addColorStop(1, '#e0a51c'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 54, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = '#b67f10'; x.stroke(); x.fillStyle = '#b67f10'; x.font = font(56); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label || '$', 0, 4); }
  else if (kind === 'text' || kind === 'number') { x.font = font(kind === 'number' ? 92 : 52); x.fillStyle = '#1d3b8f'; x.textAlign = 'center'; x.textBaseline = 'middle'; const lines = wrap(x, label, 420); hw = Math.min(230, Math.max(...lines.map((l) => x.measureText(l).width)) / 2 + 10); hh = lines.length * 30 + 10; lines.forEach((l, i) => x.fillText(l, 0, (i - (lines.length - 1) / 2) * 60)); }
  else if (kind === 'check' || kind === 'cross' || kind === 'question') { hw = hh = 52; x.lineCap = 'round'; x.lineWidth = 20; x.strokeStyle = kind === 'check' ? '#21a346' : '#e8312a'; x.beginPath(); if (kind === 'check') { x.moveTo(-40, 0); x.lineTo(-10, 32); x.lineTo(44, -34); x.stroke(); } else if (kind === 'cross') { x.moveTo(-36, -36); x.lineTo(36, 36); x.moveTo(36, -36); x.lineTo(-36, 36); x.stroke(); } else { x.font = font(120); x.fillStyle = '#e8312a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 6); } }
  else { // an Explorer entry: icon + name on a light chip
    x.font = font(40, 'Sans'); const w = x.measureText(label).width + 100; hw = w / 2; hh = 38;
    x.fillStyle = 'rgba(0,0,0,0.18)'; rrect(x, -hw + 4, -hh + 6, w, hh * 2, 12); x.fill(); x.fillStyle = '#f7f8fa'; rrect(x, -hw, -hh, w, hh * 2, 12); x.fill(); x.lineWidth = 3; x.strokeStyle = '#c9cfd8'; x.stroke();
    icon(x, kind, -hw + 14, -22, 44); x.fillStyle = '#1f2328'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(label, -hw + 70, 2);
  }
  if (glow > 0) { x.lineWidth = 10; x.strokeStyle = `rgba(255,214,0,${0.35 + 0.5 * glow})`; rrect(x, -hw - 12, -hh - 12, hw * 2 + 24, hh * 2 + 24, 20); x.stroke(); }
  x.restore(); return [hw * k, hh * k];
}
const itemTex = {};
function chipMesh(it) {
  const key = it.kind + '|' + it.label; if (!itemTex[key]) { const c = cv(640, 220), x = c.getContext('2d'); const [hw, hh] = drawItem(x, it, 320, 110); itemTex[key] = { t: tex(c), w: (hw * 2 + 30) / PX, h: (hh * 2 + 30) / PX }; }
  const d = itemTex[key], m = new T.Mesh(new T.PlaneGeometry(6.4, 2.2), new T.MeshBasicMaterial({ map: d.t, transparent: true, depthWrite: false })); return m;
}

/** A pop-up picture: the item drawn on a small board, hanging from a stick that drops in from above the picture. */
function signOf(it) {
  const c = cv(512, 512), x = c.getContext('2d'), probe = cv(8, 8).getContext('2d'); const [hw, hh] = drawItem(probe, it, 0, 0, 1);
  const w = hw * 2 + 70, h = hh * 2 + 70, k = Math.min(440 / w, 440 / h), bw = (w * k) / 512, bh = (h * k) / 512; // board size as a share of the canvas
  x.clearRect(0, 0, 512, 512); x.fillStyle = '#ffffff'; rrect(x, 256 - (w * k) / 2, 256 - (h * k) / 2, w * k, h * k, 26); x.fill(); x.lineWidth = 10; x.strokeStyle = '#d6dbe2'; x.stroke();
  drawItem(x, it, 256, 256, k);
  const S = 2.6, BW = S * bw, BH = S * bh, g = G(), t = tex(c);
  const face = new T.Mesh(new T.PlaneGeometry(S, S), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.02 })); face.position.z = 0.09; g.add(face);
  g.add(box(BW + 0.12, BH + 0.12, 0.14, '#cfd6de', 0, 0, 0, 0.05)); // the board's back
  const stick = cyl(0.09, 14, '#7a4d2e', 0, BH / 2 + 7, -0.02); stick.castShadow = false; g.add(stick); g.add(box(0.5, 0.16, 0.2, '#6b4226', 0, BH / 2 + 0.05, 0.02, 0.04)); // stick and its clamp
  g.visible = false; g.userData = { h: BH }; return g;
}
// ------------------------------------------------------------------ code cards (Luau, coloured like Studio's light theme)
const KW = new Set(['local', 'function', 'end', 'if', 'then', 'else', 'elseif', 'return', 'for', 'in', 'do', 'while', 'repeat', 'until', 'not', 'and', 'or', 'nil', 'true', 'false', 'break', 'continue', 'type', 'export']);
function tokens(code) {
  const out = []; const re = /(--.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g; let m, prev = '';
  while ((m = re.exec(code))) {
    const [s, com, str, n, id, ws] = m; let c = '#222831';
    if (com) c = '#8a9199'; else if (str) c = '#2f8f3a'; else if (n) c = '#c2650a'; else if (id) c = KW.has(id) ? '#1f3fd1' : prev === ':' || prev === '.' ? '#1d8fd6' : /^[A-Z]/.test(id) && !prev.trim() ? '#b8318a' : '#222831'; else if (!ws && /[()[\]{}]/.test(s)) c = '#b3901f';
    out.push([s, c, id && KW.has(id)]); if (!ws) prev = s;
  }
  return out;
}
function drawCard(x, code, cx, cy, key, wrong) {
  const toks = tokens(code); let px = 52; x.font = font(px, 'Mono'); while (px > 28 && toks.reduce((a, [s]) => a + x.measureText(s).width, 0) > 960) { px -= 2; x.font = font(px, 'Mono'); }
  const w = toks.reduce((a, [s]) => a + x.measureText(s).width, 0) + 56, h = Math.round(px * 1.85); let X = cx - w / 2 + 28;
  x.fillStyle = 'rgba(0,0,0,0.35)'; rrect(x, cx - w / 2 + 6, cy - h / 2 + 8, w, h, 12); x.fill(); x.fillStyle = '#ffffff'; rrect(x, cx - w / 2, cy - h / 2, w, h, 12); x.fill(); if (wrong) { x.lineWidth = 8; x.strokeStyle = '#e8312a'; x.stroke(); x.font = font(34); x.fillStyle = '#e8312a'; x.textAlign = 'right'; x.fillText('BUG', cx + w / 2 - 6, cy - h / 2 - 22); }
  x.textBaseline = 'middle'; x.textAlign = 'left';
  for (const [s, c, bold] of toks) { x.font = font(px, 'Mono'); x.fillStyle = key && s === key ? '#e8312a' : c; x.fillText(s, X, cy + 3); if (bold) x.fillText(s, X + 0.8, cy + 3); X += x.measureText(s).width; }
}

// ------------------------------------------------------------------ boot: build the scene for one plan
let R, scene, renderer, cam, out, ox, glc, chars = {}, board, fly = [], signs = [];
window.boot = (resolved, fonts) => {
  R = resolved;
  for (const [name, b64] of Object.entries(fonts)) { const f = new FontFace(name, `url(data:font/ttf;base64,${b64})`); f.load().then((x) => document.fonts.add(x)); document.fonts.add(f); }
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false); renderer.setPixelRatio(1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.outputColorSpace = T.SRGBColorSpace; renderer.setScissorTest(true);
  glc = renderer.domElement; document.body.appendChild(glc);
  scene = new T.Scene(); scene.fog = new T.Fog('#d3e2ee', 45, 230);
  scene.add(new T.HemisphereLight('#eef5ff', '#8a8f86', 1.45));
  const sun = new T.DirectionalLight('#fffaf0', 1.55); sun.position.set(14, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; scene.add(sun);
  scene.add(world()); board = whiteboard(); scene.add(board);
  for (const w of ['diggy', 'noob']) { chars[w] = r6(w); scene.add(chars[w]); }
  cam = new T.PerspectiveCamera(30, 16 / 9, 0.1, 900);
  out = cv(W, H); ox = out.getContext('2d');
  // flying chips: one per thrown item
  for (const l of R.lines) for (const it of l.add ?? []) if (it.throw) { const m = chipMesh(it); m.visible = false; scene.add(m); fly.push({ it, m, l }); }
  for (const l of R.lines) (l.pop ?? []).forEach((it, k) => { const g = signOf(it); scene.add(g); signs.push({ g, l, k, at: l.t0 + 0.2 + k * 0.4 }); });
};
window.ready = () => document.fonts.ready.then(() => document.fonts.size);

// ------------------------------------------------------------------ what is true at time t
const lineAt = (t) => { let cur = R.lines[0]; for (const l of R.lines) if (l.t0 <= t + 1e-6) cur = l; return cur; };
const shotAt = (t) => R.shots.find((s) => t >= s.t0 - 1e-6 && t < s.t1) ?? R.shots.at(-1);
/** When each item lands on the board: on the word that names it if it is said, else spread over its line. */
const itemTimes = new Map();
function landTime(l, it, k, n) {
  const key = l.i + '|' + it.id; if (itemTimes.has(key)) return itemTimes.get(key);
  const name = String(it.label ?? it.kind).toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, ''); const w = name.length > 2 ? l.words.find((x) => x.w.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(name.slice(0, 6))) : null;
  const t = w ? w.s + 0.05 : l.t0 + (l.t1 - l.t0) * ((k + 0.6) / (n + 0.4)); itemTimes.set(key, t); return t;
}
function boardState(t) {
  const items = new Map(), arrows = [];
  for (const l of R.lines) {
    if (l.t0 > t + 0.5 && !l.add) continue;
    if (l.clear && l.t0 <= t) { items.clear(); arrows.length = 0; }
    for (const r of l.remove ?? []) if (l.t0 <= t) { items.delete(r); for (let i = arrows.length - 1; i >= 0; i--) if (arrows[i].from === r || arrows[i].to === r) arrows.splice(i, 1); }
    const adds = l.add ?? []; adds.forEach((it, k) => { const at = landTime(l, it, k, adds.length); if (at <= t) items.set(it.id, { ...it, since: at }); });
    const lastAdd = adds.length ? Math.max(...adds.map((it, k) => landTime(l, it, k, adds.length))) : l.t0;
    (l.arrows ?? []).forEach((a, k) => { const at = Math.max(lastAdd + 0.25, l.t0 + 0.2) + k * 0.45; if (at <= t) arrows.push({ ...a, since: at }); });
  }
  const now = lineAt(t); return { items, arrows, glow: t >= now.t0 && t <= now.end + 0.3 ? new Set(now.glow ?? []) : new Set() };
}
let boardKey = null;
function drawBoard(t) {
  const st = boardState(t), u = board.userData, x = u.c.getContext('2d');
  const key = [...st.items.values()].map((i) => i.id + Math.min(1, (t - i.since) / 0.35).toFixed(2)).join() + st.arrows.map((a) => a.from + a.to + Math.min(1, (t - a.since) / 0.4).toFixed(2)).join() + [...st.glow].join() + (st.glow.size ? (Math.sin(t * 6) > 0 ? 1 : 0) : '');
  if (key === boardKey) return; boardKey = key;
  x.fillStyle = '#e4e7ec'; x.fillRect(0, 0, u.c.width, u.c.height);
  const box2 = new Map();
  for (const it of st.items.values()) { const k = Math.min(1, (t - it.since) / 0.35), s = it.throw ? (k < 1 ? 0.85 + 0.15 * k : 1) : back(k); const [X, Y] = slot(it.at); box2.set(it.id, [X, Y, ...drawItem(x, it, X, Y, s * 1.6, st.glow.has(it.id) ? 0.5 + 0.5 * Math.sin(t * 6) : 0)]); }
  for (const a of st.arrows) {
    const A = box2.get(a.from), B = box2.get(a.to); if (!A || !B) continue; const k = eo((t - a.since) / 0.4);
    const edge = (P, Q) => { const dx = Q[0] - P[0], dy = Q[1] - P[1], s = Math.min(Math.abs(dx) > 1 ? (P[2] + 18) / Math.abs(dx) : 9, Math.abs(dy) > 1 ? (P[3] + 18) / Math.abs(dy) : 9); return [P[0] + dx * s, P[1] + dy * s]; };
    const p0 = edge(A, B), p1 = edge(B, A), mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0], cu = a.curve ?? 0.25, c = [mx + nx * cu * 0.5, my + ny * cu * 0.5];
    const pt = (s) => [(1 - s) ** 2 * p0[0] + 2 * (1 - s) * s * c[0] + s * s * p1[0], (1 - s) ** 2 * p0[1] + 2 * (1 - s) * s * c[1] + s * s * p1[1]];
    x.strokeStyle = '#e8312a'; x.fillStyle = '#e8312a'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.moveTo(...p0); for (let s = 0.04; s <= k + 1e-6; s += 0.04) x.lineTo(...pt(Math.min(s, k))); x.stroke();
    const e = pt(k), b = pt(Math.max(0, k - 0.06)), ang = Math.atan2(e[1] - b[1], e[0] - b[0]); x.save(); x.translate(...e); x.rotate(ang); x.beginPath(); x.moveTo(16, 0); x.lineTo(-26, -24); x.lineTo(-26, 24); x.closePath(); x.fill(); x.restore();
    if (a.label && k > 0.9) { x.font = font(38); x.fillStyle = '#c0261f'; x.textAlign = 'center'; x.fillText(a.label, c[0], c[1] - 14); }
  }
  u.m.map.needsUpdate = true; u.m.emissiveMap.needsUpdate = true;
}

// ------------------------------------------------------------------ places and cameras for each set
const STAND = {
  lobby: { diggy: [-1.9, 0, 0.2, 0.35], noob: [1.9, 0, 0.6, -0.35] }, close_noob: { diggy: [-1.9, 0, 0.2, 0.35], noob: [1.9, 0, 0.6, -0.35] }, close_diggy: { diggy: [-1.9, 0, 0.2, 0.35], noob: [1.9, 0, 0.6, -0.35] }, wide: { diggy: [-1.9, 0, 0.2, 0.35], noob: [1.9, 0, 0.6, -0.35] },
  board: { diggy: [-4.7, 0, 2.2, 0.3], noob: [4.9, 0, 2.5, -0.32] }, board_close: { diggy: [-4.7, 0, 2.2, 0.3], noob: [4.9, 0, 2.5, -0.32] }, board_angle: { diggy: [-8.2, 0, 0.6, 0.65], noob: [8.6, 0, 0.3, -0.65] },
};
function camFor(set, u, focus) {
  // u = seconds into the shot; returns [position, target, fov]
  const d = Math.min(u, 8) / 8;
  switch (set) {
    case 'close_noob': return [V(3.0 - d * 0.3, 4.5, 9.4 - d * 0.6), V(1.9, 3.7, 0.6), 30];
    case 'close_diggy': return [V(-3.0 + d * 0.3, 4.5, 8.2 - d * 0.6), V(-1.9, 3.9, 0.2), 30];
    case 'wide': return [V(9 - d * 2, 10 - d, 21), V(0, 2.4, 0), 34];
    case 'board': return [V(0, 5.2, 23.5 - d * 1.2), V(0, 4.4, -1.2), 33];
    case 'board_close': { const f = focus ?? V(0, 5.2, BZ); return [V(f.x * 0.5, f.y + 0.2, BZ + 15 - d * 0.8), V(f.x * 0.55, f.y - 0.4, BZ), 34]; }
    case 'board_angle': return [V(-7.5 + d * 0.6, 6.4, 20.5), V(1.6, 4.6, -2.5), 38];
    default: return [V(0, 4.3, 11.2 - d * 0.9), V(0, 3.25, 0.2), 30];
  }
}

// ------------------------------------------------------------------ the 2D layer: title, captions, code cards, pops, closing line
function chunks(l) { // a caption at a time: at most 7 words, split where the speaker pauses
  const out = []; let cur = [];
  for (const w of l.words) { cur.push(w); if (cur.length >= 7 || (/[.,!?;:]$/.test(w.w) && cur.length >= 3)) { out.push(cur); cur = []; } }
  if (cur.length) { if (cur.length < 3 && out.length) out[out.length - 1].push(...cur); else out.push(cur); }
  return out.map((ws) => ({ text: ws.map((w) => w.w).join(' '), s: ws[0].s, e: ws.at(-1).e }));
}
function overlay(t, band, shot) {
  const x = ox, l = lineAt(t), top = band.y, bot = band.y + band.h;
  // title (first shot)
  if (t < R.titleUntil + 0.25) { const a = cl((R.titleUntil + 0.25 - t) / 0.25); x.globalAlpha = a; x.font = font(78, 'Mono'); x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const lines = wrap(x, R.plan.title, 960); lines.forEach((s, i) => x.fillText(s, W / 2, top - 70 - (lines.length - 1 - i) * 92)); x.globalAlpha = 1; }
  // code cards: the latest code of this shot, sliding in from its bar
  let code = null, since = 0; for (const r of R.lines) { if (r.shot !== shot || r.t0 > t) continue; if (r.code) { code = r.code; since = r.t0; } }
  let capY = bot + 110;
  if (code) {
    const k = back((t - since) / 0.32);
    if (code.top) drawCard(x, code.top, W / 2, mix(-120, top - 95, k), code.key, code.wrong === 'top');
    if (code.bottom) { drawCard(x, code.bottom, W / 2, mix(H + 120, bot + 95, k), code.key, code.wrong === 'bottom'); capY = bot + 245; }
  }
  // caption: the phrase being said, in the speaker's colour
  const cur = t <= l.end + 0.05 ? chunks(l).find((c, i, a) => t >= c.s - 0.04 && (t < (a[i + 1]?.s ?? l.end + 0.05))) : null;
  if (cur && t >= l.t0 - 0.02) { x.font = font(60); x.fillStyle = COL[l.who]; x.textAlign = 'center'; x.textBaseline = 'middle'; const lines = wrap(x, cur.text, 900); lines.forEach((s, i) => x.fillText(s, W / 2, capY + i * 74)); }
  // closing line over the last shot
  if (t >= R.endAt) { const k = back((t - R.endAt) / 0.35); x.save(); x.translate(W / 2, top + band.h * 0.5); x.scale(k, k); x.font = font(88); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const lines = wrap(x, R.plan.end, 880); lines.forEach((s, i) => { const y = (i - (lines.length - 1) / 2) * 100; x.lineWidth = 16; x.strokeStyle = '#000000'; x.strokeText(s, 0, y); x.fillStyle = '#ffffff'; x.fillText(s, 0, y); }); x.restore(); }
}

// ------------------------------------------------------------------ one frame
const faceOf = (who, l, t) => (l.face?.[who]) ?? (l.who === who ? 'smile' : 'smile');
function pose(who, t, shotSet) {
  const lines = R.lines, i = lines.indexOf(lineAt(t)), l = lines[i], other = who === 'diggy' ? 'noob' : 'diggy';
  const st = STAND[shotSet][who], ot = STAND[shotSet][other], side = TALL.has(shotSet) ? Math.sign(-st[0]) || 1 : Math.sign(ot[0] - st[0]) || 1;
  const mv = (r) => r[who] ?? (r.who === who ? (r.add?.some((a) => a.throw) && who === 'diggy' ? 'throw' : 'talk') : 'idle');
  const u = t - l.t0, D = Math.max(0.5, l.end - l.t0); let p = movePose(mv(l), mv(l) === 'throw' ? throwU(l, t) : u, D, side);
  if (i > 0 && u < 0.22) { const pl = lines[i - 1]; p = lerpPose(movePose(mv(pl), pl.end - pl.t0, pl.end - pl.t0, side), p, ss(u / 0.22)); }
  return p;
}
/** A throw is timed so the item leaves the hand 0.45 s before it lands on the board. */
function throwU(l, t) { const f = fly.find((x) => x.l === l); if (!f) return t - l.t0; const k = (l.add ?? []).indexOf(f.it), land = landTime(l, f.it, k, l.add.length); return t - (land - 0.45 - 0.35); }

window.frame = (t, q = 0.92) => {
  const shot = shotAt(t), si = R.shots.indexOf(shot), set = shot.set, band = TALL.has(set) ? BAND.tall : BAND.wide, l = lineAt(t);
  // characters
  for (const who of ['diggy', 'noob']) {
    const c = chars[who], st = STAND[set][who]; c.position.set(st[0], st[1], st[2]); c.rotation.y = st[3] + (l.who === who && !TALL.has(set) ? -st[3] * 0.4 : 0);
    applyPose(c, pose(who, t, set));
    const speaking = l.who === who && t >= l.t0 && t <= l.t1 && l.words.some((w) => t >= w.s && t <= w.e), open = speaking && Math.sin(t * 26 + (who === 'noob' ? 1 : 0)) > -0.2 ? 1 : 0;
    c.userData.faceM.map = drawFace(faceOf(who, l, t), c.userData.L.face, open, c.userData.L.ink);
  }
  board.visible = TALL.has(set); if (board.visible) drawBoard(t);
  // thrown chips in the air
  for (const f of fly) {
    const k = (f.l.add ?? []).indexOf(f.it), land = landTime(f.l, f.it, k, f.l.add.length), a = (t - (land - 0.45)) / 0.45;
    f.m.visible = board.visible && a > 0 && a < 1; if (!f.m.visible) continue;
    const hand = chars.diggy.userData.aP.localToWorld(V(0, -2, 0)), to = slotWorld(f.it.at), p = hand.clone().lerp(to, eo(a)); p.y += Math.sin(a * Math.PI) * 1.4; f.m.position.copy(p); f.m.scale.setScalar(0.35 + 0.6 * a); f.m.rotation.z = (1 - a) * 2.4; f.m.lookAt(cam.position);
  }
  // camera
  let focus = null; if (set === 'board_close') { const st = boardState(t); const last = [...st.items.values()].sort((a, b) => b.since - a.since)[0]; if (last) focus = slotWorld(last.at); }
  const [pos, tgt, fov] = camFor(set, t - shot.t0, focus);
  // a shot with pop-up pictures leaves room above the heads for them
  if (!TALL.has(set) && signs.some((p) => p.l.shot === si)) { pos.sub(tgt).multiplyScalar(1.22).add(tgt); pos.y += 0.9; tgt.y += 0.9; }
  cam.position.copy(pos); cam.fov = fov; cam.aspect = W / band.h; cam.updateProjectionMatrix(); cam.lookAt(tgt);
  // pop-up pictures: dropped in on their stick beside the speaker, swinging a little, kept for the rest of the shot.
  // Placed in the picture (not in the world), so every shot frames them: beside the speaker, then the other side, then the middle.
  cam.updateMatrixWorld();
  for (const p of signs) {
    p.g.visible = !TALL.has(set) && p.l.shot === si && t >= p.at; if (!p.g.visible) continue;
    const head = chars[p.l.who].position.clone().add(V(0, 4.6, 0)), side = head.clone().project(cam).x >= 0 ? 1 : -1;
    const [nx, ny] = [[0.62 * side, 0.6], [-0.62 * side, 0.6], [0, 0.66]][p.k % 3], d = cam.position.distanceTo(head) - 1.6;
    const dir = V(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize(), visH = 2 * d * Math.tan((cam.fov * Math.PI) / 360), sc = (0.2 * visH) / Math.max(p.g.userData.h, 1.2);
    const u = t - p.at, drop = back(u / 0.45), spot = cam.position.clone().add(dir.multiplyScalar(d));
    p.g.scale.setScalar(sc); p.g.position.copy(spot); p.g.position.y += (1 - drop) * visH * 0.8; p.g.lookAt(V(cam.position.x, p.g.position.y, cam.position.z)); p.g.rotateZ(Math.sin(u * 7) * 0.12 * Math.exp(-u * 2.2));
  }
  // draw: black frame, scene in its band (WebGL y is from the bottom)
  renderer.setScissor(0, 0, W, H); renderer.setViewport(0, 0, W, H); renderer.setClearColor('#000000'); renderer.clear();
  const gy = H - band.y - band.h; renderer.setScissor(0, gy, W, band.h); renderer.setViewport(0, gy, W, band.h); renderer.render(scene, cam);
  ox.fillStyle = '#000000'; ox.fillRect(0, 0, W, H); ox.drawImage(glc, 0, 0); overlay(t, band, si);
  return out.toDataURL('image/jpeg', q);
};
