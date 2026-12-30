'use server';

import { setDemoMode, type Mode } from '@/lib/operator';
import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { checkPassword, COOKIE, sessionToken, validSession } from '@/lib/auth';
import { db, isDemo, must } from '@/lib/db';
import { demo, newId } from '@/lib/demo';
import { AGENT_KEYS, GONE, PAY_SITES, PERMISSIONS, PLATFORMS, FEMALE_VOICES, STORY_VOICES, VERSE_VOICES, instructionsOf, retiredOf, type Channel, type ChannelInstructions, type OverseerKey, type OverseerState, type PayoutStatus, type Permission, type Post, type Ref } from '@/lib/types';
import { fillTimes, upcomingSlots, kickWorker } from '@/lib/kick';
import { getTimezone, valid } from '@/lib/settings';
import { planWeightBetween } from '@/lib/data';

/** Same prefix as worker/src/formats/engine-recover.ts: a format the Reviewer paused for a renderer bug. */
const ENGINE_PAUSE = 'Reviewer: renderer problems';

// Server Actions are public endpoints: every one re-checks the session.
async function guard() {
  if (!validSession((await cookies()).get(COOKIE)?.value)) throw new Error('Not signed in');
}
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const now = () => new Date().toISOString();

export async function login(_: unknown, f: FormData) {
  if (!checkPassword(str(f, 'password'))) return { error: 'That password doesn’t match DASHBOARD_PASSWORD.' };
  (await cookies()).set(COOKIE, sessionToken(), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 30 * 86400, path: '/' });
  redirect('/');
}

export async function logout() {
  (await cookies()).delete(COOKIE);
  redirect('/login');
}

function scheduleFields(f: FormData) {
  const times = str(f, 'post_times').split(/[,\s]+/).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).map((t) => t.padStart(5, '0')).sort();
  const posts_per_day = Math.min(24, Math.max(0, Math.round(Number(f.get('posts_per_day') ?? 2))));
  return {
    posts_per_day,
    post_times: fillTimes(times.length ? times : ['09:00', '17:30'], posts_per_day),
  };
}
function channelFields(f: FormData) {
  return { name: str(f, 'name'), niche: str(f, 'niche'), twist: str(f, 'twist') || null, ...(f.has('posts_per_day') ? scheduleFields(f) : {}), require_approval: false };
}

export async function createChannel(_: unknown, f: FormData) {
  await guard();
  const fields = channelFields(f);
  if (!fields.name || !fields.niche) return { error: 'Give the channel a name and a niche.' };
  let id: string;
  if (isDemo) {
    id = newId();
    demo().channels.push({ id, ...fields, style: {}, autopilot: true, status: 'active', created_at: now() } as Channel);
  } else {
    // the channel's notes live in vault/Channels/<name>/; pin the folder so a later rename keeps it
    id = (must(await db().from('channels').insert({ ...fields, style: { vault_folder: vaultFolderName(fields.name) }, timezone: await getTimezone() }).select('id').single()) as { id: string }).id;
  }
  redirect(`/channels/${id}/accounts?new=1`);
}

export async function updateChannel(id: string, _: unknown, f: FormData) {
  await guard();
  const fields = channelFields(f);
  if (!fields.name || !fields.niche) return { error: 'Name and niche can’t be empty.', ok: false };
  if (isDemo) Object.assign(demo().channels.find((c) => c.id === id)!, fields);
  else {
    // renaming a channel keeps its vault folder: pin the old name if no folder was set yet
    const { data: cur } = await db().from('channels').select('name,style').eq('id', id).single();
    const style = ((cur as any)?.style ?? {}) as Record<string, unknown>;
    const patch = cur && !style.vault_folder && (cur as any).name !== fields.name
      ? { ...fields, style: { ...style, vault_folder: vaultFolderName((cur as any).name) } } : fields;
    must(await db().from('channels').update(patch).eq('id', id));
  }
  refresh();
  return { error: null, ok: true };
}

export async function setChannelFlag(id: string, patch: Partial<Pick<Channel, 'autopilot' | 'require_approval' | 'status'>>) {
  await guard();
  if (patch.status === 'active' && !isDemo && retiredOf(must(await db().from('channels').select('style').eq('id', id).single()) as Pick<Channel, 'style'>)) return; // retired: bring it back first
  if (isDemo) Object.assign(demo().channels.find((c) => c.id === id)!, patch);
  else must(await db().from('channels').update(patch).eq('id', id));
  // resuming (or turning autopilot on) starts the agents right away instead of at the next hourly run
  if (!isDemo && (patch.status === 'active' || patch.autopilot === true)) await kickWorker();
  refresh();
}

/** Puts a channel away without losing anything (its agents stop), or brings it back, still paused, so nothing posts by surprise. */
export async function retireChannel(id: string, retired: boolean) {
  await guard();
  const channel = isDemo ? demo().channels.find((c) => c.id === id)! : must(await db().from('channels').select('style').eq('id', id).single()) as Pick<Channel, 'style'>;
  const { retired_at: _was, ...style } = (channel.style ?? {}) as Record<string, unknown>;
  const patch = { status: 'paused' as const, style: retired ? { ...style, retired_at: now() } : style };
  if (isDemo) Object.assign(channel, patch);
  else must(await db().from('channels').update(patch).eq('id', id));
  refresh();
}

export async function deleteChannel(id: string, confirmName: string) {
  await guard();
  if (isDemo) {
    const s = demo();
    if (s.channels.find((c) => c.id === id)?.name !== confirmName) return { error: 'Type the channel name exactly to delete it.' };
    s.channels = s.channels.filter((c) => c.id !== id);
  } else {
    const { data } = await db().from('channels').select('name').eq('id', id).single();
    if ((data as { name: string } | null)?.name !== confirmName) return { error: 'Type the channel name exactly to delete it.' };
    must(await db().from('channels').delete().eq('id', id));
  }
  redirect('/');
}

/** "Make the next post from my prompt": jumps the queue ahead of agent ideas. */
export async function createUserPost(channelId: string, _: unknown, f: FormData) {
  await guard();
  const prompt = str(f, 'prompt');
  if (prompt.length < 8) return { error: 'Describe the video in a sentence or two.', ok: false };
  const post_now = f.get('when') === 'now';
  const row = { channel_id: channelId, origin: 'user' as const, prompt, post_now, priority: 10 };
  if (isDemo) {
    demo().posts.push({ id: newId(), status: 'queued', title: null, hook: null, caption: null, hashtags: null, idea: null, spec: null, predicted_score: null, video_url: null, thumbnail_url: null, scheduled_for: null, published_at: null, error: null, created_at: now(), ...row } as Post);
  } else {
    must(await db().from('posts').insert(row));
    void kickWorker();
  }
  refresh();
  return { error: null, ok: true };
}

type PostAction = 'reject' | 'publish_now' | 'retry' | 'delete';
export async function postAction(postId: string, action: PostAction) {
  await guard();
  if (isDemo) {
    const s = demo();
    const p = s.posts.find((x) => x.id === postId);
    if (!p) return;
    if (action === 'reject') p.status = 'rejected';
    if (action === 'publish_now') { p.status = 'scheduled'; p.scheduled_for = now(); }
    if (action === 'retry') { p.status = p.video_url ? 'scheduled' : 'queued'; p.error = null; }
    if (action === 'delete') s.posts = s.posts.filter((x) => x.id !== postId);
  } else {
    const { data: p } = await db().from('posts').select('channel_id').eq('id', postId).single();
    if (!p) return;
    const channel_id = (p as { channel_id: string }).channel_id;
    if (action === 'reject') must(await db().from('posts').update({ status: 'rejected' }).eq('id', postId));
    if (action === 'delete') must(await db().from('posts').delete().eq('id', postId).in('status', ['queued', 'awaiting_approval', 'scheduled', 'failed', 'rejected']));
    if (action === 'publish_now') must(await db().from('commands').insert({ channel_id, type: 'publish_now', payload: { post_id: postId } }));
    if (action === 'retry') must(await db().from('commands').insert({ channel_id, type: 'retry_post', payload: { post_id: postId } }));
    if (action === 'publish_now' || action === 'retry') void kickWorker();
  }
  refresh();
}

/**
 * "Edit": change a finished film in plain words. Only the shots it is about are redrawn (worker/src/katha/edits.ts); the reviewer checks it,
 * and the video as it is now stays until the new one passes.
 */
export async function editVideo(postId: string, _: unknown, f: FormData): Promise<{ error: string | null; ok: boolean }> {
  await guard();
  const ask = str(f, 'ask').slice(0, 2000);
  if (ask.length < 4) return { error: 'Say what should change.', ok: false };
  if (isDemo) return { error: null, ok: true };
  const { data } = await db().from('posts').select('status,video_url,channel_id,template:spec->>template').eq('id', postId).single();
  const p = data as { status: string; video_url: string | null; channel_id: string; template: string | null } | null;
  // Ithihasa: it goes back to its film job with his words (sendBack in worker/src/ithihasa/film.ts); of an episode only the chapters he means
  if (p?.video_url && p.template?.startsWith('ithihasa_') && ['scheduled', 'awaiting_approval', 'failed'].includes(p.status)) {
    if (p.template === 'ithihasa_episode' && !/\b\d{1,2}:[0-5]\d\b|\bchapter\s+\d/i.test(ask)) return { error: 'Say when it happens, like 2:14.', ok: false };
    must(await db().from('commands').insert({ channel_id: p.channel_id, type: 'retry_post', payload: { post_id: postId, note: ask.slice(0, 1500) } }));
    void kickWorker(); refresh(); return { error: null, ok: true };
  }
  if (!p?.video_url || p.template !== 'katha_film' || !['scheduled', 'awaiting_approval', 'failed', 'rejected'].includes(p.status)) return { error: 'This video can’t be changed any more.', ok: false };
  const key = `katha:post:${postId}`;
  must(await db().from('worker_state').upsert({ key, value: { ask, was: p.status }, updated_at: now() }).select('key'));
  // only if it hasn't started going out in the meantime
  const moved = must(await db().from('posts').update({ status: 'queued', priority: 20, error: null }).eq('id', postId).eq('status', p.status).select('id')) as { id: string }[];
  if (!moved.length) { await db().from('worker_state').delete().eq('key', key); return { error: 'It is being posted right now.', ok: false }; }
  void kickWorker();
  refresh();
  return { error: null, ok: true };
}

export async function runAgentNow(channelId: string, type: 'scout_now' | 'analyze_now' | 'vault_sync' | 'strategize_now' | 'invent_format') {
  await guard();
  if (isDemo) demo().commands.push({ type, channel_id: channelId, payload: {} });
  else { must(await db().from('commands').insert({ channel_id: channelId, type })); void kickWorker(); }
  refresh();
}

export async function addRef(channelId: string, _: unknown, f: FormData) {
  await guard();
  const url = str(f, 'url');
  const notes = str(f, 'notes') || null;
  if (!url && !notes) return { error: 'Paste a link, write a note, or both.', ok: false };
  if (url && !/^https?:\/\//.test(url)) return { error: 'Links need to start with http:// or https://', ok: false };
  const platform = /youtu/.test(url) ? 'youtube' : /tiktok/.test(url) ? 'tiktok' : /instagram/.test(url) ? 'instagram' : url ? 'web' : null;
  const row = { channel_id: channelId, source: 'user' as const, url: url || `note:${Date.now()}`, notes, platform, pinned: true, active: true, title: url ? null : notes?.slice(0, 80) ?? null };
  if (isDemo) demo().refs.unshift({ id: newId(), views: null, velocity: null, score: null, created_at: now(), ...row } as Ref);
  else {
    const { error } = await db().from('refs').upsert(row, { onConflict: 'channel_id,url' });
    if (error) return { error: error.message, ok: false };
    // also save it as a note in the Obsidian vault so it lives with the rest of the references
    const { data: ch } = await db().from('channels').select('name,niche,style').eq('id', channelId).single();
    if (ch) await saveVaultNote(vaultFolderName(String((ch as any).style?.vault_folder || (ch as any).name)), String((ch as any).niche), url, notes).catch(() => {});
  }
  refresh();
  return { error: null, ok: true };
}

/** Folder name under vault/Channels/ (same rule as the worker's vaultFolder). */
function vaultFolderName(name: string) {
  return name.replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Untitled channel';
}

async function saveVaultNote(folder: string, niche: string, url: string, notes: string | null) {
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPO || 'SmaranKudapa/feedloop';
  if (!token) return;
  const branch = process.env.GITHUB_BRANCH || 'main', dir = process.env.VAULT_DIR || 'vault';
  const title = (notes?.split('\n')[0] || url || 'Reference').replace(/[\\/:*?"<>|#^[\]]/g, '').slice(0, 70).trim();
  const path = `${dir}/Channels/${folder}/References/${new Date().toISOString().slice(0, 10)} ${title}.md`;
  const body = `---\ntype: "reference"\nniche: ${JSON.stringify(niche)}\nsource: "you"\nurl: ${JSON.stringify(url)}\npinned: true\ntags: ["reference", "owner"]\n---\n# ${title}\n\n- **Link:** ${url || '(none)'}\n\n## Why it works / what to take from it\n${notes ?? ''}\n`;
  await fetch(`https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    body: JSON.stringify({ message: `dashboard: add reference ${title}`.slice(0, 72), content: Buffer.from(body).toString('base64'), branch }),
  });
}

export async function refAction(refId: string, action: 'pin' | 'unpin' | 'remove') {
  await guard();
  const patch = action === 'remove' ? { active: false } : { pinned: action === 'pin' };
  if (isDemo) Object.assign(demo().refs.find((r) => r.id === refId)!, patch);
  else must(await db().from('refs').update(patch).eq('id', refId));
  refresh();
}

/** A recording a clip channel may cut from. The database refuses one without a permission (migration 0014). */
export async function addFootage(channelId: string, _: unknown, f: FormData) {
  await guard();
  const no = (error: string) => ({ error, ok: false });
  const url = str(f, 'url'), title = str(f, 'title').slice(0, 120), permission = str(f, 'permission') as Permission;
  if (!/^https:\/\/\S+$/.test(url)) return no('The file link needs to start with https://');
  if (/^https:\/\/([\w-]+\.)*(youtube\.com|youtu\.be|twitch\.tv|kick\.com|tiktok\.com|instagram\.com)\//i.test(url)) return no('That is a video page, not a file. Use the file the creator or campaign shares.');
  if (/drive\.google\.com\/.*folders\//i.test(url)) return no('That is a Drive folder. Add each video file’s own link.');
  if (!title) return no('Say what the recording is.');
  if (!PERMISSIONS.some((p) => p.id === permission)) return no('Choose why you may use it.');
  const own = permission === 'own';
  const creator = own ? null : str(f, 'creator').slice(0, 40) || null, proof_url = own ? null : str(f, 'proof_url') || null;
  if (!own && !creator) return no('Add the creator to credit.');
  if (!own && !/^https?:\/\/\S+$/.test(proof_url ?? '')) return no('Add the link that shows you may use it.');
  const paid = permission === 'campaign' && f.get('paid') === 'on';
  const money = (k: string) => { const n = Number(str(f, k).replace(/[$,]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
  const pay_site = paid ? str(f, 'pay_site') : null, pay_campaign = paid ? str(f, 'pay_campaign').slice(0, 80) || null : null;
  if (paid && !PAY_SITES.some((s) => s.id === pay_site)) return no('Choose the site you submit clips on.');
  if (paid && !pay_campaign) return no('Add the campaign’s name, so its clips can be told apart.');
  const pay_rates = paid ? Object.fromEntries(PLATFORMS.flatMap((p) => { const r = money(`rate_${p}`); return r ? [[p, r]] : []; })) : {};
  if (isDemo) return no('Footage can’t be added in demo mode.');
  const row = { channel_id: channelId, url, title, permission, creator, proof_url, rules: own ? null : str(f, 'rules').slice(0, 2000) || null, game: str(f, 'game').slice(0, 60) || null, caption_line: str(f, 'caption_line').slice(0, 200) || null, end_line: str(f, 'end_line').slice(0, 60) || null, paid, pay_site, pay_campaign, pay_rates, pay_cap: paid ? money('pay_cap') : null, status: 'new', error: null };
  const { error } = await db().from('footage').upsert(row, { onConflict: 'channel_id,url' });
  if (error) return no(error.message);
  refresh();
  return { error: null, ok: true };
}

export async function footageAction(footageId: string, action: 'retry' | 'remove') {
  await guard();
  if (isDemo) return;
  must(await db().from('footage').update(action === 'remove' ? { status: 'removed' } : { status: 'new', error: null }).eq('id', footageId));
  refresh();
}

/** Moves a paid clip along: handed in, approved, turned down, or paid (with the dollars received so far). */
export async function payoutAction(payoutId: string, status: PayoutStatus, received?: number) {
  await guard();
  if (isDemo) return;
  if (!['to_submit', 'submitted', 'approved', 'rejected', 'paid', 'skipped'].includes(status)) throw new Error('Unknown status');
  if (received != null && !(received >= 0 && received < 1e6)) throw new Error('That is not an amount');
  must(await db().from('payouts').update({ status, ...(status === 'submitted' ? { submitted_at: new Date().toISOString() } : {}), ...(received != null ? { received } : {}), updated_at: new Date().toISOString() }).eq('id', payoutId));
  refresh();
}

export async function accountAction(accountId: string, action: 'enable' | 'disable' | 'disconnect' | 'privacy', value?: string) {
  await guard();
  const patch = action === 'privacy' ? { privacy: value ?? null } : { enabled: action === 'enable' };
  if (isDemo) {
    const s = demo();
    if (action === 'disconnect') s.accounts = s.accounts.filter((a) => a.id !== accountId);
    else Object.assign(s.accounts.find((a) => a.id === accountId)!, patch);
  } else if (action === 'disconnect') must(await db().from('platform_accounts').delete().eq('id', accountId));
  else must(await db().from('platform_accounts').update(patch).eq('id', accountId));
  refresh();
}

async function mergeStyle(id: string, patch: Record<string, unknown>) {
  if (isDemo) { const c = demo().channels.find((x) => x.id === id)!; c.style = { ...c.style, ...patch }; return; }
  const { data } = await db().from('channels').select('style').eq('id', id).single();
  must(await db().from('channels').update({ style: { ...((data as { style: Record<string, unknown> } | null)?.style ?? {}), ...patch } }).eq('id', id));
}

const HEX = /^#[0-9a-f]{6}$/i;
async function saveInstructions(id: string, change: (cur: ChannelInstructions) => ChannelInstructions) {
  const ch = isDemo ? demo().channels.find((c) => c.id === id) : (await db().from('channels').select('style').eq('id', id).single()).data;
  const cur = instructionsOf((ch ?? { style: {} }) as Pick<Channel, 'style'>);
  const next = change(cur);
  await mergeStyle(id, { instructions: { house: next.house, agents: next.agents, updated_at: now(), mirrored: cur.mirrored } });
}

/** Channel instructions (Settings): house rules (one per line) + a note per agent. */
export async function updateInstructions(id: string, _: unknown, f: FormData) {
  await guard();
  const house = str(f, 'house').split('\n').map((l) => l.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean).map((l) => l.slice(0, 400));
  if (house.length > 40) return { error: 'Keep it to 40 house rules or fewer.', ok: false };
  const agents: ChannelInstructions['agents'] = {};
  for (const k of AGENT_KEYS) { const v = str(f, `agent_${k}`).slice(0, 3000); if (v) agents[k] = v; }
  await saveInstructions(id, () => ({ house, agents }));
  refresh();
  return { error: null, ok: true };
}

/** Dashboard look: the channel's colours and mascot on this dashboard (style.brand). Videos don't use it. */
export async function updateBrand(id: string, _: unknown, f: FormData) {
  await guard();
  const primary = str(f, 'primary'), secondary = str(f, 'secondary');
  if (!HEX.test(primary) || !HEX.test(secondary)) return { error: 'Colours need to be 6-digit hex, like #ffc93c.', ok: false };
  const ch = isDemo ? demo().channels.find((c) => c.id === id) : (await db().from('channels').select('style').eq('id', id).single()).data;
  const cur = ((ch as { style?: { brand?: Record<string, unknown> } } | null)?.style?.brand ?? {}) as Record<string, unknown>;
  await mergeStyle(id, { brand: { ...cur, primary, secondary, mascot: { ...((cur.mascot as object) ?? {}), name: str(f, 'mascot_name').slice(0, 16), color: primary } } });
  refresh();
  return { error: null, ok: true };
}


/** The narrator of a story channel: which voice, which voice reads Hindi verses, how fast. New videos use it. */
export async function updateVoice(id: string, _: unknown, f: FormData) {
  await guard();
  const voice = str(f, 'voice'), verse = str(f, 'verse_voice'), female = str(f, 'female_voice') || 'hf_beta', speed = Number(str(f, 'speed'));
  if (!STORY_VOICES.some((v) => v.id === voice) || !VERSE_VOICES.some((v) => v.id === verse) || !FEMALE_VOICES.some((v) => v.id === female)) return { error: 'Pick a voice from the list.', ok: false };
  if (!(speed >= 0.6 && speed <= 1.2)) return { error: 'Speed goes from 0.6 to 1.2.', ok: false };
  const ch = isDemo ? demo().channels.find((c) => c.id === id) : (await db().from('channels').select('style').eq('id', id).single()).data;
  const cur = ((ch as { style?: { story?: Record<string, unknown> } } | null)?.style?.story ?? {}) as Record<string, unknown>;
  await mergeStyle(id, { story: { ...cur, voice, verse_voice: verse, female_voice: female, speed: Math.round(speed * 100) / 100 } });
  refresh();
  return { error: null, ok: true };
}

/** How often and when a channel posts. */
type ScheduleResult = { error: string | null; ok: boolean; started?: boolean; times?: string[]; moved?: number };
export async function updateSchedule(id: string, _: unknown, f: FormData): Promise<ScheduleResult> {
  await guard();
  const fields = scheduleFields(f);
  if (fields.posts_per_day > 0 && fields.post_times.length < Math.min(fields.posts_per_day, 1)) return { error: 'Add at least one posting time.', ok: false };
  if (isDemo) Object.assign(demo().channels.find((c) => c.id === id)!, fields);
  else must(await db().from('channels').update(fields).eq('id', id));
  // move videos that are already waiting onto the new times (fewer per day = they spread over more days)
  const moved = await reslot(id, fields.post_times, await getTimezone());
  // start the worker now so new videos get made immediately, not at the next hourly run
  const started = isDemo ? false : await kickWorker();
  refresh();
  return { error: null, ok: true, started, times: fields.post_times, moved };
}

/** One-format mode: every video uses formatId and idea themes are tested instead of formats. null = mix of formats. */
export async function setSingleFormat(channelId: string, formatId: string | null) {
  await guard();
  if (isDemo) { refresh(); return; }
  const { data } = await db().from('channels').select('style').eq('id', channelId).single();
  const style = ((data as { style: Record<string, unknown> } | null)?.style ?? {}) as Record<string, any>;
  must(await db().from('channels').update({ style: { ...style, single_format: formatId } }).eq('id', channelId));
  refresh();
}

/** How picky the reviewer is for one channel. */
export async function setStrictness(channelId: string, level: 'relaxed' | 'normal' | 'strict') {
  await guard();
  if (isDemo) { refresh(); return; }
  const { data } = await db().from('channels').select('style').eq('id', channelId).single();
  const style = ((data as { style: Record<string, unknown> } | null)?.style ?? {}) as Record<string, any>;
  must(await db().from('channels').update({ style: { ...style, reviewer: { ...(style.reviewer ?? {}), strictness: level } } }).eq('id', channelId));
  refresh();
}

/** The line the worker adds under a comic TV caption (worker/src/agents/producer.ts captionFor). */
const AI_LINE = 'Voices are AI generated.';
/**
 * Change a finished comic TV video. Title and caption are saved right away. What should look or sound different goes to the
 * worker as a note (worker_state "toon:edit:<post id>"): only the shots it is about are drawn again.
 */
export async function editComic(postId: string, _: unknown, f: FormData): Promise<{ error: string | null; ok: false | 'text' | 'video' }> {
  await guard();
  const title = str(f, 'title').slice(0, 90), text = str(f, 'caption').slice(0, 1000), notes = [...f.getAll('fix').map(String), str(f, 'note')].map((x) => x.trim()).filter(Boolean).join('\n').slice(0, 3000);
  if (!title) return { error: 'The video needs a title.', ok: false };
  if (!isDemo) {
    const { data: t } = await db().from('posts').select('template:spec->>template').eq('id', postId).single();
    if ((t as { template: string | null } | null)?.template === NEWS) return editNews(postId, title, text, notes);
  }
  const caption = [text, AI_LINE].filter(Boolean).join('\n');
  if (isDemo) {
    const p = demo().posts.find((x) => x.id === postId); if (p) { p.title = title; p.caption = caption; if (notes) p.status = 'queued'; }
    refresh(); return { error: null, ok: notes ? 'video' : 'text' };
  }
  const { data } = await db().from('posts').select('status,locked_by').eq('id', postId).single(), p = data as { status: string; locked_by: string | null } | null;
  const free = !!p && (['scheduled', 'awaiting_approval', 'failed', 'rejected', 'queued'].includes(p.status) || (p.status === 'rendering' && p.locked_by === 'drawing'));
  if (!p || !free) return { error: p?.status === 'published' ? 'It is posted already.' : 'It is being worked on right now. Try again in a few minutes.', ok: false };
  must(await db().from('posts').update({ title, caption }).eq('id', postId).eq('status', p.status));
  // a video that is still being made takes its words from its plan
  const { data: row } = await db().from('worker_state').select('value').eq('key', `toon:ready:${postId}`).maybeSingle(), ready = (row as { value: { idea?: object } } | null)?.value;
  if (ready) must(await db().from('worker_state').update({ value: { ...ready, idea: { ...ready.idea, title, caption: text } } }).eq('key', `toon:ready:${postId}`));
  if (notes) {
    const key = `toon:edit:${postId}`, { data: open } = await db().from('worker_state').select('value').eq('key', key).maybeSingle(), before = (open as { value: { notes?: string } } | null)?.value?.notes;
    must(await db().from('worker_state').upsert({ key, value: { notes: [before, notes].filter(Boolean).join('\n'), at: now() }, updated_at: now() }));
    must(await db().from('posts').update({ status: 'queued', priority: 10, error: null, locked_by: null }).eq('id', postId).eq('status', p.status));
    await kickWorker();
  }
  refresh();
  return { error: null, ok: notes ? 'video' : 'text' };
}

const NEWS = 'moo_news';
/**
 * The same panel for a Moo News video. The note waits in worker_state "news:edit:<post id>" (worker/src/news/edits.ts); the video, its time and
 * its plan stay on the post until the new one is ready.
 */
async function editNews(postId: string, title: string, caption: string, notes: string): Promise<{ error: string | null; ok: false | 'text' | 'video' }> {
  const { data } = await db().from('posts').select('status,video_url,cast:spec->custom->news->cast,first:spec->custom->news->shots->0->cast').eq('id', postId).single();
  const p = data as { status: string; video_url: string | null; cast: unknown[] | null; first: unknown[] | null } | null;
  if (!p?.video_url || !['scheduled', 'awaiting_approval', 'failed', 'rejected', 'queued'].includes(p.status)) return { error: p?.status === 'published' ? 'It is posted already.' : p?.status === 'publishing' ? 'It is being posted right now.' : 'It is being worked on right now. Try again in a few minutes.', ok: false };
  if (notes && !(p.cast?.length && p.first)) return { error: 'This video was made by hand, so only its title and caption can be changed.', ok: false };
  // only if it hasn't started going out in the meantime
  const text = must(await db().from('posts').update({ title, caption }).eq('id', postId).eq('status', p.status).select('id')) as { id: string }[];
  if (!text.length) return { error: 'It is being posted right now.', ok: false };
  const key = `news:edit:${postId}`, { data: row } = await db().from('worker_state').select('value').eq('key', key).maybeSingle();
  // a change that is still waiting: his words count for the new video, and for the old one if that comes back
  const open = (row as { value: { notes: string; was?: string; before?: object; ready?: object } } | null)?.value;
  if (open || notes) must(await db().from('worker_state').upsert({ key, value: { ...open, ...(open?.before ? { before: { ...open.before, title, caption } } : {}), ...(open?.ready ? { ready: { ...open.ready, title, caption } } : {}), was: open?.was ?? p.status, notes: [open?.notes, notes].filter(Boolean).join('\n'), at: now() }, updated_at: now() }).select('key'));
  if (notes) {
    const moved = must(await db().from('posts').update({ status: 'queued', priority: 10, error: null, locked_by: null }).eq('id', postId).eq('status', p.status).select('id')) as { id: string }[];
    if (!moved.length) { if (!open) await db().from('worker_state').delete().eq('key', key); return { error: 'It is being posted right now.', ok: false }; }
    await kickWorker();
  }
  refresh();
  return { error: null, ok: notes ? 'video' : 'text' };
}

/** Turns the reviewer on or off for a channel. Off: finished videos go straight to the queue, unchecked. */
export async function setReviewer(channelId: string, enabled: boolean) {
  await guard();
  if (isDemo) { refresh(); return; }
  const { data } = await db().from('channels').select('style').eq('id', channelId).single();
  const style = ((data as { style: Record<string, unknown> } | null)?.style ?? {}) as Record<string, any>;
  must(await db().from('channels').update({ style: { ...style, reviewer: { ...(style.reviewer ?? {}), enabled } } }).eq('id', channelId));
  refresh();
}

/**
 * "Use this one": post a rejected iteration anyway. The reviewer's complaints about it are saved as
 * "fine by the owner", so it won't reject the same thing again.
 */
export async function useIteration(postId: string, iterationId: string) {
  await guard();
  if (isDemo) { refresh(); return; }
  const it = must(await db().from('post_iterations').select('*').eq('id', iterationId).eq('post_id', postId).single()) as { video_url: string | null; thumbnail_url: string | null; spec: any; score: number | null; issues: { problem: string; severity: string }[] };
  if (!it.video_url) return;
  const { data: post } = await db().from('posts').select('channel_id,video_url,thumbnail_url,status').eq('id', postId).single();
  const p = post as { channel_id: string; video_url: string | null; thumbnail_url: string | null; status: string } | null;
  if (!p) return;
  must(await db().from('posts').update({
    status: 'scheduled', scheduled_for: null, video_url: it.video_url, thumbnail_url: it.thumbnail_url, spec: it.spec, error: null,
    reviewed_at: new Date().toISOString(), review: { score: it.score, summary: 'Approved by you over the reviewer.', override: true },
  }).eq('id', postId));
  const allows = (it.issues ?? []).slice(0, 4).map((x) => ({ channel_id: p.channel_id, format_id: it.spec?.template ?? null, rule: `Fine by the owner: ${x.problem}`.slice(0, 400), source: 'owner', kind: 'allow', hits: 1, active: true }));
  if (allows.length) await db().from('lessons').insert(allows);
  refresh();
}

/** Who thinks for the videos: Claude, Claude Duet, or Duet only at the plan limit. The worker reads it before every question. */
export async function setOperator(mode: Mode) {
  await guard();
  if (!['auto', 'claude', 'duet'].includes(mode)) throw new Error('Unknown operator');
  if (isDemo) setDemoMode(mode);
  else must(await db().from('worker_state').upsert({ key: 'operator', value: { mode }, updated_at: now() }).select('key'));
  refresh();
}

/** The dashboard-wide time zone: used for every time shown and every channel's posting times. */
export async function setTimezone(_: unknown, f: FormData): Promise<{ error: string | null; ok: boolean; moved?: number }> {
  await guard();
  const tz = str(f, 'timezone');
  if (!valid(tz)) return { error: 'Pick a time zone from the list.', ok: false };
  if (isDemo) { for (const c of demo().channels) c.timezone = tz; refresh(); return { error: null, ok: true }; }
  must(await db().from('worker_state').upsert({ key: 'settings', value: { timezone: tz }, updated_at: new Date().toISOString() }));
  // channels post at their times in this zone (the worker reads channels.timezone)
  must(await db().from('channels').update({ timezone: tz }).neq('timezone', tz));
  const { data: chans } = await db().from('channels').select('id,post_times,posts_per_day');
  let moved = 0;
  for (const c of (chans ?? []) as { id: string; post_times: string[]; posts_per_day: number }[]) moved += await reslot(c.id, fillTimes(c.post_times ?? [], c.posts_per_day), tz);
  refresh();
  return { error: null, ok: true, moved };
}

/** Re-time every scheduled (not yet publishing) post onto the channel's current schedule, in order. */
async function reslot(channelId: string, times: string[], tz: string): Promise<number> {
  const nowIso = new Date().toISOString();
  const posts = isDemo
    ? demo().posts.filter((p) => p.channel_id === channelId && p.status === 'scheduled' && p.scheduled_for && p.scheduled_for > nowIso)
    : ((await db().from('posts').select('id,scheduled_for').eq('channel_id', channelId).eq('status', 'scheduled').gt('scheduled_for', nowIso).order('scheduled_for')).data ?? []);
  const sorted = [...posts].sort((a: any, b: any) => String(a.scheduled_for).localeCompare(String(b.scheduled_for)));
  const slots = upcomingSlots(times, tz, sorted.length);
  let moved = 0;
  for (let i = 0; i < sorted.length; i++) {
    const p: any = sorted[i];
    if (!slots[i] || new Date(p.scheduled_for).getTime() === new Date(slots[i]).getTime()) continue;
    if (isDemo) p.scheduled_for = slots[i];
    else await db().from('posts').update({ scheduled_for: slots[i] }).eq('id', p.id).eq('status', 'scheduled');
    moved++;
  }
  return moved;
}

/** "Run now": start the worker immediately. */
export async function runWorkerNow() {
  await guard();
  return { started: isDemo ? false : await kickWorker() };
}

/**
 * Owner override for a format on one channel: retire it now, bring it back, lock it in (results can promote
 * it but never fade or retire it) or unlock it so results decide again. Locking in a format that is fading
 * on results brings it straight back to active; one paused for a renderer bug stays paused until fixed.
 * 'gone' retires it for good: the database then refuses to bring it back, whoever asks (migration 0013).
 */
export async function formatAction(channelId: string, formatId: string, action: 'retire' | 'restore' | 'lock' | 'unlock' | 'gone') {
  await guard();
  if (action === 'gone') { await retireForGood(channelId, formatId); refresh(); return; }
  let patch: Record<string, unknown> = action === 'retire' ? { status: 'retired', locked: false, weight: 0, reason: 'Retired by you' }
    : action === 'restore' ? { status: 'experimental', locked: false, weight: 0.12, reason: 'Brought back by you for another trial' }
    : { locked: action === 'lock' };
  let stamp: Record<string, unknown> = action === 'retire' || action === 'restore' ? { status_since: new Date().toISOString() } : {};
  if (action === 'lock') {
    const row = isDemo ? demo().channelFormats.find((r) => r.format_id === formatId)
      : (await db().from('channel_formats').select('status,reason').eq('channel_id', channelId).eq('format_id', formatId).maybeSingle()).data as { status: string; reason: string | null } | null;
    if (row?.status === 'faded' && !row.reason?.startsWith(ENGINE_PAUSE)) {
      patch = { ...patch, status: 'active', weight: 0.12, reason: 'Locked in by you: back in rotation, results can no longer retire it' };
      stamp = { status_since: new Date().toISOString() };
    }
  }
  if (isDemo) Object.assign(demo().channelFormats.find((r) => r.format_id === formatId)!, patch, stamp);
  else must(await db().from('channel_formats').update({ ...patch, ...stamp, updated_at: new Date().toISOString() }).eq('channel_id', channelId).eq('format_id', formatId));
  refresh();
}

async function retireForGood(channelId: string, formatId: string) {
  if (isDemo) {
    const s = demo();
    Object.assign(s.channelFormats.find((r) => r.format_id === formatId)!, { status: 'retired', weight: 0, locked: false, reason: GONE });
    s.overseerCases = s.overseerCases.filter((c) => c.key !== `engine:${formatId}`);
    return;
  }
  must(await db().from('channel_formats').update({ gone: true, status: 'retired', status_since: now(), updated_at: now() }).eq('channel_id', channelId).eq('format_id', formatId).select('format_id'));
  // nothing is broken any more once no channel wants this format back
  const { data } = await db().from('channel_formats').select('channel_id').eq('format_id', formatId).eq('gone', false).or('status.neq.retired,reason.like.Retired: self-repair*').limit(1);
  if (data?.length) return;
  await db().from('system_checks').update({ status: 'ok', message: 'A format with a drawing bug was retired for good.', fix: null, updated_at: now() }).eq('key', `engine:${formatId}`).neq('status', 'ok');
  await db().from('overseer_cases').update({ status: 'resolved', outcome: 'You retired the format for good.', resolved_at: now(), updated_at: now() }).eq('key', `engine:${formatId}`).neq('status', 'resolved');
}

/** Overseers page: a case's buttons. Changing a channel (stepping in, undoing) is the worker's job, the rest is just the case's state. */
export async function overseerAction(caseId: string, action: 'act' | 'undo' | 'mine' | 'theirs' | 'done', index?: number) {
  await guard();
  const patch = action === 'mine' ? { status: 'yours' as const, act_at: null, check_at: null }
    : action === 'theirs' ? { status: 'open' as const, act_at: now() }
    : action === 'done' ? { status: 'resolved' as const, resolved_at: now(), outcome: 'You marked it as done.' } : null;
  if (isDemo) {
    const c = demo().overseerCases.find((x) => x.id === caseId);
    if (!c) return;
    if (patch) Object.assign(c, patch);
    if (action === 'undo') c.actions = c.actions.map((a, i) => (i === index ? { ...a, undone: now() } : a));
  } else if (patch) must(await db().from('overseer_cases').update({ ...patch, updated_at: now() }).eq('id', caseId).select('id'));
  else {
    const { data } = await db().from('overseer_cases').select('channel_id').eq('id', caseId).maybeSingle();
    const channel_id = (data as { channel_id: string | null } | null)?.channel_id;
    if (!channel_id) return;
    must(await db().from('commands').insert({ channel_id, type: action === 'act' ? 'overseer_act' : 'overseer_undo', payload: { case_id: caseId, ...(action === 'undo' ? { action: index } : {}) } }));
    await kickWorker();
  }
  refresh();
}

/** Turn an overseer on or off, or let it only tell and never change anything. */
export async function setOverseer(key: OverseerKey, patch: { on?: boolean; act?: boolean }) {
  await guard();
  const merge = (s: OverseerState): OverseerState => ({ ...s, switches: { ...s.switches, [key]: { ...s.switches?.[key], ...patch } } });
  if (isDemo) demo().overseerState = merge(demo().overseerState);
  else {
    const { data } = await db().from('worker_state').select('value').eq('key', 'overseers').maybeSingle();
    must(await db().from('worker_state').upsert({ key: 'overseers', value: merge(((data as { value?: OverseerState } | null)?.value ?? {})), updated_at: now() }).select('key'));
  }
  refresh();
}

/** Remove a lesson (or add your own rule) for a channel. */
export async function lessonAction(channelId: string, lessonId: string | null, action: 'remove' | 'add' | 'allow', rule?: string) {
  await guard();
  // "Not a problem": the reviewer stops flagging this and nobody plans around it any more
  if (action === 'allow' && lessonId) {
    if (isDemo) Object.assign(demo().lessons.find((l) => l.id === lessonId)!, { kind: 'allow', source: 'owner' });
    else {
      const { data } = await db().from('lessons').select('rule,example').eq('id', lessonId).single();
      const text = (data as { rule: string; example: string | null } | null);
      must(await db().from('lessons').update({ kind: 'allow', source: 'owner', rule: `Fine by the owner: ${text?.example || text?.rule || ''}`.slice(0, 400) }).eq('id', lessonId));
    }
  }
  if (action === 'remove' && lessonId) {
    if (isDemo) Object.assign(demo().lessons.find((l) => l.id === lessonId)!, { active: false });
    else must(await db().from('lessons').update({ active: false }).eq('id', lessonId));
  }
  // your own rule goes into the channel's instructions (one place for owner rules; worker/src/instructions.ts)
  if (action === 'add' && rule?.trim()) await saveInstructions(channelId, (cur) => ({ ...cur, house: [...cur.house, rule.trim().slice(0, 400)] }));
  refresh();
}

/**
 * Calibrate the plan-% estimates: you read your weekly % off claude.ai/settings/usage, and we pair it
 * with how much Feedloop used since that weekly window started. Use it when you haven't used Claude
 * much yourself this week; your own use counts in that %, which makes Feedloop's estimates read high.
 */
export async function setPlanCalibration(_: unknown, f: FormData): Promise<{ error: string | null; ok: boolean }> {
  await guard();
  const pct = Number(str(f, 'pct').replace('%', ''));
  if (!isFinite(pct) || pct <= 0 || pct > 100) return { error: 'Type the weekly % from claude.ai, between 1 and 100.', ok: false };
  // claude.ai shows "Resets <weekday> <time>": the weekly window started 7 days before that
  const resetDay = str(f, 'reset_day'); // 0 = Sunday … 6 = Saturday, or '' if unknown
  let days = 7;
  if (/^[0-6]$/.test(resetDay)) {
    const tz = await getTimezone();
    const today = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Date().toLocaleDateString('en-US', { timeZone: tz, weekday: 'short' }));
    const until = (Number(resetDay) - today + 7) % 7 || 0.5; // reset day is today: assume about half a day left
    days = 7 - until;
  }
  const until = new Date(), since = new Date(Date.now() - Math.max(0.5, days) * 86400_000);
  const weight = await planWeightBetween(since, until);
  if (!weight) return { error: 'Feedloop hasn’t recorded any Claude use in this weekly window yet. Try again after the next run.', ok: false };
  if (!isDemo) must(await db().from('worker_state').upsert({ key: 'plan_calibration', value: { pct, at: until.toISOString(), weight, since: since.toISOString(), source: 'you' }, updated_at: now() }));
  refresh();
  return { error: null, ok: true };
}

/**
 * Connect the owner's own Telegram bot: check the token, find the chat where they pressed Start,
 * save both, and send a test. The token is never sent back to the browser.
 */
/** Which Telegram messages go out (worker/src/alerts.ts notify). Problems and the morning summary always do. */
export async function setTelegramMessages(kind: 'posts' | 'paid', on: boolean) {
  await guard();
  if (isDemo) return;
  if (kind !== 'posts' && kind !== 'paid') throw new Error('Unknown message');
  const prev = (must(await db().from('worker_state').select('value').eq('key', 'alerts').limit(1)) as { value?: Record<string, unknown> }[])[0]?.value ?? {};
  must(await db().from('worker_state').upsert({ key: 'alerts', value: { ...prev, [`mute_${kind}`]: !on }, updated_at: now() }));
  refresh();
}

export async function connectTelegram(_: unknown, f: FormData): Promise<{ error: string | null; ok: boolean }> {
  await guard();
  if (isDemo) return { error: null, ok: true };
  const prev = ((await db().from('worker_state').select('value').eq('key', 'alerts').maybeSingle()).data as { value?: Record<string, any> } | null)?.value ?? {};
  if (f.get('disconnect')) {
    must(await db().from('worker_state').upsert({ key: 'alerts', value: { ...prev, telegram_token: null, telegram_chat_id: null, telegram_bot: null }, updated_at: now() }));
    refresh();
    return { error: null, ok: true };
  }
  const token = str(f, 'telegram_token') || prev.telegram_token;
  if (!token) return { error: 'Paste the token BotFather gave you.', ok: false };
  if (!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token)) return { error: 'That doesn’t look like a bot token. It looks like 123456789:AAH… (copy the whole line from BotFather).', ok: false };
  const api = (m: string) => fetch(`https://api.telegram.org/bot${token}/${m}`, { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
  const me = await api('getMe');
  if (!me?.ok) return { error: 'Telegram didn’t accept that token. Copy it again from BotFather (it’s the line under “Use this token”).', ok: false };
  const bot = me.result.username as string;
  const up = await api('getUpdates');
  const chats = ((up?.result ?? []) as any[]).map((u) => u.message?.chat ?? u.my_chat_member?.chat).filter((c) => c?.type === 'private');
  const chatId = chats.length ? chats[chats.length - 1].id : prev.telegram_bot === bot ? prev.telegram_chat_id : null;
  must(await db().from('worker_state').upsert({ key: 'alerts', value: { ...prev, telegram_token: token, telegram_bot: bot, telegram_chat_id: chatId ?? null }, updated_at: now() }));
  if (!chatId) return { error: `Token saved. Now open t.me/${bot} in Telegram, tap Start, then press Connect again here.`, ok: false };
  const { telegram } = await import('@/lib/alerts');
  if (!(await telegram(token, chatId, 'Feedloop alerts are on ✅\n\nYou’ll get a message here when something in System health breaks, and another when it’s fixed.'))) return { error: 'Saved, but the test message didn’t go through. Try again in a minute.', ok: false };
  refresh();
  return { error: null, ok: true };
}
