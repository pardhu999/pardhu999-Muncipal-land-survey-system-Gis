import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import type { Feature, FeatureStatus } from '../../components/types';
import type { QaqcParcelStatus } from './Qaqcapi';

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

/**
 * GET /api/buildings/by-status?status={STATUS}
 * Used in QA/QC view to fetch buildings by workflow status.
 */
export const getQaqcBuildingsByStatus = async (
  status: QaqcParcelStatus
): Promise<Feature[]> => {
  const url = `${API_BASE_URL}/api/buildings/by-status?status=${encodeURIComponent(status)}`;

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
    const message = getFriendlyApiError(err, 'Unable to load QA/QC buildings. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const message = text || 'Unable to load QA/QC buildings. Please try again.';
    throw new Error(message);
  }

  const data = await response.json().catch(() => []);
  if (!Array.isArray(data)) {
    return [];
  }

  const featureStatusMap: Record<QaqcParcelStatus, FeatureStatus> = {
    PENDING: 'pending_qaqc',
    COMPLETED: 'approved',
    REJECTED: 'rejected',
    ACTIVE: 'approved',
    INACTIVE: 'draft',
  };

  return data.map((item: any, index: number): Feature => {
    const bldId =
      item.bldId ||
      item.building_id ||
      item.building_row_id ||
      item.BLD_ID ||
      `building-${index}`;

    const areaCandidate =
      typeof (item as any)?.totpAr === 'number'
        ? (item as any).totpAr
        : typeof (item as any)?.building_area === 'number'
          ? (item as any).building_area
          : undefined;

    return {
      id: String(bldId),
      type: 'building',
      geometry: undefined,
      latLngGeometry: undefined,
      properties: item,
      parentId: undefined,
      area: typeof areaCandidate === 'number' ? areaCandidate : undefined,
      status: featureStatusMap[status],
    };
  });
};

/** DELETE /api/buildings/{bldId} - delete building by ID */
export const deleteBuilding = async (bldId: string): Promise<void> => {
  const url = `${API_BASE_URL}/api/buildings/${encodeURIComponent(bldId)}`;

  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to delete building. Please try again.');
  }
};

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
    // Always throw a generic, user-friendly message
    throw new Error('Unable to create building. Please try again.');
  }

  return await response.json();
};

export const getBuildingsWithStatusNew = async (): Promise<BuildingResponse[]> => {
  const url = `${API_BASE_URL}/api/buildings/status/new`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load buildings. Please try again.');
  }

  return await response.json();
};

export const getBuildingById = async (bldId: string): Promise<BuildingDetailsResponse> => {
  const url = `${API_BASE_URL}/api/buildings/${encodeURIComponent(bldId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load building details. Please try again.');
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
    throw new Error('Unable to update building details. Please try again.');
  }

  return await response.json();
};

/**
 * POST /api/buildings/{bldId}/upload-attachments
 * Uploads attachments (building photo, permit photo, permit certificate) for an existing building.
 */
export const uploadBuildingAttachments = async (
  bldId: string,
  buildingPhoto: File,
  permitPhoto?: File | null,
  permitCertificate?: File | null
): Promise<Response> => {
  const url = `${API_BASE_URL}/api/buildings/${encodeURIComponent(bldId)}/upload-attachments`;

  const formData = new FormData();
  formData.append('buildingPhoto', buildingPhoto);
  formData.append('permitPhoto', permitPhoto ?? '');
  formData.append('permitCertificate', permitCertificate ?? '');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      // Let the browser set the multipart boundary
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Unable to upload building attachments. Please try again.');
  }

  return response;
};

/** Portion item returned by GET /api/portions/building/{buildingId} */
export interface PortionByBuildingItem {
  portionId?: string;
  portion_id?: string;
  id?: string;
  [key: string]: unknown;
}

/**
 * GET /api/portions/building/{buildingId}
 * Used in Property Details modal to show Portion List for a building.
 */
export const getPortionsByBuildingId = async (buildingId: string): Promise<PortionByBuildingItem[]> => {
  const url = `${API_BASE_URL}/api/portions/building/${encodeURIComponent(buildingId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load portions for this building. Please try again.');
  }

  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? (data as PortionByBuildingItem[]) : [];
};

