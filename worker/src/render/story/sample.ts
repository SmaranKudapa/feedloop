// npm run story:sample [tale|chalisa] [outDir]  -> renders a demo Guru Tales video
import { SEED_CHARACTERS } from '../../story/characters.js';
import { dayLine, openWithDay, sagaOf } from '../../story/sagas.js';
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
      { say: 'This is the tale of how Hanuman ji forgot his own powers.', scene: 'sky', mood: 'dusk', shot: 'wide', fx: ['shake'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'fly', expr: 'fierce', move: 'fly_across', act: [{ do: 'fist', on: 'powers' }] }] },
      { say: 'The army needed someone to leap across the ocean to Lanka. Hanuman ji sat on the shore, sure he could not do it.', scene: 'ocean', mood: 'dusk', water: 'right', shot: 'establish', fx: ['dust'], crowd: { left: 'vanaras' },
        cast: [{ c: 'hanuman', at: 'left', pose: 'think', expr: 'sad' }, { c: 'angada', at: 'far_left', depth: 'back', pose: 'stand', expr: 'sad', face: 'hanuman' }, { c: 'jambavan', at: 'left', depth: 'mid', pose: 'stand', expr: 'calm', face: 'hanuman' }] },
      { say: 'As a child, he once thought the rising sun was a ripe mango, and flew up to eat it.', scene: 'sky', mood: 'dawn', shot: 'wide', fx: ['rays'],
        cast: [{ c: 'bal_hanuman', at: 'left', pose: 'fly', expr: 'smile', move: 'float', act: [{ do: 'reach', on: 'mango' }, { do: 'grab', on: 'up', obj: 'sun' }, { do: 'eat', on: 'eat', obj: 'sun' }] }], props: [{ p: 'sun', at: 'right', size: 0.7 }] },
      { say: 'Indra, the king of the gods, struck him with a thunderbolt, and the boy fell.', scene: 'sky', mood: 'storm', shot: 'wide', focus: 'indra', text: { kind: 'cite', text: 'Valmiki Ramayana · Kishkindha Kanda' },
        cast: [{ c: 'indra', at: 'right', pose: 'stand', expr: 'angry', hold: { r: 'vajra' }, move: 'float', act: [{ do: 'raise_weapon', on: 'struck' }, { do: 'throw', on: 'thunderbolt', obj: 'vajra', to: 'bal_hanuman' }] }, { c: 'bal_hanuman', at: 'left', pose: 'fly', expr: 'surprised', move: 'float', act: [{ do: 'fall', on: 'fell' }] }] },
      { say: 'His father Vayu, the wind god, was so angry that he stopped all the air in the world, until the gods healed the boy and blessed him with great powers.', scene: 'heaven', mood: 'divine', shot: 'wide', fx: ['sparkles'], event: { kind: 'blessing', from: 'brahma', to: 'bal_hanuman' }, crowd: { all: 'devas' },
        cast: [{ c: 'vayu', at: 'left', pose: 'stand', expr: 'sad', act: [{ do: 'cry', on: 'angry' }, { do: 'fist', on: 'stopped' }] }, { c: 'bal_hanuman', at: 'center', depth: 'mid', pose: 'kneel', expr: 'calm' }, { c: 'brahma', at: 'right', pose: 'stand', expr: 'calm', move: 'float', act: [{ do: 'bless', on: 'blessed' }] }] },
      { say: 'But the boy used his powers for mischief, and kept disturbing the sages at their prayers.', scene: 'ashram', mood: 'day', shot: 'wide',
        cast: [{ c: 'sage', at: 'left', depth: 'mid', pose: 'meditate', expr: 'closed' }, { c: 'bal_hanuman', at: 'right', pose: 'stand', expr: 'smile', move: 'enter_right', holds: [{ o: 'kalash', hand: 'right', size: 0.6 }], act: [{ do: 'laugh', on: 'mischief' }, { do: 'throw', on: 'disturbing', obj: 'kalash', to: 'up' }] }] },
      { say: 'So the sages gave him a gentle curse: he would forget his powers, until someone reminded him.', scene: 'ashram', mood: 'mystery', shot: 'close', focus: 'sage', event: { kind: 'burst' },
        cast: [{ c: 'sage', at: 'left', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'point', on: 'curse' }, { do: 'count', on: 'until' }] }] },
      { say: 'Years later, on that shore, the old bear king Jambavan turned to him.', scene: 'ocean', mood: 'night', water: 'right', shot: 'two', focus: 'jambavan', with: 'hanuman',
        cast: [{ c: 'hanuman', at: 'center', pose: 'think', expr: 'sad' }, { c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', move: 'approach', act: [{ do: 'turn_to', on: 'turned', to: 'hanuman' }] }] },
      { say: 'You are the son of the wind. Remember who you are.', shot: 'close', focus: 'jambavan', text: { kind: 'quote', text: 'Remember who you are' },
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm', speaking: true, face: 'hanuman', act: [{ do: 'point', on: 'son', to: 'hanuman' }, { do: 'hand_on_heart', on: 'remember' }] }, { c: 'hanuman', at: 'center', pose: 'stand', expr: 'surprised' }] },
      { say: 'And Hanuman ji remembered.', shot: 'extreme', focus: 'hanuman',
        cast: [{ c: 'jambavan', at: 'left', pose: 'stand', expr: 'calm' }, { c: 'hanuman', at: 'center', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'remembered' }] }] },
      { say: 'He rose to his full size, and leapt.', scene: 'ocean', mood: 'divine', water: 'right', shot: 'reveal', focus: 'hanuman', fx: ['embers'], crowd: { left: 'vanaras' },
        cast: [{ c: 'hanuman', at: 'center', pose: 'hips', expr: 'smile', move: 'grow', size: 2.6, glow: 1, act: [{ do: 'leap', on: 'leapt' }] }, { c: 'jambavan', at: 'left', depth: 'back', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'rose' }] }] },
      { say: 'The strength was always inside him. He only needed reminding. In Hinduism, Hanuman ji shows that faith awakens the power already within us.', scene: 'temple', mood: 'divine', shot: 'medium', fx: ['dust'],
        cast: [{ c: 'hanuman', at: 'center', pose: 'stand', expr: 'calm', glow: 0.8, act: [{ do: 'namaste', on: 'strength' }, { do: 'hand_on_heart', on: 'faith' }] }] },
    ],
  },
  // regression (owner, Dec 14 2026): an ally planned between his side and the enemy must stand with his side;
  // a group conversation keeps the listeners together facing the speaker; a fallen warrior's arms go limp
  allies: {
    title: 'Lakshman and the demon',
    mood: 'war',
    beats: [
      { say: 'This is the tale of two brothers who fought a demon together in the forest.', scene: 'forest', mood: 'war', shot: 'wide', fx: ['dust'],
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', face: 'ravana', act: [{ do: 'shoot', on: 'fought', to: 'ravana' }] }, { c: 'ravana', at: 'center', pose: 'fight', expr: 'fierce' }, { c: 'lakshmana', at: 'right', pose: 'fight', expr: 'angry', act: [{ do: 'strike', on: 'demon', to: 'ravana' }] }] },
      { say: 'The demon fell, and the sages of the forest gathered to hear Shri Ram speak.', shot: 'wide', fx: ['dust'],
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry' }, { c: 'ravana', at: 'center', pose: 'fight', expr: 'surprised', act: [{ do: 'fall', on: 'fell' }] }, { c: 'lakshmana', at: 'right', pose: 'fight', expr: 'angry' }] },
      { say: 'Shri Ram told them they were safe now, and the sages bowed their heads in thanks.', scene: 'ashram', mood: 'dawn', shot: 'wide', focus: 'rama',
        cast: [{ c: 'vibhishana', at: 'left', pose: 'namaste', expr: 'calm', face: 'rama' }, { c: 'rama', at: 'center', pose: 'bless', expr: 'smile', speaking: true }, { c: 'hanuman', at: 'right', pose: 'namaste', expr: 'calm', face: 'rama' }, { c: 'lakshmana', at: 'far_left', pose: 'stand', expr: 'calm' }] },
    ],
  },
  duel: {
    title: 'The arrow that ended Ravan',
    mood: 'war',
    beats: [
      { say: 'This is the tale of the one arrow that could kill a ten-headed king.', scene: 'battlefield', mood: 'war', shot: 'wide', fx: ['embers'], crowd: { left: 'vanaras', right: 'rakshasas' }, event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', glow: 0.6, act: [{ do: 'shoot', on: 'arrow', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'fight', expr: 'surprised' }] },
      { say: 'Shri Ram\'s army had fought the demon king Ravan for days, and nothing could kill him.', shot: 'high', fx: ['dust'], crowd: { left: 'vanaras', right: 'rakshasas', march: 'right' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'fight', expr: 'angry' }, { c: 'hanuman', at: 'left', depth: 'back', pose: 'fight', expr: 'fierce', holds: [{ o: 'boulder', hand: 'both', size: 0.5 }], act: [{ do: 'throw', on: 'fought', obj: 'boulder', to: 'right' }] }, { c: 'ravana', at: 'right', depth: 'mid', pose: 'fight', expr: 'fierce' }] },
      { say: 'Shri Ram cut off his heads, one by one, but each time a new one grew back.', shot: 'wide', focus: 'ravana', event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', act: [{ do: 'shoot', on: 'cut', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'stand', expr: 'fierce', size: 1.2, act: [{ do: 'regrow', on: 'heads' }, { do: 'regrow', on: 'grew' }, { do: 'laugh', on: 'back' }] }] },
      { say: 'Then Vibhishan, Ravan\'s own brother, switched sides and came to Shri Ram.', shot: 'two', focus: 'vibhishana', with: 'rama',
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }, { c: 'vibhishana', at: 'left', pose: 'namaste', expr: 'sad', move: 'enter_left', act: [{ do: 'run', on: 'came' }] }] },
      { say: 'Aim for his navel, he whispered. That is where his life is hidden.', shot: 'close', focus: 'vibhishana',
        cast: [{ c: 'vibhishana', at: 'left', pose: 'stand', expr: 'sad', speaking: true, face: 'rama', act: [{ do: 'point', on: 'navel' }] }, { c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }] },
      { say: 'Brahma had given Ravan a pot of amrit, the nectar of immortality, and Ravan kept it inside his navel. While it was there, he could not die.', scene: 'heaven', mood: 'mystery', shot: 'wide', focus: 'ravana', fx: ['sparkles'],
        cast: [{ c: 'brahma', at: 'left', pose: 'stand', expr: 'calm', move: 'float', holds: [{ o: 'kalash', hand: 'right', size: 0.7 }], act: [{ do: 'give', on: 'pot', obj: 'kalash', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'stand', expr: 'smile', act: [{ do: 'hand_on_heart', on: 'navel' }, { do: 'laugh', on: 'die' }] }], text: { kind: 'define', term: 'Amrit', meaning: 'the nectar of immortality' } },
      { say: 'Shri Ram called on his most powerful weapon, the arrow of Brahma.', scene: 'battlefield', mood: 'war', shot: 'extreme', focus: 'rama', fx: ['sparkles'],
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'closed', glow: 0.7, act: [{ do: 'look_down', on: 'called' }] }] },
      { say: 'The arrow struck Ravan in the navel. The amrit dried up, and the demon king fell.', shot: 'wide', fx: ['shake'], event: { kind: 'arrow', from: 'rama', to: 'ravana' },
        cast: [{ c: 'rama', at: 'left', pose: 'bow_draw', expr: 'angry', glow: 0.6, act: [{ do: 'shoot', on: 'arrow', to: 'ravana' }] }, { c: 'ravana', at: 'right', pose: 'fight', expr: 'surprised', act: [{ do: 'recoil', on: 'struck' }, { do: 'fall', on: 'fell' }] }] },
      { say: 'Shri Ram bowed his head, sad for the great scholar Ravan had once been. In the Ramayana, good wins not through hatred, but by doing what is right.', scene: 'battlefield', mood: 'dawn', shot: 'push_in', focus: 'rama', fx: ['petals'], crowd: { left: 'vanaras' },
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
      { say: 'This is the tale of a boy who took the universe back in three steps.', scene: 'cosmos', mood: 'cosmic', shot: 'wide', event: { kind: 'cosmic' }, fx: ['sparkles'],
        cast: [{ c: 'vishnu', at: 'center', pose: 'arms_out', expr: 'calm', size: 2.6, glow: 0.9, move: 'cross_right' }], props: [{ p: 'planets', at: 'right', high: true, size: 0.9 }, { p: 'sun', at: 'left', high: true, size: 0.5 }] },
      { say: 'Bali, a demon king, had taken heaven from the gods. But he was famous for one thing: he never refused anyone a gift.', scene: 'palace', mood: 'day', shot: 'establish', crowd: { all: 'devotees' },
        cast: [{ c: 'king_bali', at: 'center', pose: 'bless', expr: 'smile', act: [{ do: 'bless', on: 'gift' }] }], props: [{ p: 'throne', at: 'center', size: 0.9 }] },
      { say: 'Indra, the king of the gods, begged Lord Vishnu for help.', scene: 'heaven', mood: 'divine', shot: 'wide', focus: 'indra',
        cast: [{ c: 'indra', at: 'far_left', pose: 'namaste', expr: 'sad', move: 'enter_left', act: [{ do: 'run', on: 'Indra' }, { do: 'kneel_down', on: 'help' }] }, { c: 'vishnu', at: 'right', pose: 'bless', expr: 'calm', move: 'float' }] },
      { say: 'So Vishnu came to earth as Vamana, a little boy priest.', scene: 'ashram', mood: 'dawn', shot: 'medium', focus: 'vamana', fx: ['rays'],
        cast: [{ c: 'vamana', at: 'center', pose: 'stand', expr: 'smile', move: 'fade_in', glow: 0.5 }] },
      { say: 'He went to King Bali and asked for a gift: as much land as he could cover in three steps.', scene: 'palace', mood: 'day', shot: 'wide', focus: 'vamana', fx: ['smoke'],
        cast: [{ c: 'king_bali', at: 'right', pose: 'stand', expr: 'smile' }, { c: 'vamana', at: 'left', pose: 'stand', expr: 'calm', move: 'enter_left', speaking: true, act: [{ do: 'offer', on: 'gift' }, { do: 'count', on: 'three' }] }], props: [{ p: 'yagna', at: 'center', size: 0.6 }] },
      { say: 'Bali\'s guru warned him. Don\'t promise! That boy is Vishnu in disguise.', shot: 'close', focus: 'sage', mood: 'mystery',
        cast: [{ c: 'sage', at: 'right', pose: 'stand', expr: 'angry', speaking: true, face: 'left', act: [{ do: 'shake_head', on: 'promise' }, { do: 'point', on: 'boy' }] }] },
      { say: 'But Bali never broke a promise. He poured water into the boy\'s hands, the sacred way to seal a gift.', shot: 'wide', focus: 'king_bali', mood: 'day', text: { kind: 'define', term: 'Daan', meaning: 'a gift sealed with water, never taken back' },
        cast: [{ c: 'king_bali', at: 'right', pose: 'stand', expr: 'calm', holds: [{ o: 'kalash', hand: 'both', size: 0.5 }], act: [{ do: 'give', on: 'poured', obj: 'kalash', to: 'vamana' }] }, { c: 'vamana', at: 'left', pose: 'stand', expr: 'smile', act: [{ do: 'reach', on: 'water' }] }] },
      { say: 'Then the little boy began to grow.', shot: 'reveal', focus: 'vamana', fx: ['embers'], crowd: { all: 'devotees' },
        cast: [{ c: 'vamana', at: 'center', pose: 'stand', expr: 'calm', move: 'grow', size: 2.8, glow: 1 }, { c: 'king_bali', at: 'right', depth: 'mid', pose: 'stand', expr: 'surprised', act: [{ do: 'look_up', on: 'grow' }] }] },
      { say: 'He grew taller than the sky itself.', scene: 'cosmos', mood: 'cosmic', shot: 'low', focus: 'vishnu', event: { kind: 'cosmic' },
        cast: [{ c: 'vishnu', at: 'center', pose: 'arms_out', expr: 'calm', size: 2.6, glow: 1, move: 'float' }], props: [{ p: 'planets', at: 'center', high: true, size: 1 }, { p: 'sun', at: 'left', high: true, size: 0.5 }] },
      { say: 'With one step, he covered the whole earth.', scene: 'sky', mood: 'dawn', shot: 'wide', focus: 'vishnu', fx: ['shake'],
        cast: [{ c: 'vishnu', at: 'left', pose: 'stand', expr: 'calm', size: 3, glow: 0.9, face: 'right', act: [{ do: 'step', on: 'step' }] }] },
      { say: 'With the second, all of heaven.', scene: 'cosmos', mood: 'cosmic', shot: 'wide', focus: 'vishnu', fx: ['shake'],
        cast: [{ c: 'vishnu', at: 'left', pose: 'stand', expr: 'calm', size: 3, glow: 1, face: 'right', act: [{ do: 'step', on: 'second' }] }], props: [{ p: 'planets', at: 'right', high: true, size: 0.8 }] },
      { say: 'There was no place left for the third step. So Bali knelt and bowed his head. Place your foot here, my lord.', scene: 'palace', mood: 'divine', shot: 'low', focus: 'king_bali', fx: ['rays'],
        cast: [{ c: 'king_bali', at: 'center', pose: 'stand', expr: 'calm', speaking: true, act: [{ do: 'kneel_down', on: 'knelt' }, { do: 'bow', on: 'bowed' }, { do: 'namaste', on: 'foot' }] }] },
      { say: 'And Vishnu did.', scene: 'palace', mood: 'divine', shot: 'wide', focus: 'vishnu', fx: ['rays'],
        cast: [{ c: 'vishnu', at: 'left', pose: 'stand', expr: 'calm', size: 2.6, glow: 0.8, act: [{ do: 'step_on', on: 'did', to: 'king_bali' }] }, { c: 'king_bali', at: 'right', pose: 'kneel', expr: 'closed' }] },
      { say: 'He sent Bali down to rule the underworld, but blessed him to visit his people once a year.', scene: 'underworld', mood: 'fire', shot: 'wide', focus: 'king_bali', event: { kind: 'blessing', from: 'vishnu', to: 'king_bali' },
        cast: [{ c: 'king_bali', at: 'right', pose: 'namaste', expr: 'calm', glow: 0.5 }, { c: 'vishnu', at: 'left', pose: 'bless', expr: 'smile', move: 'float', act: [{ do: 'bless', on: 'blessing' }] }], props: [{ p: 'throne', at: 'right', size: 0.9 }] },
      { say: 'Kerala still celebrates that visit every year as Onam. In Hinduism, Bali shows that true greatness is giving everything, even your pride, to God.', scene: 'village', mood: 'dusk', shot: 'push_in', focus: 'king_bali', fx: ['petals'], crowd: { all: 'villagers' },
        cast: [{ c: 'king_bali', at: 'center', pose: 'bless', expr: 'smile', glow: 0.6, move: 'enter_right' }], props: [{ p: 'diyas', at: 'left', size: 0.8 }] },
    ],
  },
  // a Shiva story to test the engine after the Dec 9 evening fixes: new characters, a moving horse, the river from the sky
  ganga: {
    title: 'The river that fell from heaven',
    mood: 'cosmic',
    newCharacters: [
      { key: 'bhagiratha', name: 'King Bhagirath', aliases: ['Bhagirath', 'Bhagiratha'], from: 'Puranas', about: 'The king whose long prayer brought the river Ganga down from heaven to free his ancestors', head: 'human', build: 'regular', skin: '#c98a5a', face: { eyes: 'calm', beard: 'short', beardColor: '#2a1d14', mustache: 'thin', tilak: 'shaiva' }, hair: { style: 'long', color: '#1e1610' }, crown: { type: 'mukut', color: '#e2b347' }, outfit: { lower: '#c8762a', length: 'ankle', top: 'bare', sash: '#8a3b1e', border: '#e2b347' }, jewelry: { necklace: 'rudraksha', earrings: true, armbands: true, janeu: true } },
      { key: 'ganga', name: 'Ganga Maa', aliases: ['Ganga', 'Gangaji', 'Bhagirathi'], from: 'Puranas', about: 'The holy river as a goddess: white and river-blue saree, silver crown, a pot of water and a lotus', head: 'human', build: 'female', skin: '#f0d3bd', face: { eyes: 'almond', tilak: 'bindi' }, hair: { style: 'long', color: '#1a1420' }, crown: { type: 'tiara', color: '#dfe8f2' }, outfit: { lower: '#eaf4fb', length: 'saree', top: 'blouse', topColor: '#3d8fd0', border: '#3d8fd0', sash: '#7fc1ec' }, jewelry: { necklace: 'collar', earrings: true, armbands: true }, extras: { halo: '#bfe6ff' }, hold: { r: 'lotus', l: 'kamandalu' } },
    ],
    newAssets: {
      props: [
        { key: 'war_horse', about: 'a white royal horse with a red saddle cloth, side-on facing right; its legs gallop when it moves', shapes: [
          { t: 'poly', pts: [[-330, -400], [-420, -330], [-450, -200], [-400, -260], [-360, -350]], fill: '#d8d2c8', anim: { sway: 0.25, px: -330, py: -400 } },
          { t: 'line', pts: [[-240, -330], [-270, -170], [-260, 0]], width: 46, line: '#cfc8bc', anim: { sway: 0.5, px: -240, py: -330 } },
          { t: 'line', pts: [[200, -330], [230, -170], [215, 0]], width: 44, line: '#cfc8bc', anim: { sway: -0.5, px: 200, py: -330 } },
          { t: 'ellipse', x: -20, y: -390, rx: 330, ry: 120, fill: '#f2eee6' },
          { t: 'poly', pts: [[200, -450], [300, -640], [370, -660], [330, -430]], fill: '#f2eee6' },
          { t: 'poly', pts: [[300, -660], [470, -600], [480, -560], [330, -580]], fill: '#f2eee6' },
          { t: 'poly', pts: [[190, -470], [280, -680], [300, -640], [230, -450]], fill: '#4a3a30' },
          { t: 'ellipse', x: 390, y: -615, rx: 10, ry: 10, fill: '#1c1612' },
          { t: 'poly', pts: [[330, -680], [345, -720], [360, -675]], fill: '#f2eee6' },
          { t: 'rect', x: -110, y: -520, w: 220, h: 170, fill: '#b8322a' },
          { t: 'rect', x: -110, y: -380, w: 220, h: 22, fill: 'gold' },
          { t: 'line', pts: [[-200, -330], [-180, -170], [-200, 0]], width: 46, line: '#e8e2d8', anim: { sway: -0.5, px: -200, py: -330 } },
          { t: 'line', pts: [[160, -330], [150, -170], [170, 0]], width: 44, line: '#e8e2d8', anim: { sway: 0.5, px: 160, py: -330 } },
          { t: 'line', pts: [[300, -640], [430, -580]], width: 6, line: '#7a2a20' },
        ] },
        { key: 'ash_pile', about: 'a great grey heap of ashes, faintly smoking', shapes: [
          { t: 'ellipse', x: 0, y: -40, rx: 420, ry: 70, fill: '#6f6a66' },
          { t: 'poly', pts: [[-380, -30], [-220, -150], [-60, -110], [60, -190], [220, -120], [380, -30]], fill: '#8b8580' },
          { t: 'poly', pts: [[-200, -120], [-60, -170], [40, -150], [-80, -110]], fill: '#a39d97' },
          { t: 'glow', x: 0, y: -120, r: 220, fill: '#ff9a4a' },
          { t: 'flame', x: -120, y: -150, r: 26 }, { t: 'flame', x: 140, y: -140, r: 22 },
        ] },
      ],
    },
    beats: [
      { say: 'This is the tale of the river that fell from heaven.', scene: 'kailash', mood: 'night', shot: 'wide', focus: 'shiva', event: { kind: 'torrent', to: 'shiva' }, fx: ['shake'],
        cast: [{ c: 'shiva', at: 'center', pose: 'arms_out', expr: 'calm', size: 1.2, glow: 0.4 }] },
      { say: 'Long ago, sixty thousand princes chased a stolen horse to the hermitage of a great sage, and blamed him for stealing it.', scene: 'ashram', mood: 'day', shot: 'wide', crowd: { right: 'soldiers', march: 'left' },
        cast: [{ c: 'sage', at: 'far_left', pose: 'meditate', expr: 'closed' }], props: [{ p: 'war_horse', at: 'center', move: 'left', speed: 'run', size: 0.65 }] },
      { say: 'The sage opened his eyes in anger, and burned them all to ash.', shot: 'establish', focus: 'sage', event: { kind: 'fire' }, fx: ['embers'], crowd: 'none',
        cast: [{ c: 'sage', at: 'left', pose: 'meditate', expr: 'angry', glow: 0.6, face: 'right', act: [{ do: 'gasp', on: 'opened' }, { do: 'point', on: 'burned', to: 'right' }] }], props: [{ p: 'ash_pile', at: 'center', size: 0.9 }] },
      { say: 'Only Ganga, the holy river of heaven, could wash their ashes and set their souls free.', scene: 'heaven', mood: 'divine', shot: 'medium', focus: 'ganga', fx: ['sparkles'],
        cast: [{ c: 'ganga', at: 'center', pose: 'stand', expr: 'calm', move: 'float', glow: 0.6 }] },
      { say: 'So their grandson\'s grandson, King Bhagirath, prayed to her for a thousand years.', scene: 'mountain', mood: 'dawn', shot: 'wide', focus: 'bhagiratha', fx: ['snow'],
        cast: [{ c: 'bhagiratha', at: 'center', pose: 'meditate', expr: 'closed' }] },
      { say: 'Ganga agreed to come. But she gave him a warning.', scene: 'heaven', mood: 'divine', shot: 'medium', focus: 'ganga',
        cast: [{ c: 'ganga', at: 'center', pose: 'stand', expr: 'calm', move: 'float', act: [{ do: 'nod', on: 'agreed' }] }] },
      { say: 'If I fall from heaven, my force will shatter the earth.', speaker: 'ganga', shot: 'close', focus: 'ganga',
        cast: [{ c: 'ganga', at: 'center', pose: 'stand', expr: 'fierce', move: 'float', act: [{ do: 'point', on: 'shatter', to: 'down' }] }] },
      { say: 'Only one god was strong enough to catch her. Bhagirath begged Lord Shiva for help.', scene: 'kailash', mood: 'night', shot: 'wide', focus: 'shiva', event: { kind: 'light_column' },
        cast: [{ c: 'bhagiratha', at: 'left', pose: 'namaste', expr: 'sad', act: [{ do: 'kneel_down', on: 'begged' }] }, { c: 'shiva', at: 'right', pose: 'bless', expr: 'calm' }] },
      { say: 'Shiva stood on top of the world, and loosened his hair.', shot: 'low', focus: 'shiva', fx: ['dust'],
        cast: [{ c: 'shiva', at: 'center', pose: 'arms_out', expr: 'calm', size: 1.2, act: [{ do: 'look_up', on: 'loosened' }] }] },
      { say: 'And Ganga came crashing down.', shot: 'wide', focus: 'shiva', event: { kind: 'torrent', to: 'shiva' }, fx: ['shake'],
        cast: [{ c: 'shiva', at: 'center', pose: 'arms_out', expr: 'calm', size: 1.2, glow: 0.4 }] },
      { say: 'He caught all of her in his hair, and did not move an inch.', shot: 'medium', focus: 'shiva', event: { kind: 'torrent', to: 'shiva' },
        cast: [{ c: 'shiva', at: 'center', pose: 'stand', expr: 'smile', size: 1.2, act: [{ do: 'nod', on: 'inch' }] }] },
      { say: 'Then he let her out, as one gentle river.', shot: 'wide', focus: 'shiva', event: { kind: 'torrent', from: 'shiva' },
        cast: [{ c: 'shiva', at: 'center', pose: 'bless', expr: 'calm', act: [{ do: 'bless', on: 'gentle' }] }] },
      { say: 'Bhagirath ran ahead to show her the way, all the way to the ashes.', scene: 'river', mood: 'day', shot: 'wide', focus: 'bhagiratha',
        cast: [{ c: 'bhagiratha', at: 'left', pose: 'stand', expr: 'smile', move: 'cross_right', act: [{ do: 'run', on: 'ran' }] }] },
      { say: 'The moment her water touched them, sixty thousand souls rose up to heaven.', scene: 'river', mood: 'divine', shot: 'establish', fx: ['sparkles'], crowd: { all: 'devas', march: 'up' },
        cast: [{ c: 'bhagiratha', at: 'left', pose: 'namaste', expr: 'smile', act: [{ do: 'look_up', on: 'rose' }] }] },
      { say: 'That is why Shiva wears Ganga in his hair. In Hinduism, her water still washes away every sin.', scene: 'kailash', mood: 'dawn', shot: 'medium', focus: 'shiva', fx: ['petals'], event: { kind: 'torrent', from: 'shiva' },
        cast: [{ c: 'shiva', at: 'center', pose: 'meditate', expr: 'closed', glow: 0.5 }] },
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
      { say: 'This is the tale of a bridge made of floating stones.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'wide', focus: 'nila', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'nila', at: 'left', pose: 'stand', expr: 'fierce', holds: [{ o: 'ram_stone', hand: 'both', size: 0.55 }], act: [{ do: 'lift', on: 'tale', obj: 'ram_stone' }, { do: 'throw', on: 'floating', obj: 'ram_stone', to: 'sea' }] }] },
      { say: 'The stone did not sink. It floated.', shot: 'medium', focus: 'nila', water: 'right',
        cast: [{ c: 'nila', at: 'left', pose: 'stand', expr: 'surprised', face: 'right', act: [{ do: 'gasp', on: 'sink' }, { do: 'laugh', on: 'floated' }] }] },
      { say: 'Shri Ram had to cross the ocean to Lanka to rescue his wife, Sita. But there was no way across.', shot: 'establish', water: 'right', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'rama', at: 'left', pose: 'think', expr: 'sad', face: 'right' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'stand', expr: 'calm' }, { c: 'sugriva', at: 'left', depth: 'back', pose: 'stand', expr: 'calm' }] },
      { say: 'Then Nala, a vanara builder, stepped forward. I can build a bridge, he said.', shot: 'two', focus: 'nala', with: 'rama',
        cast: [{ c: 'rama', at: 'far_left', pose: 'stand', expr: 'calm' }, { c: 'nala', at: 'left', pose: 'stand', expr: 'smile', move: 'enter_left', speaking: true, act: [{ do: 'hand_on_heart', on: 'build' }] }] },
      { say: 'On every stone, they wrote Shri Ram\'s name, and with his name on them, the stones floated.', shot: 'close', focus: 'nala',
        cast: [{ c: 'nala', at: 'left', pose: 'stand', expr: 'calm', holds: [{ o: 'ram_stone', hand: 'both', size: 0.35 }], act: [{ do: 'lift', on: 'name', obj: 'ram_stone' }] }], text: { kind: 'name', text: 'राम' } },
      { say: 'The whole army joined in.', shot: 'wide', water: 'right', crowd: { left: 'bridge_builders' },
        cast: [{ c: 'nala', at: 'far_left', pose: 'stand', expr: 'fierce', holds: [{ o: 'ram_stone', hand: 'both', size: 0.45 }], act: [{ do: 'throw', on: 'whole', obj: 'ram_stone', to: 'sea' }] }, { c: 'nila', at: 'center', depth: 'mid', pose: 'stand', expr: 'smile', holds: [{ o: 'ram_stone', hand: 'both', size: 0.45 }], act: [{ do: 'throw', on: 'joined', obj: 'ram_stone', to: 'sea' }] }] },
      { say: 'In just five days, the bridge reached Lanka.', shot: 'flyover', water: 'back', crowd: { all: 'bridge_builders', path: 1500, march: 'away' }, cast: [] },
      { say: 'And Shri Ram\'s army crossed the sea.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'establish', crowd: { left: 'bridge_builders', march: 'right' },
        cast: [{ c: 'rama', at: 'center', pose: 'stand', expr: 'calm', move: 'cross_right' }, { c: 'lakshmana', at: 'left', pose: 'stand', expr: 'calm', move: 'cross_right' }, { c: 'hanuman', at: 'right', depth: 'mid', pose: 'fly', expr: 'smile', move: 'fly_across', act: [{ do: 'leap', on: 'sea' }] }] },
      { say: 'In Hinduism, the name of God is itself a bridge, carrying the faithful across the ocean of life.', scene: 'setu_shore', mood: 'sea_dawn', water: 'right', shot: 'push_in', focus: 'rama', fx: ['petals'],
        cast: [{ c: 'rama', at: 'left', pose: 'bless', expr: 'smile', glow: 0.7, face: 'right' }, { c: 'lakshmana', at: 'far_left', depth: 'mid', pose: 'namaste', expr: 'calm' }] },
    ],
  },
  // a female character speaking in her own voice (beats with speaker: 'shabari')
  shabari: {
    title: 'Why did Ram eat bitten berries?',
    mood: 'dawn',
    newAssets: {
      props: [
        { key: 'berry_basket', about: 'a small woven basket full of red forest berries (ber)', shapes: [
          { t: 'ellipse', x: 0, y: -150, rx: 260, ry: 60, fill: '#5a2a1e' },
          { t: 'ellipse', x: -150, y: -185, rx: 46, ry: 42, fill: '#c8352a' }, { t: 'ellipse', x: -60, y: -205, rx: 46, ry: 42, fill: '#d8452e' },
          { t: 'ellipse', x: 40, y: -200, rx: 46, ry: 42, fill: '#b82a24' }, { t: 'ellipse', x: 140, y: -185, rx: 46, ry: 42, fill: '#d24a30' },
          { t: 'ellipse', x: -10, y: -245, rx: 44, ry: 40, fill: '#e05a34' }, { t: 'ellipse', x: 95, y: -240, rx: 42, ry: 38, fill: '#c8352a' },
          { t: 'poly', pts: [[-270, -160], [270, -160], [220, 0], [-220, 0]], fill: '#a8783e' },
          { t: 'line', pts: [[-250, -110], [250, -110]], width: 10, line: '#7a5228' }, { t: 'line', pts: [[-235, -60], [235, -60]], width: 10, line: '#7a5228' },
          { t: 'line', pts: [[-260, -160], [260, -160]], width: 18, line: '#8a5e2e' } ] },
      ],
    },
    beats: [
      { say: 'This is the tale of why Shri Ram ate berries that someone had already bitten.', scene: 'forest', mood: 'dawn', shot: 'two', focus: 'rama', with: 'shabari',
        cast: [{ c: 'rama', at: 'right', pose: 'stand', expr: 'smile', face: 'shabari', act: [{ do: 'eat', on: 'berries', obj: 'berry_basket' }] }, { c: 'shabari', at: 'left', pose: 'stand', expr: 'smile', holds: [{ o: 'berry_basket', hand: 'both', size: 0.32 }] }] },
      { say: 'Shabari was a poor forest woman who served the sage Matang in his ashram.', scene: 'ashram', mood: 'day', shot: 'establish', focus: 'shabari',
        cast: [{ c: 'sage', at: 'left', pose: 'meditate', expr: 'closed' }, { c: 'shabari', at: 'right', pose: 'stand', expr: 'calm', act: [{ do: 'namaste', on: 'served' }] }] },
      { say: 'Before he died, the sage told her: Shri Ram will come here one day. Wait for him.', shot: 'two', focus: 'sage', with: 'shabari',
        cast: [{ c: 'sage', at: 'left', pose: 'bless', expr: 'calm', speaking: true, face: 'shabari', act: [{ do: 'bless', on: 'Wait' }] }, { c: 'shabari', at: 'right', pose: 'kneel', expr: 'sad', face: 'sage' }] },
      { say: 'So she waited. Every morning, for years, she swept the path and picked fresh berries.', scene: 'forest', mood: 'dawn', shot: 'wide', focus: 'shabari', fx: ['dust'],
        cast: [{ c: 'shabari', at: 'left', pose: 'stand', expr: 'calm', move: 'cross_right', holds: [{ o: 'berry_basket', hand: 'both', size: 0.32 }], act: [{ do: 'look_down', on: 'swept' }] }] },
      { say: 'And she tasted each one first, so that only the sweetest would be kept for him.', shot: 'close', focus: 'shabari',
        cast: [{ c: 'shabari', at: 'center', pose: 'stand', expr: 'smile', holds: [{ o: 'berry_basket', hand: 'left', size: 0.28 }], act: [{ do: 'eat', on: 'tasted', obj: 'berry_basket' }, { do: 'nod', on: 'sweetest' }] }] },
      { say: 'She grew old. Her hair turned white. And still, she waited.', mood: 'dusk', shot: 'high', focus: 'shabari', fx: ['dust'],
        cast: [{ c: 'shabari', at: 'center', pose: 'stand', expr: 'sad', act: [{ do: 'look_up', on: 'still' }] }] },
      { say: 'Then one morning, two princes walked up the path. Shri Ram and Lakshman.', mood: 'dawn', shot: 'establish', focus: 'rama', fx: ['rays'],
        cast: [{ c: 'rama', at: 'right', pose: 'stand', expr: 'calm', move: 'enter_right', glow: 0.4 }, { c: 'lakshmana', at: 'far_right', depth: 'mid', pose: 'stand', expr: 'calm', move: 'enter_right' }, { c: 'shabari', at: 'left', pose: 'stand', expr: 'surprised', face: 'rama', act: [{ do: 'gasp', on: 'princes' }] }] },
      { say: 'My Lord, you came. I have waited my whole life for you.', speaker: 'shabari', shot: 'close', focus: 'shabari',
        cast: [{ c: 'shabari', at: 'left', pose: 'namaste', expr: 'smile', face: 'rama', act: [{ do: 'kneel_down', on: 'came' }, { do: 'cry', on: 'life' }] }, { c: 'rama', at: 'right', pose: 'stand', expr: 'smile' }] },
      { say: 'She sat them down, and offered Shri Ram her basket of berries.', shot: 'two', focus: 'shabari', with: 'rama',
        cast: [{ c: 'shabari', at: 'left', pose: 'kneel', expr: 'smile', face: 'rama', holds: [{ o: 'berry_basket', hand: 'both', size: 0.32 }], act: [{ do: 'offer', on: 'offered', obj: 'berry_basket', to: 'rama' }] }, { c: 'rama', at: 'right', pose: 'stand', expr: 'smile', face: 'shabari' }] },
      { say: 'I tasted every one, so that only the sweet ones reach you.', speaker: 'shabari', shot: 'medium', focus: 'shabari',
        cast: [{ c: 'shabari', at: 'left', pose: 'kneel', expr: 'smile', face: 'rama', holds: [{ o: 'berry_basket', hand: 'both', size: 0.32 }], act: [{ do: 'hand_on_heart', on: 'tasted' }] }, { c: 'rama', at: 'right', pose: 'stand', expr: 'smile' }] },
      { say: 'Lakshman was shocked. The berries had already been bitten.', shot: 'medium', focus: 'lakshmana',
        cast: [{ c: 'lakshmana', at: 'center', pose: 'stand', expr: 'surprised', act: [{ do: 'gasp', on: 'shocked' }, { do: 'shake_head', on: 'bitten' }] }] },
      { say: 'But Shri Ram ate every single one, smiling. No feast in any palace ever tasted sweeter to him.', shot: 'close', focus: 'rama',
        cast: [{ c: 'rama', at: 'right', pose: 'stand', expr: 'smile', act: [{ do: 'eat', on: 'ate', obj: 'berry_basket' }, { do: 'hand_on_heart', on: 'sweeter' }] }] },
      { say: 'In Hinduism, Shabari shows that God sees the love in an offering, not the offering itself.', shot: 'wide', focus: 'rama', fx: ['petals'], event: { kind: 'blessing', from: 'rama', to: 'shabari' },
        cast: [{ c: 'rama', at: 'right', pose: 'bless', expr: 'smile', glow: 0.6, face: 'shabari' }, { c: 'shabari', at: 'left', pose: 'namaste', expr: 'smile', face: 'rama' }, { c: 'lakshmana', at: 'far_right', depth: 'mid', pose: 'namaste', expr: 'calm' }] },
    ],
  },
  // the Karna / Arjun video posted Dec 14 2026 (owner: "the chariot wheel completely covers Karna"; "why are they standing
  // on a platform?"), kept as a regression sample for staging, chariots and held objects
  karna: {
    title: 'Should Arjun have waited for Karna?',
    newAssets: { items: [{ key: 'chariot_wheel', hand: 'left', about: 'A wooden war-chariot wheel with eight spokes, gold hub and iron rim', shapes: [
      { t: 'ellipse', x: 0, y: -230, rx: 225, ry: 225, fill: '#4a2f17' }, { t: 'ellipse', x: 0, y: -230, rx: 190, ry: 190, fill: '#8a6a45' },
      { t: 'line', pts: [[0, -420], [0, -40]], line: '#24151c', width: 22 }, { t: 'line', pts: [[-190, -230], [190, -230]], line: '#24151c', width: 22 },
      { t: 'line', pts: [[-134, -364], [134, -96]], line: '#24151c', width: 22 }, { t: 'line', pts: [[134, -364], [-134, -96]], line: '#24151c', width: 22 },
      { t: 'ellipse', x: 0, y: -230, rx: 48, ry: 48, fill: 'gold' }] }] },
    beats: [
      { say: 'This is the tale of the arrow Arjun shot while Karna begged him to wait. Was it fair?', scene: 'battlefield', mood: 'war', shot: 'push_in', focus: 'karna', with: 'krishna', fx: ['dust', 'embers'], crowd: { left: 'pandavas', right: 'kauravas' },
        props: [{ p: 'chariot', at: 'left', riders: ['arjuna', 'krishna'] }, { p: 'chariot', at: 'right', flip: true }],
        cast: [{ c: 'krishna', at: 'left_center', depth: 'back', pose: 'stand', expr: 'calm', face: 'karna' }, { c: 'arjuna', at: 'left', depth: 'mid', pose: 'bow_draw', expr: 'fierce', face: 'karna', act: [{ do: 'raise_weapon', on: 'arrow' }] },
          { c: 'karna', at: 'right_center', pose: 'kneel', expr: 'surprised', face: 'arjuna', holds: [{ o: 'chariot_wheel', hand: 'both', size: 1 }], act: [{ do: 'reach', on: 'wait', to: 'arjuna' }] }] },
      { say: 'Day seventeen at Kurukshetra. Arjun and Karna, the two greatest archers, finally met.', scene: 'battlefield', mood: 'war', shot: 'flyover', fx: ['dust', 'smoke'], crowd: { left: 'pandavas', right: 'kauravas', march: 'toward' }, cast: [] },
      { say: 'Then Karna\'s chariot wheel sank into the earth, just as a brahmin had once cursed.', shot: 'wide', focus: 'karna', fx: ['shake', 'dust'], props: [{ p: 'chariot', at: 'left', riders: ['arjuna', 'krishna'] }, { p: 'chariot', at: 'right', flip: true }],
        cast: [{ c: 'krishna', at: 'left_center', depth: 'back', pose: 'stand', expr: 'calm' }, { c: 'arjuna', at: 'left', depth: 'mid', pose: 'stand', expr: 'fierce' }, { c: 'karna', at: 'right_center', pose: 'fight', expr: 'surprised', act: [{ do: 'look_down', on: 'sank' }, { do: 'tremble', on: 'cursed' }] }] },
      { say: 'First, Karna\'s side. He leapt down and grabbed the wheel.', mood: 'mystery', shot: 'medium', focus: 'karna', fx: ['fog', 'dust'],
        cast: [{ c: 'karna', at: 'right_center', pose: 'stand', expr: 'fierce', act: [{ do: 'jump', on: 'leapt' }, { do: 'grab', on: 'grabbed', obj: 'chariot_wheel' }] }] },
      { say: 'Arjun, wait! A true warrior never strikes a man on the ground.', speaker: 'karna', shot: 'close', focus: 'karna',
        cast: [{ c: 'karna', at: 'right_center', pose: 'kneel', expr: 'sad', speaking: true, holds: [{ o: 'chariot_wheel', hand: 'both', size: 1 }], act: [{ do: 'reach', on: 'wait', to: 'arjuna' }, { do: 'shake_head', on: 'never' }] }] },
      { say: 'Now, Krishna\'s side. Krishna, driving Arjun\'s chariot, turned to Karna.', mood: 'divine', shot: 'medium', focus: 'krishna', fx: ['rays'],
        cast: [{ c: 'krishna', at: 'left_center', pose: 'stand', expr: 'calm', act: [{ do: 'turn_to', on: 'turned', to: 'karna' }] }] },
      { say: 'Now you remember dharma? Where was it when Draupadi was dragged into the court?', speaker: 'krishna', shot: 'close', focus: 'krishna',
        cast: [{ c: 'krishna', at: 'left_center', pose: 'explain', expr: 'fierce', face: 'karna', speaking: true, act: [{ do: 'point', on: 'Draupadi', to: 'karna' }] }] },
      { say: 'Krishna named it all: the loaded dice, Draupadi\'s insult, and young Abhimanyu, killed by many warriors at once.', shot: 'two', focus: 'krishna', with: 'karna',
        cast: [{ c: 'krishna', at: 'left_center', pose: 'explain', expr: 'fierce', face: 'karna', act: [{ do: 'count', on: 'dice' }] }, { c: 'karna', at: 'right_center', pose: 'kneel', expr: 'sad', face: 'krishna', holds: [{ o: 'chariot_wheel', hand: 'both', size: 1 }], act: [{ do: 'recoil', on: 'Abhimanyu' }] }] },
      { say: 'Then Arjun loosed his arrow, and the son of the Sun God fell.', mood: 'divine', shot: 'push_in', focus: 'karna', fx: ['embers', 'rays'], event: { kind: 'arrow', from: 'arjuna', to: 'karna' }, props: [{ p: 'chariot', at: 'left', riders: ['arjuna', 'krishna'] }, { p: 'chariot', at: 'right', flip: true }],
        cast: [{ c: 'krishna', at: 'left_center', depth: 'back', pose: 'stand', expr: 'calm' }, { c: 'arjuna', at: 'left', depth: 'mid', pose: 'bow_draw', expr: 'fierce', face: 'karna', act: [{ do: 'shoot', on: 'loosed', to: 'karna' }] }, { c: 'karna', at: 'right_center', pose: 'stand', expr: 'closed', act: [{ do: 'fall', on: 'fell' }] }] },
      { say: 'The Mahabharata hides neither Karna\'s plea nor Krishna\'s answer. In Hindu thought, dharma is judged by a whole life, not one moment.', mood: 'dusk', shot: 'high', focus: 'karna', fx: ['petals', 'glow'], text: { kind: 'cite', text: 'Vyasa\'s Mahabharata · Karna Parva' },
        cast: [{ c: 'krishna', at: 'left_center', pose: 'stand', expr: 'calm', act: [{ do: 'hand_on_heart', on: 'life' }] }, { c: 'arjuna', at: 'left', depth: 'back', pose: 'stand', expr: 'sad', act: [{ do: 'bow', on: 'moment' }] }, { c: 'karna', at: 'right_center', pose: 'lie', expr: 'closed' }] },
    ],
  },
  // the myth-vs-scripture video of Dec 14 2026 (Hanuman ji's pearl necklace): a necklace and mace that vanished on poses
  myth: {
    title: 'Did Hanuman ji really open his chest?',
    newAssets: { items: [{ key: 'pearl_mala', hand: 'left', glow: '#fff6e0', about: 'A royal pearl necklace with a red gem pendant', shapes: [
      { t: 'line', pts: [[0, -10], [45, -25], [78, -65], [90, -120], [78, -175], [45, -215], [0, -230], [-45, -215], [-78, -175], [-90, -120], [-78, -65], [-45, -25], [0, -10]], fill: 'gold', line: '#24151c', width: 4 },
      ...[[0, -10], [45, -25], [78, -65], [90, -120], [78, -175], [45, -215], [-45, -215], [-78, -175], [-90, -120], [-78, -65], [-45, -25]].map(([x, y]) => ({ t: 'ellipse', x, y, rx: 13, ry: 13, fill: '#f4efe4' })),
      { t: 'ellipse', x: 0, y: -238, rx: 11, ry: 15, fill: '#c0182a' }] }] },
    beats: [
      { say: 'Did Hanuman ji really tear open his chest to show Ram inside? Everyone knows the scene.', scene: 'throne', mood: 'divine', shot: 'push_in', focus: 'hanuman', fx: ['rays', 'sparkles'], crowd: { all: 'devotees' }, event: { kind: 'burst', from: 'hanuman' },
        cast: [{ c: 'hanuman', at: 'left_center', pose: 'kneel', expr: 'closed', move: 'glow', act: [{ do: 'hand_on_heart', on: 'chest' }] }, { c: 'rama', at: 'center', depth: 'back', pose: 'bless', expr: 'calm', size: 0.45, move: 'float' }, { c: 'sita', at: 'right_center', depth: 'back', pose: 'namaste', expr: 'calm', size: 0.45, move: 'float' }] },
      { say: 'But Valmiki\'s Ramayana never tells it. It tells something quieter.', scene: 'ashram', mood: 'mystery', shot: 'medium', focus: 'valmiki', text: { kind: 'cite', text: 'Valmiki Ramayana · Yuddha Kanda' },
        cast: [{ c: 'valmiki', at: 'center', pose: 'explain', expr: 'calm', act: [{ do: 'shake_head', on: 'never' }, { do: 'gesture', on: 'quieter' }] }] },
      { say: 'After the war, Ram was crowned king, and gave gifts to everyone who had fought for him.', scene: 'throne', mood: 'divine', shot: 'establish', focus: 'rama', fx: ['petals'], crowd: { all: 'devotees' }, props: [{ p: 'throne', at: 'center', size: 1.1 }],
        cast: [{ c: 'rama', at: 'center', depth: 'back', pose: 'bless', expr: 'smile', act: [{ do: 'bless', on: 'gifts', to: 'hanuman' }] }, { c: 'sita', at: 'right_center', depth: 'back', pose: 'stand', expr: 'smile' }, { c: 'hanuman', at: 'left', depth: 'mid', pose: 'kneel', expr: 'calm', act: [{ do: 'bow', on: 'fought' }] }, { c: 'sugriva', at: 'far_left', depth: 'mid', pose: 'namaste', expr: 'smile' }, { c: 'vibhishana', at: 'left_center', depth: 'back', pose: 'namaste', expr: 'calm' }] },
      { say: 'Sita took off her own pearl necklace, and gave it to Hanuman ji. He wore it, and shone.', shot: 'two', focus: 'sita', with: 'hanuman', fx: ['sparkles'],
        cast: [{ c: 'sita', at: 'right_center', pose: 'stand', expr: 'smile', face: 'hanuman', holds: [{ o: 'pearl_mala', hand: 'left', size: 1 }], act: [{ do: 'give', on: 'gave', to: 'hanuman', obj: 'pearl_mala' }] }, { c: 'hanuman', at: 'left', pose: 'kneel', expr: 'smile', move: 'glow', act: [{ do: 'bow', on: 'wore' }, { do: 'hand_on_heart', on: 'shone' }] }] },
      { say: 'The famous scene comes from later tellings. There, Hanuman ji breaks the pearls open, one by one.', mood: 'dusk', shot: 'medium', focus: 'hanuman',
        cast: [{ c: 'hanuman', at: 'left', pose: 'stand', expr: 'neutral', holds: [{ o: 'pearl_mala', hand: 'left', size: 1 }], act: [{ do: 'look_down', on: 'open' }] }] },
      { say: 'I am looking for Ram in them. Without Ram, it has no value to me.', speaker: 'hanuman', shot: 'two', focus: 'hanuman', with: 'sage',
        cast: [{ c: 'hanuman', at: 'left', pose: 'stand', expr: 'calm', face: 'sage', speaking: true, holds: [{ o: 'pearl_mala', hand: 'left', size: 1 }], act: [{ do: 'hand_on_heart', on: 'Ram' }, { do: 'shake_head', on: 'value' }] }, { c: 'sage', at: 'right', pose: 'stand', expr: 'surprised' }] },
      { say: 'One telling is a quiet gift, the other a heart thrown open. Both say that in bhakti, nothing is precious unless God lives in it.', mood: 'dawn', shot: 'pull_out', focus: 'hanuman',
        cast: [{ c: 'hanuman', at: 'left', pose: 'namaste', expr: 'smile', act: [{ do: 'namaste', on: 'bhakti' }] }, { c: 'rama', at: 'center', depth: 'back', pose: 'bless', expr: 'smile', act: [{ do: 'bless', on: 'God', to: 'hanuman' }] }, { c: 'sita', at: 'right_center', depth: 'back', pose: 'stand', expr: 'smile' }] },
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

/** The render spec of a sample story, as the worker would build it (series samples open with their "Day N" line). */
export function sampleSpec(which: string): SimSpec {
  const raw = SAMPLE_STORIES[which];
  const { lib, roster } = sampleSetup(raw);
  const story = sanitizeStory(raw, roster);
  // the Chalisa sample opens like a real series part: "Day 3 of ..."; the Ravan duel is a standalone tale (owner, Dec 10:
  // the Ramayana series is told in order, so a one-off duel is never labelled as a part of it)
  const day = which === 'chalisa' ? dayLine(3, sagaOf('chalisa_verse')!.day) : '';
  if (day) openWithDay(story, day);
  const cast = roster.filter((c) => storyKeys(story).includes(c.key));
  return {
    template: which === 'chalisa' ? 'chalisa_verse' : 'story_tale', seed: 1, durationSec: 60, hook: story.title, competitors: [],
    custom: { story, cast, assets: lib, ...(which === 'chalisa' ? { series: { n: 3, label: 'Hanuman Chalisa', title: 'Mahabir bikram Bajrangi' } } : {}), ...(process.env.STORY_VOICE ? { voice: { voice: process.env.STORY_VOICE, ...(process.env.STORY_SPEED ? { speed: Number(process.env.STORY_SPEED) } : {}) } } : {}) }, palette: { bg: '#120c08', fg: '#f6e7c4', accent: '#e8b84a' }, twist: { kind: 'none', atSec: 0, banner: '' }, params: {}, endCard: '', sound: { scale: 'major', root: 50 },
  };
}

const which = process.argv[2] || 'tale';
const out = process.argv[3] || `out/story-${which}`;
if (process.argv[1]?.endsWith('sample.ts')) {
  const spec = sampleSpec(which);
  const t0 = Date.now();
  renderStory(spec, out, { onProgress: (p) => process.stdout.write(`\r${which}: ${p}%  `) })
    .then((r) => console.log(`\n${r.videoPath} ${r.durationSec.toFixed(1)}s qa=${JSON.stringify(r.qa.map((q) => [q.key, +q.value.toFixed(3)]))} (${((Date.now() - t0) / 1000).toFixed(0)}s)`))
    .catch((e) => { console.error(e); process.exit(1); });
}
