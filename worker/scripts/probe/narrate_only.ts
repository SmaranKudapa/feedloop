// TEMPORARY (branch voice-f5-debug only): narration alone (no frames) for one sample story, in a given voice.
import { sampleSpec } from '../../src/render/story/sample.js';
import { narrate } from '../../src/story/voice.js';
const k = process.argv[2] || 'duel', voice = process.argv[3] || 'narrator_f5';
const spec: any = sampleSpec(k);
const beats = spec.custom.story.beats.slice(0, 4);
const t0 = Date.now();
const r = await narrate(beats.map((b: any) => ({ text: b.say, lang: b.lang })), `out/nar-${k}`, { voice });
console.log(JSON.stringify({ took_s: Math.round((Date.now() - t0) / 1000), durs: r.beats.map((b) => b.dur) }));
