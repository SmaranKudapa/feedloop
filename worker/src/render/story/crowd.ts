import type { SKRSContext2D } from '@napi-rs/canvas';
import { mix, rgba, shade } from './color.js';
import type { Pal } from './scenes.js';
import { DIST, H, W, type Cam } from './stage.js';
import { joinVocabulary, LIB } from './library.js';

/**
 * Background crowds (owner, Dec 9: "if there's a war scene or a scene with a lot of people, put the crowd in the
 * background, like vanaras or soldiers"). Rows of small generic figures far behind the cast, hazed by distance,
 * each one moving: vanaras bounce and wave clubs, soldiers bob with spears and banners, sages sway, devotees
 * raise their hands, devas float in a glow. Drawn in perspective on the same ground as the cast.
 */
type Ctx = SKRSContext2D;
export type CrowdKind = 'vanaras' | 'soldiers' | 'rakshasas' | 'sages' | 'devotees' | 'villagers' | 'devas' | 'kauravas' | 'pandavas';
export const CROWDS: Record<CrowdKind, string> = {
  vanaras: 'the vanara army (Ram\'s monkey warriors)', soldiers: 'foot soldiers with spears, shields and banners', rakshasas: 'Ravan\'s demon army',
  sages: 'rishis in saffron', devotees: 'devotees with folded hands', villagers: 'village people', devas: 'gods floating in the sky',
  kauravas: 'the Kaurava army (red banners)', pandavas: 'the Pandava army (saffron banners, Hanuman on Arjun\'s flag)',
};
joinVocabulary('crowds', (k, d) => { (CROWDS as Record<string, string>)[k] = d.about || k; }, (k) => { delete (CROWDS as Record<string, string>)[k]; });
export interface CrowdSpec {
  left?: CrowdKind; right?: CrowdKind; all?: CrowdKind;
  march?: 'left' | 'right' | 'away' | 'toward' | 'up'; // up: rising into the sky one by one (souls freed, gods ascending) // the whole crowd moves (an army on the march, vanaras crossing a bridge)
  path?: number; // march in a column along a road / bridge running into the distance, centred at this x (world units)
}

const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export function drawCrowd(ctx: Ctx, spec: CrowdSpec, cam: Cam, t: number, pal: Pal, mirror = 1, t0 = 0) {
  const kind0 = spec.all ?? spec.left ?? spec.right;
  ctx.save();
  // a column along a road or bridge into the distance: figures spread over a long stretch of depth, moving
  if (spec.path !== undefined && kind0) {
    const px = spec.path * mirror, speed = spec.march === 'toward' ? -900 : 900, list: { z: number; x: number; id: number }[] = [];
    const base = Math.max(300, (cam.z ?? 0) - DIST + 500);
    for (let i = 0; i < 140; i++) {
      const span = 16000, z0 = base + ((rnd(i, 7) * span + (spec.march === 'away' || spec.march === 'toward' ? t * speed : 0)) % span + span) % span;
      list.push({ z: z0, x: px + (rnd(i, 8) - 0.5) * 460, id: i * 31 + 7 });
    }
    list.sort((p, q) => q.z - p.z);
    for (const f of list) {
      const sc = cam.F / Math.max(1, f.z - (cam.z ?? 0) + DIST); if (f.z - (cam.z ?? 0) + DIST < 1100) continue;
      const sx = W / 2 + (f.x - cam.x) * sc, gy = cam.horizon + cam.hc * sc;
      if (sx < -120 || sx > W + 120 || gy < -50) continue;
      figure(ctx, kind0, sx, gy, sc * 0.72, t * 1.6 + rnd(f.id, 4) * 9, f.id, pal, Math.min(0.75, 0.15 + f.z / 12000), spec.march === 'toward' ? 1 : -1);
    }
    ctx.restore();
    return;
  }
  const groups: [CrowdKind, number, number][] = [];
  if (spec.all) groups.push([spec.all, -3400, 3400]);
  const gap = spec.left && spec.left === spec.right ? 700 : 260;
  if (spec.left) groups.push([spec.left, mirror > 0 ? -3600 : gap, mirror > 0 ? -gap : 3600]);
  if (spec.right) groups.push([spec.right, mirror > 0 ? gap : -3600, mirror > 0 ? 3600 : -gap]);
  // marching sideways: everyone drifts across (wrapping round), bobbing faster
  const drift = spec.march === 'left' ? -520 * t * mirror : spec.march === 'right' ? 520 * t * mirror : 0;
  for (let row = 3; row >= 0; row--) {
    const z = 1500 + row * 520 + (spec.march === 'away' ? ((t * 300) % 520) : spec.march === 'toward' ? -((t * 300) % 520) : 0);
    // a row the camera has passed (or is about to pass) is not drawn: projected from behind the camera it came out
    // upside down in the sky (owner, Dec 14 2026: "it flashed a bunch of soldiers in the sky")
    if (z - (cam.z ?? 0) + DIST < 1100) continue;
    const sc = cam.F / (z - (cam.z ?? 0) + DIST);
    const gy = cam.horizon + cam.hc * sc;
    if (gy < -50 || gy < cam.horizon) continue;
    const haze = 0.25 + row * 0.13;
    for (const [kind, x0, x1] of groups) {
      const step = kind === 'devas' ? 330 : kind === 'sages' || kind === 'devotees' || kind === 'villagers' ? 190 : 150;
      const w = x1 - x0;
      for (let x = x0 + (row % 2) * step * 0.5, i = 0; x < x1; x += step, i++) {
        const id = row * 997 + i * 13 + (kind.length * 31);
        const jx = (rnd(id, 1) - 0.5) * step * 0.6;
        const xx = drift ? x0 + ((((x - x0) + drift) % w) + w) % w : x;
        const sx = W / 2 + (xx + jx - cam.x) * sc;
        if (sx < -120 || sx > W + 120) continue;
        const s = sc * (0.68 + rnd(id, 2) * 0.12);
        const face = spec.march === 'left' ? -mirror : spec.march === 'right' ? mirror : xx < 0 ? 1 : -1;
        const rise = spec.march === 'up' ? Math.max(0, t - t0 - 0.6 - rnd(id, 5) * 2.5) ** 1.4 * 260 * sc : 0;
        figure(ctx, kind, sx, gy + (rnd(id, 3) - 0.5) * 30 * sc - rise, s, (drift ? t * 1.6 : t) + rnd(id, 4) * 9, id, pal, haze, face);
      }
    }
  }
  ctx.restore();
}

function figure(ctx: Ctx, kind0: CrowdKind, x: number, y: number, s: number, t: number, id: number, pal: Pal, haze: number, face: number) {
  // a library crowd is a base crowd with its own colours, weapon and float
  const lc = LIB.crowds.get(kind0);
  const kind = (lc?.base ?? kind0) as CrowdKind;
  const air = mix(pal.fog, pal.skyBot, 0.5);
  const tone = (c: string) => mix(c, air, haze);
  const ink = tone('#2a1a18');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const bounce = lc?.float ? 260 + Math.sin(t * 1.4) * 20 : kind === 'vanaras' ? Math.max(0, Math.sin(t * 5)) * 26 : kind === 'devas' ? 260 + Math.sin(t * 1.4) * 20 : Math.abs(Math.sin(t * 3)) * 6;
  if (bounce < 100) { ctx.fillStyle = 'rgba(12,6,20,0.24)'; ctx.beginPath(); ctx.ellipse(-8, 2, 92, 15, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.translate(0, -bounce);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const H0 = kind === 'rakshasas' ? 760 : 640;
  const skin = lc?.skin ? lc.skin : kind === 'vanaras' ? ['#b8743a', '#a8652e', '#c68443'][id % 3] : kind === 'rakshasas' ? ['#4a3a6a', '#3a5a4a', '#5a3040'][id % 3] : kind === 'devas' ? '#f0c89a' : ['#c68a5a', '#b07a4e', '#d29a6a'][id % 3];
  const cloth = lc?.cloth ? lc.cloth : kind === 'soldiers' || kind === 'kauravas' ? ['#8a2a2a', '#7a3a1a', '#6a2a3a'][id % 3] : kind === 'pandavas' ? ['#c8781e', '#b8682a', '#d08a2a'][id % 3]
    : kind === 'sages' ? '#d8741e' : kind === 'devotees' || kind === 'villagers' ? ['#c83a5a', '#2a7a6a', '#d8a020', '#5a4aa0', '#e0e0d0'][id % 5] : kind === 'rakshasas' ? '#2a1a1a' : kind === 'devas' ? '#e8c060' : '#7a3a1a';
  ctx.strokeStyle = ink; ctx.lineWidth = 6;
  // legs
  ctx.fillStyle = tone(kind === 'vanaras' ? shade(skin, -0.1) : shade(cloth, -0.15));
  ctx.fillRect(-34, -H0 * 0.42, 26, H0 * 0.42); ctx.fillRect(8, -H0 * 0.42, 26, H0 * 0.42);
  // body
  ctx.fillStyle = tone(kind === 'vanaras' || kind === 'rakshasas' ? skin : cloth);
  ctx.beginPath(); ctx.moveTo(-58, -H0 * 0.78); ctx.lineTo(58, -H0 * 0.78); ctx.lineTo(44, -H0 * 0.4); ctx.lineTo(-44, -H0 * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (kind === 'vanaras' || kind === 'rakshasas') { ctx.fillStyle = tone(kind === 'vanaras' ? '#a0302a' : '#3a2020'); ctx.fillRect(-46, -H0 * 0.47, 92, 70); }
  // tail
  if (kind === 'vanaras') { ctx.strokeStyle = tone(skin); ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(-face * 30, -H0 * 0.42); ctx.quadraticCurveTo(-face * 160, -H0 * 0.5, -face * 120, -H0 * 0.85 + Math.sin(t * 3) * 20); ctx.stroke(); ctx.strokeStyle = ink; ctx.lineWidth = 6; }
  // arms: one raised (waving a weapon / hand), one down
  const up = kind === 'sages' ? 0.2 : kind === 'devotees' ? 0.9 + Math.sin(t * 2) * 0.3 : 0.6 + Math.sin(t * (kind === 'vanaras' ? 6 : 2.5)) * 0.5;
  ctx.strokeStyle = tone(skin); ctx.lineWidth = 22;
  const shx = face * 56, shy = -H0 * 0.74;
  const hx = shx + face * Math.sin(up * 1.6) * 150, hy = shy + Math.cos(up * 1.6) * 150;
  ctx.beginPath(); ctx.moveTo(shx, shy); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-shx, shy); ctx.lineTo(-shx - face * 20, shy + 150); ctx.stroke();
  // weapon / staff / banner (a library crowd can choose its own weapon)
  ctx.lineWidth = 8;
  const wk = lc?.weapon ? ({ spear: 'soldiers', club: 'rakshasas', staff: 'sages', bow: 'bow', none: 'none' } as Record<string, string>)[lc.weapon] : kind;
  if (wk === 'bow') { ctx.strokeStyle = tone('#6a4424'); ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(hx, hy - 40, 120, -Math.PI / 2 - 1, -Math.PI / 2 + 1); ctx.stroke(); }
  else if (wk === 'soldiers' || wk === 'kauravas' || wk === 'pandavas') {
    ctx.strokeStyle = tone('#6a4a2a'); ctx.beginPath(); ctx.moveTo(-shx - face * 20, shy + 220); ctx.lineTo(-shx - face * 20, shy - 330); ctx.stroke();
    ctx.fillStyle = tone('#d8d8d0'); ctx.beginPath(); ctx.moveTo(-shx - face * 20, shy - 380); ctx.lineTo(-shx - face * 20 - 14, shy - 330); ctx.lineTo(-shx - face * 20 + 14, shy - 330); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tone(kind === 'pandavas' ? '#e0a020' : '#b08030'); ctx.beginPath(); ctx.arc(face * 30, -H0 * 0.6, 44, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.stroke();
    if (id % 7 === 0) { // a banner
      const bx = -shx - face * 20, by = shy - 330, wv = Math.sin(t * 4 + id) * 18;
      ctx.fillStyle = tone(kind === 'pandavas' ? '#e8901e' : kind === 'kauravas' ? '#b02020' : pal.accent);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + face * 80, by + wv, bx + face * 170, by + 10 + wv); ctx.lineTo(bx + face * 160, by + 90 + wv); ctx.quadraticCurveTo(bx + face * 80, by + 80 - wv, bx, by + 100); ctx.closePath(); ctx.fill();
    }
  } else if (wk === 'vanaras' || wk === 'rakshasas') {
    if (id % 2 === 0) { ctx.strokeStyle = tone('#5a3a1a'); ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + face * 30, hy - 160); ctx.stroke(); }
    else if (kind === 'vanaras') { ctx.fillStyle = tone('#7a7068'); ctx.beginPath(); ctx.arc(hx, hy - 30, 38, 0, Math.PI * 2); ctx.fill(); }
  } else if (wk === 'sages') { ctx.strokeStyle = tone('#7a5a3a'); ctx.beginPath(); ctx.moveTo(-shx - face * 20, shy + 300); ctx.lineTo(-shx - face * 10, shy - 120); ctx.stroke(); }
  // head
  ctx.strokeStyle = ink; ctx.lineWidth = 6;
  const hy0 = -H0 * 0.88;
  ctx.fillStyle = tone(skin); ctx.beginPath(); ctx.arc(0, hy0, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (kind === 'vanaras') { ctx.fillStyle = tone('#f0d6a8'); ctx.beginPath(); ctx.ellipse(face * 14, hy0 + 16, 34, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = tone(skin); ctx.beginPath(); ctx.arc(-face * 52, hy0 - 6, 18, 0, Math.PI * 2); ctx.fill(); }
  if (kind === 'rakshasas') { ctx.fillStyle = tone('#e8e0d0'); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 30, hy0 - 44); ctx.lineTo(sd * 52, hy0 - 110); ctx.lineTo(sd * 12, hy0 - 52); ctx.closePath(); ctx.fill(); } }
  if (kind === 'soldiers' || kind === 'kauravas' || kind === 'pandavas') { ctx.fillStyle = tone('#c89a3a'); ctx.beginPath(); ctx.moveTo(-60, hy0 - 10); ctx.quadraticCurveTo(0, hy0 - 110, 60, hy0 - 10); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (kind === 'sages') { ctx.fillStyle = tone('#eeeae0'); ctx.beginPath(); ctx.moveTo(-40, hy0 + 20); ctx.quadraticCurveTo(0, hy0 + 150, 40, hy0 + 20); ctx.closePath(); ctx.fill(); ctx.fillStyle = tone('#3a2a20'); ctx.beginPath(); ctx.arc(0, hy0 - 60, 30, 0, Math.PI * 2); ctx.fill(); }
  if (kind === 'devas') { ctx.fillStyle = tone('#f0c040'); ctx.beginPath(); ctx.moveTo(-44, hy0 - 40); ctx.lineTo(0, hy0 - 130); ctx.lineTo(44, hy0 - 40); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (kind === 'devotees' || kind === 'villagers') { ctx.fillStyle = tone('#1a1410'); ctx.beginPath(); ctx.arc(0, hy0 - 18, 54, Math.PI, 0); ctx.fill(); }
  // a face: even a small figure far behind must not be a blank dummy
  if (s > 0.12) {
    const ex = face * 12, dark = tone('#1a100c');
    ctx.fillStyle = dark; for (const o of [-17, 17]) { ctx.beginPath(); ctx.ellipse(ex + o, hy0 - 2, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.beginPath(); for (const o of [-17, 17]) { ctx.moveTo(ex + o - 9, hy0 - 17); ctx.lineTo(ex + o + 9, hy0 - 19); } ctx.moveTo(ex - 11, hy0 + 24); ctx.quadraticCurveTo(ex, hy0 + 32, ex + 11, hy0 + 24); ctx.stroke();
    if (kind === 'devas') { ctx.fillStyle = tone('#2a1a14'); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 52, hy0 + 14, 13, 44, sd * -0.12, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = tone(['#c8405a', '#3a7ab0', '#4a9a6a', '#8a4aa0'][id % 4]); ctx.beginPath(); ctx.moveTo(-56, -H0 * 0.77); ctx.lineTo(-24, -H0 * 0.78); ctx.lineTo(48, -H0 * 0.42); ctx.lineTo(18, -H0 * 0.4); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
  if (kind === 'devas') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y - (H0 * 0.6 + 260) * s, 0, x, y - (H0 * 0.6 + 260) * s, 260 * s); g.addColorStop(0, rgba(pal.light, 0.07 * (1 - haze))); g.addColorStop(1, rgba(pal.light, 0)); ctx.fillStyle = g; ctx.fillRect(x - 260 * s, y - (H0 * 0.6 + 520) * s, 520 * s, 520 * s); ctx.restore(); }
  void H;
}
