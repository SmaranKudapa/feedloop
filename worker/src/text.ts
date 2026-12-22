/**
 * Text that is safe to store. Postgres refuses a whole request ("invalid input syntax for type json") when one string
 * holds half an emoji (a lone UTF-16 surrogate, usually from .slice() cutting through it) or a null character.
 */

/** The first n characters, never cutting an emoji in half (counts code points, not UTF-16 units). */
export const cut = (s: string, n: number): string => (s.length <= n ? s : Array.from(s).slice(0, n).join(''));

/** Nulls removed, half emoji replaced with U+FFFD (what toWellFormed() does). With the u flag \p{Surrogate} only matches lone halves. */
export const cleanText = (s: string): string => s.replace(/\u0000/g, '').replace(/\p{Surrogate}/gu, '\uFFFD');

/** cleanText on every string and object key inside a value that is about to be stored as JSON. */
export function cleanJson<T>(value: T): T {
  const walk = (x: any): any => {
    if (typeof x === 'string') return cleanText(x);
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === 'object' && typeof x.toJSON !== 'function') return Object.fromEntries(Object.entries(x).map(([k, y]) => [cleanText(k), walk(y)]));
    return x;
  };
  return walk(value);
}

/** A database error as one line: the original message first, then Postgres' code, details and hint when there are any. */
export function dbErrorText(error: any): string {
  const message = String(error?.message ?? error);
  // "Failing row contains (...)" prints the whole row, which can hold credentials
  const details = /failing row contains/i.test(String(error?.details ?? '')) ? '' : error?.details;
  const extra = Object.entries({ code: error?.code, details, hint: error?.hint })
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${cut(cleanText(typeof v === 'string' ? v : JSON.stringify(v) ?? ''), 300)}`);
  return extra.length ? `${message} (${extra.join('; ')})` : message;
}
