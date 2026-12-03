#!/usr/bin/env node
/**
 * HANOUTI – Trusted Out-of-Band First Super Admin Bootstrap
 * --------------------------------------------------------------------------
 * Run ONLY by the platform owner from a secure terminal with the server-side
 * Supabase service_role key. Never expose SUPABASE_SERVICE_ROLE_KEY to Vite.
 *
 * Usage:
 *   SUPABASE_URL="https://YOUR_PROJECT.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
 *   node scripts/bootstrap-super-admin.mjs owner@example.com
 */
import { createClient } from '@supabase/supabase-js';

const targetEmail = (process.argv[2] || '').trim().toLowerCase();
const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

if (!targetEmail || !targetEmail.includes('@')) {
  console.error('Usage: node scripts/bootstrap-super-admin.mjs <registered-user-email>');
  process.exit(1);
}

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.\n' +
      'Alternative: run SELECT public.bootstrap_first_super_admin(\'<email>\'); directly in Supabase SQL Editor.'
  );
  process.exit(1);
}

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data, error } = await adminClient.rpc('bootstrap_first_super_admin', {
  p_target_email: targetEmail,
});

if (error) {
  console.error('Bootstrap failed:', error.message);
  process.exit(1);
}

console.log('First Super Admin bootstrapped successfully:', {
  id: data?.id,
  email: data?.email,
  role: data?.role,
  account_status: data?.account_status,
});
