/** The last step of a skit: the recording made in Roblox Studio gets its voices, sounds, music, captions and code cards. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RenderResult } from '../render.js';
import type { Kind } from '../../studio/kinds.js';
import type { SimSpec } from '../types.js';
import { luauTools, sh, studioPython, type Film } from './skit.js';

/** Bump when the kit, the sound, the voices or the lettering changes (formats/index.ts RENDER_VERSIONS). */
export const STUDIO_VERSION = 'studio-live-1';
export interface StudioPlan { kind?: Kind; film: Film; take?: string; voices?: string; match?: Record<string, { match: number; heard: string }> }

/** `take` = the joined recording, `voices` = the folder with the lines: both are put there by studio/record.ts right before this. */
export async function renderStudio(spec: SimSpec, outDir: string, _o: unknown = {}): Promise<RenderResult> {
  const p = (spec.custom as any)?.studio as StudioPlan; if (!p?.film?.beats?.length) throw new Error('This skit has no beats'); if (!p.take || !p.voices) throw new Error('This skit has not been recorded in Roblox Studio yet');
  const { fetchTake, recordAgain } = await import('../../studio/record.js'), py = await studioPython(), { luau } = await luauTools(); mkdirSync(join(outDir, 'voice'), { recursive: true });
  const { take, voices } = await fetchTake(p, outDir), f = join(outDir, 'film.json'); writeFileSync(f, JSON.stringify(p.film));
  await sh(py, ['finish.py', 'cut', f, take, voices, outDir], 30 * 60_000, { ...process.env, LUAU: luau });
  const r = JSON.parse(readFileSync(join(outDir, 'report.json'), 'utf8')) as { voice_over_sound_db: Record<string, number>; unknown_sounds: string[]; longest_freeze: number; white: boolean; seconds: number; end: number };
  // a broken recording is nobody's plan: it is simply recorded again
  const broken = r.white ? 'the picture was white (the Studio window was minimized)' : r.longest_freeze > 1.2 ? `it froze for ${r.longest_freeze.toFixed(1)} s` : r.seconds < r.end - 0.4 ? 'the end was missing' : null;
  if (broken && !p.take.startsWith('/')) await recordAgain(p.voices, broken);
  // the reviewer looks at the moments around every change of scene (agents/reviewer.ts cutTimes)
  writeFileSync(join(outDir, 'voice', 'timeline.json'), JSON.stringify({ beats: p.film.beats.map((b) => ({ start: b.from + 0.2 })) }));
  const lines = p.film.lines, quiet = Object.entries(r.voice_over_sound_db).filter(([, db]) => db < 2.5), bad = Object.entries(p.match ?? {}).filter(([, m]) => m.match < 0.8);
  return { videoPath: join(outDir, 'video.mp4'), thumbPath: join(outDir, 'thumb.png'), durationSec: r.end, winner: null, qa: [
    { key: 'studio_words', label: 'Lines spoken with the right words', value: lines.length ? 1 - bad.length / lines.length : 1, note: bad.map(([id, m]) => `${id} was heard as "${m.heard}"`).join('; ') || undefined },
    { key: 'studio_clear', label: 'Lines louder than the music and effects', value: lines.length ? 1 - quiet.length / lines.length : 1, note: quiet.map(([id]) => id).join(', ') || undefined },
    { key: 'studio_take', label: 'The recording from Roblox Studio is whole and smooth', value: broken ? 0 : 1, note: broken ?? undefined },
  ] };
}
