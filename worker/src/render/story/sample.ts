// npm run story:sample [tale|chalisa] [outDir]  -> renders a demo Guru Tales video
import { SEED_CHARACTERS } from '../../story/characters.js';
import { sanitizeStory, storyKeys } from '../../story/script.js';
import { libraryFrom, setLibrary } from './library.js';
import { cleanCharacter, type CharDesign } from '../../story/characters.js';
import type { SimSpec } from '../types.js';
import { renderStory } from './render.js';

export const SAMPLE_STORIES: Record<string, any> = {
  tale: {
    title: 'Why did Hanuman ji forget his powers?',
    mood: 'dusk',
    beats: [
      { say: 'This is the tale of Hanuman ji, who crossed the ocean in a single leap.', scene: 'sky', mood: 'dusk', shot: 'wide', fx: ['shake'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'fly', expr: 'fierce', move: 'fly_across', act: [{ do: 'fist', on: 'single' }] }] },
      { say: 'Yet moments before, he sat on the shore, sure he could not do it.', scene: 'ocean', mood: 'dusk', water: 'right', shot: 'establish', fx: ['dust'], crowd: { left: 'vanaras' },
        cast: [{ c: 'hanuman', at: 'left', pose: 'think', expr: 'sad' }, { c: 'angada', at: 'far_left', depth: 'back', pose: 'stand', expr: 'sad', face: 'hanuman' }, { c: 'jambavan', at: 'left', depth: 'mid', pose: 'stand', expr: 'calm', face: 'hanuman' }] },
      { say: 'As a child, he saw the rising sun and thought it was a ripe fruit. He leapt into the sky, grabbed it, and tried to eat it.', scene: 'sky', mood: 'dawn', shot: 'wide', fx: ['rays'],
        cast: [{ c: 'bal_hanuman', at: 'left', pose: 'fly', expr: 'smile', move: 'float', act: [{ do: 'reach', on: 'fruit' }, { do: 'grab', on: 'grabbed', obj: 'sun' }, { do: 'eat', on: 'eat', obj: 'sun' }] }], props: [{ p: 'sun', at: 'right', size: 0.7 }] },
      { say: 'Indra hurled his vajra at him, and the child fell to the earth.', scene: 'sky', mood: 'storm', shot: 'wide', focus: 'indra', text: { kind: 'cite', text: 'Valmiki Ramayana · Kishkindha Kanda' },
        cast: [{ c: 'indra', at: 'right', pose: 'stand', expr: 'angry', hold: { r: 'vajra' }, move: 'float', act: [{ do: 'raise_weapon', on: 'hurled' }, { do: 'throw', on: 'vajra', obj: 'vajra', to: 'bal_hanuman' }] }, { c: 'bal_hanuman', at: 'left', pose: 'fly', expr: 'surprised', move: 'float', act: [{ do: 'fall', on: 'fell' }] }] },
      { say: 'Seeing his son hurt, the wind god Vayu stopped the air in all three worlds, until the gods healed the boy and blessed him.', scene: 'heaven', mood: 'divine', shot: 'wide', fx: ['sparkles'], event: { kind: 'blessing', from: 'brahma', to: 'bal_hanuman' }, crowd: { all: 'devas' },
        cast: [{ c: 'vayu', at: 'left', pose: 'stand', expr: 'sad', act: [{ do: 'cry', on: 'hurt' }, { do: 'fist', on: 'stopped' }] }, { c: 'bal_hanuman', at: 'center', depth: 'mid', pose: 'kneel', expr: 'calm' }, { c: 'brahma', at: 'right', pose: 'stand', expr: 'calm', move: 'float', act: [{ do: 'bless', on: 'blessed' }] }] },
      { say: 'But the young vanara was full of mischief. He tossed the sages\' pots and kept disturbing their meditation.', scene: 'ashram', mood: 'day', shot: 'wide',
        cast: [{ c: 'sage', at: 'left', depth: 'mid', pose: 'meditate', expr: 'closed' }, { c: 'bal_hanuman', at: 'right', pose: 'stand', expr: 'smile', move: 'enter_right', holds: [{ o: 'kalash', hand: 'right', size: 0.6 }], act: [{ do: 'laugh', on: 'mischief' }, { do: 'throw', on: 'tossed', obj: 'kalash', to: 'up' }] }] },
      { say: 'So, the later tellings say, the sages gave him a gentle curse: he would forget his powers, until someone reminded him.', scene: 'ashram', mood: 'mystery', shot: 'close', focus: 'sage', event: { kind: 'burst' },
        cast: [{ c: 'sage', at: 'left', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'point', on: 'curse' }, { do: 'count', on: 'until' }] }] },
      { say: 'Years later, on the shore of the ocean, the old bear king Jambavan turned to him.', scene: 'ocean', mood: 'night', water: 'right', shot: 'two', focus: 'jambavan', with: 'hanuman',
        cast: [{ c: 'hanuman', at: 'center', pose: 'think', expr: 'sad' }, { c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', move: 'approach', act: [{ do: 'turn_to', on: 'turned', to: 'hanuman' }] }] },
      { say: 'You are the son of the wind. You were born to do this. Remember who you are.', shot: 'close', focus: 'jambavan', text: { kind: 'quote', text: 'Remember who you are' },
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', speaking: true, face: 'hanuman', act: [{ do: 'point', on: 'son', to: 'hanuman' }, { do: 'fist', on: 'born' }, { do: 'hand_on_heart', on: 'remember' }] }, { c: 'hanuman', at: 'center', pose: 'stand', expr: 'surprised' }] },
      { say: 'And Hanuman ji remembered.', shot: 'extreme', focus: 'hanuman',
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm' }, { c: 'hanuman', at: 'center', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'remembered' }] }] },
      { say: 'He grew, and grew, as tall as a mountain, crouched, and sprang into the sky.', scene: 'ocean', mood: 'divine', water: 'right', shot: 'reveal', focus: 'hanuman', fx: ['embers'], crowd: { left: 'vanaras' },
        cast: [{ c: 'hanuman', at: 'center', pose: 'hips', expr: 'smile', move: 'grow', size: 2.6, glow: 1, act: [{ do: 'leap', on: 'sprang' }] }, { c: 'jambavan', at: 'left', depth: 'back', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'grew' }] }] },
      { say: 'The strength was always inside him; devotion only reminded him. In Hinduism, Hanuman ji is the reminder that faith awakens the power already within us.', scene: 'temple', mood: 'divine', shot: 'medium', fx: ['dust'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'stand', expr: 'calm', glow: 0.8, act: [{ do: 'namaste', on: 'devotion' }, { do: 'hand_on_heart', on: 'faith' }] }] },
    ],
  },
  duel: {
    title: 'The arrow that ended Ravan',
    mood: 'war',
    beats: [
      { say: 'This is the tale of the arrow that ended Ravan. Shri Ram drew the weapon of Brahma, and let it fly.', scene: 'battlefield', mood: 'war', shot: 'wide', fx: ['embers'], crowd: { left: 'vanaras', right: 'rakshasas' }, event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', glow: 0.6, act: [{ do: 'shoot', on: 'fly', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'fight', expr: 'surprised' }] },
      { say: 'For days before this, the war raged, and nothing could touch the king of Lanka.', shot: 'high', fx: ['dust'], crowd: { left: 'vanaras', right: 'rakshasas', march: 'right' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'fight', expr: 'angry' }, { c: 'hanuman', at: 'left', depth: 'back', pose: 'fight', expr: 'fierce', holds: [{ o: 'boulder', hand: 'both', size: 0.5 }], act: [{ do: 'throw', on: 'raged', obj: 'boulder', to: 'right' }] }, { c: 'ravana', at: 'right', depth: 'mid', pose: 'fight', expr: 'fierce' }] },
      { say: 'Shri Ram cut off his heads, one by one. But every time a head fell, another grew back, and Ravan laughed.', shot: 'wide', focus: 'ravana', event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', act: [{ do: 'shoot', on: 'cut', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'stand', expr: 'fierce', size: 1.2, act: [{ do: 'regrow', on: 'heads' }, { do: 'regrow', on: 'fell' }, { do: 'laugh', on: 'laughed' }] }] },
      { say: 'Then Vibhishan, Ravan\'s own brother, came to Shri Ram\'s side.', shot: 'two', focus: 'vibhishana', with: 'rama',
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }, { c: 'vibhishana', at: 'left', pose: 'namaste', expr: 'sad', move: 'enter_left', act: [{ do: 'run', on: 'came' }] }] },
      { say: 'Aim for his navel, he whispered. That is where his life is hidden.', shot: 'close', focus: 'vibhishana',
        cast: [{ c: 'vibhishana', at: 'left', pose: 'stand', expr: 'sad', speaking: true, face: 'rama', act: [{ do: 'point', on: 'navel' }] }, { c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }] },
      { say: 'Long ago, Ravan had won a pot of amrit, the nectar of immortality, and kept it inside his navel. While it stayed there, no wound could kill him.', scene: 'heaven', mood: 'mystery', shot: 'wide', focus: 'ravana', fx: ['sparkles'],
        cast: [{ c: 'brahma', at: 'left', pose: 'stand', expr: 'calm', move: 'float', holds: [{ o: 'kalash', hand: 'right', size: 0.7 }], act: [{ do: 'give', on: 'pot', obj: 'kalash', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'stand', expr: 'smile', act: [{ do: 'hand_on_heart', on: 'navel' }, { do: 'laugh', on: 'kill' }] }], text: { kind: 'define', term: 'Amrit', meaning: 'the nectar of immortality' } },
      { say: 'Shri Ram closed his eyes, and called on the weapon of Brahma.', scene: 'battlefield', mood: 'war', shot: 'extreme', focus: 'rama', fx: ['sparkles'],
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'closed', glow: 0.7, act: [{ do: 'look_down', on: 'closed' }] }] },
      { say: 'The arrow flew across the battlefield and struck him in the navel. The amrit dried up, and the king of Lanka fell, never to rise again.', shot: 'wide', fx: ['shake'], event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', glow: 0.6, act: [{ do: 'shoot', on: 'arrow', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'fight', expr: 'surprised', act: [{ do: 'recoil', on: 'struck' }, { do: 'fall', on: 'fell' }] }] },
      { say: 'Shri Ram bowed his head, in sorrow for a great scholar lost. In the Ramayana, dharma wins not through hatred, but through righteousness and humility.', scene: 'battlefield', mood: 'dawn', shot: 'push_in', focus: 'rama', fx: ['petals'], crowd: { left: 'vanaras' },
        cast: [{ c: 'rama', at: 'left', pose: 'stand', expr: 'sad', act: [{ do: 'bow', on: 'bowed' }] }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'stand', expr: 'calm' }, { c: 'hanuman', at: 'left', depth: 'mid', pose: 'namaste', expr: 'calm' }] },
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
  // a fresh story written to the channel rules after the Dec 9 fixes: powers shown, the key detail explained, one epic scene
  vamana: {
    title: 'The boy who took the universe in three steps',
    mood: 'cosmic',
    beats: [
      { say: 'This is the tale of a boy who asked a king for three steps of land, and took the whole universe.', scene: 'cosmos', mood: 'cosmic', shot: 'wide', event: { kind: 'cosmic' }, fx: ['sparkles'],
        cast: [{ c: 'vishnu', at: 'center', pose: 'arms_out', expr: 'calm', size: 2.6, glow: 0.9, move: 'cross_right' }], props: [{ p: 'planets', at: 'right', high: true, size: 0.9 }, { p: 'sun', at: 'left', high: true, size: 0.5 }] },
      { say: 'King Bali, the asura king, was so powerful that he had driven the gods out of heaven, and so generous that no one ever left his court empty-handed.', scene: 'palace', mood: 'day', shot: 'establish', crowd: { all: 'devotees' },
        cast: [{ c: 'king_bali', at: 'center', pose: 'bless', expr: 'smile', act: [{ do: 'bless', on: 'generous' }] }], props: [{ p: 'throne', at: 'center', size: 0.9 }] },
      { say: 'Indra, the king of the gods, ran to Lord Vishnu for help.', scene: 'heaven', mood: 'divine', shot: 'wide', focus: 'indra',
        cast: [{ c: 'indra', at: 'far_left', pose: 'namaste', expr: 'sad', move: 'enter_left', act: [{ do: 'run', on: 'ran' }, { do: 'kneel_down', on: 'help' }] }, { c: 'vishnu', at: 'right', pose: 'bless', expr: 'calm', move: 'float' }] },
      { say: 'So Vishnu was born on earth as Vamana, a small brahmin boy with a water pot.', scene: 'ashram', mood: 'dawn', shot: 'medium', focus: 'vamana', fx: ['rays'],
        cast: [{ c: 'vamana', at: 'center', pose: 'stand', expr: 'smile', move: 'fade_in', glow: 0.5 }] },
      { say: 'He walked into Bali\'s great fire sacrifice and asked for one small gift: as much land as he could cover in three steps.', scene: 'palace', mood: 'day', shot: 'wide', focus: 'vamana', fx: ['smoke'],
        cast: [{ c: 'king_bali', at: 'right', pose: 'stand', expr: 'smile' }, { c: 'vamana', at: 'left', pose: 'stand', expr: 'calm', move: 'enter_left', speaking: true, act: [{ do: 'offer', on: 'gift' }, { do: 'count', on: 'three' }] }], props: [{ p: 'yagna', at: 'center', size: 0.6 }] },
      { say: 'Bali laughed. Is that all?', shot: 'medium', focus: 'king_bali',
        cast: [{ c: 'king_bali', at: 'right', pose: 'hips', expr: 'smile', speaking: true, act: [{ do: 'laugh', on: 'laughed' }, { do: 'gesture', on: 'all' }] }] },
      { say: 'But his guru Shukracharya saw through the disguise. Do not promise, he warned. That boy is Vishnu himself.', shot: 'close', focus: 'sage', mood: 'mystery',
        cast: [{ c: 'sage', at: 'right', pose: 'stand', expr: 'angry', speaking: true, face: 'left', act: [{ do: 'shake_head', on: 'promise' }, { do: 'point', on: 'boy' }] }] },
      { say: 'Bali had never broken his word. He poured water from his pot into the boy\'s hands, the sacred way of sealing a gift.', shot: 'wide', focus: 'king_bali', mood: 'day', text: { kind: 'define', term: 'Daan', meaning: 'a gift sealed with water, never taken back' },
        cast: [{ c: 'king_bali', at: 'right', pose: 'stand', expr: 'calm', holds: [{ o: 'kalash', hand: 'both', size: 0.5 }], act: [{ do: 'give', on: 'poured', obj: 'kalash', to: 'vamana' }] }, { c: 'vamana', at: 'left', pose: 'stand', expr: 'smile', act: [{ do: 'reach', on: 'water' }] }] },
      { say: 'And the little boy began to grow.', shot: 'reveal', focus: 'vamana', fx: ['embers'], crowd: { all: 'devotees' },
        cast: [{ c: 'vamana', at: 'center', pose: 'stand', expr: 'calm', move: 'grow', size: 2.8, glow: 1 }, { c: 'king_bali', at: 'right', depth: 'mid', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'grow' }] }] },
      { say: 'He grew past the clouds, past the sun, until the planets circled his head. The boy was Vishnu himself.', scene: 'cosmos', mood: 'cosmic', shot: 'low', focus: 'vishnu', event: { kind: 'cosmic' },
        cast: [{ c: 'vishnu', at: 'center', pose: 'arms_out', expr: 'calm', size: 2.6, glow: 1, move: 'float' }], props: [{ p: 'planets', at: 'center', high: true, size: 1 }, { p: 'sun', at: 'left', high: true, size: 0.5 }] },
      { say: 'With his first step he covered the whole earth. With the second, all the heavens.', scene: 'sky', mood: 'dawn', shot: 'wide', fx: ['shake'],
        cast: [{ c: 'vishnu', at: 'left', pose: 'stand', expr: 'calm', size: 3, glow: 0.9, move: 'cross_right', act: [{ do: 'fist', on: 'first' }, { do: 'raise_weapon', on: 'second' }] }] },
      { say: 'There was nowhere left for the third step. So Bali knelt, and bowed his head. Place your foot here, my lord.', scene: 'palace', mood: 'divine', shot: 'low', focus: 'king_bali', fx: ['rays'],
        cast: [{ c: 'king_bali', at: 'center', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'kneel_down', on: 'knelt' }, { do: 'bow', on: 'bowed' }, { do: 'namaste', on: 'foot' }] }] },
      { say: 'And Vishnu set his foot gently on Bali\'s head.', scene: 'palace', mood: 'divine', shot: 'wide', focus: 'vishnu', fx: ['rays'],
        cast: [{ c: 'vishnu', at: 'left', pose: 'stand', expr: 'calm', size: 2.6, glow: 0.8, act: [{ do: 'step_on', on: 'foot', to: 'king_bali' }] }, { c: 'king_bali', at: 'right', pose: 'kneel', expr: 'closed' }] },
      { say: 'With that third step he sent Bali down to rule the underworld, and blessed him to visit his people once a year.', scene: 'underworld', mood: 'fire', shot: 'wide', focus: 'king_bali', event: { kind: 'blessing', from: 'vishnu', to: 'king_bali' },
        cast: [{ c: 'king_bali', at: 'right', pose: 'namaste', expr: 'calm', glow: 0.5 }, { c: 'vishnu', at: 'left', pose: 'bless', expr: 'smile', move: 'float', act: [{ do: 'bless', on: 'blessing' }] }], props: [{ p: 'throne', at: 'right', size: 0.9 }] },
      { say: 'In Kerala, that visit is still celebrated every year as Onam. In Hinduism, Bali is the reminder that true greatness lies in giving, even the ego, to God.', scene: 'village', mood: 'dusk', shot: 'push_in', focus: 'king_bali', fx: ['petals'], crowd: { all: 'villagers' },
        cast: [{ c: 'king_bali', at: 'center', pose: 'bless', expr: 'smile', glow: 0.6, move: 'enter_right' }], props: [{ p: 'diyas', at: 'left', size: 0.8 }] },
    ],
  },
  // a story that needs things the engine doesn't have: it designs two characters and a set of new assets
  setu: {
    title: 'The bridge of floating stones',
    mood: 'sea_dawn',
    newCharacters: [
      { key: 'nala', name: 'Nala', aliases: ['Nal'], from: 'Ramayana', about: 'Vanara engineer, son of Vishwakarma, who built the bridge to Lanka', head: 'vanara', build: 'regular', skin: '#b9824a', fur: '#b07a42', muzzle: '#f1d9b0', face: { eyes: 'round', tilak: 'vaishnava' }, crown: { type: 'band', color: '#e8b84a' }, outfit: { lower: '#3f6aa0', length: 'knee', sash: '#e8b84a' }, jewelry: { necklace: 'mala', armbands: true }, extras: { tail: true }, hold: { r: 'chisel_hammer' } },
      { key: 'nila', name: 'Nila', aliases: ['Neel', 'Nil'], from: 'Ramayana', about: 'Vanara commander and Nala\'s partner in building the bridge', head: 'vanara', build: 'broad', skin: '#a8703e', fur: '#9f6a3a', muzzle: '#eed3a8', face: { eyes: 'round', brows: 'bold' }, crown: { type: 'band', color: '#c8c8d0' }, outfit: { lower: '#2f7a5a', length: 'knee', sash: '#d8a030' }, jewelry: { necklace: 'collar', armbands: true }, extras: { tail: true } },
    ],
    newAssets: {
      props: [
        { key: 'ram_stone', about: 'a boulder with Shri Ram\'s name painted on it in red, floating', shapes: [
          { t: 'poly', pts: [[-260, 0], [-300, -140], [-200, -300], [0, -360], [210, -290], [300, -130], [250, 0]], fill: '#8a8278', anim: { bob: 14 } },
          { t: 'poly', pts: [[-180, -250], [0, -320], [120, -280], [-40, -230]], fill: '#a8a096', anim: { bob: 14 } },
          { t: 'line', pts: [[-120, -200], [-120, -90]], width: 18, line: '#c8231e', anim: { bob: 14 } },
          { t: 'line', pts: [[-150, -200], [-30, -200], [-30, -100]], width: 18, line: '#c8231e', anim: { bob: 14 } },
          { t: 'line', pts: [[30, -200], [150, -200], [150, -90]], width: 18, line: '#c8231e', anim: { bob: 14 } },
          { t: 'line', pts: [[70, -200], [70, -140], [150, -140]], width: 18, line: '#c8231e', anim: { bob: 14 } },
          { t: 'glow', x: 0, y: -180, r: 260, fill: 'light' } ] },
      ],
      items: [
        { key: 'chisel_hammer', about: 'a stonemason\'s wooden mallet', hand: 'right', shapes: [
          { t: 'rect', x: -14, y: -320, w: 28, h: 360, fill: '#7a5230' },
          { t: 'rect', x: -80, y: -420, w: 160, h: 110, fill: '#9a6a3a' },
          { t: 'rect', x: -80, y: -380, w: 160, h: 18, fill: 'gold' } ] },
      ],
      scenes: [
        { key: 'setu_shore', about: 'the southern shore where the vanaras build the bridge to Lanka', kind: 'outdoor', ground: '#d9b47a', floor: 'sand', backdrop: 'sea', particles: 'spray', bridge: { x: 1500, w: 700, color: '#9a8f84', mark: 'राम' }, objects: [
          { o: 'tree_palm', x: -2200, z: 1600 }, { o: 'tree_palm', x: 2300, z: 900, flip: true }, { o: 'rock', x: -1500, z: 700 }, { o: 'rock', x: 1700, z: 2200, s: 1.4 },
          { o: 'ram_stone', x: 2300, z: 1500 }, { o: 'ram_stone', x: 2700, z: 2600 }, { o: 'ram_stone', x: 2500, z: 4200 },
          { o: 'flag', x: -900, z: 2600 }, { o: 'flag', x: 1000, z: 2900 } ] },
      ],
      moods: [ { key: 'sea_dawn', about: 'pink-gold dawn over the sea', skyTop: '#3a2f5a', skyBot: '#f2a88a', far: '#8a6a8a', mid: '#5a4a6a', near: '#3a2f3a', ground: '#c89a6a', light: '#ffe2b8', accent: '#f0b84a', fog: '#f6c8a8', sun: 'sun' } ],
      poses: [ { key: 'heft_stone', about: 'holding a big stone up above the head with both hands', near: { a: 2.9, e: 0.5, hand: 'open' }, far: { a: 2.95, e: 0.55, hand: 'open' }, crouch: 0.1, head: { nod: -0.15 } } ],
      acts: [ { key: 'heave', about: 'heaves a stone up and tosses it forward', keys: [[-0.5, { crouch: 0.35, chest: 0.3, near: { a: 0.5, e: 0.6, hand: 'open' }, far: { a: 0.5, e: 0.6, hand: 'open' } }], [-0.15, { crouch: 0.1, near: { a: 2.9, e: 0.6, hand: 'open' }, far: { a: 2.95, e: 0.6, hand: 'open' }, head: { nod: -0.2 } }], [0, { lean: 0.15, near: { a: 1.6, e: 0.1, hand: 'open' }, far: { a: 1.55, e: 0.1, hand: 'open' }, expr: 'fierce' }], [0.5, { lean: 0.05, near: { a: 1.2, e: 0.3, hand: 'open' }, far: { a: 1.15, e: 0.3, hand: 'open' } }]], end: 1.0, hit: 'throw' } ],
      crowds: [ { key: 'bridge_builders', about: 'vanaras carrying stones to the sea', base: 'vanaras', weapon: 'none' } ],
    },
    beats: [
      { say: 'This is the tale of the bridge of floating stones. Nila lifted a boulder as big as a house, and hurled it into the sea.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'wide', focus: 'nila', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'nila', at: 'left', pose: 'stand', expr: 'fierce', holds: [{ o: 'ram_stone', hand: 'both', size: 0.55 }], act: [{ do: 'lift', on: 'lifted', obj: 'ram_stone' }, { do: 'throw', on: 'hurled', obj: 'ram_stone', to: 'sea' }] }] },
      { say: 'It did not sink. It floated.', shot: 'medium', focus: 'nila', water: 'right',
        cast: [{ c: 'nila', at: 'left', pose: 'stand', expr: 'surprised', face: 'right', act: [{ do: 'gasp', on: 'sink' }, { do: 'laugh', on: 'floated' }] }] },
      { say: 'Shri Ram had to cross the ocean to Lanka, and there was no way across.', shot: 'establish', water: 'right', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'rama', at: 'left', pose: 'think', expr: 'sad', face: 'right' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'stand', expr: 'calm' }, { c: 'sugriva', at: 'left', depth: 'back', pose: 'stand', expr: 'calm' }] },
      { say: 'Then the vanara Nala stepped forward. I can build a bridge, he said.', shot: 'two', focus: 'nala', with: 'rama',
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }, { c: 'nala', at: 'left', pose: 'stand', expr: 'smile', move: 'enter_left', speaking: true, act: [{ do: 'hand_on_heart', on: 'build' }] }] },
      { say: 'On every stone, the vanaras wrote one name. Ram.', shot: 'close', focus: 'nala',
        cast: [{ c: 'nala', at: 'left', pose: 'stand', expr: 'calm', holds: [{ o: 'ram_stone', hand: 'both', size: 0.35 }], act: [{ do: 'lift', on: 'name', obj: 'ram_stone' }] }], text: { kind: 'name', text: 'राम' } },
      { say: 'Stone after stone, the bridge grew across the ocean.', shot: 'wide', water: 'right', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'nala', at: 'far_left', pose: 'stand', expr: 'fierce', holds: [{ o: 'ram_stone', hand: 'both', size: 0.45 }], act: [{ do: 'throw', on: 'stone', obj: 'ram_stone', to: 'sea' }] }, { c: 'nila', at: 'center', depth: 'mid', pose: 'stand', expr: 'smile', holds: [{ o: 'ram_stone', hand: 'both', size: 0.45 }], act: [{ do: 'throw', on: 'grew', obj: 'ram_stone', to: 'sea' }] }] },
      { say: 'In five days it reached Lanka, and the whole army crossed: vanaras leaping, bears marching, Hanuman ji soaring overhead.', shot: 'flyover', water: 'back', crowd: { all: 'bridge_builders', path: 1500, march: 'away' }, cast: [] },
      { say: 'Shri Ram and Lakshman walked at its head, and Hanuman ji leapt over them all toward Lanka.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'establish', crowd: { left: 'bridge_builders', march: 'right' },
        cast: [{ c: 'rama', at: 'center', pose: 'stand', expr: 'calm', move: 'cross_right' }, { c: 'lakshmana', at: 'left', pose: 'stand', expr: 'calm', move: 'cross_right' }, { c: 'hanuman', at: 'right', depth: 'mid', pose: 'fly', expr: 'smile', move: 'fly_across', act: [{ do: 'leap', on: 'leapt' }] }] },
      { say: 'In Hinduism, the name of God is itself a bridge, carrying the faithful across the ocean of life.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'push_in', focus: 'rama', fx: ['petals'],
        cast: [{ c: 'rama', at: 'left', pose: 'bless', expr: 'smile', glow: 0.7, face: 'right' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'namaste', expr: 'calm' }] },
    ],
  },
};

/** Make a sample's own designs (characters and assets) usable, as the worker does for a plan. */
export function sampleSetup(raw: any) {
  const lib = libraryFrom(raw?.newAssets);
  setLibrary(lib);
  const made = ((raw?.newCharacters ?? []) as unknown[]).map(cleanCharacter).filter((c): c is CharDesign => !!c);
  return { lib, roster: [...SEED_CHARACTERS, ...made] };
}

const which = process.argv[2] || 'tale';
const out = process.argv[3] || `out/story-${which}`;
if (process.argv[1]?.endsWith('sample.ts')) {
  const raw = SAMPLE_STORIES[which];
  const { lib, roster } = sampleSetup(raw);
  const story = sanitizeStory(raw, roster);
  const cast = roster.filter((c) => storyKeys(story).includes(c.key));
  const spec: SimSpec = {
    template: which === 'chalisa' ? 'chalisa_verse' : which === 'duel' ? 'ramayana_saga' : 'story_tale', seed: 1, durationSec: 60, hook: story.title, competitors: [],
    custom: { story, cast, assets: lib }, palette: { bg: '#120c08', fg: '#f6e7c4', accent: '#e8b84a' }, twist: { kind: 'none', atSec: 0, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 50 },
  };
  const t0 = Date.now();
  renderStory(spec, out, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
    .then((r) => console.log(`\n${r.videoPath} ${r.durationSec.toFixed(1)}s qa=${JSON.stringify(r.qa.map((q) => [q.key, +q.value.toFixed(3)]))} (${((Date.now() - t0) / 1000).toFixed(0)}s)`))
    .catch((e) => { console.error(e); process.exit(1); });
}
