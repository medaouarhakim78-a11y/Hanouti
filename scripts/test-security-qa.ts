import fs from 'fs';
import path from 'path';
import {
  escapeHtml,
  generateSecureComplaintCode,
  isSafeImageUrl,
  isValidDzPhone,
  MIN_PASSWORD_LENGTH,
  normalizeDzPhone,
  sanitizeImageUrl,
  validatePasswordStrength,
} from '../src/utils/security';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Security/QA assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message} (expected=${String(expected)}, actual=${String(actual)})`);
  }
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const rootDir = process.cwd();

// 1. URL sanitization & XSS blocking
assert(isSafeImageUrl('https://cdn.hanouti.dz/images/product-1.jpg'), 'HTTPS URL should be accepted');
assert(isSafeImageUrl('http://localhost:3000/test.png'), 'HTTP URL should be accepted');
assert(isSafeImageUrl('/src/assets/images/hero.jpg'), 'Bundled /src/assets path should be accepted');
assert(!isSafeImageUrl('javascript:alert(1)'), 'javascript: URL must be rejected');
assert(!isSafeImageUrl('JAVASCRIPT:alert(document.cookie)'), 'Uppercase JAVASCRIPT: must be rejected');
assert(!isSafeImageUrl('data:text/html,<script>alert(1)</script>'), 'data:text/html must be rejected');
assert(!isSafeImageUrl('vbscript:msgbox(1)'), 'vbscript: must be rejected');
assert(!isSafeImageUrl('https://example.com/\nfoo.png'), 'Control characters in URL must be rejected');
assert(!isSafeImageUrl('/src/assets/../../etc/passwd'), 'Path traversal in asset path must be rejected');
assert(!isSafeImageUrl('blob:https://app.hanouti.dz/123'), 'blob: should be rejected unless explicitly enabled');
assert(
  isSafeImageUrl('blob:https://app.hanouti.dz/123', { allowBlob: true }),
  'blob: should be allowed for local file previews when allowBlob=true'
);
assertEqual(
  sanitizeImageUrl('  javascript:alert(1)  '),
  undefined,
  'sanitizeImageUrl must return undefined for unsafe schemes'
);
assertEqual(
  sanitizeImageUrl('  https://hanouti.dz/img.webp  '),
  'https://hanouti.dz/img.webp',
  'sanitizeImageUrl should return trimmed safe URL'
);

// 2. HTML escaping for map tooltips & untrusted labels
const escaped = escapeHtml(`<img src=x onerror="alert('xss')">`);
assert(!escaped.includes('<'), 'escapeHtml must escape <');
assert(!escaped.includes('>'), 'escapeHtml must escape >');
assert(!escaped.includes('"'), 'escapeHtml must escape double quotes');
assert(!escaped.includes("'"), 'escapeHtml must escape single quotes');

// 3. Cryptographic complaint tracking code entropy & uniqueness
const generatedCodes = new Set<string>();
for (let i = 0; i < 120; i += 1) {
  const code = generateSecureComplaintCode();
  assert(
    /^CMP-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/.test(code),
    `Complaint code format invalid: ${code}`
  );
  generatedCodes.add(code);
}
assertEqual(generatedCodes.size, 120, 'Complaint codes must be unique across batch generation');

// 4. Algerian phone validation & password rules
assert(isValidDzPhone('0554 12 34 56'), 'Valid 10-digit DZ mobile should pass');
assert(isValidDzPhone('+213 661-12-34-56'), 'Valid +213 mobile should pass');
assert(isValidDzPhone('027 77 12 34'), 'Valid Chlef landline should pass');
assert(!isValidDzPhone('12345'), 'Short numeric string must fail phone check');
assert(!isValidDzPhone('+33612345678'), 'Foreign prefix must fail DZ phone check');
assertEqual(normalizeDzPhone(' 0554-12 34 56 '), '0554123456', 'normalizeDzPhone strips separators');

assertEqual(MIN_PASSWORD_LENGTH, 8, 'Minimum password length must be 8');
assert(!validatePasswordStrength('   ').valid, 'Whitespace-only password must fail');
assert(!validatePasswordStrength('1234567').valid, '7-char password must fail');
assert(validatePasswordStrength('Chlef@2026').valid, '8+ char password should pass');

// 5. Static frontend security & bundle-splitting checks
const srcFiles = collectSourceFiles(path.join(rootDir, 'src'));
assert(srcFiles.length >= 20, 'Expected full src/ tree to be scanned');

for (const filePath of srcFiles) {
  const content = fs.readFileSync(filePath, 'utf8');
  const rel = path.relative(rootDir, filePath);
  assert(!content.includes('password123'), `Hardcoded demo password found in ${rel}`);
  assert(!content.includes('SEED_USERS'), `Mock SEED_USERS reference found in ${rel}`);
  assert(!/SUPABASE_SERVICE_ROLE_KEY|service_role/i.test(content), `Service role key reference found in ${rel}`);
  assert(!content.includes('dangerouslySetInnerHTML'), `Unsafe dangerouslySetInnerHTML found in ${rel}`);
  assert(!/\bwindow\.alert\s*\(/.test(content), `Disallowed window.alert found in ${rel}`);
}

const appContent = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
assert(appContent.includes('lazy(') && appContent.includes('Suspense'), 'App.tsx must code-split routes via lazy & Suspense');

const viteContent = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
assert(viteContent.includes('manualChunks'), 'vite.config.ts must configure vendor manualChunks');

const lazyMapsContent = fs.readFileSync(path.join(rootDir, 'src/components/maps/LazyMaps.tsx'), 'utf8');
assert(
  lazyMapsContent.includes('NearbyStoresMap') &&
    lazyMapsContent.includes('LeafletLocationPicker') &&
    lazyMapsContent.includes('DeliveryRouteMap'),
  'LazyMaps.tsx must lazily wrap all three Leaflet map components'
);

const serviceContent = fs.readFileSync(path.join(rootDir, 'src/services/supabaseMarketplace.ts'), 'utf8');
assert(
  serviceContent.includes('sbRequestPasswordReset') &&
    serviceContent.includes('sbUpdatePassword') &&
    serviceContent.includes('sbSignInWithGoogle') &&
    serviceContent.includes("provider: 'google'") &&
    serviceContent.includes('resetPasswordForEmail'),
  'supabaseMarketplace.ts must implement Google OAuth and password reset & update'
);

const contextContent = fs.readFileSync(path.join(rootDir, 'src/context/MarketplaceContext.tsx'), 'utf8');
assert(
  contextContent.includes('PASSWORD_RECOVERY') && contextContent.includes('isActiveAccount'),
  'MarketplaceContext.tsx must handle PASSWORD_RECOVERY and enforce active-account guards'
);
assert(
  contextContent.includes('error_code') &&
    contextContent.includes('error_description') &&
    contextContent.includes('replaceState'),
  'MarketplaceContext.tsx must handle invalid OAuth or recovery callback errors'
);

// 6. Database schema & Phase 9 SQL hardening checks
for (const sqlRel of ['supabase/schema.sql', 'supabase/phase9_security_performance_migration.sql']) {
  const sql = fs.readFileSync(path.join(rootDir, sqlRel), 'utf8').toLowerCase();
  assert(
    sql.includes('revoke all on function public.log_admin_action'),
    `${sqlRel}: must revoke direct client execute on log_admin_action`
  );
  assert(
    sql.includes('revoke all on function public.recalculate_target_ratings'),
    `${sqlRel}: must revoke direct client execute on recalculate_target_ratings`
  );
  assert(
    sql.includes('trg_protect_store_insert_columns') &&
      sql.includes('trg_protect_product_insert_columns') &&
      sql.includes('trg_protect_service_insert_columns'),
    `${sqlRel}: must enforce anti-spoofing BEFORE INSERT triggers on stores/products/services`
  );
  assert(
    sql.includes('hanouti.privileged_order_op'),
    `${sqlRel}: must protect orders columns via hanouti.privileged_order_op`
  );
  assert(
    sql.includes('is_account_active()'),
    `${sqlRel}: must check is_account_active() across RLS/RPCs/Storage`
  );
  assert(
    sql.includes('^https?://'),
    `${sqlRel}: must enforce HTTPS/HTTP scheme check on review attachment URLs`
  );
  assert(
    sql.includes("length(trim(coalesce(p_code, ''))) >= 8"),
    `${sqlRel}: track_complaint must enforce minimum 8-char tracking code length`
  );
  assert(
    sql.includes('idx_orders_status_created') && sql.includes('idx_complaints_user_created'),
    `${sqlRel}: must define composite performance indexes`
  );
}

console.log('ALL HANOUTI SECURITY, VALIDATION, BUNDLE & SCHEMA QA TESTS PASSED.');
