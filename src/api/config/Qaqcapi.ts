import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import type { Feature, FeatureStatus, ParcelProperties } from '../../components/types';
import type { PortionDetailsResponse } from './Portionapi';
import type { UiLanguageCode } from './multilangapi';

export type QaqcParcelStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'COMPLETED' | 'REJECTED';

/** Status values supported by GET /api/portions/by-status (align with QA/QC dropdown). */
// "ALL" means: fetch all portions, no status filter (no query param).
export type PortionQaqcStatus = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'COMPLETED' | 'REJECTED';

export interface QaqcSpatialPointItem {
  id: number;
  fieldName: string;
  description: string | null;
  latitude: string;
  longitude: string;
  remarks: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface QaqcSpatialPolygonItem {
  id: number;
  fieldName: string;
  description: string | null;
  remarks: string | null;
  latitude: string | null;
  longitude: string | null;
  coordinates: string | null;
  geometry: string | null;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * GET /api/parcels/by-status[?status={STATUS}]
 * Returns a list of parcels for QA/QC by workflow status.
 * When status === 'ALL', the status filter is omitted so backend returns all parcels.
 */
export const getQaqcParcelsByStatus = async (
  status: QaqcParcelStatus | 'ALL',
  language: UiLanguageCode = 'en'
): Promise<Feature[]> => {
  const hasFilter = status && status !== 'ALL';
  const url = hasFilter
    ? `${API_BASE_URL}/api/parcels/by-status?status=${encodeURIComponent(status)}`
    : `${API_BASE_URL}/api/parcels/by-status`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        'Accept-Language': language,
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    const message = getFriendlyApiError(err, 'Unable to load QA/QC parcels. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    // Keep QA/QC error user-friendly; hide backend JSON/details.
    throw new Error('Unable to load QA/QC parcels. Please try again.');
  }

  const data = await response.json().catch(() => []);
  if (!Array.isArray(data)) {
    return [];
  }

  // Map raw API objects into internal Feature objects used by the map + QA/QC UI.
  const featureStatusMap: Record<QaqcParcelStatus, FeatureStatus> = {
    PENDING: 'pending_qaqc',
    COMPLETED: 'approved',
    REJECTED: 'rejected',
    ACTIVE: 'approved',
    INACTIVE: 'draft',
  };

  return data.map((item: any, index: number): Feature => {
    const props = item as ParcelProperties;

    const idCandidate =
      (props && ((props as any).pclId || props.parcel_row_id || props.parcel_id)) ||
      (item && ((item as any).pclId || item.parcel_row_id || item.parcel_id || item.PCL_ID)) ||
      `parcel-${index}`;

    const areaCandidate =
      typeof (props as any)?.plot_area === 'number'
        ? (props as any).plot_area
        : typeof (item as any)?.PCL_AREA === 'number'
          ? (item as any).PCL_AREA
          : undefined;

    const effectiveStatus: QaqcParcelStatus =
      (status === 'ALL' ? 'PENDING' : status) as QaqcParcelStatus;

    return {
      id: String(idCandidate),
      type: 'parcel',
      geometry: undefined,
      latLngGeometry: undefined,
      properties: item,
      parentId: undefined,
      area: typeof areaCandidate === 'number' ? areaCandidate : undefined,
      status: featureStatusMap[effectiveStatus],
    };
  });
};

/**
 * GET /api/buildings/by-status[?status={STATUS}]
 * Used in QA/QC view to fetch buildings by workflow status.
 * When status === 'ALL', the status filter is omitted so backend returns all buildings.
 */
export const getQaqcBuildingsByStatus = async (
  status: QaqcParcelStatus | 'ALL',
  language: UiLanguageCode = 'en'
): Promise<Feature[]> => {
  const hasFilter = status && status !== 'ALL';
  const url = hasFilter
    ? `${API_BASE_URL}/api/buildings/by-status?status=${encodeURIComponent(status)}`
    : `${API_BASE_URL}/api/buildings/by-status`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        'Accept-Language': language,
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    const message = getFriendlyApiError(err, 'Unable to load QA/QC buildings. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    // QA/QC building list: always show a simple, friendly error.
    throw new Error('Unable to load QA/QC buildings. Please try again.');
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
      status: featureStatusMap[(status === 'ALL' ? 'PENDING' : status) as QaqcParcelStatus],
    };
  });
};

/**
 * GET /api/portions/by-status[?status={STATUS}]
 * Returns a list of portions for QA/QC by workflow status.
 * When status === 'ALL', the status filter is omitted so backend returns all records.
 */
export const getPortionsByStatus = async (
  status: PortionQaqcStatus,
  language: UiLanguageCode = 'en'
): Promise<PortionDetailsResponse[]> => {
  const hasFilter = status && status !== 'ALL';
  const url = hasFilter
    ? `${API_BASE_URL}/api/portions/by-status?status=${encodeURIComponent(status)}`
    : `${API_BASE_URL}/api/portions/by-status`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      'Accept-Language': language,
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load portions by status. Please try again.');
  }

  const data = await response.json().catch(() => []);
  if (!Array.isArray(data)) {
    return [];
  }
  return data as PortionDetailsResponse[];
};

/**
 * GET /api/spatial/points
 * Used in QA/QC Point tab (independent from Record Status filter).
 */
export const getQaqcSpatialPoints = async (): Promise<QaqcSpatialPointItem[]> => {
  const url = `${API_BASE_URL}/api/spatial/points`;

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
    const message = getFriendlyApiError(err, 'Unable to load point data. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error('Unable to load point data. Please try again.');
  }

  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? (data as QaqcSpatialPointItem[]) : [];
};

/**
 * GET /api/spatial/polygons
 * Used in QA/QC Polygon tab (independent from Record Status filter).
 */
export const getQaqcSpatialPolygons = async (
  language: UiLanguageCode = 'en'
): Promise<QaqcSpatialPolygonItem[]> => {
  const url = `${API_BASE_URL}/api/spatial/polygons`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: '*/*',
        'Accept-Language': language,
        ...getAuthHeaders(),
      },
    });
  } catch (err) {
    const message = getFriendlyApiError(err, 'Unable to load polygon data. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    throw new Error('Unable to load polygon data. Please try again.');
  }

  const data = await response.json().catch(() => []);
  return Array.isArray(data) ? (data as QaqcSpatialPolygonItem[]) : [];
};

/** Status values that can be set via QA/QC update (COMPLETED, REJECTED). */
export type QaqcUpdateStatus = 'COMPLETED' | 'REJECTED';

/**
 * PUT /api/qaqc/parcel/{parcelId}?status={COMPLETED|REJECTED}
 * Update parcel QA/QC status.
 */
export const updateQaqcParcelStatus = async (
  parcelId: string,
  status: QaqcUpdateStatus
): Promise<void> => {
  const url = `${API_BASE_URL}/api/qaqc/parcel/${encodeURIComponent(parcelId)}?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Failed to update parcel status. Please try again.');
  }
};

/**
 * PUT /api/qaqc/building/{buildingId}?status={COMPLETED|REJECTED}
 * Update building QA/QC status.
 */
export const updateQaqcBuildingStatus = async (
  buildingId: string,
  status: QaqcUpdateStatus
): Promise<void> => {
  const url = `${API_BASE_URL}/api/qaqc/building/${encodeURIComponent(buildingId)}?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Failed to update building status. Please try again.');
  }
};

/**
 * PUT /api/qaqc/portion/{portionId}?status={COMPLETED|REJECTED}
 * Update portion QA/QC status.
 */
export const updateQaqcPortionStatus = async (
  portionId: string,
  status: QaqcUpdateStatus
): Promise<void> => {
  const url = `${API_BASE_URL}/api/qaqc/portion/${encodeURIComponent(portionId)}?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Failed to update portion status. Please try again.');
  }
};

