import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const isDemo = !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY;

let client: SupabaseClient | null = null;
/** Service-role client. Only ever used on the server; the browser never sees this key. */
export function db(): SupabaseClient {
  if (isDemo) throw new Error('db() called in demo mode');
  if (!client) client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  return client;
}

export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}
