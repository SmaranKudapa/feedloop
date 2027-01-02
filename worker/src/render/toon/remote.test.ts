// npx tsx --test src/render/toon/remote.test.ts: a drawing that failed names the job and the step that broke. No network.
import assert from 'node:assert/strict';
import { test } from 'node:test';

// config.ts reads these when it is loaded, so the module comes after
Object.assign(process.env, { SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'none', LLM_PROVIDER: 'openai', OPENAI_API_KEY: 'none' });
const load = () => import('./remote.js');

test('the plan never reached the voice job', async () => {
  const { firstFailure } = await load();
  const s = firstFailure([
    { name: 'run', conclusion: 'success' },
    { name: 'toon-voice', conclusion: 'failure', steps: [{ name: 'Set up job', conclusion: 'success' }, { name: 'Run actions/download-artifact@v4', conclusion: 'failure' }] },
    { name: 'toon-draw', conclusion: 'skipped' }, { name: 'toon-join', conclusion: 'success' },
  ]);
  assert.equal(s, 'job "toon-voice" broke in step "Run actions/download-artifact@v4" (failure)');
});
test('the machine that broke is named before the ones GitHub cancelled because of it', async () => {
  const { firstFailure } = await load();
  const s = firstFailure([
    { name: 'toon-draw (0)', conclusion: 'cancelled', completed_at: '2027-01-02T07:00:00Z', steps: [{ name: 'draw', conclusion: 'cancelled' }] },
    { name: 'toon-draw (3)', conclusion: 'failure', completed_at: '2027-01-02T07:00:05Z', steps: [{ name: 'draw', conclusion: 'failure' }] },
  ]);
  assert.match(s, /^job "toon-draw \(3\)" broke in step "draw" \(failure\)\. Also not finished: toon-draw \(0\)$/);
});
test('a job that was stopped says so', async () => {
  const { firstFailure } = await load();
  assert.match(firstFailure([{ name: 'toon-draw (1)', conclusion: 'cancelled', steps: [{ name: 'draw', conclusion: 'cancelled' }] }]), /stopped from outside/);
  assert.match(firstFailure([{ name: 'toon-draw (1)', conclusion: 'failure', steps: [] }]), /stopped from outside/);
});
test('no failed job: the video itself was missing', async () => {
  const { firstFailure } = await load();
  assert.match(firstFailure([{ name: 'toon-join', conclusion: 'success' }, { name: 'fix', conclusion: 'failure' }]), /no failed toon job/);
});
