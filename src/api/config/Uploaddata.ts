import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

/**
 * POST /api/parcels/upload-geojson
 * Upload a parcel GeoJSON file as multipart/form-data.
 */
export const uploadParcelGeoJSON = async (file: File): Promise<unknown> => {
  const url = `${API_BASE_URL}/api/parcels/upload-geojson`;

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      // Let the browser set Content-Type with multipart boundary
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Failed to upload parcel GeoJSON: ${response.status} ${response.statusText}`);
  }

  // API usually returns JSON { success, message, ... }; fall back to empty object
  return response.json().catch(() => ({}));
};

/**
 * POST /api/buildings/upload-geojson
 * Upload a building GeoJSON file as multipart/form-data.
 */
export const uploadBuildingGeoJSON = async (file: File): Promise<unknown> => {
  const url = `${API_BASE_URL}/api/buildings/upload-geojson`;

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Failed to upload building GeoJSON: ${response.status} ${response.statusText}`);
  }

  return response.json().catch(() => ({}));
};

/**
 * POST /api/portions/upload-geojson
 * Upload a portion GeoJSON file as multipart/form-data.
 */
export const uploadPortionGeoJSON = async (file: File): Promise<unknown> => {
  const url = `${API_BASE_URL}/api/portions/upload-geojson`;

  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Failed to upload portion GeoJSON: ${response.status} ${response.statusText}`);
  }

  return response.json().catch(() => ({}));
};

