// npm run story:sample [tale|chalisa] [outDir]  -> renders a demo Guru Tales video
import { SEED_CHARACTERS } from '../../story/characters.js';
import { sanitizeStory, storyKeys } from '../../story/script.js';
import type { SimSpec } from '../types.js';
import { renderStory } from './render.js';

export const SAMPLE_STORIES: Record<string, any> = {
  tale: {
    title: 'Why did Hanuman ji forget his powers?',
    mood: 'dusk',
    beats: [
      { say: 'Hanuman ji could leap across an ocean. So why did he sit on the shore, unsure he could do it?', scene: 'ocean', mood: 'dusk', shot: 'establish', fx: ['dust'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'think', expr: 'sad' }, { c: 'angada', at: 'left', depth: 'back', pose: 'stand', expr: 'sad', face: 'hanuman' }, { c: 'jambavan', at: 'right', depth: 'mid', pose: 'stand', expr: 'calm', face: 'hanuman' }] },
      { say: 'As a child, he once saw the rising sun, thought it was a ripe fruit, and leapt into the sky to grab it.', scene: 'sky', mood: 'dawn', shot: 'wide', fx: ['rays'],
        cast: [{ c: 'bal_hanuman', at: 'left', pose: 'fly', expr: 'smile', move: 'fly_across', act: [{ do: 'reach', on: 'grab' }] }], props: [{ p: 'sun', at: 'right', high: true, size: 1.1 }] },
      { say: 'Indra struck him with his vajra, and the child fell to the earth.', scene: 'sky', mood: 'storm', shot: 'low', focus: 'indra', event: { kind: 'lightning' }, text: { kind: 'cite', text: 'Valmiki Ramayana · Kishkindha Kanda' },
        cast: [{ c: 'indra', at: 'center', pose: 'stand', expr: 'angry', hold: { r: 'vajra' }, move: 'float', act: [{ do: 'raise_weapon', on: 'struck' }] }] },
      { say: 'Seeing his son hurt, the wind god Vayu stopped the air in all three worlds, until the gods healed the boy and blessed him.', scene: 'heaven', mood: 'divine', shot: 'wide', fx: ['sparkles'], event: { kind: 'blessing', from: 'brahma', to: 'bal_hanuman' },
        cast: [{ c: 'vayu', at: 'left', pose: 'stand', expr: 'sad', act: [{ do: 'cry', on: 'hurt' }, { do: 'fist', on: 'stopped' }] }, { c: 'bal_hanuman', at: 'center', depth: 'mid', pose: 'kneel', expr: 'calm' }, { c: 'brahma', at: 'right', pose: 'stand', expr: 'calm', move: 'float', act: [{ do: 'bless', on: 'blessed' }] }] },
      { say: 'But the young vanara was full of mischief, and he kept disturbing the sages in their meditation.', scene: 'ashram', mood: 'day', shot: 'wide',
        cast: [{ c: 'sage', at: 'left', depth: 'mid', pose: 'meditate', expr: 'closed' }, { c: 'bal_hanuman', at: 'right', pose: 'stand', expr: 'smile', move: 'enter_right', act: [{ do: 'laugh', on: 'mischief' }, { do: 'wave', on: 'disturbing' }] }] },
      { say: 'So, the later tellings say, the sages gave him a gentle curse: he would forget his powers, until someone reminded him.', scene: 'ashram', mood: 'mystery', shot: 'close', focus: 'sage', event: { kind: 'burst' },
        cast: [{ c: 'sage', at: 'center', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'point', on: 'curse' }, { do: 'count', on: 'until' }] }] },
      { say: 'Years later, on the shore of the ocean, the old bear king Jambavan turned to him.', scene: 'ocean', mood: 'night', shot: 'two', focus: 'jambavan', with: 'hanuman',
        cast: [{ c: 'hanuman', at: 'right', pose: 'think', expr: 'sad' }, { c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', move: 'approach', act: [{ do: 'turn_to', on: 'turned', to: 'hanuman' }] }] },
      { say: 'You are the son of the wind. You were born to do this. Remember who you are.', shot: 'ots', focus: 'jambavan', with: 'hanuman', text: { kind: 'quote', text: 'Remember who you are' },
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'point', on: 'son', to: 'hanuman' }, { do: 'fist', on: 'born' }, { do: 'hand_on_heart', on: 'remember' }] }, { c: 'hanuman', at: 'right', pose: 'stand', expr: 'surprised' }] },
      { say: 'And Hanuman ji remembered.', shot: 'extreme', focus: 'hanuman',
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm' }, { c: 'hanuman', at: 'right', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'remembered' }] }] },
      { say: 'He grew, and grew, as tall as a mountain.', scene: 'ocean', mood: 'divine', shot: 'reveal', focus: 'hanuman', fx: ['embers'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'hips', expr: 'smile', move: 'grow', size: 2.6, glow: 1 }, { c: 'jambavan', at: 'left', depth: 'back', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'grew' }] }] },
      { say: 'With one roar, he leapt across the ocean toward Lanka.', scene: 'sky', mood: 'dusk', shot: 'wide', fx: ['shake'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'fly', expr: 'fierce', move: 'fly_across', act: [{ do: 'roar', on: 'roar' }] }] },
      { say: 'The power was always inside him. He only needed someone to remind him. Who reminds you of yours?', scene: 'temple', mood: 'divine', shot: 'medium', fx: ['dust'], text: { kind: 'question', text: 'Who reminds you?' },
        cast: [{ c: 'hanuman', at: 'center', pose: 'stand', expr: 'calm', glow: 0.8, act: [{ do: 'namaste', on: 'always' }, { do: 'hand_on_heart', on: 'remind' }] }] },
    ],
  },
  duel: {
    title: 'The arrow that ended Ravan',
    mood: 'battle',
    beats: [
      { say: 'For ten days the war raged on the shores of Lanka.', scene: 'battlefield', mood: 'battle', shot: 'high', fx: ['embers', 'dust'],
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'fight', expr: 'angry' }, { c: 'ravana', at: 'right', depth: 'mid', pose: 'fight', expr: 'fierce' }] },
      { say: 'Ravan laughed. Every time a head fell, another grew back.', shot: 'low', focus: 'ravana',
        cast: [{ c: 'ravana', at: 'center', pose: 'stand', expr: 'fierce', size: 1.2, speaking: true, act: [{ do: 'laugh', on: 'laughed' }, { do: 'raise_weapon', on: 'grew' }] }] },
      { say: 'Then Vibhishan stepped close to Shri Ram and whispered. His life is hidden in his navel.', scene: 'battlefield', mood: 'battle', shot: 'ots', focus: 'vibhishana', with: 'rama',
        cast: [{ c: 'rama', at: 'left', pose: 'stand', expr: 'calm' }, { c: 'vibhishana', at: 'right', pose: 'stand', expr: 'sad', move: 'approach', speaking: true, act: [{ do: 'point', on: 'hidden' }] }] },
      { say: 'Shri Ram closed his eyes, and called on the weapon of Brahma.', shot: 'extreme', focus: 'rama', fx: ['sparkles'],
        cast: [{ c: 'rama', at: 'center', pose: 'stand', expr: 'closed', glow: 0.7, act: [{ do: 'look_down', on: 'closed' }] }] },
      { say: 'The arrow blazed across the sky.', shot: 'wide', event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'stand', expr: 'angry', glow: 0.6, act: [{ do: 'shoot', on: 'blazed', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'fight', expr: 'surprised' }] },
      { say: 'And the king of Lanka fell.', shot: 'medium', focus: 'ravana', fx: ['shake'],
        cast: [{ c: 'ravana', at: 'center', pose: 'stand', expr: 'surprised', act: [{ do: 'fall', on: 'fell' }] }] },
      { say: 'The gods rained flowers, and Shri Ram bowed his head, not in pride, but in sorrow for a great scholar lost.', scene: 'battlefield', mood: 'dawn', shot: 'push_in', focus: 'rama', fx: ['petals'],
        cast: [{ c: 'rama', at: 'center', pose: 'stand', expr: 'sad', act: [{ do: 'bow', on: 'bowed' }] }, { c: 'lakshmana', at: 'left', depth: 'mid', pose: 'stand', expr: 'calm' }, { c: 'hanuman', at: 'right', depth: 'mid', pose: 'namaste', expr: 'calm' }] },
    ],
  },
  chalisa: {
    title: '',
    part: 'Hanuman Chalisa · Part 3',
    mood: 'dawn',
    beats: [
      { say: 'महाबीर बिक्रम बजरंगी। कुमति निवार सुमति के संगी॥', lang: 'hi', scene: 'mountain', mood: 'dawn', cast: [{ c: 'hanuman', at: 'center', pose: 'hold_up', expr: 'calm', glow: 0.6 }], shot: 'wide', text: { kind: 'verse', dev: 'महाबीर बिक्रम बजरंगी। कुमति निवार सुमति के संगी॥', roman: 'Mahabir bikram Bajrangi, kumati nivar sumati ke sangi' }, fx: ['rays'] },
      { say: 'Hanuman ji is a mighty hero, strong as a thunderbolt. He removes wrong thinking, and stands with those who think clearly.', scene: 'mountain', mood: 'storm', cast: [{ c: 'hanuman', at: 'center', pose: 'raise', expr: 'fierce' }], shot: 'medium', fx: ['lightning'], text: { kind: 'define', term: 'Bajrangi', meaning: 'with a body like a thunderbolt' } },
      { say: 'Vibhishan\'s story shows what that means. He left Lanka, and came to Shri Ram.', scene: 'ocean', mood: 'dawn', cast: [{ c: 'vibhishana', at: 'right', pose: 'namaste', move: 'enter_right' }, { c: 'rama', at: 'left', pose: 'stand', expr: 'calm' }], shot: 'wide', text: { kind: 'cite', text: 'Valmiki Ramayana · Yuddha Kanda' } },
      { say: 'Sugriv was suspicious. What if Ravan had sent his own brother as a spy?', cast: [{ c: 'sugriva', at: 'left', pose: 'point', expr: 'angry', speaking: true }, { c: 'vibhishana', at: 'right', pose: 'namaste', expr: 'sad' }], shot: 'wide' },
      { say: 'But Hanuman ji looked at his words and his face, and understood why he had left.', cast: [{ c: 'hanuman', at: 'center', pose: 'cross', expr: 'calm' }], shot: 'close' },
      { say: 'He advised Shri Ram to accept him. And Shri Ram gave Vibhishan his protection.', cast: [{ c: 'rama', at: 'left', pose: 'bless', expr: 'smile' }, { c: 'hanuman', at: 'center', pose: 'namaste', expr: 'calm' }, { c: 'vibhishana', at: 'right', pose: 'kneel', expr: 'calm' }], shot: 'wide', event: { kind: 'blessing', from: 'rama', to: 'vibhishana' }, fx: ['petals'] },
      { say: 'He did not judge him by his family. He judged him by his heart. Sumati ke sangi.', scene: 'temple', mood: 'divine', cast: [{ c: 'hanuman', at: 'center', pose: 'meditate', expr: 'closed', glow: 0.7 }], shot: 'wide', fx: ['rays', 'dust'] },
    ],
  },
};

const which = process.argv[2] || 'tale';
const out = process.argv[3] || `out/story-${which}`;
if (process.argv[1]?.endsWith('sample.ts')) {
  const raw = SAMPLE_STORIES[which];
  const story = sanitizeStory(raw, SEED_CHARACTERS);
  const cast = SEED_CHARACTERS.filter((c) => storyKeys(story).includes(c.key));
  const spec: SimSpec = {
    template: which === 'chalisa' ? 'chalisa_verse' : which === 'duel' ? 'ramayana_saga' : 'story_tale', seed: 1, durationSec: 60, hook: story.title, competitors: [],
    custom: { story, cast }, palette: { bg: '#120c08', fg: '#f6e7c4', accent: '#e8b84a' }, twist: { kind: 'none', atSec: 0, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 50 },
  };
  const t0 = Date.now();
  renderStory(spec, out, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
    .then((r) => console.log(`\n${r.videoPath} ${r.durationSec.toFixed(1)}s qa=${JSON.stringify(r.qa.map((q) => [q.key, +q.value.toFixed(3)]))} (${((Date.now() - t0) / 1000).toFixed(0)}s)`))
    .catch((e) => { console.error(e); process.exit(1); });
}
