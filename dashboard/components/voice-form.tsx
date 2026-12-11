'use client';

import { useActionState, useRef, useState } from 'react';
import { updateVoice } from '@/app/actions';
import { FEMALE_VOICES, STORY_VOICES, VERSE_VOICES, type StoryVoice } from '@/lib/types';

/** Who narrates this channel's stories. Each voice has a short sample you can play before saving. */
export function VoiceForm({ channelId, value }: { channelId: string; value: StoryVoice }) {
  const [state, action, pending] = useActionState(updateVoice.bind(null, channelId), { error: null as string | null, ok: false });
  const [v, setV] = useState(value);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const play = (id: string) => {
    audio.current?.pause();
    if (playing === id) { setPlaying(null); return; }
    const a = new Audio(`/voices/${id}.mp3`);
    a.onended = () => setPlaying(null);
    a.play().catch(() => setPlaying(null));
    audio.current = a; setPlaying(id);
  };
  return (
    <form action={action}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label" style={{ marginBottom: 8, fontWeight: 600, fontSize: 14 }}>Narrator</legend>
        <div className="stack" style={{ gap: 6 }} role="radiogroup">
          {STORY_VOICES.map((o) => (
            <div key={o.id} className="row" style={{ gap: 10, alignItems: 'center' }}>
              <input type="radio" id={`voice-${o.id}`} name="voice" value={o.id} checked={v.voice === o.id} onChange={() => setV({ ...v, voice: o.id })} />
              <label htmlFor={`voice-${o.id}`} style={{ flex: 1, margin: 0, cursor: 'pointer' }}>{o.label}</label>
              <button type="button" className="btn" onClick={() => play(o.id)} aria-label={`${playing === o.id ? 'Stop' : 'Play'} a sample of ${o.label}`} style={{ padding: '4px 10px', fontSize: 13 }}>{playing === o.id ? 'Stop' : 'Play'}</button>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="fields-2 field" style={{ marginTop: 16 }}>
        <div>
          <label htmlFor="verse_voice">Voice for Sanskrit verses</label>
          <select id="verse_voice" name="verse_voice" value={v.verse_voice} onChange={(e) => setV({ ...v, verse_voice: e.target.value })}>
            {VERSE_VOICES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="female_voice">Voice for female characters</label>
          <div className="row" style={{ gap: 8 }}>
            <select id="female_voice" name="female_voice" value={v.female_voice} onChange={(e) => setV({ ...v, female_voice: e.target.value })} style={{ flex: 1 }}>
              {FEMALE_VOICES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <button type="button" className="btn" onClick={() => play(v.female_voice)} aria-label={`${playing === v.female_voice ? 'Stop' : 'Play'} a sample of the female characters' voice`} style={{ padding: '4px 10px', fontSize: 13 }}>{playing === v.female_voice ? 'Stop' : 'Play'}</button>
          </div>
        </div>
        <div>
          <label htmlFor="speed">Speed: {v.speed.toFixed(2)}×</label>
          <input id="speed" name="speed" type="range" min={0.8} max={1.2} step={0.05} value={v.speed} onChange={(e) => setV({ ...v, speed: Number(e.target.value) })} />
        </div>
      </div>
      <p className="faint" style={{ fontSize: 13, marginTop: 8 }}>When a female character speaks her own line, it's in the female characters' voice; everyone else is read by the narrator. Cloned voices take a few more minutes per video to make. The Indic-Mio narrator says names with their real Sanskrit sounds, reads a character's line in her own voice with the tone on her face, and reads verses too when it's also picked for verses. Speed only changes the built-in voices.</p>
      <div className="row" style={{ marginTop: 12 }}><button className="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button></div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Saved. New videos use this voice.</p>}
    </form>
  );
}
