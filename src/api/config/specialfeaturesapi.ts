import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import type { UiLanguageCode } from './multilangapi';

export interface SpatialCoordinate {
  latitude: string;
  longitude: string;
}

export interface SpatialLineItem {
  id: number;
  fieldName: string;
  description: string | null;
  remarks: string | null;
  coordinates: string | null;
  photoUrl: string | null;
  videoUrl: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpatialPointItem {
  id: number;
  fieldName: string;
  description: string | null;
  latitude: string;
  longitude: string;
  remarks: string | null;
  photoUrl: string | null;
  videoUrl: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpatialPolygonGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: number[][][] | number[][][][];
}

export interface SpatialPolygonItem {
  id: number;
  fieldName: string;
  description: string | null;
  remarks: string | null;
  latitude: string | null;
  longitude: string | null;
  coordinates: string | null;
  geometry: string | null;
  photoUrl: string | null;
  videoUrl: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

const getLanguageHeader = (language?: UiLanguageCode): Record<string, UiLanguageCode> =>
  language ? { 'Accept-Language': language } : {};

/**
 * Parses coordinates string from backend:
 * "[{\"latitude\":\"12.9716\",\"longitude\":\"77.5946\"}]"
 */
export const parseSpatialCoordinates = (
  rawCoordinates: string | null
): SpatialCoordinate[] => {
  if (!rawCoordinates) return [];
  try {
    const parsed = JSON.parse(rawCoordinates) as SpatialCoordinate[] | null;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item != null &&
        typeof item.latitude === 'string' &&
        typeof item.longitude === 'string'
    );
  } catch {
    return [];
  }
};

/**
 * Parses polygon coordinates string:
 * "[[77.5946,12.9716],[77.5950,12.9720],...]"
 */
export const parseSpatialPolygonCoordinates = (
  rawCoordinates: string | null
): [number, number][] => {
  if (!rawCoordinates) return [];
  try {
    const parsed = JSON.parse(rawCoordinates) as unknown;
    if (!Array.isArray(parsed)) return [];
    // Supports both:
    // 1) [[lng, lat], [lng, lat], ...]
    // 2) [[[lng, lat], [lng, lat], ...]] (first ring from GeoJSON-style arrays)
    const points = Array.isArray(parsed[0]) && Array.isArray((parsed[0] as unknown[])[0])
      ? (parsed[0] as unknown[])
      : parsed;
    return points.filter(
      (point): point is [number, number] =>
        Array.isArray(point) &&
        point.length >= 2 &&
        typeof point[0] === 'number' &&
        typeof point[1] === 'number'
    );
  } catch {
    return [];
  }
};

/**
 * Parses polygon geometry string:
 * "{\"type\":\"Polygon\",\"coordinates\":[[[77.5946,12.9716],...]]}"
 */
export const parseSpatialPolygonGeometry = (
  rawGeometry: string | null
): SpatialPolygonGeometry | null => {
  if (!rawGeometry) return null;
  try {
    const parsed = JSON.parse(rawGeometry) as SpatialPolygonGeometry | null;
    if (
      !parsed ||
      (parsed.type !== 'Polygon' && parsed.type !== 'MultiPolygon') ||
      !Array.isArray(parsed.coordinates)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

/**
 * GET /api/spatial/lines
 */
export const getSpatialLines = async (language?: UiLanguageCode): Promise<SpatialLineItem[]> => {
  const url = `${API_BASE_URL}/api/spatial/lines`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...getLanguageHeader(language),
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch spatial lines: ${response.status} ${response.statusText}`),
        'Unable to fetch special features. Please try again.'
      )
    );
  }

  const data = (await response.json().catch(() => [])) as SpatialLineItem[] | null;
  return Array.isArray(data) ? data : [];
};

/**
 * GET /api/spatial/lines/:id (fallback: /spatial/lines/:id)
 */
export const getSpatialLineById = async (
  id: number,
  language?: UiLanguageCode
): Promise<SpatialLineItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/lines/${id}`,
    `${API_BASE_URL}/spatial/lines/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          accept: '*/*',
          ...getLanguageHeader(language),
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to fetch spatial line by id: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => null)) as SpatialLineItem | null;
    if (!data || typeof data.id !== 'number') {
      throw new Error('Invalid line details response from server.');
    }
    return data;
  }

  throw new Error(
    getFriendlyApiError(lastError, 'Unable to fetch line details. Please try again.')
  );
};

/**
 * GET /api/spatial/points
 */
export const getSpatialPoints = async (language?: UiLanguageCode): Promise<SpatialPointItem[]> => {
  const url = `${API_BASE_URL}/api/spatial/points`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...getLanguageHeader(language),
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch spatial points: ${response.status} ${response.statusText}`),
        'Unable to fetch special point features. Please try again.'
      )
    );
  }

  const data = (await response.json().catch(() => [])) as SpatialPointItem[] | null;
  return Array.isArray(data) ? data : [];
};

/**
 * GET /api/spatial/points/:id (fallback: /spatial/points/:id)
 */
export const getSpatialPointById = async (
  id: number,
  language?: UiLanguageCode
): Promise<SpatialPointItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/points/${id}`,
    `${API_BASE_URL}/spatial/points/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          accept: '*/*',
          ...getLanguageHeader(language),
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to fetch spatial point by id: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => null)) as SpatialPointItem | null;
    if (!data || typeof data.id !== 'number') {
      throw new Error('Invalid point details response from server.');
    }
    return data;
  }

  throw new Error(
    getFriendlyApiError(lastError, 'Unable to fetch point details. Please try again.')
  );
};

/**
 * GET /api/spatial/polygons
 */
export const getSpatialPolygons = async (language?: UiLanguageCode): Promise<SpatialPolygonItem[]> => {
  const url = `${API_BASE_URL}/api/spatial/polygons`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        ...(language ? { 'Accept-Language': language } : {}),
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch spatial polygons: ${response.status} ${response.statusText}`),
        'Unable to fetch special polygon features. Please try again.'
      )
    );
  }

  const data = (await response.json().catch(() => [])) as SpatialPolygonItem[] | null;
  return Array.isArray(data) ? data : [];
};

/**
 * GET /api/spatial/polygons/:id (fallback: /spatial/polygons/:id)
 */
export const getSpatialPolygonById = async (
  id: number,
  language?: UiLanguageCode
): Promise<SpatialPolygonItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/polygons/${id}`,
    `${API_BASE_URL}/spatial/polygons/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          accept: '*/*',
          ...(language ? { 'Accept-Language': language } : {}),
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to fetch spatial polygon by id: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => null)) as SpatialPolygonItem | null;
    if (!data || typeof data.id !== 'number') {
      throw new Error('Invalid polygon details response from server.');
    }
    return data;
  }

  throw new Error(
    getFriendlyApiError(lastError, 'Unable to fetch polygon details. Please try again.')
  );
};

/**
 * PUT /api/spatial/points/:id
 */
export const updateSpatialPoint = async (
  id: number,
  payload: { latitude: string; longitude: string; remarks: string }
): Promise<SpatialPointItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/spatial/points/${id}`,
    `${API_BASE_URL}/api/spatial/points/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          accept: '*/*',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to update spatial point: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => null)) as SpatialPointItem | null;
    if (!data || typeof data.id !== 'number') {
      throw new Error('Invalid response from server.');
    }
    return data;
  }

  throw new Error(
    getFriendlyApiError(lastError, 'Failed to update point.')
  );
};

/**
 * DELETE /api/spatial/points/:id
 */
export const deleteSpatialPoint = async (id: number): Promise<void> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/points/${id}`,
    `${API_BASE_URL}/spatial/points/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'DELETE',
        headers: {
          accept: '*/*',
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to delete spatial point: ${response.status} ${response.statusText}`);
      continue;
    }

    return;
  }

  throw new Error(getFriendlyApiError(lastError, 'Failed to delete point.'));
};

/**
 * PUT /api/spatial/lines/:id
 */
export const updateSpatialLine = async (
  id: number,
  payload: { fieldname: string; description: string; remarks: string }
): Promise<SpatialLineItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/spatial/lines/${id}`,
    `${API_BASE_URL}/api/spatial/lines/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          accept: '*/*',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to update spatial line: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => null)) as SpatialLineItem | null;
    if (!data || typeof data.id !== 'number') throw new Error('Invalid response from server.');
    return data;
  }

  throw new Error(getFriendlyApiError(lastError, 'Failed to update line.'));
};

/**
 * DELETE /api/spatial/lines/:id
 */
export const deleteSpatialLine = async (id: number): Promise<void> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/lines/${id}`,
    `${API_BASE_URL}/spatial/lines/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'DELETE',
        headers: {
          accept: '*/*',
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to delete spatial line: ${response.status} ${response.statusText}`);
      continue;
    }

    return;
  }

  throw new Error(getFriendlyApiError(lastError, 'Failed to delete line.'));
};

/**
 * PUT /api/spatial/polygons/:id
 */
export const updateSpatialPolygon = async (
  id: number,
  payload: { fieldName: string; description: string; remarks: string; latitude: string; longitude: string }
): Promise<SpatialPolygonItem> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/polygons/${id}`,
    `${API_BASE_URL}/spatial/polygons/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          accept: '*/*',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      lastError = err;
      continue;
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to update spatial polygon: ${response.status} ${response.statusText}`);
      continue;
    }
    const data = (await response.json().catch(() => null)) as SpatialPolygonItem | null;
    if (!data || typeof data.id !== 'number') throw new Error('Invalid response from server.');
    return data;
  }

  throw new Error(getFriendlyApiError(lastError, 'Failed to update polygon.'));
};

/**
 * DELETE /api/spatial/polygons/:id
 */
export const deleteSpatialPolygon = async (id: number): Promise<void> => {
  const candidateUrls = [
    `${API_BASE_URL}/api/spatial/polygons/${id}`,
    `${API_BASE_URL}/spatial/polygons/${id}`,
  ];

  let lastError: unknown = null;

  for (const url of candidateUrls) {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'DELETE',
        headers: {
          accept: '*/*',
          ...getAuthHeaders(),
        },
      });
    } catch (err) {
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to delete spatial polygon: ${response.status} ${response.statusText}`);
      continue;
    }

    return;
  }

  throw new Error(getFriendlyApiError(lastError, 'Failed to delete polygon.'));
};
