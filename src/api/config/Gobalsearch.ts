import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

export type GlobalSearchItem<TData = Record<string, unknown>> = {
  id: string;
  type: string;
  data?: TData;
  [key: string]: unknown;
};

export type GlobalSearchApiResponse = {
  parcels?: GlobalSearchItem[];
  buildings?: GlobalSearchItem[];
  portions?: GlobalSearchItem[];
  assignAreas?: GlobalSearchItem[];
  totalResults?: number;
  [key: string]: unknown;
};

// Backward compatibility: some servers may return array or { data: [] }
export type GlobalSearchResponse = GlobalSearchApiResponse | GlobalSearchItem[] | { data?: GlobalSearchItem[]; [key: string]: unknown };

/**
 * GET /api/search?query=...
 * Used by the top-left global search box to locate parcels/buildings on the map.
 */
export const globalSearch = async (query: string): Promise<GlobalSearchApiResponse> => {
  const url = `${API_BASE_URL}/api/search?query=${encodeURIComponent(query)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Global search failed: ${response.status} ${response.statusText}`);
  }

  const json: GlobalSearchResponse = await response.json().catch(() => ({}));
  if (Array.isArray(json)) {
    // best-effort map
    return { parcels: json };
  }
  if (json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)) {
    return { parcels: (json as { data: GlobalSearchItem[] }).data };
  }
  return (json as GlobalSearchApiResponse) ?? {};
};

