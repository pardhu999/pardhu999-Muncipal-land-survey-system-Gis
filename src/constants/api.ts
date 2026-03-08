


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

