import { createClient } from '@supabase/supabase-js';

// Replace with your actual Supabase URL and anon key
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://bwevnfjmsoaospvlrcfg.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_HX-MxX94PE3LYbOg4UvvXQ_8wQ4Oo_H';

export const supabase = createClient(supabaseUrl, supabaseKey);

// Secondary auth client for creating accounts without overwriting current admin session
export const authAdminClient = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false
  }
});
