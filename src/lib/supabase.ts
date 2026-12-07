import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConnectionStatus } from '../types/marketplace';

const configuredSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const normalizeSupabaseUrl = (value: string | undefined): string | undefined => {
  if (!value) return value;
  try {
    const url = new URL(value);
    const path = url.pathname.replace(/\/+$/, '');
    const restApiSuffix = '/rest/v1';
    if (path.endsWith(restApiSuffix)) {
      url.pathname = path.slice(0, -restApiSuffix.length) || '/';
      url.search = '';
      url.hash = '';
      return url.toString().replace(/\/$/, '');
    }
  } catch {
    return value;
  }
  return value;
};

const supabaseUrl = normalizeSupabaseUrl(configuredSupabaseUrl);

export const isSupabaseConfigured = (): boolean => {
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      supabaseUrl.startsWith('https://') &&
      supabaseAnonKey.length > 20
  );
};

let cachedClient: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient && supabaseUrl && supabaseAnonKey) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
};

export const verifySupabaseConnection = async (): Promise<SupabaseConnectionStatus> => {
  if (!isSupabaseConfigured() || !supabaseUrl || !supabaseAnonKey) {
    return {
      checked: true,
      configured: false,
      reachable: false,
      schemaReady: false,
      connected: false,
      error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.',
    };
  }

  let urlHost: string | undefined;
  try {
    urlHost = new URL(supabaseUrl).host;
  } catch {
    return {
      checked: true,
      configured: false,
      reachable: false,
      schemaReady: false,
      connected: false,
      error: 'VITE_SUPABASE_URL is not a valid HTTPS URL.',
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      checked: true,
      configured: false,
      reachable: false,
      schemaReady: false,
      connected: false,
      urlHost,
      error: 'Failed to initialize Supabase client.',
    };
  }

  try {
    const authRes = await client.auth.getSession();
    if (authRes.error) {
      return {
        checked: true,
        configured: true,
        reachable: false,
        schemaReady: false,
        connected: false,
        urlHost,
        error: authRes.error.message,
      };
    }

    const [storesRes, productsRes, servicesRes] = await Promise.all([
      client.from('stores').select('id', { count: 'exact', head: true }),
      client.from('products').select('id', { count: 'exact', head: true }),
      client.from('services').select('id', { count: 'exact', head: true }),
    ]);

    const failedTable = [
      { table: 'stores', error: storesRes.error },
      { table: 'products', error: productsRes.error },
      { table: 'services', error: servicesRes.error },
    ].find((result) => result.error);

    if (failedTable?.error) {
      const { table, error } = failedTable;
      const reason =
        error.code === 'PGRST205' || error.code === '42P01'
          ? 'the required table is missing or not exposed in the PostgREST schema cache'
          : error.code === '42501'
            ? 'the API role lacks SELECT permission for the required table'
            : 'the required table query failed';
      const details = [
        error.message,
        error.details,
        error.hint,
        error.code ? `code: ${error.code}` : undefined,
      ]
        .filter(Boolean)
        .join(' — ');

      return {
        checked: true,
        configured: true,
        reachable: true,
        schemaReady: false,
        connected: false,
        urlHost,
        error: `Supabase is reachable, but ${reason}: public.${table}. ${
          details || 'No error details were returned.'
        }`,
      };
    }

    return {
      checked: true,
      configured: true,
      reachable: true,
      schemaReady: true,
      connected: true,
      urlHost,
    };
  } catch (err) {
    return {
      checked: true,
      configured: true,
      reachable: false,
      schemaReady: false,
      connected: false,
      urlHost,
      error: err instanceof Error ? err.message : 'Network error connecting to Supabase.',
    };
  }
};
