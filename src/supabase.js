import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let client = null;
if (supabaseUrl && supabaseUrl.startsWith('http') && supabaseAnonKey) {
    try {
        client = createClient(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
            },
        });
    } catch (error) {
        console.error("Failed to initialize Supabase client:", error);
    }
} else {
    console.info("Supabase credentials not set in environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).");
}

export const supabase = client;

export const isSupabaseConfigured = () => !!client;

/**
 * Initiates authentic Google OAuth via Supabase Auth service
 */
export async function signInWithGoogleOAuth() {
    if (!client) {
        throw new Error("Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables.");
    }
    const cleanOrigin = window.location.origin.replace(/\/+$/, "");
    const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: cleanOrigin,
            queryParams: {
                access_type: 'offline',
                prompt: 'select_account',
            },
        },
    });
    if (error) throw error;
    if (data?.url) {
        window.location.href = data.url;
    }
}

/**
 * Fetches and verifies active Supabase session
 */
export async function getVerifiedSession() {
    if (!client) return null;
    try {
        const { data: { session }, error } = await client.auth.getSession();
        if (error) {
            console.error("Supabase session verification error:", error.message);
            return null;
        }
        return session;
    } catch (err) {
        console.error("Failed to retrieve session from Supabase:", err);
        return null;
    }
}

/**
 * Signs out verified user session from Supabase Auth
 */
export async function signOutVerifiedUser() {
    if (client) {
        try {
            await client.auth.signOut();
        } catch (err) {
            console.warn("Supabase signOut error:", err.message);
        }
    }
}