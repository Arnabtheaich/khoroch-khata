import { createBrowserClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Browser Supabase client. Only call when isSupabaseConfigured(). */
export function createClient() {
  return createBrowserClient(supabaseUrl()!, supabaseAnonKey()!);
}
