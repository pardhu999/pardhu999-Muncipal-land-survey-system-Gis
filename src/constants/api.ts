


// Central location for API base URL + endpoints
const DEFAULT_API_BASE_URL = 'https://48.194.28.58';
const envBaseUrl =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL.trim()
    : '';

export const API_BASE_URL: string = envBaseUrl || DEFAULT_API_BASE_URL;

