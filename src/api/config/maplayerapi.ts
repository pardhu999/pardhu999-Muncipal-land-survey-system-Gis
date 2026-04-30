import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

export type WardLayerType = 'ward_boundary' | 'parcel' | 'sector' | 'building' | 'road';

const WARDS_PATH = '/api/ward-data/wards';
const MAP_LAYER_BASE_URL = API_BASE_URL;
const WARDS_ENDPOINT = `${MAP_LAYER_BASE_URL}${WARDS_PATH}`;

const toWardCode = (wardNumber: number): string => `W${String(wardNumber).padStart(2, '0')}`;

const parseWardNumber = (raw: unknown): number | null => {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const match = raw.match(/\d+/);
    if (!match) return null;
    const n = parseInt(match[0], 10);
    return Number.isNaN(n) ? null : n;
  }
  return null;
};

export const fetchMapLayerRaw = async (
  wardNumbers?: number[],
  type?: WardLayerType
): Promise<any> => {
  const params = new URLSearchParams();
  if (wardNumbers && wardNumbers.length > 0) {
    wardNumbers.forEach((n) => params.append('wardNumbers', toWardCode(n)));
  }
  if (type) {
    params.append('type', type);
  }
  const apiUrl = params.toString() ? `${WARDS_ENDPOINT}?${params.toString()}` : WARDS_ENDPOINT;

  const response = await fetch(apiUrl, {
    method: 'GET',
    headers: {
      accept: '*/*',
      'Accept-Language': 'en',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
  }

  const data = await response.json();

  if (type === 'sector' && data && Array.isArray(data.data)) {
    return {
      ...data,
      data: data.data.map((item: any) => ({
        ...item,
        wardNumber: item?.wardId ?? item?.wardNumber,
        fileType: 'sector',
        geoJsonData: item?.fullGeoJson ?? item?.geometry,
      })),
    };
  }

  return data;
};

export const fetchWardNumbers = async (): Promise<number[]> => {
  const response = await fetch(WARDS_ENDPOINT, {
    method: 'GET',
    headers: {
      accept: '*/*',
      'Accept-Language': 'en',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status} - ${response.statusText}`);
  }

  const data = await response.json();
  const set = new Set<number>();

  const collectWardNumbers = (value: unknown): void => {
    if (!value) return;
    if (Array.isArray(value)) {
      value.forEach(collectWardNumbers);
      return;
    }
    if (typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if ('wardNumber' in obj) {
        const parsed = parseWardNumber(obj.wardNumber);
        if (parsed !== null) set.add(parsed);
      }
      Object.values(obj).forEach(collectWardNumbers);
    }
  };
  collectWardNumbers(data);

  return Array.from(set).sort((a, b) => a - b);
};

