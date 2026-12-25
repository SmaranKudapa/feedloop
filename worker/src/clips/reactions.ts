/**
 * Reaction pictures an edit can throw on screen. The emoji are Microsoft's Fluent set (MIT, assets/reactions), a
 * mascot's faces are drawn by its own file. Nothing here is a real person or a frame from a film, so nothing needs a licence.
 */
import { createCanvas, loadImage, type Image, type SKRSContext2D } from '@napi-rs/canvas';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIGGY, drawDiggy, type DiggyFace } from './diggy.js';

const EMOJI: Record<string, string> = {
  moai: 'stone face: deadpan, the classic one for a vine boom', skull: 'dead, or dead laughing', crying: 'sobbing', eyebrow: 'raised eyebrow: excuse me?', eyes: 'looking over: did you see that',
  clown: 'someone just played themselves', scream: 'screaming', melting: 'melting with embarrassment', nerd: 'um, actually', salute: 'farewell, soldier', flushed: 'wide-eyed, caught', deadpan: 'no reaction at all', mindblown: 'head explodes',
};
/** Faces only a channel whose style.video.reactions names the set may use. */
export const FACE_SETS: Record<string, Record<string, string>> = { diggy: DIGGY };
/** Off unless the channel asks for it: style.video.reactions = 'emoji', or a mascot's set (which brings the emoji too). */
export const facesFor = (set?: string): Record<string, string> => (!set ? {} : { ...FACE_SETS[set], ...EMOJI });
const ALL = new Set([...Object.keys(EMOJI), ...Object.values(FACE_SETS).flatMap(Object.keys)]);
export const isFace = (f: unknown): f is string => typeof f === 'string' && ALL.has(f);

const DIR = join(resolve(dirname(fileURLToPath(import.meta.url)), '../..'), 'assets/reactions');
const loaded = new Map<string, Image>();
export async function loadFaces(faces: string[]) {
  for (const f of faces) if (f in EMOJI && !loaded.has(f)) loaded.set(f, await loadImage(join(DIR, `${f}.webp`)));
}

const PAD = 110, BOX = 512 + PAD * 2, art = createCanvas(BOX, BOX), mask = createCanvas(BOX, BOX);
/** The face as a sticker with a white edge, its middle at (x, y), size = its width. */
function sticker(ctx: SKRSContext2D, face: string, age: number, x: number, y: number, size: number) {
  const a = art.getContext('2d'), m = mask.getContext('2d'), k = size / 512, edge = 11;
  a.clearRect(0, 0, BOX, BOX); a.save(); a.translate(PAD, PAD);
  if (face in EMOJI) a.drawImage(loaded.get(face)!, 0, 0, 512, 512); else drawDiggy(a, face as DiggyFace, age);
  a.restore();
  m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, BOX, BOX); m.drawImage(art, 0, 0); m.globalCompositeOperation = 'source-in'; m.fillStyle = '#fff'; m.fillRect(0, 0, BOX, BOX);
  for (let i = 0; i < 16; i++) { const r = (i / 16) * Math.PI * 2; ctx.drawImage(mask, x - (BOX * k) / 2 + Math.cos(r) * edge, y - (BOX * k) / 2 + Math.sin(r) * edge, BOX * k, BOX * k); }
  ctx.drawImage(art, x - (BOX * k) / 2, y - (BOX * k) / 2, BOX * k, BOX * k);
}

export type Place = 'left' | 'right' | 'center' | 'full';
export type Move = 'slam' | 'slide' | 'shake' | 'creep';
export const PLACES: Place[] = ['left', 'right', 'center', 'full'], MOVES: Move[] = ['slam', 'slide', 'shake', 'creep'];

/** One reaction at `age` seconds of the `sec` it is shown, on the 1080 x 1920 picture. */
export function drawReaction(ctx: SKRSContext2D, face: string, at: Place, move: Move, age: number, sec: number) {
  const W = 1080, H = 1920, out = Math.min(1, Math.max(0, (sec - age) / 0.12)); // leaves fast
  if (at === 'full') { // the video cuts away to the face
    const g = ctx.createRadialGradient(W / 2, 900, 100, W / 2, 900, 1200); g.addColorStop(0, '#5a5f73'); g.addColorStop(1, '#11131c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 960); ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-150, -1500); ctx.lineTo(150, -1500); ctx.fill(); }
    ctx.restore();
  }
  const [x0, y0, size] = at === 'full' ? [W / 2, 1010, 820] : at === 'center' ? [W / 2, 1090, 540] : [at === 'left' ? 230 : 800, 1180, 360];
  let x = x0, y = y0, k = at === 'full' ? 1 : out, turn = 0;
  if (move === 'slam') { const p = Math.min(1, age / 0.09); k *= 1 + 1.3 * (1 - p); const s = 26 * Math.exp(-Math.max(0, age - 0.09) * 9); x += Math.sin(age * 90) * s; y += Math.cos(age * 77) * s; }
  if (move === 'slide') { const p = 1 - (1 - Math.min(1, age / 0.22)) ** 3; if (at === 'center' || at === 'full') y += (1 - p) * 900; else x += (at === 'left' ? -1 : 1) * (1 - p) * 520; turn = (1 - p) * (at === 'left' ? -0.5 : 0.5); }
  if (move === 'shake') { x += Math.sin(age * 82) * 13; y += Math.cos(age * 67) * 13; turn = Math.sin(age * 50) * 0.05; k *= Math.min(1, age / 0.06); }
  if (move === 'creep') k *= 0.8 + 0.45 * Math.min(1, age / Math.max(0.5, sec)); // a slow zoom while nobody says anything
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); sticker(ctx, face, age, 0, 0, size * Math.max(0.01, k)); ctx.restore();
}
