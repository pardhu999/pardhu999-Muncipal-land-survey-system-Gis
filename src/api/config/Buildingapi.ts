import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

export interface BuildingGeometry {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface BuildingCreatePayload {
  pclId: string;
  bldType?: string;
  photoId?: string;
  bldName?: string;
  tassmNo?: string;
  tflor?: number;
  totpAr?: number;
  liftF?: string;
  parkFac?: string;
  parkingAr?: string;
  ffFac?: string;
  rwhs?: string;
  solar?: string;
  powBu?: string;
  bldHgt?: string;
  bldAge?: string;
  latitude?: string;
  longitude?: string;
  distCode?: string;
  ulbCode?: string;
  timeSt?: string;
  gisId?: string;
  tpArGf?: number;
  tsRAr?: number;
  tsNrAr?: number;
  sewCon?: string;
  sewNo?: string;
  /** Building footprint as GeoJSON Polygon (same style as parcel) */
  geometry?: BuildingGeometry;
  tnrAr?: number;
  trar?: number;
}

export interface BuildingResponse extends BuildingCreatePayload {
  bldId: string;
}

export interface BuildingDetailsResponse extends BuildingResponse {
  /** Optional top-level coordinates from GET /api/buildings/{id} */
  coordinates?: number[][] | null;
}

export const createBuilding = async (
  payload: BuildingCreatePayload
): Promise<BuildingResponse> => {
  const url = `${API_BASE_URL}/api/buildings`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to create building: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

export const getBuildingsWithStatusNew = async (): Promise<BuildingResponse[]> => {
  const url = `${API_BASE_URL}/api/buildings/status/new`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: 'Bearer YWRtaW5Ac3lzdGVtLmNvbTphZG1pbjEyMw==',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch buildings: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

export const getBuildingById = async (bldId: string): Promise<BuildingDetailsResponse> => {
  const url = `${API_BASE_URL}/api/buildings/${encodeURIComponent(bldId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      Authorization: 'Bearer YWRtaW5Ac3lzdGVtLmNvbTphZG1pbjEyMw==',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch building: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

/** PUT /api/buildings/{bldId} - update building by ID */
export const updateBuilding = async (
  bldId: string,
  payload: Partial<BuildingCreatePayload>
): Promise<BuildingResponse> => {
  const url = `${API_BASE_URL}/api/buildings/${encodeURIComponent(bldId)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Failed to update building: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

