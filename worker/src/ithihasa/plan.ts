/** The plan of one Ithihasa film: what is said, what is seen, where it comes from. Written by store.ts, staged by scripts/ithihasa-film.ts. */
export interface IthihasaShot { name: string; see: string; camera: string; sound: string; line: number | null; job: 'hook' | 'story' | 'comedy' | 'spectacle' | 'climax' | 'lesson' | 'ending' }
export interface IthihasaSource { claim: string; where: string; url: string; status: 'original' | 'later telling' | 'our staging' }
export interface IthihasaPlan {
  story: string; epic: string; title_card: string[]; hero: string; wants: string; stakes: string; lesson: string; comedy: string; spectacle: string[];
  lines: { text: string }[]; shots: IthihasaShot[]; sources: IthihasaSource[]; sounds?: { word: string; hindi: string }[]; ends_on: string;
  series?: { title: string; part: number } | null;
}
export const FORMAT_SHORT = 'ithihasa_short';
/** Spoken words and shots of a Short. The gentle narrator speaks about 2.6 words a second at speed .75. */
export const SHORT = { words: [70, 118] as const, lines: [6, 12] as const, shots: [11, 17] as const };

const str = (description: string) => ({ type: 'string', description });
export const planSchema = {
  type: 'object', required: ['title', 'hook', 'caption', 'hashtags', 'why_viral', 'predicted_score', 'plan'],
  properties: {
    title: str('YouTube title, under 60 characters, makes people need to know; never tells the ending'), hook: str('the promise of the first second, max 9 words'), caption: str('1-2 lines, no hashtags, names the source text (e.g. "From the Mahabharata, Vana Parva")'), hashtags: { type: 'array', items: { type: 'string' } }, why_viral: str('one sentence'), predicted_score: { type: 'number' },
    plan: { type: 'object', required: ['story', 'epic', 'title_card', 'hero', 'wants', 'stakes', 'lesson', 'comedy', 'spectacle', 'lines', 'shots', 'sources', 'sounds', 'ends_on'], properties: {
      story: str('the story in one plain sentence'), epic: str('the text it comes from: Ramayana, Mahabharata, Hanuman Chalisa'), title_card: { type: 'array', items: { type: 'string' }, description: 'the title on screen, one or two short lines, max 18 letters each' },
      hero: str('who, and one human thing about them'), wants: str('what they want, concretely'), stakes: str('what is lost if they fail'), lesson: str('what it teaches, in under 12 plain words, growing out of what happens'), comedy: str('the funny moment: who, the setup, the turn, whose face we cut to. Never at the expense of a god or saint'), spectacle: { type: 'array', items: { type: 'string' }, description: 'at least three moments people will rewatch, each a picture nobody has seen before' },
      lines: { type: 'array', items: { type: 'object', required: ['text'], properties: { text: str('what the narrator says: one or two short spoken sentences') } } },
      shots: { type: 'array', items: { type: 'object', required: ['name', 'see', 'camera', 'sound', 'line', 'job'], properties: { name: str('one lowercase word, unique: used as a function name'), see: str('exactly what happens on screen, second by second: who, where, what they do with their body and face, light and colour'), camera: str('size, angle and move, different from the shot before'), sound: str('music mood and the noises we hear'), line: { type: ['integer', 'null'], description: 'number of the spoken line (0 = first) that starts in this shot, or null' }, job: { type: 'string', enum: ['hook', 'story', 'comedy', 'spectacle', 'climax', 'lesson', 'ending'] } } } },
      sources: { type: 'array', items: { type: 'object', required: ['claim', 'where', 'url', 'status'], properties: { claim: str('one thing the film says or shows'), where: str('book and chapter, or verse'), url: str('a page you opened that has it'), status: { type: 'string', enum: ['original', 'later telling', 'our staging'] } } } },
      sounds: { type: 'array', items: { type: 'object', required: ['word', 'hindi'], properties: { word: str('a name or Sanskrit word as written in the lines, lowercase'), hindi: str('the same in Devanagari') } }, description: 'every name in the lines' }, ends_on: str('the last picture and the feeling it leaves'),
    } },
  },
};
export const words = (p: IthihasaPlan) => p.lines.map((l) => l.text).join(' ').split(/\s+/).filter(Boolean).length;
/** What is wrong with a plan before anyone reads it. */
export function problems(p: IthihasaPlan): string[] {
  const out: string[] = [], n = words(p), L = p.lines.length, S = p.shots.length;
  if (n < SHORT.words[0] || n > SHORT.words[1]) out.push(`${n} spoken words; a Short needs ${SHORT.words[0]}-${SHORT.words[1]}`);
  if (L < SHORT.lines[0] || L > SHORT.lines[1]) out.push(`${L} lines; needs ${SHORT.lines[0]}-${SHORT.lines[1]}`);
  if (S < SHORT.shots[0] || S > SHORT.shots[1]) out.push(`${S} shots; needs ${SHORT.shots[0]}-${SHORT.shots[1]}`);
  const placed = p.shots.map((s) => s.line).filter((x): x is number => x != null);
  for (let i = 0; i < L; i++) if (placed.filter((x) => x === i).length !== 1) out.push(`line ${i} must start in exactly one shot`);
  if (placed.some((x, i) => i && x <= placed[i - 1])) out.push('the lines must be spoken in order');
  const names = p.shots.map((s) => s.name); if (new Set(names).size !== S || names.some((x) => !/^[a-z][a-z0-9_]*$/.test(x))) out.push('every shot needs its own one-word lowercase name');
  for (const j of ['hook', 'comedy', 'climax', 'lesson'] as const) if (!p.shots.some((s) => s.job === j)) out.push(`no shot does the job "${j}"`);
  if (p.spectacle.length < 3) out.push('needs three moments of spectacle');
  if (!p.sources.length || p.sources.some((s) => s.status !== 'our staging' && !/^https?:\/\//.test(s.url))) out.push('every claim from a text needs the page it was checked on');
  if (p.lines.some((l) => l.text.split(/(?<=[.!?])\s+/).some((x) => x.split(/\s+/).length > 22))) out.push('a spoken sentence is longer than 22 words');
  if (!p.title_card.length || p.title_card.length > 2 || p.title_card.some((x) => x.length > 20)) out.push('title_card: one or two lines of max 20 letters');
  return out;
}
export const scriptText = (p: IthihasaPlan) => p.shots.map((s, i) => `${i + 1}. [${s.name}, ${s.job}] ${s.line != null ? `"${p.lines[s.line]?.text ?? ''}" ` : ''}${s.see}`).join('\n');
