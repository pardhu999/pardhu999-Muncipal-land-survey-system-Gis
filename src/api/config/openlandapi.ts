
import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export interface OpenLandGeometry {
  type: 'Polygon' | 'MultiPolygon' | string;
  // Polygon: [ring][point][lng,lat]
  // MultiPolygon: [polygon][ring][point][lng,lat]
  coordinates: any;
}

export interface OpenLandData {
  openLandId: string;
  type: string;
  plotNumber: string;
  description: string;
  latLong: string;
  remarks: string;
  photo: string;
  video: string;
  geometry: OpenLandGeometry;
}

export interface OpenLandRecord {
  featureType: 'OPEN_LAND';
  data: OpenLandData;
  createdAt: string;
  updatedAt: string;
}

export interface OpenLandPageResponse {
  content: OpenLandRecord[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface GetOpenLandsParams {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc' | string;
  /** Optional filter: GET /api/open-lands?...&openLandId=OL00000001 */
  openLandId?: string;
}

/** GET /api/open-lands?page=0&size=200&sortBy=id&sortDir=asc[&openLandId=...] */
export const getOpenLands = async (
  params: GetOpenLandsParams = {}
): Promise<OpenLandRecord[]> => {
  const {
    page = 0,
    size = 200,
    sortBy = 'id',
    sortDir = 'asc',
    openLandId,
  } = params;

  const qs = new URLSearchParams({
    page: String(page),
    size: String(size),
    sortBy,
    sortDir: String(sortDir),
  });
  if (openLandId) qs.set('openLandId', openLandId);

  const url = `${API_BASE_URL}/api/open-lands?${qs.toString()}`;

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
    throw new Error(getFriendlyApiError(err, 'Unable to load open lands. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to load open lands. Please try again.');
  }

  const json = await response.json();

  // Handle paginated response { content: [...] } or plain array
  if (json && Array.isArray(json.content)) {
    return json.content as OpenLandRecord[];
  }
  if (Array.isArray(json)) {
    return json as OpenLandRecord[];
  }
  return [];
};

/** GET /api/open-lands?...&openLandId=OL00000001 (returns first match) */
export const getOpenLandById = async (openLandId: string): Promise<OpenLandRecord> => {
  const list = await getOpenLands({ page: 0, size: 20, sortBy: 'id', sortDir: 'asc', openLandId });
  const first = list[0];
  if (!first) {
    throw new Error('Open land not found.');
  }
  return first;
};

export interface OpenLandUpdateRequestBody {
  featureType: string;
  data: Partial<Pick<OpenLandData, 'type' | 'plotNumber' | 'description' | 'remarks'>>;
}

/** PUT /api/open-lands/{openLandId} (expects { featureType, data: {...} }) */
export const updateOpenLand = async (
  openLandId: string,
  body: OpenLandUpdateRequestBody
): Promise<OpenLandRecord> => {
  const url = `${API_BASE_URL}/api/open-lands/${encodeURIComponent(openLandId)}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        accept: '*/*',
        ...getAuthHeaders(),
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error(getFriendlyApiError(err, 'Unable to update open land. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to update open land. Please try again.');
  }

  return (await response.json().catch(() => null)) as OpenLandRecord;
};

/**
 * POST /api/open-lands/{openLandId}/upload-media
 * Uploads photo and/or video for an open land record.
 */
export const uploadOpenLandMedia = async (
  openLandId: string,
  params: { photo?: File | null; video?: File | null }
): Promise<Response> => {
  const url = `${API_BASE_URL}/api/open-lands/${encodeURIComponent(openLandId)}/upload-media`;

  const formData = new FormData();
  if (params.photo) formData.append('photo', params.photo);
  if (params.video) formData.append('video', params.video);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        accept: '*/*',
        // Important: do NOT set Content-Type here; browser sets multipart boundary
        ...getAuthHeaders(),
      },
      body: formData,
    });
  } catch (err) {
    throw new Error(getFriendlyApiError(err, 'Unable to upload open land media. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to upload open land media. Please try again.');
  }

  return response;
};

/** DELETE /api/open-lands/{openLandId} */
export const deleteOpenLand = async (openLandId: string): Promise<void> => {
  const url = `${API_BASE_URL}/api/open-lands/${encodeURIComponent(openLandId)}`;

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
    throw new Error(getFriendlyApiError(err, 'Unable to delete open land. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to delete open land. Please try again.');
  }
};
