import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export interface ParcelStats {
  total: number;
  buildUp: number | null;
  vacant: number | null;
  newRecords: number;
  uploaded: number;
}

// Backend key is `buldings` (typo), keep type name correct on our side.
export interface BuildingStats {
  total: number;
  residential: number | null;
  commercial: number | null;
  mixed: number | null;
  newRecords: number;
  uploaded: number;
}

export interface PortionStats {
  total: number;
  residential: number | null;
  nonResidential: number | null;
  mixed: number | null;
  occupied: number | null;
  vacant: number | null;
  newRecords: number | null;
  uploaded: number | null;
}

export interface UserStats {
  total: number;
  active: number;
  inactive: number;
  byRole: Record<string, number>;
}

export interface DateWiseDatum {
  date: string; // YYYY-MM-DD
  parcelsCreated: number;
  portionsCreated: number;
  parcelsUpdated: number;
  portionsUpdated: number;
  parcelsUploaded: number;
  portionsUploaded: number;
  // Backend uses `buldings*` (typo)
  buldingsCreated: number;
  buldingsUpdated: number;
  buldingsUploaded: number;
}

export interface WardWiseCount {
  ward: string;
  parcels: number;
  buldings: number;
  portions: number;
  total: number;
}

export interface DashboardResponse {
  parcels: ParcelStats;
  buldings: BuildingStats;
  portions: PortionStats;
  userStats: UserStats;
  dateWiseData?: DateWiseDatum[];
  wardWiseCounts?: WardWiseCount[];
}

export type DashboardQuery = {
  ward?: string;
  fromDate?: string; // YYYY-MM-DD
  toDate?: string;   // YYYY-MM-DD
};

/**
 * GET /api/dashboard
 * Supports optional filters: ward, fromDate, toDate.
 *
 * Note: base URL can be overridden via `VITE_DASHBOARD_API_BASE_URL`.
 */
export async function getDashboard(query: DashboardQuery = {}): Promise<DashboardResponse> {
  const DASHBOARD_BASE_URL =
    (import.meta as any)?.env?.VITE_DASHBOARD_API_BASE_URL || API_BASE_URL;

  const params = new URLSearchParams();
  if (query.ward) params.set('ward', query.ward);

  // Date defaults:
  // - If caller did NOT provide any date, use the last 7 days (today and previous 6 days).
  // - If caller provided fromDate/toDate explicitly, pass them through unchanged.
  if (!query.fromDate && !query.toDate) {
    const today = new Date();
    const toYear = today.getFullYear();
    const toMonth = String(today.getMonth() + 1).padStart(2, '0');
    const toDay = String(today.getDate()).padStart(2, '0');
    const toStr = `${toYear}-${toMonth}-${toDay}`;

    const from = new Date(today);
    from.setDate(today.getDate() - 6);
    const fromYear = from.getFullYear();
    const fromMonth = String(from.getMonth() + 1).padStart(2, '0');
    const fromDay = String(from.getDate()).padStart(2, '0');
    const fromStr = `${fromYear}-${fromMonth}-${fromDay}`;

    params.set('fromDate', fromStr);
    params.set('toDate', toStr);
  } else {
    if (query.fromDate) params.set('fromDate', query.fromDate);
    if (query.toDate) params.set('toDate', query.toDate);
  }

  const url = `${DASHBOARD_BASE_URL}/api/dashboard${params.toString() ? `?${params.toString()}` : ''}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    const message = getFriendlyApiError(err, 'Unable to load dashboard. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    // Always surface a simple, friendly error message to the UI
    // instead of raw backend JSON or technical details.
    const fallbackMessage = 'Unable to load dashboard. Please try again.';

    try {
      const text = await response.text();
      if (text) {
        try {
          const json = JSON.parse(text);
          const apiMessage =
            (typeof json?.message === 'string' && json.message.trim()) ||
            (typeof json?.error === 'string' && json.error.trim()) ||
            '';

          // Even if backend sends a detailed message, keep it user-friendly.
          if (apiMessage) {
            throw new Error(fallbackMessage);
          }
        } catch {
          // Non‑JSON response; ignore body and use fallback.
        }
      }
    } catch {
      // If reading/parsing body fails, just use fallback.
    }

    throw new Error(fallbackMessage);
  }

  const data = await response.json().catch(() => ({}));
  return data as DashboardResponse;
}
