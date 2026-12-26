// Dev check: weapons, strikes, arrows, sides and blessings are drawn as planned. npx tsx src/render/story/storycheck.ts [out.png]
// Prints ok / FAIL per case (exit code 1 when one fails) and writes a phone-size sheet of the frames to look at.
import { createCanvas } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { SEED_CHARACTERS } from '../../story/characters.js';
import { sanitizeStory, type Story } from '../../story/script.js';
import { StorySim, type Timed } from './engine.js';

const roster = new Map(SEED_CHARACTERS.map((c) => [c.key, c]));
const SAY = 'The two brothers fought hard and one arrow struck Vali in the chest';
/** A sim for some beats (every beat says SAY, so act words are the same everywhere). */
function make(beats: any[]) {
  const story: Story = sanitizeStory({ title: '', beats: beats.map((b) => ({ say: SAY, scene: 'forest', ...b })) }, SEED_CHARACTERS);
  let t = 0.3;
  const timed: Timed[] = story.beats.map((b) => {
    const ws = b.say.split(/\s+/), start = t, words = ws.map((w, i) => [w, start + i * 0.36, start + i * 0.36 + 0.3] as [string, number, number]);
    t += ws.length * 0.36 + 0.35;
    return { start, dur: ws.length * 0.36, words };
  });
  const sim = new StorySim({ template: 'story_tale', durationSec: t } as any, story, timed, t, roster);
  return { sim, x: sim as any, story };
}
const shots: { label: string; sim: StorySim; t: number }[] = [];
let failed = 0;
const check = (name: string, ok: boolean, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? ` (${more})` : ''}`); };
const actor = (x: any, i: number, c: string) => x.segs[i].actors.find((a: any) => a.slot.c === c);
const rigOf = (x: any, i: number, c: string, t: number) => { const s = x.segs[i], d = x.placed(s, x.camAt(i, t), t).find((q: any) => q.a.slot.c === c); return x.rigFor(s, d, t); };
const holds = (x: any, i: number, c: string) => { const s = x.segs[i], h = rigOf(x, i, c, (s.a + s.b) / 2).hold; return [h.near, h.far].filter((o: any) => o && o !== 'none'); };
const drawn = (x: any, i: number, t: number): string[] => { const s = x.segs[i]; return x.onScreen(s, x.placed(s, x.camAt(i, t), t), t).map((d: any) => d.a.slot.c); };
const wayAt = (x: any, i: number, t: number) => { const s = x.segs[i], e = s.beat.event; return x.ends(s, x.onScreen(s, x.placed(s, x.camAt(i, t), t), t), e?.from, e?.to); };

const vali = { c: 'vali', at: 'left', face: 'sugriva' }, sugriv = { c: 'sugriva', at: 'right', face: 'vali' }, ram = { c: 'rama', at: 'far_right' };
const blow = { act: [{ do: 'strike', on: 'hard', to: 'sugriva' }] };

{ // an unarmed strike is bare-handed, and it lands
  const { sim, x } = make([{ shot: 'wide', cast: [{ ...vali, ...blow }, sugriv] }]);
  check('unarmed strike: no weapon', holds(x, 0, 'vali').length === 0, holds(x, 0, 'vali').join());
  const at = actor(x, 0, 'vali').plan.acts.find((a: any) => a.act === 'strike').at, gap = (t: number) => Math.abs(x.posAt(actor(x, 0, 'vali'), t) - x.posAt(actor(x, 0, 'sugriva'), t));
  check('strike closes the gap', gap(at) < 480 && gap(at) >= 270, `${gap(at).toFixed(0)} apart at the hit, ${gap(x.segs[0].a).toFixed(0)} before`);
  check('normal spacing again after it', Math.abs(gap(x.segs[0].b - 0.05) - gap(x.segs[0].a)) < 5);
  shots.push({ label: 'strike: before', sim, t: at - 1 }, { label: 'strike: hit', sim, t: at + 0.1 });
}
{ // armed, then not armed, in the same place
  const { sim, x } = make([{ shot: 'wide', cast: [{ ...vali, ...blow, armed: true }, sugriv] }, { shot: 'wide', cast: [{ ...vali, pose: 'kneel' }, sugriv] }]);
  check('armed beat: mace in hand', holds(x, 0, 'vali').includes('gada'));
  check('next beat: hands free', holds(x, 1, 'vali').length === 0);
  const at = actor(x, 0, 'vali').plan.acts.find((a: any) => a.act === 'strike').at;
  shots.push({ label: 'armed strike', sim, t: at + 0.1 }, { label: 'then unarmed', sim, t: x.segs[1].a + 2 });
}
{ // a two shot with the archer outside it, a medium shot with the target outside it, and the arrow afterwards
  const hit = { kind: 'arrow', from: 'rama', to: 'vali' };
  const { sim, x } = make([
    { shot: 'wide', cast: [vali, sugriv] },
    { shot: 'two', focus: 'vali', with: 'sugriva', cast: [vali, sugriv, ram], event: hit },
    { shot: 'medium', focus: 'vali', cast: [vali, sugriv] },
    { shot: 'wide', scene: 'river', cast: [{ ...vali, pose: 'kneel' }, sugriv] },
    { shot: 'wide', cast: [{ ...vali, arrow: false }, sugriv] },
    { shot: 'medium', focus: 'rama', cast: [ram], event: hit },
    { shot: 'wide', cast: [vali, ram], event: { ...hit, result: 'blocked' } },
  ]);
  const s = x.segs[1], fly = s.evT + s.projDur * 0.5, land = s.evT + s.projDur + 0.3, w = wayAt(x, 1, fly);
  check('two shot shows its two', drawn(x, 1, fly).sort().join() === 'sugriva,vali', drawn(x, 1, fly).join());
  check('arrow comes in at the edge, on the archer\'s side', !!w && !w.A.seen && w.A.x > 1080 && w.B.seen);
  check('arrow lodged after the hit, not before', rigOf(x, 1, 'vali', s.evT).arrows.length === 0 && rigOf(x, 1, 'vali', land).arrows.length === 1);
  check('still lodged in later beats, also elsewhere', [2, 3].every((i) => rigOf(x, i, 'vali', x.segs[i].a + 1).arrows.length === 1));
  check('cleared when the plan says so', rigOf(x, 4, 'vali', x.segs[4].a + 1).arrows.length === 0);
  const m = x.segs[5], v = wayAt(x, 5, m.evT + 0.2);
  check('medium shot: arrow leaves toward the target', !!v && v.A.seen && !v.B.seen && v.B.x < 0);
  check('blocked arrow leaves nothing', actor(x, 6, 'vali').arrows.length === 0); // the shot of the beat before is this same arrow
  shots.push({ label: 'two shot: arrow in', sim, t: fly }, { label: 'lodged', sim, t: land }, { label: 'later, medium', sim, t: x.segs[2].a + 2 }, { label: 'later, kneeling', sim, t: x.segs[3].a + 2 }, { label: 'cleared', sim, t: x.segs[4].a + 2 }, { label: 'medium: arrow out', sim, t: m.evT + m.projDur * 0.35 });
}
{ // the same shot told twice, with an earlier time in between: no arrow there, and only one at the end
  const hit = { kind: 'arrow', from: 'rama', to: 'vali' }, both = [vali, ram];
  const { sim, x } = make([{ shot: 'wide', cast: both }, { shot: 'wide', cast: both, event: hit }, { shot: 'wide', cast: both }, { shot: 'wide', scene: 'cave', cast: [vali, sugriv] }, { shot: 'wide', cast: both, event: hit }, { shot: 'wide', cast: both }]);
  const n = [2, 3, 5].map((i) => rigOf(x, i, 'vali', x.segs[i].a + 1).arrows.length);
  check('shot told twice: arrow, none in the flashback, one again', n.join() === '1,0,1', n.join());
  shots.push({ label: 'flashback: no arrow', sim, t: x.segs[3].a + 2 });
}
{ // planned sides stay, also when an earlier beat had them the other way round
  const { sim, x } = make([{ shot: 'wide', cast: [{ c: 'sugriva', at: 'left', face: 'sita' }, { c: 'sita', at: 'right', face: 'sugriva' }] }, { shot: 'wide', cast: [{ c: 'sugriva', at: 'right', face: 'sita', path: [{ x: 0.6 }, { on: 'struck', x: 0.4 }] }, { c: 'sita', at: 'left', face: 'sugriva' }] }]);
  const s = x.segs[1], a = x.posAt(actor(x, 1, 'sugriva'), s.b - 0.1), b = x.posAt(actor(x, 1, 'sita'), s.b - 0.1);
  check('planned sides and path positions kept', !x.mir[1] && a > 0 && b < 0 && Math.abs(a - 200) < 5, `${a.toFixed(0)} / ${b.toFixed(0)}`);
  shots.push({ label: 'sides, beat 1', sim, t: x.segs[0].a + 2 }, { label: 'sides, beat 2', sim, t: s.a + 2 });
}
{ // a blessing, and the same beat after an edit that leaves the event out
  const beat = { shot: 'wide', cast: [{ c: 'rama', at: 'left', face: 'sugriva' }, { c: 'sugriva', at: 'right', face: 'rama', pose: 'kneel' }] };
  const { sim, x, story } = make([{ ...beat, event: { kind: 'blessing', from: 'rama', to: 'sugriva' } }]);
  shots.push({ label: 'blessing', sim, t: x.segs[0].evT + 1.2 });
  try {
    const { applyEdits } = await import('../../agents/fixer.js');
    const after = applyEdits(story, [{ beat: 1, plan: { ...beat, scene: 'forest' } }], SEED_CHARACTERS).story;
    check('blessing gone after an edit without it', !after.beats[0].event);
    const again = make(after.beats);
    shots.push({ label: 'blessing removed', sim: again.sim, t: x.segs[0].evT + 1.2 });
  } catch (e) { console.log(`skipped: the edit check needs the worker's .env (${e instanceof Error ? e.message.split('\n')[0] : e})`); }
}

const out = process.argv[2] ?? 'out/storycheck.png', cw = 390, ch = 693, cols = 5;
const sheet = createCanvas(cw * cols, (ch + 30) * Math.ceil(shots.length / cols)), sc = sheet.getContext('2d'), big = createCanvas(1080, 1920), c = big.getContext('2d');
sc.fillStyle = '#ffffff'; sc.fillRect(0, 0, sheet.width, sheet.height);
shots.forEach((q, n) => {
  q.sim.t = q.t; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 1080, 1920); q.sim.draw(c);
  const px = (n % cols) * cw, py = Math.floor(n / cols) * (ch + 30);
  sc.drawImage(big, px, py + 30, cw - 6, ch); sc.fillStyle = '#111111'; sc.font = '18px sans-serif'; sc.fillText(q.label, px + 6, py + 21);
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, sheet.toBuffer('image/png'));
console.log(`${failed ? `${failed} failed` : 'all ok'}, frames in ${out}`);
if (failed) process.exitCode = 1;
