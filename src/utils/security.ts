/**
 * Shared client-side & validation security helpers for HANOUTI.
 * Ensures URL safety, HTML escaping, cryptographic tracking codes,
 * Algerian phone normalization, and password baseline rules.
 */

export const isSafeImageUrl = (
  rawUrl: string | null | undefined,
  options?: { allowBlob?: boolean; allowRelativeAsset?: boolean }
): boolean => {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  // Reject ASCII control characters & whitespace obfuscation inside scheme
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return false;
  }

  const allowRelative = options?.allowRelativeAsset ?? true;
  if (allowRelative && (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/'))) {
    return !trimmed.includes('..');
  }

  if (options?.allowBlob && trimmed.startsWith('blob:')) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export const sanitizeImageUrl = (
  rawUrl: string | null | undefined,
  options?: { allowBlob?: boolean; allowRelativeAsset?: boolean }
): string | undefined => {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  return isSafeImageUrl(trimmed, options) ? trimmed : undefined;
};

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '/': '&#x2F;',
};

export const escapeHtml = (input: string): string =>
  input.replace(/[&<>"'/]/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);

const SAFE_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export const generateSecureComplaintCode = (): string => {
  const prefix = `CMP-${new Date().getFullYear()}-`;
  const len = 8;
  const bytes = new Uint8Array(len);

  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let token = '';
  for (let i = 0; i < len; i += 1) {
    token += SAFE_CODE_ALPHABET[bytes[i] % SAFE_CODE_ALPHABET.length];
  }
  return `${prefix}${token}`;
};

export const normalizeDzPhone = (phone: string): string =>
  phone.trim().replace(/[\s\-().]/g, '');

export const isValidDzPhone = (phone: string): boolean => {
  const cleaned = normalizeDzPhone(phone);
  return /^(?:0[2-7]\d{7,8}|\+213[2-7]\d{7,8})$/.test(cleaned);
};

export const MIN_PASSWORD_LENGTH = 8;

export const validatePasswordStrength = (
  password: string
): { valid: boolean; reason?: 'too_short' | 'whitespace_only' } => {
  if (!password || !password.trim()) {
    return { valid: false, reason: 'whitespace_only' };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { valid: false, reason: 'too_short' };
  }
  return { valid: true };
};

export const normalizePositiveInteger = (
  value: number,
  options?: { maximum?: number }
): number => {
  if (!Number.isFinite(value)) return 1;
  const normalized = Math.floor(value);
  if (normalized < 1) return 1;
  if (typeof options?.maximum === 'number' && options.maximum >= 1) {
    return Math.min(normalized, options.maximum);
  }
  return normalized;
};

export const validateOrderCustomerInput = (input: {
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
}): { valid: boolean; errorCode?: 'name_required' | 'phone_invalid' | 'address_required' } => {
  if (input.customerName.trim().length < 2) {
    return { valid: false, errorCode: 'name_required' };
  }
  if (!isValidDzPhone(input.customerPhone)) {
    return { valid: false, errorCode: 'phone_invalid' };
  }
  if (input.deliveryAddress.trim().length < 5) {
    return { valid: false, errorCode: 'address_required' };
  }
  return { valid: true };
};
