


// Central location for API base URL + endpoints
// Override via VITE_API_BASE_URL in your .env file (e.g. VITE_API_BASE_URL=http://192.168.100.172:8080)
const env = typeof import.meta !== 'undefined' ? (import.meta as { env?: Record<string, string> }).env : undefined;
export const API_BASE_URL: string = env?.VITE_API_BASE_URL ?? 'http://192.168.100.172:8083';

export const getAuthHeaders = (): Record<string, string> => {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('auth_token');
  if (!token) return {};
  // RBAC login returns JWT; use Bearer for API calls
  return {
    Authorization: `Bearer ${token}`,
  };
};

// --- RBAC helpers ---

export type AuthPrivilege = string;

export const getAuthPrivileges = (): AuthPrivilege[] => {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem('auth_privileges');
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuthPrivilege[]) : [];
  } catch {
    return [];
  }
};

export const hasPrivilege = (privilege: AuthPrivilege): boolean => {
  return getAuthPrivileges().includes(privilege);
};

// --- Friendly API error helper ---

/**
 * Convert any low-level error (network failure, server down, generic Error)
 * into a user-friendly message while preserving useful backend messages when present.
 */
export const getFriendlyApiError = (err: unknown, fallback: string): string => {
  // For all APIs we want short, human-friendly messages only.
  // Never surface raw JSON / stack traces in the UI.
  if (err instanceof Error) {
    const msg = err.message || '';

    // Network / CORS / server down cases → connection specific text
    if (/NetworkError|Failed to fetch|TypeError: Failed to fetch|ERR_CONNECTION_REFUSED/i.test(msg)) {
      return 'Unable to connect to the server. Please check your network or contact the administrator.';
    }
  }

  // Fall back to a generic, friendly message supplied by the caller
  return fallback;
};

