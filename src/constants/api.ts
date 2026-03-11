


// Central location for API base URL + endpoints
const DEFAULT_API_BASE_URL = 'http://52.226.246.79';

export const API_BASE_URL: string = DEFAULT_API_BASE_URL;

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
  if (err instanceof Error) {
    const msg = err.message || '';

    // Network / CORS / server down cases
    if (/NetworkError|Failed to fetch|TypeError: Failed to fetch|ERR_CONNECTION_REFUSED/i.test(msg)) {
      return 'Unable to connect to the server. Please check your network or contact the administrator.';
    }

    // If backend returned a specific message, surface it
    if (msg.trim().length > 0) {
      return msg;
    }
  }

  return fallback;
};

