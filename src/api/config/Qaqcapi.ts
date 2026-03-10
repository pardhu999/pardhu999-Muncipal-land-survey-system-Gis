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
      (props && (props.parcel_row_id || props.parcel_id)) ||
      (item && (item.parcel_row_id || item.parcel_id || item.PCL_ID)) ||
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

