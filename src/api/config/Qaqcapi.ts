import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import type { Feature, FeatureStatus, ParcelProperties } from '../../components/types';

export type QaqcParcelStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'COMPLETED' | 'REJECTED';

/**
 * GET /api/parcels/by-status?status={STATUS}
 * Returns a list of parcels for QA/QC by workflow status.
 */
export const getQaqcParcelsByStatus = async (
  status: QaqcParcelStatus
): Promise<Feature[]> => {
  const url = `${API_BASE_URL}/api/parcels/by-status?status=${encodeURIComponent(status)}`;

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
    const message = getFriendlyApiError(err, 'Unable to load QA/QC parcels. Please try again.');
    throw new Error(message);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const message = text || 'Unable to load QA/QC parcels. Please try again.';
    throw new Error(message);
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

    return {
      id: String(idCandidate),
      type: 'parcel',
      geometry: undefined,
      latLngGeometry: undefined,
      properties: item,
      parentId: undefined,
      area: typeof areaCandidate === 'number' ? areaCandidate : undefined,
      status: featureStatusMap[status],
    };
  });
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
    const text = await response.text().catch(() => '');
    throw new Error(text || 'Failed to update parcel status.');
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
    const text = await response.text().catch(() => '');
    throw new Error(text || 'Failed to update building status.');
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
    const text = await response.text().catch(() => '');
    throw new Error(text || 'Failed to update portion status.');
  }
};

