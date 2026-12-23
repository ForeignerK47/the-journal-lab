import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const configured = !!url && !!key;
export function client() {
  if (!url || !key || !url.startsWith("https://") || !key.startsWith("sb_publishable_"))
    throw Error("Configure Supabase URL and publishable key before building.");
  return createClient(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    auth: { flowType: "pkce", persistSession: true },
  });
}
export type DB = ReturnType<typeof client>;
export function checked(result: any) {
  if (result.error) throw Error(result.error.message);
  return result.data;
}
