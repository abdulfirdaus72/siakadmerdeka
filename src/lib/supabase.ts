import { createClient } from '@supabase/supabase-js';
import supabaseConfig from '../../supabase-config.json';
import { auth } from './firebase';

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const SUPABASE_URL = (envUrl || supabaseConfig.url || '').trim();
export const SUPABASE_PUBLISHABLE_KEY = (envKey || supabaseConfig.publishableKey || '').trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/**
 * Supabase client using Firebase Auth Third-Party Auth integration.
 * Every PostgREST and Realtime request automatically carries the current
 * user's fresh Firebase ID token (verified in Supabase via Firebase JWKS).
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
  accessToken: async () => {
    const user = auth.currentUser;
    if (!user) return null;
    try {
      return await user.getIdToken();
    } catch {
      return null;
    }
  },
});
