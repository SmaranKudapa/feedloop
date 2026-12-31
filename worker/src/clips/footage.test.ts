// npx tsx --test src/clips/footage.test.ts: Drive's "Download anyway" page for large files. No network: Drive is a stand-in; ffmpeg is real.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import dns from 'node:dns/promises';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { syncBuiltinESMExports } from 'node:module';

const dir = mkdtempSync(join(tmpdir(), 'drive-test-')), file = join(dir, 'v.mp4');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=9', '-c:v', 'mpeg4', file]);
process.env.WORK_DIR = dir; delete process.env.CLIP_LOCAL_FILE;
(dns as any).lookup = async () => [{ address: '142.250.1.1', family: 4 }]; syncBuiltinESMExports();
const { driveConfirm, fetchFootage } = await import('./footage.js');
after(() => rmSync(dir, { recursive: true, force: true }));

const page = (action = 'https://drive.usercontent.google.com/download') => `<html><body><form id="download-form" action="${action}" method="get"><input type="submit" id="uc-download-link" value="Download anyway"/><input type="hidden" name="id" value="FILE_ID_123456"><input type="hidden" name="export" value="download"><input type="hidden" name="confirm" value="t"><input type="hidden" name="uuid" value="u-1"><input type="hidden" name="at" value="a&amp;b:1"></form></body></html>`;
const html = (b: string) => new Response(b, { headers: { 'content-type': 'text/html; charset=utf-8' } });
let asked: string[] = [];
const serve = (answer: (u: URL) => Response) => { asked = []; globalThis.fetch = (async (u: any) => { asked.push(String(u)); return answer(new URL(String(u))); }) as typeof fetch; };
const video = () => new Response(readFileSync(file), { headers: { 'content-type': 'video/mp4' } });

test('the button\'s address carries every field of the page', () => {
  const u = new URL(driveConfirm(page())!);
  assert.deepEqual([u.searchParams.get('id'), u.searchParams.get('uuid'), u.searchParams.get('at')], ['FILE_ID_123456', 'u-1', 'a&b:1']);
});
test('a form that leads anywhere else is never followed', () => {
  for (const a of ['https://evil.example/download', 'http://drive.usercontent.google.com/download', 'https://drive.usercontent.google.com.evil.example/download', '/download', 'https://accounts.google.com/signin']) assert.equal(driveConfirm(page(a)), null);
  assert.equal(driveConfirm('<html>Quota exceeded</html>'), null);
});
test('a large file: the page is confirmed once and the video arrives', async () => {
  // asked with its own confirm and without the page's other fields, Drive shows a page that has no button
  serve((u) => (u.searchParams.has('uuid') ? video() : u.searchParams.has('confirm') ? html('<html>Sorry</html>') : html(page())));
  assert.ok(existsSync(await fetchFootage('https://drive.google.com/file/d/LARGE_FILE_1/view')));
  assert.equal(asked.length, 2);
});
test('a small file still comes in one step', async () => {
  serve(video);
  assert.ok(existsSync(await fetchFootage('https://drive.google.com/file/d/SMALL_FILE_1/view')));
  assert.equal(asked.length, 1);
});
test('a page without the button, or one that comes back again, is an error and not a loop', async () => {
  serve(() => html('<html>Quota exceeded</html>'));
  await assert.rejects(fetchFootage('https://drive.google.com/file/d/CLOSED_FILE_1/view'), /what Drive says: Quota exceeded/);
  serve(() => html(page()));
  await assert.rejects(fetchFootage('https://drive.google.com/file/d/LOOP_FILE_12/view'), /web page, not a video/);
  assert.equal(asked.length, 2);
});
