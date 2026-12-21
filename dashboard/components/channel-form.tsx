'use client';

import { useActionState } from 'react';
import { createChannel, updateChannel } from '@/app/actions';
import type { Channel } from '@/lib/types';

const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney', 'UTC'];

export function ChannelForm({ channel }: { channel?: Channel }) {
  const fn = channel ? updateChannel.bind(null, channel.id) : createChannel;
  const [state, action, pending] = useActionState(fn as (s: unknown, f: FormData) => Promise<{ error: string | null; ok?: boolean }>, { error: null, ok: false });
  return (
    <form action={action}>
      <div className="fields-2">
        <div className="field" style={{ marginTop: 0 }}>
          <label htmlFor="name">Channel name</label>
          <input id="name" name="name" type="text" required defaultValue={channel?.name} placeholder="Physics Picks" />
        </div>
        <div className="field" style={{ marginTop: 0 }}>
          <label htmlFor="niche">Niche</label>
          <input id="niche" name="niche" type="text" required defaultValue={channel?.niche ?? ''} placeholder="2D physics simulations" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="twist">The twist</label>
        <textarea id="twist" name="twist" defaultValue={channel?.twist ?? ''} placeholder="What makes it different? Leave blank and the agents invent one." />
      </div>
      {!channel && (<>
      <div className="fields-2 field">
        <div>
          <label htmlFor="posts_per_day">Posts per day</label>
          <input id="posts_per_day" name="posts_per_day" type="number" min={0} max={24} defaultValue={2} />
        </div>
        <div>
          <label htmlFor="post_times">Posting times</label>
          <input id="post_times" name="post_times" type="text" defaultValue="09:00, 17:30" />
          <p className="hint">24-hour, comma separated</p>
        </div>
      </div>
      <div className="field">
        <label htmlFor="timezone">Time zone</label>
        <select id="timezone" name="timezone" defaultValue="America/Los_Angeles">
          {ZONES.map((z) => <option key={z}>{z}</option>)}
        </select>
      </div>
      </>)}
      <div className="row" style={{ marginTop: 24 }}>
        <button className="btn primary" disabled={pending}>{pending ? 'Saving…' : channel ? 'Save' : 'Create channel'}</button>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.ok && <p className="form-ok" role="status">Saved.</p>}
    </form>
  );
}
