import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export function hasSupabaseEnv(): boolean {
  return Boolean(supabaseUrl && supabaseKey);
}

export function getSupabaseMaskedUrl(): string {
  if (!supabaseUrl) return 'Not configured';
  return supabaseUrl;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}
