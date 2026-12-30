/**
 * Run the trending-notes rule (src/trending.ts) on a vault folder on this computer, without GitHub.
 *   npm run vault:trim -- <vault folder>           only show what would go
 *   npm run vault:trim -- <vault folder> --write   remove those notes and update each seen.json
 * Videos pinned only on the dashboard aren't known here; name their links with --pinned <url>.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

process.env.SUPABASE_URL ||= 'http://localhost'; process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'none'; // never used here
const { parseNote } = await import('../src/vault.js');
const { addSeen, isReference, pickTrending, SEEN_FILE, seenText, videoKey, worth } = await import('../src/trending.js');

const args = process.argv.slice(2), root = args.find((a) => !a.startsWith('--')), write = args.includes('--write');
if (!root || !existsSync(join(root, 'Channels'))) { console.error('Usage: npm run vault:trim -- <vault folder> [--write]'); process.exit(1); }
const pinned = new Set(args.flatMap((a, i) => (a === '--pinned' && args[i + 1] ? [videoKey(args[i + 1])] : [])));
for (const ch of readdirSync(join(root, 'Channels')).sort()) {
  const dir = join(root, 'Channels', ch, 'References/Trending');
  if (!existsSync(dir)) continue;
  const notes = readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => parseNote(join(dir, f), readFileSync(join(dir, f), 'utf8')));
  const refs = notes.filter(isReference);
  if (!refs.length) continue;
  const { keep, drop } = pickTrending(notes, pinned);
  console.log(`\n${ch}: ${refs.length} -> ${keep.length} (${new Set(refs.map((n) => videoKey(n.props.url))).size} different videos)`);
  const show = (n: (typeof refs)[number]) => `  ${Math.round(worth(n)).toLocaleString().padStart(11)} | ${Number(n.props.views ?? 0).toLocaleString().padStart(11)} views | published ${n.props.published} | ${n.name.slice(0, 80)}`;
  const byWorth = (a: (typeof refs)[number], b: (typeof refs)[number]) => worth(b) - worth(a);
  if (args.includes('--list')) { console.log(' stay:'); keep.sort(byWorth).forEach((n) => console.log(show(n))); console.log(' go:'); drop.sort(byWorth).forEach((n) => console.log(show(n))); }
  if (!write || !drop.length) continue;
  const file = join(dir, SEEN_FILE);
  writeFileSync(file, seenText(addSeen(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, notes)));
  for (const n of drop) rmSync(n.path);
}
