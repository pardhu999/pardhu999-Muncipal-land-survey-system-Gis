import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export type WardLayerType = 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road';

export interface WardListItem {
  wardNumber?: string | number;
  wardNo?: string | number;
  ward?: string | number;
  WARD_NO?: string | number;
  WARD_ID?: string | number;
  [key: string]: unknown;
}

export interface WardListWrappedResponse {
  data?: unknown[];
  [key: string]: unknown;
}

const parseWardNumber = (value: unknown): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string') {
    const match = value.match(/\d+/);
    if (!match) return null;
    const parsed = parseInt(match[0], 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

const extractWardNumber = (item: unknown): number | null => {
  if (!item || typeof item !== 'object') {
    return parseWardNumber(item);
  }

  const row = item as WardListItem;
  return (
    parseWardNumber(row.wardNumber) ??
    parseWardNumber(row.wardNo) ??
    parseWardNumber(row.ward) ??
    parseWardNumber(row.WARD_NO) ??
    parseWardNumber(row.WARD_ID) ??
    null
  );
};

/** GET /api/ward-data/wards */
export const fetchWardNumbers = async (): Promise<number[]> => {
  const url = `${API_BASE_URL}/api/ward-data/wards`;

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
    throw new Error(getFriendlyApiError(err, 'Unable to load wards. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to load wards. Please try again.');
  }

  const payload = await response.json().catch(() => []);
  const rows: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as WardListWrappedResponse)?.data)
      ? ((payload as WardListWrappedResponse).data as unknown[])
      : [];

  const wards = new Set<number>();
  rows.forEach((row) => {
    const wardNo = extractWardNumber(row);
    if (wardNo !== null) wards.add(wardNo);
  });

  return Array.from(wards).sort((a, b) => a - b);
};

/** GET /api/ward-data/{layer}?wardNumbers=W01,W02 */
export const fetchMapLayerRaw = async (
  wardNumbers?: number[],
  type?: WardLayerType
): Promise<unknown> => {
  const query = new URLSearchParams();

  if (Array.isArray(wardNumbers) && wardNumbers.length > 0) {
    const wardParam = wardNumbers
      .filter((wardNo) => Number.isFinite(wardNo))
      .map((wardNo) => `W${String(wardNo).padStart(2, '0')}`)
      .join(',');

    if (wardParam.length > 0) {
      query.set('wardNumbers', wardParam);
    }
  }

  // Dedicated endpoint per layer type.
  const endpointByType: Record<WardLayerType, string> = {
    ward_boundary: 'wards',
    parcel: 'parcels',
    sector: 'sectors',
    building: 'buildings',
    road: 'roads',
  };
  const endpoint = type ? endpointByType[type] : 'wards';
  const baseUrl = `${API_BASE_URL}/api/ward-data/${endpoint}`;
  const url = query.toString()
    ? `${baseUrl}?${query.toString()}`
    : baseUrl;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        'Accept-Language': 'en',
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    throw new Error(getFriendlyApiError(err, 'Unable to load ward boundary data. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to load ward boundary data. Please try again.');
  }

  return await response.json().catch(() => ({}));
};
