/**
 * The Guru Tales camera (v2, owner Dec 8: "there should be perspective and framing"). A real perspective
 * projection: characters stand on a ground plane at a depth z (0 = front of the stage), get smaller and closer
 * to the horizon as they go back, and the camera has a height (eye level, low angle, high angle) and a zoom.
 * Shots are solved by framing two points of a subject (e.g. the top of the crown and the waist) to two screen
 * heights. Moves glide (smootherstep ~0.8 s), holds push in slowly, impacts kick the frame for 7 frames.
 */
export const W = 1080, H = 1920;
export const DIST = 1800; // camera distance to the front of the stage (world units)
export interface Cam { x: number; F: number; horizon: number; hc: number; roll: number; z?: number } // z: the camera moved forward into the scene (a dolly / flyover)
export const WIDE: Cam = { x: 0, F: DIST, horizon: 760, hc: 700, roll: 0 };
export const DEPTH = { front: 0, mid: 650, back: 1500, far: 3200 } as const;
export type DepthName = keyof typeof DEPTH;

export const scaleAt = (cam: Cam, z: number) => cam.F / (z - (cam.z ?? 0) + DIST);
/** World (x, y up-negative, z depth) -> screen. */
export function project(cam: Cam, x: number, y: number, z: number) {
  const s = scaleAt(cam, z);
  return { x: W / 2 + (x - cam.x) * s, y: cam.horizon + (cam.hc + y) * s, s };
}
/** Solve a camera that puts world height yA at screen YA and yB at YB, for a subject at (x, z) placed at screen x SX. */
export function frame(x: number, z: number, yA: number, YA: number, yB: number, YB: number, hc: number, SX = W / 2): Cam {
  const s = (YB - YA) / Math.max(1, yB - yA);
  return { x: x - (SX - W / 2) / s, F: s * (z + DIST), horizon: YA - (hc + yA) * s, hc, roll: 0 };
}
export const glide = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * x * (x * (6 * x - 15) + 10); };
export function mixCam(a: Cam, b: Cam, k: number): Cam {
  const l = (p: number, q: number) => p + (q - p) * k;
  return { x: l(a.x, b.x), F: Math.exp(l(Math.log(a.F), Math.log(b.F))), horizon: l(a.horizon, b.horizon), hc: l(a.hc, b.hc), roll: l(a.roll, b.roll), z: l(a.z ?? 0, b.z ?? 0) };
}
/** Slow push toward the frame centre (the reference cameras are almost never dead still). */
export function pushed(c: Cam, secs: number, rate = 0.03): Cam {
  const k = 1 + rate * secs; // ~3% per second
  return { ...c, F: c.F * k, horizon: H * 0.45 + (c.horizon - H * 0.45) * k };
}
