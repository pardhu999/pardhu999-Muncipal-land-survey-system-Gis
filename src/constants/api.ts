


// Central location for API base URL + endpoints
const DEFAULT_API_BASE_URL = 'http://192.168.100.145:8081';

export const API_BASE_URL: string = DEFAULT_API_BASE_URL;

export const getAuthHeaders = (): Record<string, string> => {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('auth_token');
  if (!token) return {};
  // Backend expects a base64 token from login; send as Basic auth
  return {
    Authorization: `Basic ${token}`,
  };
};

