


// Central location for API base URL + endpoints
const DEFAULT_API_BASE_URL = 'http://192.168.100.145:8084';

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


