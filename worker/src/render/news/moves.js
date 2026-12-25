// How Moo News characters move and feel: expressions, poses, gestures, walks and invented moves, all blended.
// Everything is a pure function of time, so any frame can be drawn on its own. Angles are degrees.
//   arm = [forward, out, elbow bend, inward twist]   leg = [forward, out, knee bend]
//   up (waist) = [lean forward, twist, tilt]   hd (head) = [nod down, turn, tilt]   ro (whole body) = [x, y, z, pitch, yaw, roll]
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const S = Math.sin, PI = Math.PI, mix = (a, b, k) => a + (b - a) * k;
/** 0 to 1 with a small overshoot that settles: what makes a move feel alive. */
export const spring = (u, d = 0.34) => { if (u <= 0) return 0; const x = u / d; return x > 3 ? 1 : 1 - Math.exp(-4.2 * x) * Math.cos(4.4 * x); };
/** Fades a gesture in and out again. */
const env = (u, dur, a = 0.16, b = 0.22) => Math.min(ss(u / Math.min(a, dur / 3)), ss((dur - u) / Math.min(b, dur / 3)));
const near = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return a + d; };

// ------------------------------------------------------------------ expressions
// open: eyelids 0-1 (one per eye) · size: eye size · px, py: where the pupils look · pupil: radius · brow: height · slant: + worried, - angry
// skew: one brow up · curve: + smile, - frown · mouth: width · gape: how far it is open · side: crooked · wave: trembling lip
const N = { oL: 1, oR: 1, size: 30, px: 0, py: 0, pupil: 14, brow: 0, slant: 0, skew: 0, curve: 0, mouth: 30, gape: 0, side: 0, wave: 0, teeth: 0, tongue: 0, arc: -1, blush: 0, red: 0, blue: 0, sweat: 0, tears: 0, spiral: 0, heart: 0, noeyes: 0 };
const X = (o) => ({ ...N, ...o });
export const FACES = {
  deadpan: X({ oL: 0.86, oR: 0.86, pupil: 13 }), happy: X({ curve: 24, mouth: 42, gape: 24, teeth: 1, brow: 7, blush: 0.5 }), worry: X({ size: 33, slant: 15, brow: 6, curve: -8, wave: 7, mouth: 32, sweat: 1 }),
  scared: X({ size: 43, pupil: 9, slant: 15, brow: 17, mouth: 36, gape: 38, curve: -10, blue: 0.75, sweat: 1, teeth: 1 }), awe: X({ size: 43, pupil: 17, brow: 20, slant: 5, mouth: 17, gape: 28 }), smirk: X({ oL: 0.62, oR: 0.62, px: 9, skew: 9, slant: -5, curve: 9, mouth: 36, side: 14 }),
  angry: X({ oL: 0.72, oR: 0.72, pupil: 11, slant: -20, brow: -13, curve: -16, mouth: 38, gape: 12, teeth: 2, red: 0.7 }), sad: X({ oL: 0.78, oR: 0.78, py: 8, pupil: 16, slant: 19, brow: 4, curve: -20, mouth: 28, tears: 0.45 }), calm: X({ oL: 0, oR: 0, curve: 11, mouth: 24 }),
  relief: X({ oL: 0, oR: 0, arc: 1, brow: 8, slant: 6, curve: 22, mouth: 36, gape: 14, teeth: 1, blush: 0.6 }), side_l: X({ oL: 0.72, oR: 0.72, px: -17, py: 2, skew: -6 }), side_r: X({ oL: 0.72, oR: 0.72, px: 17, py: 2, skew: 6 }), look_up: X({ py: -17, brow: 14, mouth: 14, gape: 14 }),
  strain: X({ oL: 0.14, oR: 0.14, slant: -13, brow: -14, mouth: 38, gape: 15, teeth: 2, red: 1, sweat: 1, wave: 3 }), asleep: X({ oL: 0, oR: 0, mouth: 12, gape: 13 }), shout: X({ oL: 0.85, oR: 0.85, size: 34, pupil: 11, slant: -14, brow: -4, mouth: 46, gape: 62, tongue: 1, teeth: 1, red: 0.45 }),
  laugh: X({ oL: 0, oR: 0, arc: 1, brow: 13, curve: 30, mouth: 48, gape: 46, teeth: 1, tongue: 1, blush: 0.8 }), cry: X({ oL: 0, oR: 0, arc: 1, slant: 21, brow: 5, curve: -22, mouth: 38, gape: 34, wave: 4, tears: 1, red: 0.3 }), shock: X({ size: 47, pupil: 7, brow: 25, mouth: 30, gape: 66, blue: 0.3 }),
  suspicious: X({ oL: 0.36, oR: 0.62, px: 7, skew: 13, slant: -9, curve: -7, mouth: 28, side: -9 }), confused: X({ skew: 15, oL: 0.72, oR: 1, slant: 5, curve: -7, mouth: 24, side: 11, px: -5, py: -5 }), nervous: X({ size: 34, pupil: 10, slant: 13, brow: 9, curve: 13, mouth: 42, gape: 15, teeth: 2, sweat: 1 }),
  disgusted: X({ oL: 0.42, oR: 0.42, slant: -7, skew: 6, brow: -8, curve: -17, mouth: 34, gape: 14, tongue: 1, side: 9 }), proud: X({ oL: 0, oR: 0, arc: 1, brow: 12, curve: 17, mouth: 36, side: 5 }), bored: X({ oL: 0.4, oR: 0.4, py: 5, brow: -3, mouth: 27, curve: -4 }),
  embarrassed: X({ px: 13, py: 9, slant: 13, brow: 5, curve: 7, wave: 5, mouth: 26, blush: 1.4, red: 0.35, sweat: 1 }), wink: X({ oL: 1, oR: 0, arc: 1, brow: 8, curve: 21, mouth: 36, side: 9, gape: 7 }), dizzy: X({ size: 36, spiral: 1, slant: 9, curve: -6, wave: 9, mouth: 32, gape: 9 }), love: X({ size: 38, heart: 1, brow: 14, curve: 24, mouth: 36, gape: 19, blush: 1 }),
};
/** The expression at one moment: a blend through every change so far, with blinks and small eye darts on top. */
export function feel(changes, t, n) {
  const f = { ...(FACES[changes[0][0]] ?? FACES.deadpan) }; let last = 9;
  for (const [name, u] of changes.slice(1)) { const g = FACES[name] ?? FACES.deadpan, k = spring(u, 0.17); for (const q in f) f[q] = ['spiral', 'heart', 'arc'].includes(q) ? (u > 0.05 ? g[q] : f[q]) : mix(f[q], g[q], k); last = u; }
  const beat = 2.9 + (n % 1.3), b = (t + n * 1.37) % beat; let lid = b < 0.15 ? Math.abs(b / 0.075 - 1) : 1; if (last < 0.09) lid = Math.min(lid, 0.35 + last * 7); f.oL = cl(f.oL * lid, 0, 1); f.oR = cl(f.oR * lid, 0, 1);
  const j = Math.floor((t + n) / 1.25), h = (k) => { const v = S(k * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v) - 0.5; }, m = ss(((t + n) / 1.25 - j) / 0.09); f.px += 3.2 * mix(h(j - 1), h(j), m); f.py += 2 * mix(h(j + 0.5), h(j + 1.5), m);
  if (f.size > 40) { f.px += 1.1 * S(t * 43 + n); f.py += 0.9 * S(t * 37 + n); } if (f.gape > 20) f.gape *= 1 + 0.05 * S(t * 15 + n); f.t = t + n; return f;
}
const INK = '#17131c';
export function drawFace(x, f) {
  x.clearRect(0, 0, 256, 256); x.lineCap = x.lineJoin = 'round';
  const wash = (c, a, y0, y1) => { if (a < 0.02) return; const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(${c},${Math.min(0.6, a * 0.55)})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.beginPath(); x.roundRect(12, 12, 232, 226, 62); x.fill(); };
  wash('52,84,190', f.blue, 0, 170); wash('214,30,24', f.red, 236, 20);
  if (f.blush > 0.03) for (const s of [-1, 1]) { x.fillStyle = `rgba(240,86,96,${Math.min(0.62, f.blush * 0.42)})`; x.beginPath(); x.ellipse(128 + s * 88, 158, 25, 15, 0, 0, 7); x.fill(); }
  for (const s of [-1, 1]) {
    const o = s < 0 ? f.oL : f.oR, ex = 128 + s * 51, ey = 106; if (f.noeyes) continue; const rx = f.size * 0.88, ry = f.size * 1.12; x.strokeStyle = INK;
    if (o < 0.1) { x.lineWidth = 11; x.beginPath(); f.arc > 0 ? x.arc(ex, ey + 12, 24, 3.4, 6.02) : x.arc(ex, ey - 6, 23, 0.32, 2.82); x.stroke(); }
    else {
      const lid = ey - ry + (1 - o) * ry * 1.7; x.save(); x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, 7); x.clip(); x.fillStyle = '#fff'; x.fillRect(ex - 60, lid, 120, 150);
      x.beginPath(); x.rect(ex - 60, lid, 120, 150); x.clip(); x.fillStyle = INK;
      if (f.spiral) { x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 46; i++) { const a = i * 0.36 + f.t * 7 * s, r = i * 0.66; x[i ? 'lineTo' : 'moveTo'](ex + Math.cos(a) * r, ey + S(a) * r); } x.stroke(); }
      else if (f.heart) { const q = f.size * 0.72 * (1 + 0.08 * S(f.t * 9)); x.fillStyle = '#e8263c'; x.beginPath(); x.moveTo(ex, ey + q); x.bezierCurveTo(ex - q * 1.7, ey - q * 0.2, ex - q * 0.7, ey - q * 1.2, ex, ey - q * 0.35); x.bezierCurveTo(ex + q * 0.7, ey - q * 1.2, ex + q * 1.7, ey - q * 0.2, ex, ey + q); x.fill(); }
      else { const pxx = ex + f.px, py = ey + f.py + (1 - o) * 7; x.beginPath(); x.arc(pxx, py, f.pupil, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(pxx + f.pupil * 0.36, py - f.pupil * 0.4, f.pupil * 0.34, 0, 7); x.fill(); }
      x.restore(); x.lineWidth = 7; x.save(); x.beginPath(); x.rect(ex - 70, lid - 3.5, 140, 170); x.clip(); x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, 7); x.stroke(); x.restore();
      if (o < 0.95) { const h = Math.sqrt(Math.max(0, 1 - ((lid - ey) / ry) ** 2)) * rx; x.lineWidth = 9; x.beginPath(); x.moveTo(ex - h, lid); x.lineTo(ex + h, lid); x.stroke(); }
    }
    const by = 50 - f.brow * 0.9 + s * -f.skew; x.strokeStyle = '#3a2418'; x.lineWidth = 14; x.beginPath(); x.moveTo(ex - s * 25, Math.max(9, by - f.slant)); x.quadraticCurveTo(ex, Math.max(8, by - 5), ex + s * 25, Math.max(9, by + f.slant)); x.stroke();
  }
  { const y = 192 - f.curve * 0.15, w = f.mouth * 1.12, L = [128 - w, y - f.curve * 0.5 + f.side * 0.8], Rr = [128 + w, y - f.curve * 0.5 - f.side * 0.8], g = f.gape; x.strokeStyle = INK; x.lineWidth = 9;
    if (g < 3) { x.beginPath(); x.moveTo(...L); for (let i = 1; i <= 14; i++) { const k = i / 14; x.lineTo(mix(L[0], Rr[0], k), mix(L[1], Rr[1], k) + 4 * k * (1 - k) * f.curve + f.wave * S(k * 12.6 + f.t * 11)); } x.stroke(); }
    else {
      const top = y - g * 0.32 + f.curve * 0.25, bot = y + g * 1.12 + f.curve * 0.7, p = () => { x.beginPath(); x.moveTo(...L); x.bezierCurveTo(128 - w * 0.6, top, 128 + w * 0.6, top, ...Rr); x.bezierCurveTo(128 + w * 1.02, bot + f.wave * S(f.t * 14), 128 - w * 1.02, bot - f.wave * S(f.t * 14), ...L); x.closePath(); };
      p(); x.fillStyle = '#5b1424'; x.fill(); x.save(); p(); x.clip(); if (f.tongue > 0.4) { x.fillStyle = '#e8606e'; x.beginPath(); x.ellipse(128, y + g * 0.78, w * 0.62, g * 0.36, 0, 0, 7); x.fill(); }
      if (f.teeth > 1.4) { x.fillStyle = '#fff'; x.fillRect(60, 100, 140, 160); x.lineWidth = 4; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(128 + i * 15, 130); x.lineTo(128 + i * 15, 255); x.stroke(); } x.beginPath(); x.moveTo(60, y + g * 0.35); x.lineTo(200, y + g * 0.35); x.stroke(); } else if (f.teeth > 0.4) { x.fillStyle = '#fff'; x.fillRect(60, 100, 140, y - 100 + g * 0.08 + Math.min(4, f.curve * 0.2)); }
      x.restore(); x.lineWidth = 9; p(); x.stroke();
    } }
  const drop = (X0, Y0, r, a) => { x.globalAlpha = cl(a); x.fillStyle = '#7fd0ff'; x.strokeStyle = '#2b7fc4'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(X0, Y0 - r * 1.8); x.quadraticCurveTo(X0 + r * 1.3, Y0, X0, Y0 + r); x.quadraticCurveTo(X0 - r * 1.3, Y0, X0, Y0 - r * 1.8); x.fill(); x.stroke(); x.globalAlpha = 1; };
  if (f.sweat > 0.3) { const k = (f.t * 0.75) % 1; drop(226, 56 + k * 66, 12, (1 - k) * 2.4 * f.sweat); }
  if (f.tears > 0.7) for (const s of [-1, 1]) { x.fillStyle = 'rgba(120,200,255,.92)'; x.beginPath(); x.moveTo(128 + s * 62, 122); x.lineTo(128 + s * 88, 122); x.lineTo(128 + s * (94 + 3 * S(f.t * 13)), 256); x.lineTo(128 + s * (62 + 3 * S(f.t * 11)), 256); x.fill(); for (let i = 0; i < 2; i++) { const k = (f.t * 1.7 + i / 2) % 1; x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(128 + s * 76 - 4, 122 + k * 120, 8, 18); } } else if (f.tears > 0.2) { const k = (f.t * 0.6) % 1; drop(128 + 72, 140 + k * 74, 10, (1 - k) * 2.5); }
}

// ------------------------------------------------------------------ poses
const both = (a, l, more = {}) => ({ aL: a, aR: a, ...(l ? { lL: l, lR: l } : {}), ...more });
export const POSES = {
  stand: () => ({}), sit: () => ({ ...both([34, 2, 34, 12], [88, 5, 82]), up: [2, 0, 0], y: -0.24, air: 1 }), lie: () => ({ ...both([0, 16, 8, 0], [0, 6, 6]), air: 1, lie: 1 }), kneel: () => ({ lL: [80, 4, 84], lR: [-6, 4, 86], aL: [38, 0, 40, 10], aR: [8, 8, 20, 0] }),
  arms_up: (t) => ({ aL: [0, 158 + 6 * S(t * 8), 18, 0], aR: [0, 158 - 6 * S(t * 8 + 1), 18, 0], up: [-4, 0, 0] }), panic: (t) => ({ aL: [16 * S(t * 19), 145 + 18 * S(t * 16), 50 + 24 * S(t * 21), 0], aR: [16 * S(t * 18 + 2), 145 + 18 * S(t * 17 + 1), 50 + 24 * S(t * 20 + 2), 0], up: [0, 9 * S(t * 13), 5 * S(t * 11)], hd: [0, 16 * S(t * 12), 0], lL: [12 + 12 * S(t * 18), 3, 24 + 22 * S(t * 18)], lR: [12 - 12 * S(t * 18), 3, 24 - 22 * S(t * 18)] }),
  point_l: () => ({ aL: [10, 88, 2, 0], up: [0, 8, 4], hd: [0, -22, 0], finger: 1 }), point_r: () => ({ aR: [10, 88, 2, 0], up: [0, -8, -4], hd: [0, 22, 0], finger: 2 }), point: () => ({ aR: [88, -4, 2, 0], up: [7, 10, 0], finger: 2 }),
  hold: () => both([48, -3, 58, 12]), mic: () => ({ aR: [52, -4, 88, 34], up: [3, 4, 0] }), think: () => ({ aR: [72, -12, 98, 48], aL: [44, -2, 92, 84], hd: [-5, 10, 8], up: [2, -5, 0] }), crossed: () => ({ aL: [50, -20, 94, 88], aR: [76, -20, 94, 88], up: [-5, 0, 0], lR: [0, 7, 0] }),
  pull: (t) => ({ ...both([82, -4, 16 + 9 * S(t * 7), 4]), up: [-17 + 6 * S(t * 7), 0, 0], lL: [34, 4, 30], lR: [-10, 4, 24] }), push: (t) => ({ ...both([86, -2, 14 + 5 * S(t * 8), 0]), up: [23, 0, 0], lL: [36, 2, 34], lR: [-28, 2, 6] }), thumbs_up: () => ({ aR: [54, 8, 62, 6], hd: [0, 0, 6], thumb: 1 }),
  hips: () => ({ ...both([-16, 38, 78, 88]), up: [-6, 0, 0], lL: [0, 7, 0], lR: [0, 7, 0] }), shrug: () => ({ ...both([14, 32, 98, -58]), sh: 0.12, hd: [2, 0, 12] }), facepalm: () => ({ aR: [106, -18, 60, 44], up: [8, 0, 0], hd: [16, 0, 4] }), hands_on_head: () => ({ ...both([18, 108, 128, 0]), up: [-3, 0, 0] }),
  cover_mouth: () => ({ ...both([68, -14, 74, 50]), sh: 0.06, up: [-3, 0, 0] }), cover_eyes: () => ({ ...both([106, -14, 60, 40]), up: [6, 0, 0], hd: [8, 0, 0] }), crouch: () => ({ ...both([42, 2, 46, 14], [72, 9, 112]), up: [22, 0, 0], hd: [-16, 0, 0] }), lean_back: () => ({ ...both([22, 24, 28, 0]), up: [-23, 0, 0], hd: [6, 0, 0], lR: [18, 3, 4] }),
  slump: () => ({ ...both([14, -2, 6, 0]), up: [19, 0, 0], hd: [24, 0, 4], sh: -0.05, lL: [8, 2, 14], lR: [8, 2, 14] }), salute: () => ({ aR: [28, 82, 128, 22], up: [-4, 0, 0] }), flex: (t) => ({ ...both([0, 88, 112 + 9 * S(t * 7), -88]), up: [-6, 0, 0], lL: [0, 9, 0], lR: [0, 9, 0] }), pray: () => ({ ...both([42, -10, 80, 44]), hd: [12, 0, 0] }), reach: () => ({ ...both([112, 2, 6, 0]), up: [15, 0, 0], hd: [-12, 0, 0] }),
  surrender: (t) => ({ ...both([4, 92, 84 + 3 * S(t * 15), -88]), up: [-6, 0, 0], sh: 0.05 }), lounge: () => ({ aL: [8, 112, 126, 0], aR: [22, 14, 34, 20], lL: [74, 5, 18], lR: [80, -5, 12], up: [-24, 0, 0], hd: [14, 0, 0], y: -0.24, air: 1 }), sneak: () => ({ ...both([58, 4, 92, 0]), up: [23, 0, 0], hd: [-14, 0, 0], lL: [34, 2, 52], lR: [18, 2, 48] }), type: (t) => ({ aL: [40 + 3 * S(t * 24), -4, 54, 12], aR: [40 + 3 * S(t * 27 + 2), -4, 54, 12], up: [7, 0, 0], hd: [9, 0, 0] }), drive: (t) => ({ aL: [68 + 6 * S(t * 2.2), -6, 22, 6], aR: [68 - 6 * S(t * 2.2), -6, 22, 6], lL: [78, 5, 50], lR: [78, 5, 50], y: -0.24, air: 1 }),
};
/** What a feeling does to a body that is only standing there. */
const BODY = {
  scared: { aL: [38, 14, 104, 12], aR: [38, 14, 104, 12], up: [-11, 0, 0], sh: 0.1, lL: [12, 2, 22], lR: [12, 2, 22] }, shock: { aL: [12, 34, 44, 0], aR: [12, 34, 44, 0], up: [-14, 0, 0], hd: [-7, 0, 0], sh: 0.08 }, awe: { aL: [8, 16, 22, 0], aR: [8, 16, 22, 0], up: [-6, 0, 0], hd: [-9, 0, 0] }, worry: { aL: [32, -4, 74, 50], aR: [32, -4, 74, 50], up: [5, 0, 0], sh: 0.06 }, nervous: { aL: [30, -4, 70, 52], aR: [30, -4, 70, 52], up: [3, 0, 0], sh: 0.09, lL: [0, -3, 0], lR: [0, -3, 0] },
  sad: { aL: [10, -2, 6, 0], aR: [10, -2, 6, 0], up: [15, 0, 0], hd: [18, 0, 5], sh: -0.05 }, cry: { aL: [22, 0, 30, 10], aR: [22, 0, 30, 10], up: [13, 0, 0], hd: [-6, 0, 0], sh: 0.05 }, angry: { aL: [-9, 17, 36, 0], aR: [-9, 17, 36, 0], up: [11, 0, 0], hd: [7, 0, 0], sh: 0.08, lL: [0, 7, 0], lR: [0, 7, 0] }, shout: { aL: [-14, 25, 34, 0], aR: [-14, 25, 34, 0], up: [15, 0, 0], hd: [-9, 0, 0], sh: 0.06 },
  proud: { aL: [-16, 38, 78, 88], aR: [-16, 38, 78, 88], up: [-10, 0, 0], hd: [-9, 0, 0] }, happy: { aL: [6, 14, 26, 0], aR: [6, 14, 26, 0], up: [-3, 0, 0], hd: [-3, 0, 4] }, laugh: { aL: [34, 0, 78, 56], aR: [34, 0, 78, 56], up: [-9, 0, 0], hd: [-12, 0, 0] }, suspicious: { up: [9, -9, 0], hd: [5, 13, 4] }, confused: { hd: [0, 0, 15], aR: [18, 88, 132, 0] }, disgusted: { up: [-13, 0, 0], hd: [0, -13, 0], aL: [62, 10, 74, -14], aR: [62, 10, 74, -14] },
  embarrassed: { up: [5, 0, 0], hd: [13, 13, 5], aL: [12, -4, 32, 44], aR: [18, 92, 132, 0], sh: 0.06 }, bored: { up: [9, 0, 4], hd: [9, 0, 11], sh: -0.05 }, dizzy: { aL: [8, 32, 18, 0], aR: [8, 32, 18, 0] }, love: { aL: [44, -10, 88, 44], aR: [44, -10, 88, 44], hd: [0, 0, 9] }, relief: { up: [4, 0, 0], sh: -0.05, hd: [-5, 0, 0] }, look_up: { hd: [-20, 0, 0], up: [-5, 0, 0] }, side_l: { hd: [0, -13, 0] }, side_r: { hd: [0, 13, 0] }, smirk: { hd: [0, 0, 6], up: [-3, 5, 0] }, asleep: { up: [9, 0, 0], hd: [22, 0, 9] }, strain: { up: [8, 0, 0], sh: 0.1, aL: [6, 18, 50, 0], aR: [6, 18, 50, 0] },
};

// ------------------------------------------------------------------ gestures: (seconds in, 0-1 progress, length) -> joints, with "face" worn while it lasts
export const GESTURES = {
  clap: (u) => { const q = 0.5 + 0.5 * S(u * 21); return { ...both([56, 13 - 20 * q, 48, 24 + 16 * q]), up: [3 * q, 0, 0], y: 0.02 * q }; }, laugh: (u) => ({ face: 'laugh', ...both([34, 0, 78 + 6 * S(u * 19), 56]), up: [-8 + 8 * S(u * 19), 0, 3 * S(u * 5)], hd: [-15 + 6 * S(u * 19 + 1), 0, 0], lL: [8, 2, 12], lR: [8, 2, 12] }), cry: (u) => ({ face: 'cry', ...both([22, 2, 30, 10]), up: [13 + 3 * S(u * 15), 0, 0], hd: [-8 + 4 * S(u * 15), 0, 0], sh: 0.05 + 0.04 * S(u * 15) }),
  rub_face: (u) => ({ aL: [76 + 10 * S(u * 13), 4, 84 + 8 * S(u * 13 + 1), 30], aR: [76 + 10 * S(u * 13 + PI), 4, 84 + 8 * S(u * 13 + 1 + PI), 30], up: [3, 0, 2 * S(u * 13)], hd: [-3, 0, 5 * S(u * 13)] }),
  shrug: (u) => ({ ...POSES.shrug(u), sh: 0.12 + 0.03 * S(u * 6) }), facepalm: (u) => ({ ...POSES.facepalm(u), hd: [16 + 3 * S(u * 2), 9 * S(u * 7) * ss(u - 0.4), 4] }), bow: (u, k) => ({ aL: [16, 2, 60, 74], aR: [-10, 14, 10, 0], up: [58 * S(PI * k) ** 0.6, 0, 0], hd: [12, 0, 0] }), salute: () => POSES.salute(), cheer: (u) => ({ face: 'happy', aL: [0, 154 + 14 * S(u * 12), 22, 0], aR: [0, 154 - 14 * S(u * 12), 22, 0], y: 0.32 * Math.abs(S(u * 8)), lL: [0, 3, 24 * Math.max(0, S(u * 16))], lR: [0, 3, 24 * Math.max(0, S(u * 16))] }),
  dance: (u) => { const b = u * 7.6; return { face: 'happy', aL: [40 + 40 * S(b), 34, 84, 10], aR: [40 - 40 * S(b), 34, 84, 10], up: [4, 20 * S(b / 2), 10 * S(b / 2)], hd: [6 * S(b), 0, -9 * S(b / 2)], lL: [20 + 16 * S(b / 2), 5, 34 + 26 * S(b / 2)], lR: [20 - 16 * S(b / 2), 5, 34 - 26 * S(b / 2)], ro: [0.14 * S(b / 2), 0, 0, 0, 0, 0] }; }, stretch: (u, k) => ({ face: 'calm', ...both([0, 166 * ss(k * 3), 12, 0]), up: [-13 * S(PI * k), 0, 11 * S(PI * 2 * k)], hd: [-12, 0, 0] }), yawn: (u, k) => ({ face: k > 0.15 && k < 0.8 ? 'asleep' : undefined, aR: [80, -14, 70, 46], aL: [0, 130 * S(PI * k), 40, 0], up: [-12 * S(PI * k), 0, 0], hd: [-14 * S(PI * k), 0, 0] }),
  look_around: (u, k) => { const a = 58 * S(k * PI * 2); return { hd: [0, a, 0], up: [4, a * 0.34, 0], aL: [12, 6, 24, 0], aR: [12, 6, 24, 0], gaze: S(k * PI * 2) }; }, double_take: (u) => { const a = u < 0.35 ? 34 * ss(u / 0.2) : u < 0.62 ? mix(34, -8, ss((u - 0.35) / 0.12)) : mix(-8, 0, ss((u - 0.62) / 0.2)); return { face: u > 0.5 ? 'shock' : undefined, hd: [u > 0.5 ? 9 : 0, a, 0], up: [u > 0.5 ? 13 : 0, a * 0.3, 0] }; }, gasp: (u) => ({ face: 'shock', ...both([64, 4, 88, 34]), up: [-15 * spring(u, 0.2), 0, 0], sh: 0.1, y: 0.1 * S(PI * cl(u / 0.22)) }),
  shiver: (u) => ({ ...both([36, -2, 86, 66]), sh: 0.09, up: [9, 3 * S(u * 58), 0], hd: [6, 4 * S(u * 53), 0], lL: [8, -3, 16], lR: [8, -3, 16], ro: [0.02 * S(u * 61), 0, 0, 0, 0, 0] }), stomp: (u) => { const q = Math.max(0, S(u * 9)), r = Math.max(0, -S(u * 9)); return { face: 'angry', lL: [58 * q, 2, 74 * q], lR: [58 * r, 2, 74 * r], aL: [-10, 18, 58, 0], aR: [-10, 18, 58, 0], up: [11, 7 * S(u * 9), 0], sh: 0.08 }; },
  punch: (u, k) => { const q = k < 0.35 ? -ss(k / 0.35) : ss((k - 0.35) / 0.13) * (1 - ss((k - 0.6) / 0.4)); return { aR: q < 0 ? [-48 * -q, 12, 98, 0] : [90 * q, -6, 8, 0], aL: [46, 4, 98, 30], up: [q > 0 ? 15 * q : 0, q > 0 ? 34 * q : -28 * -q, 0], lL: [22, 3, 20], lR: [-16, 3, 12] }; }, kick: (u, k) => { const q = k < 0.35 ? -ss(k / 0.35) : ss((k - 0.35) / 0.14) * (1 - ss((k - 0.62) / 0.38)); return { lR: q < 0 ? [38 * q, 2, 72 * -q] : [82 * q, 2, 4], lL: [0, 3, 10], up: [q > 0 ? -17 * q : 9, 0, 0], aL: [28, 48, 24, 0], aR: [-18, 48, 24, 0] }; },
  throw: (u, k) => { const q = k < 0.45 ? ss(k / 0.45) : 1 - ss((k - 0.45) / 0.16); return { aR: [mix(74, 168, q), 14, mix(8, 96, q), 0], aL: [44, 14, 20, 0], up: [mix(20, -16, q), mix(24, -22, q), 0], lL: [24, 3, 16], lR: [-14, 3, 10] }; }, dig: (u) => { const q = 0.5 + 0.5 * S(u * 7); return { aL: [mix(30, 74, q), -6, 40, 20], aR: [mix(44, 88, q), -6, 26, 20], up: [mix(42, 8, q), 13 * q, 0], lL: [26, 4, 36], lR: [-8, 4, 22] }; }, climb: (u) => { const q = S(u * 7.5); return { aL: [130 + 34 * q, 2, 32 - 24 * q, 0], aR: [130 - 34 * q, 2, 32 + 24 * q, 0], lL: [38 - 30 * q, 3, 60 - 40 * q], lR: [38 + 30 * q, 3, 60 + 40 * q], up: [7, 5 * q, 0], hd: [-22, 0, 0], air: 1 }; },
  beckon: (u) => ({ aR: [74, 4, 48 + 44 * (0.5 + 0.5 * S(u * 9)), 0], up: [5, 7, 0] }), scratch_head: (u) => ({ face: 'confused', aR: [22, 94 + 4 * S(u * 19), 132, 0], hd: [0, 0, 13] }), sneeze: (u, k) => { const q = k < 0.6 ? ss(k / 0.6) : 0, r = k >= 0.6 ? S(PI * cl((k - 0.6) / 0.4)) : 0; return { face: k < 0.6 ? 'awe' : 'strain', up: [-17 * q + 42 * r, 0, 0], hd: [-22 * q + 22 * r, 0, 0], ...both([62 * r + 12, 4, 62 * r + 10, 40 * r]) }; },
  trip: (u, k) => { const q = ss(k / 0.55), r = ss((k - 0.55) / 0.45); return { face: 'scared', aL: [96 * q * (1 - r), 28, 12, 0], aR: [96 * q * (1 - r), 28, 12, 0], up: [44 * q * (1 - r), 0, 0], lL: [-38 * q * (1 - r), 3, 26 * q * (1 - r)], lR: [34 * q * (1 - r), 3, 30 * q * (1 - r)], ro: [0, 0, 0.5 * S(PI * k), 10 * S(PI * k), 0, 0] }; }, dizzy: (u) => ({ face: 'dizzy', ...both([8, 34, 18, 0]), up: [9 * S(u * 4.2), 0, 11 * S(u * 4.2 + 1.5)], hd: [10 * S(u * 4.2 + 1), 0, 12 * S(u * 4.2)], lL: [8 * S(u * 4.2), 3, 10], lR: [-8 * S(u * 4.2), 3, 10] }), pant: (u) => ({ ...both([30, 2, 14, 0]), up: [36 + 4 * S(u * 11), 0, 0], hd: [-13, 0, 0], sh: 0.05 * S(u * 11), lL: [16, 5, 30], lR: [16, 5, 30] }), whisper: () => ({ aR: [66, 6, 96, 22], up: [13, 9, -7], hd: [0, 9, 0] }), brush_off: (u) => ({ aR: [36, 4, 86, 78 + 14 * S(u * 19)], hd: [9, -13, 0] }), hammer: (u) => { const q = Math.max(0, S(u * 9)); return { aR: [64 + 62 * q, 4, 34 + 54 * q, 0], aL: [54, -4, 38, 24], up: [17 - 9 * q, 0, 0] }; },
  wave: (u) => ({ aR: [6, 146, 24 + 34 * S(u * 12), -88], hd: [0, 0, 7], up: [0, 0, -3] }),
};
const STAYS = { faint: (u) => { const q = ss(u / 0.35), r = ss((u - 0.35) / 0.42); return { face: u > 0.7 ? 'asleep' : 'dizzy', ...both([12, 30 + 40 * r, 10, 0]), up: [-9 * q, 0, 9 * q * (1 - r)], lL: [12 * q * (1 - r), 2, 28 * q * (1 - r)], lR: [12 * q * (1 - r), 2, 28 * q * (1 - r)], ro: [0, 0.3 * r + 0.1 * S(PI * cl((u - 0.77) / 0.22)), 0, -90 * r * r, 0, 0], air: r }; } };
export const GESTURE_NAMES = [...Object.keys(GESTURES), ...Object.keys(STAYS)];

/** Walks. `ph` follows the distance covered, so feet don't slide. */
const GAITS = {
  walk: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [34 * a + 4, 1, 34 * Math.max(0, Math.cos(ph)) + 6], lR: [34 * b + 4, 1, 34 * Math.max(0, Math.cos(ph + PI)) + 6], aL: [-32 * a, 5, 24, 0], aR: [-32 * b, 5, 24, 0], up: [5, 7 * a, 2.5 * a], hd: [0, -6 * a, 0] }; },
  run: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [54 * a + 12, 1, 78 * Math.max(0, Math.cos(ph)) + 14], lR: [54 * b + 12, 1, 78 * Math.max(0, Math.cos(ph + PI)) + 14], aL: [-58 * a, 8, 92, 8], aR: [-58 * b, 8, 92, 8], up: [18, 12 * a, 0], hd: [-10, -9 * a, 0], y: 0.13 * Math.abs(Math.cos(ph)) }; },
  sneak: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [38 * a + 28, 2, 58 * Math.max(0, Math.cos(ph)) + 46], lR: [38 * b + 28, 2, 58 * Math.max(0, Math.cos(ph + PI)) + 46], aL: [58 + 9 * a, 4, 96, 0], aR: [58 + 9 * b, 4, 96, 0], up: [25, 6 * a, 0], hd: [-16, 9 * S(ph / 2), 0] }; },
  stomp: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [40 * a + 16, 4, 64 * Math.max(0, Math.cos(ph)) + 4], lR: [40 * b + 16, 4, 64 * Math.max(0, Math.cos(ph + PI)) + 4], aL: [-36 * a, 20, 54, 0], aR: [-36 * b, 20, 54, 0], up: [11, 11 * a, 7 * a], sh: 0.08 }; },
  strut: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [32 * a, 0, 16 * Math.max(0, Math.cos(ph))], lR: [32 * b, 0, 16 * Math.max(0, Math.cos(ph + PI))], aL: [-44 * a, 17, 26, 0], aR: [-44 * b, 17, 26, 0], up: [-10, 13 * a, 6 * a], hd: [-7, -10 * a, 5 * a] }; },
  sad: (ph) => { const a = S(ph), b = S(ph + PI); return { lL: [22 * a + 6, 0, 14 * Math.max(0, Math.cos(ph)) + 10], lR: [22 * b + 6, 0, 14 * Math.max(0, Math.cos(ph + PI)) + 10], aL: [12 - 6 * a, -2, 4, 0], aR: [12 - 6 * b, -2, 4, 0], up: [21, 2 * a, 0], hd: [24, 0, 0], sh: -0.05 }; },
};
export const GAIT_NAMES = Object.keys(GAITS);

// ------------------------------------------------------------------ blending
const LEN = { aL: 4, aR: 4, lL: 3, lR: 3, up: 3, hd: 3, ro: 6 };
export const joints = () => ({ aL: [2, 6, 9, 0], aR: [2, 6, 9, 0], lL: [0, 1, 0], lR: [0, 1, 0], up: [0, 0, 0], hd: [0, 0, 0], ro: [0, 0, 0, 0, 0, 0], y: 0, sh: 0, air: 0, lie: 0, thumb: 0, finger: 0, gaze: 0 });
export function blend(j, p, w, add = false) { if (w <= 0) return j; for (const k in p) { const v = p[k]; if (k === 'face' || v === undefined) continue; if (LEN[k]) for (let i = 0; i < LEN[k]; i++) { if (v[i] !== undefined) j[k][i] = add ? j[k][i] + v[i] * w : mix(j[k][i], v[i], w); } else j[k] = ['thumb', 'finger'].includes(k) ? (w > 0.5 ? v : j[k]) : mix(j[k], v, w); } return j; }
/** A move the writer invented: key frames of joints, played with soft timing between them. */
export function played(keys, u) {
  let i = keys.findIndex((k) => k.t > u); if (i < 0) i = keys.length; const a = keys[Math.max(0, i - 1)], b = keys[Math.min(keys.length - 1, i)], k = b.t > a.t ? ss((u - a.t) / (b.t - a.t)) : 1, out = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { if (n === 't' || n === 'face') continue; const x = a[n] ?? b[n], y = b[n] ?? a[n]; out[n] = Array.isArray(x) ? x.map((v, q) => mix(v, y[q] ?? v, k)) : mix(x, y, k); } out.face = u >= b.t ? b.face ?? a.face : a.face; return out;
}

// ------------------------------------------------------------------ one actor's state: its place in the shot, then every act so far, in order
export const ZERO = { x: 0, z: 0, y: 0, turn: 0, scale: 1, puff: 1, roll: 0, pitch: 0, yaw: 0, shake: 0, vis: true, pose: 'stand', spin: 0, sq: 1, faces: [['deadpan', 9]], poses: [['stand', 9]], over: [], gait: null, emote: null, nod: 0, no: 0, crouch: 0, flail: 0, wide: 1, neck: 0, pop: 0, jaw: 0, hat: 0, steam: 0, stars: 0, soot: 0, spinLegs: 0 };
/** Cartoon physics (owner, Dec 25 2026): the names the writer can use as acts. */
export const TOONS = ['coyote', 'zip', 'flatten', 'boing', 'wild_take', 'steam', 'stars', 'soot'];
export function state(pl, acts, t) {
  const s = { ...ZERO, over: [], faces: [[pl.face ?? 'deadpan', 9]], poses: [[pl.pose ?? 'stand', 9]], x: pl.at[0], z: pl.at[1], y: pl.y ?? 0, turn: pl.turn ?? 0, scale: pl.scale ?? 1, puff: pl.puff ?? 1, pose: pl.pose ?? 'stand', face: pl.face ?? 'deadpan', yaw: pl.look ?? 0, vis: !pl.hidden, roll: pl.roll ?? 0 };
  for (const a of acts) {
    if (t < a.t) continue; const u = t - a.t, k = a.dur > 0 ? cl(u / a.dur) : 1, live = u < a.dur, q = ss(k), sp = spring(u, Math.max(0.12, a.dur * 0.62));
    if (GESTURES[a.do]) { if (live) { const g = GESTURES[a.do](u, k, a.dur); s.over.push([g, env(u, a.dur)]); if (g.face) s.felt = [g.face, u]; } else if (u - a.dur < 0.3) { const g = GESTURES[a.do](a.dur * 0.99, 0.99, a.dur); if (g.face) s.felt = [g.face, 9, u - a.dur]; } continue; }
    if (STAYS[a.do]) { const g = STAYS[a.do](u); s.over.push([g, ss(u / 0.12)]); s.felt = [g.face, 9]; continue; }
    switch (a.do) {
      case 'go': {
        const dx = a.to[0] - s.x, dz = a.to[1] - s.z, dist = Math.hypot(dx, dz), e = 0.62 * k + 0.38 * q, f = near(s.turn, (Math.atan2(dx, dz) * 180) / PI), back = a.style === 'back' ? 180 : 0;
        if (dist > 0.1) { s.turn = mix(s.turn, near(s.turn, f + back), ss(u / Math.min(0.24, a.dur * 0.35))); if (!live && a.end !== undefined) s.turn = mix(s.turn, near(s.turn, a.end), ss((u - a.dur) / 0.26)); const w = Math.min(ss(u / 0.12), 1 - ss((u - a.dur) / 0.16)); if (w > 0) { const name = GAITS[a.style] ? a.style : dist / Math.max(0.1, a.dur) > 4.6 ? 'run' : 'walk'; s.gait = [name, (dist * e * (back ? -1 : 1)) / s.scale, w]; } }
        s.x += dx * e; s.z += dz * e; break; }
      case 'slide': s.x += (a.to[0] - s.x) * q; s.z += (a.to[1] - s.z) * q; break;
      case 'fly': s.x += (a.to[0] - s.x) * q; s.y += (a.to[1] - s.y) * q; s.z += (a.to[2] - s.z) * q; if (live && Math.abs(a.to[1]) > 1.5) s.flail = env(u, a.dur); break;
      case 'turn': s.turn += (a.to - s.turn) * sp; break; case 'grow': s.scale += (a.to - s.scale) * sp; break; case 'puff': s.puff += (a.to - s.puff) * q; break; case 'look': s.yaw += (a.to - s.yaw) * sp; break;
      case 'shake': if (live) s.shake = (a.to ?? 1) * env(u, a.dur, 0.05, 0.15); break;
      case 'jump': { const lo = 0.22, hi = 0.8; if (!live) { s.sq *= 1 - 0.05 * Math.exp(-(u - a.dur) * 14) * S((u - a.dur) * 28); break; } if (k < lo) s.crouch = Math.max(s.crouch, ss(k / lo)); else if (k < hi) { const f = (k - lo) / (hi - lo); s.y += 4 * f * (1 - f) * (a.to ?? 1.2); s.crouch = Math.max(s.crouch, 0.8 * (1 - ss(f / 0.14))); s.sq *= 1 + 0.11 * Math.abs(1 - 2 * f); s.flail = Math.max(s.flail, 0.55); } else { const f = (k - hi) / (1 - hi); s.crouch = Math.max(s.crouch, S(PI * Math.min(1, f * 1.1 + 0.1))); s.sq *= 1 - 0.13 * (1 - f); } break; }
      case 'bounce': if (live) { const f = Math.abs(S(u * 9)); s.y += f * (a.to ?? 0.35); s.sq *= 0.93 + 0.12 * f; s.crouch = Math.max(s.crouch, 0.4 * (1 - f)); } break; case 'spin': s.spin += (a.to ?? 360) * q; break;
      case 'fall': s.pitch += -90 * (k < 1 ? k * k : 1 - 0.07 * Math.exp(-(u - a.dur) * 9) * Math.abs(S((u - a.dur) * 17))); if (live) s.flail = 1; break; case 'tip': s.roll += (a.to ?? 90) * (k < 1 ? k * k : 1 - 0.06 * Math.exp(-(u - a.dur) * 9) * Math.abs(S((u - a.dur) * 17))); break;
      case 'launch': s.y += 26 * u * Math.min(1, u * 3); s.sq *= 1 + 0.35 * Math.min(1, u * 5); s.flail = 1; if (s.y > 24) s.vis = false; break; case 'drop': s.vis = true; s.y += (1 - k * k) * 11; if (live) s.flail = 1; else { const v = u - a.dur; s.sq *= 1 - 0.24 * Math.exp(-v * 8) * Math.cos(v * 19); s.crouch = Math.max(s.crouch, Math.exp(-v * 6)); } break; case 'sink': s.y -= (a.to ?? 3) * k * k; if (live) s.flail = 1; break;
      case 'show': s.vis = true; break; case 'hide': s.vis = false; break; case 'face': s.face = a.to; s.faces = [...s.faces, [a.to, u]]; break; case 'pose': s.pose = a.to; s.poses = [...s.poses, [a.to, u]]; break; case 'emote': if (u < Math.max(0.5, a.dur)) s.emote = [a.to, u, Math.max(0.5, a.dur)]; break;
      // runs on air until they notice: legs spin, look down, look at us, then the body goes first and the head and hat follow
      case 'coyote': {
        const fall = a.dur - 0.45, look = fall * 0.42; if (u < look) { s.spinLegs = 1 - ss((u - look + 0.12) / 0.12); s.y += 0.05 * S(u * 22); } else if (u < fall) { const d = ss((u - look) / 0.14) * (1 - ss((u - fall * 0.74) / 0.12)); s.over.push([{ hd: [34 * d, 0, 0], up: [16 * d, 0, 0] }, 1]); s.felt = [u < fall * 0.74 ? 'worry' : 'sad', u < fall * 0.74 ? u - look : u - fall * 0.74]; }
        else { const f = u - fall, drop = (q) => 30 * q * q; const d = drop(f); s.y -= d; const lag = f < 0.17 ? d : Math.max(0, d - drop(Math.max(0, f - 0.17)) * 3.4); s.neck = Math.min(2.4, lag); s.hat = Math.min(2.2, f < 0.3 ? d * 0.9 : Math.max(0, 2.2 - (f - 0.3) * 9)); s.sq *= 1 + Math.min(0.5, f * 1.6); s.over.push([{ aL: [0, 166, 0, 0], aR: [0, 166, 0, 0] }, ss(f / 0.1)]); s.felt = ['shock', f]; if (d > (a.to ?? 5) + 2.6) s.vis = false; } break; }
      // winds up with spinning legs, then is gone in a blink
      case 'zip': { const w = Math.abs(s.x) > 3.6 ? 0.02 : Math.min(0.5, a.dur * 0.65), dx = a.to[0] - s.x, dz = a.to[1] - s.z, L = Math.hypot(dx, dz) || 1, f = near(s.turn, (Math.atan2(dx, dz) * 180) / PI), g = cl((u - w) / Math.max(0.1, a.dur - w)); s.turn = mix(s.turn, f, ss(u / 0.12)); if (!live && a.end !== undefined) s.turn = mix(s.turn, near(s.turn, a.end), ss((u - a.dur) / 0.18)); if (u < w) { const b = 0.45 * ss(u / w); s.x -= (dx / L) * b; s.z -= (dz / L) * b; s.spinLegs = ss(u / 0.1); s.over.push([{ up: [-20 * ss(u / w), 0, 0] }, 1]); } else { s.x += dx * g - (dx / L) * 0.45 * (1 - g); s.z += dz * g - (dz / L) * 0.45 * (1 - g); if (live) { s.spinLegs = 1; s.over.push([{ up: [38, 0, 0], hd: [-24, 0, 0], aL: [-80, 8, 8, 0], aR: [-80, 8, 8, 0] }, 1]); } else { const v = u - a.dur; s.over.push([{ up: [-24 * Math.exp(-v * 7) * Math.cos(v * 16), 0, 0] }, v < 0.6 ? 1 : 0]); } } break; }
      // flat as a pancake, then springs back
      case 'flatten': { const back = Math.max(0.1, a.dur - 0.1); if (u < back) { const k2 = ss(u / 0.06); s.sq *= mix(1, 0.1, k2) + 0.03 * Math.exp(-u * 9) * Math.abs(S(u * 30)); s.wide = mix(1, 1.55, k2); s.felt = ['dizzy', 9]; } else { const v = u - back; s.sq *= Math.max(0.1, 1 - 0.9 * Math.exp(-v * 6.5) * Math.cos(v * 21)); s.wide = 1 + 0.55 * Math.exp(-v * 9); } break; }
      case 'boing': { const w = Math.exp(-u * 3.4) * S(u * 21) * (a.to ?? 1); s.sq *= 1 + 0.46 * w; if (u < 2) s.over.push([{ up: [0, 0, 9 * w], hd: [0, 0, -14 * w] }, 1]); break; }
      // the big surprise: up in the air, eyes out on stalks, jaw on the floor, hat off
      case 'wild_take': { const d = a.dur, e = env(u, d, 0.12, 0.2); if (live) { s.pop = 1.15 * spring(u - 0.08, 0.2) * (1 - ss((u - d + 0.2) / 0.2)); s.jaw = spring(u - 0.14, 0.26) * (1 - ss((u - d + 0.2) / 0.2)); s.hat = 0.75 * S(PI * cl((u - 0.05) / 0.55)); s.y += 0.55 * S(PI * cl((u - 0.06) / 0.4)); s.sq *= u < 0.06 ? 1 - 0.2 * ss(u / 0.06) : 1 + 0.3 * Math.exp(-(u - 0.06) * 6) * Math.cos((u - 0.06) * 17); s.over.push([{ aL: [12, 122, 24, 0], aR: [12, 122, 24, 0], up: [-10, 0, 0], ro: [0.025 * S(u * 70), 0, 0, 0, 0, 0] }, e]); s.felt = ['shock', u]; } else if (u - d < 0.3) s.felt = ['shock', 9, u - d]; break; }
      case 'steam': if (live) { s.steam = env(u, a.dur, 0.3, 0.2); s.felt = ['angry', u]; s.shake = 0.8 * s.steam; s.over.push([{ aL: [-8, 20, 44, 0], aR: [-8, 20, 44, 0], sh: 0.12, up: [8, 0, 0] }, s.steam]); } break; case 'stars': if (live) { s.stars = env(u, a.dur, 0.15, 0.2); s.starT = u; s.over.push([GESTURES.dizzy(u), s.stars * 0.7]); s.felt = ['dizzy', u]; } break;
      case 'soot': s.soot = Math.max(s.soot, 1); s.sootT = u; if (u < 0.9) s.felt = ['shock', 9]; break;
      case 'nod': if (live) s.nod = S(u * 10) * env(u, a.dur); break; case 'no': if (live) s.no = S(u * 9.5) * env(u, a.dur); break;
      case 'grab': if (u < 0.45) s.over.push([{ ...both([64, -6, 20, 8]), up: [32, 0, 0], lL: [20, 3, 32], lR: [20, 3, 32] }, env(u, 0.45)]); s[a.to === 'left' ? 'left' : a.to === 'right' ? 'right' : 'carry'] = Math.min(1, spring(Math.max(0, u - 0.18), 0.2)); break; case 'toss': if (u < 0.5) s.over.push([GESTURES.throw(u + 0.2, cl((u + 0.2) / 0.7), 0.7), 1 - ss((u - 0.3) / 0.2)]); s.carry = s.left = s.right = 0; break;
      case 'move': { const end = a.keys.at(-1).t, loops = a.to ?? 1, w = Math.min(ss(u / 0.14), a.stay ? 1 : 1 - ss((u - end * loops) / 0.24)); if (w > 0) { const g = played(a.keys, u < end * loops ? u % end : end); s.over.push([g, w]); if (g.face) s.felt = [g.face, 9]; } break; }
    }
  }
  if (s.felt) s.faces = s.felt[2] !== undefined ? [[s.felt[0], 9], [s.face, s.felt[2]]] : [...s.faces, [s.felt[0], s.felt[1]]];
  return s;
}

/** Every joint of a person right now. `v` = how fast it is moving: { x, y, z, turn } per second, in its own directions. */
export function rig(s, t, n, v, item) {
  const j = joints(), T0 = t + n * 0.7, idle = 1 - (s.gait?.[2] ?? 0);
  blend(j, { aL: [2.5 * S(T0 * 1.5), 1.2 * S(T0 * 1.9), 3 * S(T0 * 1.3), 0], aR: [2.5 * S(T0 * 1.4 + 2), 1.2 * S(T0 * 1.9), 3 * S(T0 * 1.2 + 1), 0], up: [1.2 * S(T0 * 1.9), 2.4 * S(T0 * 0.7), 1.5 * S(T0 * 0.9)], hd: [2 * S(T0 * 1.7), 3 * S(T0 * 1.1), 2 * S(T0 * 1.3)], sh: 0.014 * S(T0 * 2.4) }, idle, true);
  for (const [name, u] of s.poses.slice(0, 1).concat(s.poses.slice(1))) { const p = { ...joints(), ...(POSES[name] ?? POSES.stand)(T0) }; delete p.gaze; const w = u > 8 ? 1 : spring(u, 0.3); if (u > 8) for (const q in p) { if (LEN[q]) { if ((POSES[name] ?? POSES.stand)(T0)[q]) blend(j, { [q]: p[q] }, 1); } else if (p[q]) j[q] = p[q]; } else blend(j, p, w); }
  // a feeling shows in the body too, as long as the arms are free
  const free = s.pose === 'stand' ? 1 : 0.22; for (const [i, [name, u]] of s.faces.entries()) { const b = BODY[name]; if (i === s.faces.length - 1 && b) blend(j, free === 1 ? b : { up: b.up?.map((x) => x), hd: b.hd }, (u > 8 ? 1 : spring(u, 0.26)) * free * 0.9); }
  if (item && s.pose === 'stand') blend(j, { aR: [26, 2, 62, 4] }, 1);
  if (s.right && s.pose === 'stand') blend(j, { aR: [26, 2, 62, 4] }, s.right); if (s.left && s.pose === 'stand') blend(j, { aL: [26, 2, 62, 4] }, s.left);
  if (s.carry) blend(j, { ...both([46, -4, 60, 10]) }, s.carry);
  if (s.gait) { const [name, dist, w] = s.gait, p = GAITS[name](dist * (name === 'run' ? 2.05 : name === 'sneak' ? 3.1 : name === 'sad' ? 3.6 : 2.65)), arms = !s.carry && ['stand', 'sneak'].includes(s.pose) && !['scared', 'worry'].includes(s.face); if (!arms) { delete p.aL; delete p.aR; } else { if (item || s.right) delete p.aR; if (s.left) delete p.aL; } blend(j, p, w); }
  if (s.spinLegs > 0) { const a = t * 34, p = {}; for (const [g, o] of [['lL', 0], ['lR', PI]]) p[g] = [62 * S(a + o), 2, 62 * Math.max(0, Math.cos(a + o)) + 14]; blend(j, { ...p, air: 1, y: 0.16 }, s.spinLegs); }
  if (s.crouch) blend(j, { lL: [58, 4, 98], lR: [58, 4, 98], up: [22, 0, 0], aL: [-28, 12, 24, 0], aR: [-28, 12, 24, 0] }, cl(s.crouch) * 0.75);
  if (s.flail) blend(j, { aL: [14 * S(t * 21 + n), 118 + 16 * S(t * 18), 34, 0], aR: [14 * S(t * 20), 118 + 16 * S(t * 19 + 2), 34, 0], lL: [16 * S(t * 15), 8, 26], lR: [-16 * S(t * 15), 8, 26] }, s.flail);
  // follow-through: arms, waist and head trail behind the way the body goes
  if (v) { const c = (x, m) => cl(x, -m, m); blend(j, { aL: [c(-v.z * 2.2, 14), c(-v.y * 5 + v.x * 1.5, 34), 0, 0], aR: [c(-v.z * 2.2, 14), c(-v.y * 5 - v.x * 1.5, 34), 0, 0], up: [c(v.z * 1.1, 8), c(-v.turn * 0.03, 16), c(-v.x * 1.4, 10)], hd: [c(-v.y * 1.6, 12), c(-v.turn * 0.035, 20), 0] }, s.gait ? 0.4 : 1, true); }
  for (const [g, w] of s.over) blend(j, g, w);
  j.hd[0] += 20 * s.nod; j.up[0] += 4 * s.nod; j.hd[1] += s.yaw + 27 * s.no; j.up[1] += s.yaw * 0.12 + 5 * s.no; return j;
}
