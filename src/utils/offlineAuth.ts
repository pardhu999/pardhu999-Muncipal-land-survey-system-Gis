import type { LoginApiResponse } from '../api/config/loginapi';

const OFFLINE_AUTH_STORAGE_KEY = 'auth_offline_record_v1';
const PBKDF2_ITERATIONS = 120000;

type OfflineAuthRecord = {
  identifier: string;
  salt: string;
  passwordHash: string;
  token: string;
  tokenExpiryMs: number | null;
  username: string;
  role: string;
  privileges: string[];
  assignedAreas: unknown[];
  loginLogId: number | null;
  savedAt: number;
};

const normalizeIdentifier = (value: string): string => value.trim().toLowerCase();

const getCryptoSupport = (): {
  cryptoObj: Crypto;
  subtle: SubtleCrypto;
} | null => {
  if (typeof window === 'undefined') return null;
  const cryptoObj = window.crypto;
  if (!cryptoObj?.subtle) return null;
  if (!window.isSecureContext) return null;
  return {
    cryptoObj,
    subtle: cryptoObj.subtle,
  };
};

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
};

const fromBase64 = (value: string): Uint8Array => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const secureEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
};

const parseTokenExpiryMs = (token: string): number | null => {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(atob(parts[1])) as { exp?: number };
    if (!payload.exp) return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
};

const hashPassword = async (password: string, saltBytes: Uint8Array): Promise<string> => {
  const cryptoSupport = getCryptoSupport();
  if (!cryptoSupport) {
    throw new Error('Secure crypto is unavailable');
  }

  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(password);
  const keyMaterial = await cryptoSupport.subtle.importKey(
    'raw',
    passwordBytes as BufferSource,
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await cryptoSupport.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: saltBytes as BufferSource,
    },
    keyMaterial,
    256
  );
  return toBase64(new Uint8Array(bits));
};

export const saveOfflineLoginRecord = async (
  identifier: string,
  password: string,
  result: LoginApiResponse
): Promise<void> => {
  if (typeof window === 'undefined') return;
  if (!result.token) return;
  const cryptoSupport = getCryptoSupport();
  if (!cryptoSupport) return;

  const saltBytes = cryptoSupport.cryptoObj.getRandomValues(new Uint8Array(16));
  const passwordHash = await hashPassword(password, saltBytes);

  const record: OfflineAuthRecord = {
    identifier: normalizeIdentifier(identifier),
    salt: toBase64(saltBytes),
    passwordHash,
    token: result.token,
    tokenExpiryMs: parseTokenExpiryMs(result.token),
    username: result.username ?? identifier,
    role: result.role ?? '',
    privileges: Array.isArray(result.privileges) ? result.privileges : [],
    assignedAreas: Array.isArray(result.assignedAreas) ? result.assignedAreas : [],
    loginLogId: typeof result.loginLogId === 'number' ? result.loginLogId : null,
    savedAt: Date.now(),
  };

  window.localStorage.setItem(OFFLINE_AUTH_STORAGE_KEY, JSON.stringify(record));
};

export const tryOfflineLogin = async (
  identifier: string,
  password: string
): Promise<LoginApiResponse | null> => {
  if (typeof window === 'undefined') return null;
  if (!getCryptoSupport()) return null;

  const raw = window.localStorage.getItem(OFFLINE_AUTH_STORAGE_KEY);
  if (!raw) return null;

  let record: OfflineAuthRecord;
  try {
    record = JSON.parse(raw) as OfflineAuthRecord;
  } catch {
    return null;
  }

  if (normalizeIdentifier(identifier) !== record.identifier) {
    return null;
  }

  const now = Date.now();
  if (record.tokenExpiryMs && record.tokenExpiryMs <= now) {
    return null;
  }

  const computedHash = await hashPassword(password, fromBase64(record.salt));
  if (!secureEqual(computedHash, record.passwordHash)) {
    return null;
  }

  return {
    token: record.token,
    username: record.username,
    role: record.role,
    privileges: record.privileges,
    assignedAreas: record.assignedAreas,
    loginLogId: record.loginLogId ?? undefined,
    deviceStatus: 'OFFLINE_LOGIN',
  };
};
