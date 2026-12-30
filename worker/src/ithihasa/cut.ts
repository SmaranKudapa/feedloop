/** The final cut of a weekly episode: joins the chapters, lets the sound of one ring into the next, makes the preview, the thumbnail and the YouTube chapter list, and has an editor watch the whole. */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from '../config.js';
import type { Channel } from '../db.js';
import { getFormat } from '../formats/index.js';
import { instructionsFor } from '../instructions.js';
import { askJSON } from '../llm.js';
import { episodeText, FORMAT_EPISODE, type IthihasaEpisode } from './plan.js';

/** What is kept about each chapter in the post (spec.custom.ithihasa.chapters). */
export interface ChapterState { done?: boolean; tries?: number; resume?: string; problems?: string[]; film?: string; score?: string; thumb?: string; sheet?: string; seconds?: number; critic?: number; review?: number }
const ff = (args: string[]) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
export const secondsOf = (file: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

/** films, scores: one per chapter, in order. Pictures are joined as they are; the raw scores overlap where one still rings; loudness is set once for the whole. */
export function join_(films: string[], scores: string[], dir: string): { video: string; preview: string; starts: number[]; seconds: number } {
  const len = films.map(secondsOf), starts = len.map((_, i) => len.slice(0, i).reduce((a, b) => a + b, 0)), seconds = len.reduce((a, b) => a + b, 0), txt = join(dir, 'join.txt'), video = join(dir, 'episode.mp4'), preview = join(dir, 'preview.mp4'), wav = join(dir, 'episode.wav');
  writeFileSync(txt, films.map((f) => `file '${f}'`).join('\n'));
  ff([...scores.flatMap((s) => ['-i', s]), '-filter_complex', `${scores.map((_, i) => `[${i}:a]aresample=48000,adelay=${Math.round(starts[i] * 1000)}:all=1[a${i}]`).join(';')};${scores.map((_, i) => `[a${i}]`).join('')}amix=inputs=${scores.length}:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad,atrim=0:${seconds.toFixed(3)}[m]`, '-map', '[m]', wav]);
  ff(['-f', 'concat', '-safe', '0', '-i', txt, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', video]);
  // the dashboard's copy has to stay small: 540p, at most about 30 MB
  const kb = Math.min(700, Math.floor(30 * 8192 / seconds) - 72); ff(['-i', video, '-vf', 'scale=-2:540', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${kb}k`, '-maxrate', `${kb * 2}k`, '-bufsize', `${kb * 4}k`, '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', preview]);
  return { video, preview, starts, seconds };
}
/** Thumbnails stay under 2 MB: 1280x720 for an episode, 1080x1920 for a Short. */
export function thumbnail(png: string, out: string, tall = false) { for (const q of ['2', '4', '7']) { ff(['-i', png, '-vf', `scale=${tall ? '1080:1920' : '1280:720'}:flags=lanczos`, '-q:v', q, out]); if (statSync(out).size < 1.9e6) return out; } return out; }
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** The description under the episode: what it is, the chapter list (YouTube makes markers of it), and the texts it follows. */
export function describe(caption: string, e: IthihasaEpisode, starts: number[]) {
  const src = [...new Set(e.sources.filter((s) => s.status !== 'our staging').map((s) => s.where.trim()))].slice(0, 12);
  return `${caption.trim()}\n\n${e.chapters.map((c, i) => `${clock(i ? starts[i] : 0)} ${c.title}`).join('\n')}\n\nFrom the texts: ${src.join('; ')}`.slice(0, 4500);
}
export interface EditorVerdict { score: number; summary: string; redo: { chapter: number; problems: string[] }[]; thumb: number }
const b64 = (f: string) => `data:image/jpeg;base64,${readFileSync(f).toString('base64')}`;
/** Watches the finished episode as a whole. Every chapter was judged alone already, so this is about what only shows together. */
export async function editor(channel: Channel, post: { id: string; title: string }, e: IthihasaEpisode, video: string, starts: number[], seconds: number, thumbs: string[], dir: string): Promise<EditorVerdict> {
  const sheets = starts.map((s, i) => { const d = (starts[i + 1] ?? seconds) - s, o = join(dir, `ch${i + 1}.jpg`); ff(['-ss', s.toFixed(2), '-t', d.toFixed(2), '-i', video, '-vf', `fps=${(20 / d).toFixed(4)},scale=480:-1,tile=4x5:padding=4:color=white`, '-frames:v', '1', '-q:v', '4', o]); return o; }), t = join(dir, 'thumbs.jpg');
  ff([...thumbs.flatMap((x) => ['-i', x]), '-filter_complex', `${thumbs.map((_, i) => `[${i}:v]scale=640:360,setsar=1[t${i}]`).join(';')};${thumbs.map((_, i) => `[t${i}]`).join('')}hstack=inputs=${thumbs.length}`, '-frames:v', '1', '-q:v', '3', t]);
  return askJSON<EditorVerdict>(`You are cutting this week's episode of "${channel.name}": "${post.title}", ${clock(seconds)} long, ${e.chapters.length} chapters. Images 1 to ${sheets.length}: 20 frames of each chapter, left to right, top to bottom. Last image: one possible thumbnail per chapter, 1 to ${thumbs.length} from left to right.\n\nTHE EPISODE\n${episodeText(e)}\nLesson: ${e.lesson}\nRunning joke: ${e.comedy}\nReturning object: ${e.motif}\nGrand scene: ${e.set_piece}\n\n${instructionsFor('reviewer', channel, { format: getFormat(FORMAT_EPISODE) })}\n\nEvery chapter was already checked alone. Judge what only shows when you watch it all: does somebody look different from one chapter to the next (clothes, colours, age, a prop)? Does a place or the time of day jump without a reason? Do two chapters look or feel the same, or repeat a joke or a view? Does it grow, and is the grand scene clearly the biggest? Do the joke, the object and the lesson pay off? Is there a stretch where people would leave?\nscore 0-10: 8 means you would proudly premiere it. redo: only chapters that must be made better before it can go out (empty if none), each with exact problems a director can act on. Do not send a chapter back for taste. thumb: the picture most people would click, readable when tiny.`,
    { type: 'object', required: ['score', 'summary', 'redo', 'thumb'], properties: { score: { type: 'number' }, summary: { type: 'string', description: '1-2 sentences' }, redo: { type: 'array', items: { type: 'object', required: ['chapter', 'problems'], properties: { chapter: { type: 'number', description: '1 = first' }, problems: { type: 'array', items: { type: 'string' } } } } }, thumb: { type: 'number', description: '1 = first' } } },
    'You are the editor and last pair of eyes of an animated series. Honest, precise, on the side of the audience.', 4000, { channelId: channel.id, postId: post.id, agent: 'reviewer' }, { model: config.storyModel, images: [...sheets, t].map(b64) } as any);
}
