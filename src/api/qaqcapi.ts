import { Feature, FeatureStatus, LatLngTuple } from '../components/types';
import { API_BASE_URL } from '../constants/api';

const PARCELS_ENDPOINT = `${API_BASE_URL}/api/parcels`;
const BUILDINGS_ENDPOINT = `${API_BASE_URL}/api/buildings`;
const QAQC_PARCEL_ENDPOINT = `${API_BASE_URL}/api/qaqc/parcel`;
const QAQC_PORTION_ENDPOINT = `${API_BASE_URL}/api/qaqc/portion`;
const QAQC_BUILDING_ENDPOINT = `${API_BASE_URL}/api/qaqc/building`;


type RawQAQCItem = Record<string, any>;

const STATUS_MAP: Record<string, FeatureStatus> = {
  approved: 'approved',
  approve: 'approved',
  rejected: 'rejected',
  reject: 'rejected',
  pending: 'pending_qaqc',
  pending_qaqc: 'pending_qaqc',
  draft: 'draft',
  submitted: 'pending_qaqc',
};

const toArray = (data: unknown): RawQAQCItem[] => {
  if (Array.isArray(data)) {
    return data as RawQAQCItem[];
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).data)) {
    return (data as any).data as RawQAQCItem[];
  }
  if (data && typeof data === 'object') {
    return [data as RawQAQCItem];
  }
  return [];
};

const parseStatus = (item: RawQAQCItem): FeatureStatus => {
  const candidates = [
    item.status,
    item.qaqc_status,
    item.qaqcStatus,
    item.qaStatus,
    item.qa_status,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const normalized = candidate.trim().toLowerCase();
      if (STATUS_MAP[normalized]) {
        return STATUS_MAP[normalized];
      }
    }
  }

  // Check boolean flags for approval/rejection status (check these before send_to_qaqc)
  if (item.isApproved === true || item.qaqcApproved === true || item.approved === true) {
    return 'approved';
  }

  if (item.isRejected === true || item.qaqcRejected === true || item.rejected === true) {
    return 'rejected';
  }

  // If item is in QA/QC queue (from /api/parcels endpoint), it's likely pending
  // Check send_to_qaqc flag or assume pending if no explicit status
  if (item.send_to_qaqc === true || item.sendToQaqc === true) {
    return 'pending_qaqc';
  }

  // Default to pending_qaqc for items in QA/QC queue (since they're being reviewed)
  // This ensures items from the parcels API show up in pending list
  // BUT: if status field exists but wasn't recognized, don't default to pending
  // This prevents approved items from showing as pending
  if (item.status || item.qaqc_status || item.qaqcStatus) {
    // Status field exists but wasn't recognized - this shouldn't happen, but if it does,
    // we should log it and default to pending to be safe
    console.warn('Unrecognized status value:', item.status || item.qaqc_status || item.qaqcStatus);
  }
  
  return 'pending_qaqc';
};

const isCoordinatePair = (value: unknown): value is [number, number] =>
  Array.isArray(value) &&
  value.length >= 2 &&
  typeof value[0] === 'number' &&
  typeof value[1] === 'number' &&
  Number.isFinite(value[0]) &&
  Number.isFinite(value[1]);

const safeParseJson = (value: string) => {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
};

const parseLatLngGeometry = (raw: unknown): LatLngTuple[] | null => {
  if (!raw) return null;

  if (typeof raw === 'string') {
    const parsed = safeParseJson(raw);
    if (parsed) {
      return parseLatLngGeometry(parsed);
    }
    return null;
  }

  if (Array.isArray(raw)) {
    if (raw.length === 0) {
      return null;
    }

    const first = raw[0];

    if (
      first &&
      typeof first === 'object' &&
      'latitude' in first &&
      'longitude' in first
    ) {
      return raw
        .map((point: any) => {
          const lat = Number(point.latitude);
          const lng = Number(point.longitude);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            return [lat, lng] as LatLngTuple;
          }
          return null;
        })
        .filter((point): point is LatLngTuple => point !== null);
    }

    if (isCoordinatePair(first)) {
      // Assume [lng, lat] ordering if longitude looks like bigger magnitude
      return raw
        .map((pair: any) => {
          if (!isCoordinatePair(pair)) return null;
          const [a, b] = pair;
          // Heuristic: treat first as lng if it falls within -180..180
          const isLngLat = a >= -180 && a <= 180 && b >= -90 && b <= 90;
          const lat = isLngLat ? b : a;
          const lng = isLngLat ? a : b;
          return [lat, lng] as LatLngTuple;
        })
        .filter((point): point is LatLngTuple => point !== null);
    }

    if (Array.isArray(first) && first.length > 0) {
      const inner = parseLatLngGeometry(first);
      if (inner && inner.length > 0) {
        return inner;
      }
    }
  }

  if (
    typeof raw === 'object' &&
    raw !== null &&
    'type' in raw &&
    'coordinates' in raw
  ) {
    return parseLatLngGeometry((raw as any).coordinates);
  }

  return null;
};

const toCanvasPoints = (latLng: LatLngTuple[]): { x: number; y: number }[] =>
  latLng.map(([lat, lng]) => ({ x: lng, y: lat }));

const calculateArea = (points: { x: number; y: number }[]): number => {
  if (points.length < 3) {
    return 0;
  }
  let area = 0;
  for (let i = 0; i < points.length; i += 1) {
    const j = (i + 1) % points.length;
    area += points[i].x * points[j].y;
    area -= points[j].x * points[i].y;
  }
  return Math.abs(area / 2);
};

const normalizeId = (item: RawQAQCItem, index: number): string => {
  // Determine type first to prioritize the right ID
  const featureType = determineFeatureType(item);
  
  const candidates = featureType === 'building'
    ? [
        item.id,
        item.building_id,
        item.buildingId,
        item.building_row_id,
        item.buildingRowId,
        item.parcel_id,
        item.parcelId,
      ]
    : featureType === 'portion'
    ? [
        item.id,
        item.assessment_form_row_id,
        item.assessmentFormRowId,
        item.ptin,
      ]
    : [
        item.id,
        item.parcel_id,
        item.parcelId,
        item.parcel_row_id,
        item.parcelRowId,
      ];

  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      return String(candidate);
    }
  }

  return `qaqc-item-${index}`;
};

const determineFeatureType = (item: RawQAQCItem): Feature['type'] => {
  // Check for building identifiers (primary: building_id, secondary: building_row_id)
  if (
    item.building_id || 
    item.buildingId || 
    item.building_row_id ||
    item.buildingRowId
  ) {
    return 'building';
  }
  // Check for portion identifiers
  if (item.assessment_form_row_id || item.ptin || item.assessmentFormRowId) {
    return 'portion';
  }
  // Default to parcel
  return 'parcel';
};

const normalizeProperties = (item: RawQAQCItem): Record<string, any> => {
  const now = new Date().toISOString();
  return {
    ...item,
    // Map camelCase to snake_case for consistency
    parcel_id: item.parcel_id || item.parcelId,
    parcel_type: item.parcel_type || item.parcelType,
    plot_area: item.plot_area || item.plotArea,
    building_id: item.building_id || item.buildingId,
    building_name: item.building_name || item.buildingName,
    building_type: item.building_type || item.buildingType,
    building_area: item.building_area || item.buildingArea,
    building_row_id: item.building_row_id || item.buildingRowId,
    no_of_floors_excluding_ground_cellar: item.no_of_floors_excluding_ground_cellar || item.noOfFloorsExcludingGroundCellar || item.number_of_floors || item.numberOfFloors,
    number_of_properties: item.number_of_properties || item.numberOfProperties,
    assessment_form_row_id: item.assessment_form_row_id || item.assessmentFormRowId,
    created_at: item.created_at || item.createdAt || now,
    created_by: item.created_by || item.createdBy || 'System',
    updated_at: item.updated_at || item.updatedAt || item.created_at || now,
    updated_by: item.updated_by || item.updatedBy || item.created_by || 'System',
    is_zone_boundary: false,
  };
};

const normalizeQAQCItem = (
  item: RawQAQCItem,
  index: number
): Feature | null => {
  if (!item || typeof item !== 'object') {
    return null;
  }

  const latLngGeometry = parseLatLngGeometry(
    item.latLngGeometry || item.coordinates || item.geometry
  );

  const geometry =
    latLngGeometry && latLngGeometry.length > 0
      ? toCanvasPoints(latLngGeometry)
      : undefined;

  // Determine area based on feature type
  const featureType = determineFeatureType(item);
  let area: number | undefined;
  
  if (geometry && geometry.length > 0) {
    area = calculateArea(geometry);
  } else if (featureType === 'building') {
    area = Number(item.area ?? item.building_area ?? item.buildingArea) || undefined;
  } else {
    area = Number(item.area ?? item.plot_area ?? item.plotArea) || undefined;
  }

  const feature: Feature = {
    id: normalizeId(item, index),
    type: determineFeatureType(item),
    geometry,
    latLngGeometry: latLngGeometry ?? undefined,
    properties: normalizeProperties(item),
    parentId: item.parent_id || item.parentId,
    area,
    status: parseStatus(item),
    qaqc_remarks:
      item.qaqc_remarks || item.qaqcRemarks || item.qaqc_comments || item.comments,
    qaqc_approved_by: item.qaqc_approved_by || item.qaqcApprovedBy,
    qaqc_approved_at: item.qaqc_approved_at || item.qaqcApprovedAt,
    coordinateSystem: latLngGeometry ? 'wgs84' : 'pixel',
  };

  return feature;
};

export const buildErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `QA/QC API request failed (${response.status})`;
  try {
    const data = await response.json();
    if (data && typeof data === 'object') {
      if (typeof (data as any).message === 'string') {
        return (data as any).message;
      }
      return JSON.stringify(data);
    }
  } catch {
    try {
      const text = await response.text();
      if (text) {
        return text;
      }
    } catch {
      /* ignore */
    }
  }
  return fallback;
};

const fetchFromEndpoint = async (
  endpoint: string,
  signal?: AbortSignal
): Promise<RawQAQCItem[]> => {
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: {
      Accept: 'application/json, */*',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return [];
  }

  const payload = await response.json();
  return toArray(payload);
};

export const fetchQAQCItems = async (
  signal?: AbortSignal
): Promise<Feature[]> => {
  // Fetch from parcels and buildings endpoints in parallel
  try {
    // Fetch from both parcels and buildings endpoints in parallel
    const [parcelsData, buildingsData] = await Promise.all([
      fetchFromEndpoint(PARCELS_ENDPOINT, signal),
      fetchFromEndpoint(BUILDINGS_ENDPOINT, signal),
    ]);

    // Combine all items
    const allItems = [...parcelsData, ...buildingsData];

    // Normalize and filter
    return allItems
      .map((item, index) => normalizeQAQCItem(item, index))
      .filter((feature): feature is Feature => feature !== null);
  } catch (error) {
    // If one endpoint fails, try to fetch from the other
    try {
      const parcelsData = await fetchFromEndpoint(PARCELS_ENDPOINT, signal);
      return parcelsData
        .map((item, index) => normalizeQAQCItem(item, index))
        .filter((feature): feature is Feature => feature !== null);
    } catch (parcelsError) {
      try {
        const buildingsData = await fetchFromEndpoint(BUILDINGS_ENDPOINT, signal);
        return buildingsData
          .map((item, index) => normalizeQAQCItem(item, index))
          .filter((feature): feature is Feature => feature !== null);
      } catch (buildingsError) {
        // If both fail, throw the original error
        throw error;
      }
    }
  // Use allSettled to continue even if some endpoints fail
  const results = await Promise.allSettled([
    fetchFromEndpoint(PARCELS_ENDPOINT, signal),
    fetchFromEndpoint(BUILDINGS_ENDPOINT, signal),
  ]);

  // Collect successful results
  const allItems: RawQAQCItem[] = [];
  results.forEach((result) => {
    if (result.status === 'fulfilled') {
      allItems.push(...result.value);
    } else {
      // Log error but continue with other endpoints
      console.warn('Failed to fetch from one of the QA/QC endpoints:', result.reason);
    }
  });

  // If all endpoints failed, throw an error
  if (allItems.length === 0 && results.every(r => r.status === 'rejected')) {
    const firstError = results.find(r => r.status === 'rejected');
    throw firstError?.status === 'rejected' ? firstError.reason : new Error('All QA/QC endpoints failed');
  }

  // Normalize and filter
  return allItems
    .map((item, index) => normalizeQAQCItem(item, index))
    .filter((feature): feature is Feature => feature !== null);
};

type QAQCStatus = 'ACTIVE' | 'REJECTED';

/**
 * Update QA/QC status for a single parcel in the backend.
 *
 * Backend API (from cURL):
 *   PUT /api/qaqc/parcel/{parcelId}/status?status=ACTIVE|REJECTED
 *
 * Front-end mapping:
 *   - approved  -> ACTIVE
 *   - rejected  -> REJECTED
 */
export const updateParcelQAQCStatus = async (
  parcelId: string,
  status: QAQCStatus
): Promise<void> => {
  if (!parcelId) {
    throw new Error('Missing parcel id for QA/QC status update');
  }

  const url = `${QAQC_PARCEL_ENDPOINT}/${encodeURIComponent(
    parcelId
  )}/status?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: '*/*',
    },
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }
};

/**
 * Update QA/QC status for a single portion in the backend.
 *
 * Backend API (from cURL):
 *   PUT /api/qaqc/portion/{portionId}/status?status=ACTIVE|REJECTED
 *
 * Front-end mapping:
 *   - approved  -> ACTIVE
 *   - rejected  -> REJECTED
 */
export const updatePortionQAQCStatus = async (
  portionId: string,
  status: QAQCStatus
): Promise<void> => {
  if (!portionId) {
    throw new Error('Missing portion id for QA/QC status update');
  }

  const url = `${QAQC_PORTION_ENDPOINT}/${encodeURIComponent(
    portionId
  )}/status?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: '*/*',
    },
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }
};

/**
 * Update QA/QC status for a single building in the backend.
 *
 * Backend API (from cURL):
 *   PUT /api/qaqc/building/{buildingId}/status?status=ACTIVE|REJECTED
 *
 * Front-end mapping:
 *   - approved  -> ACTIVE
 *   - rejected  -> REJECTED
 */
export const updateBuildingQAQCStatus = async (
  buildingId: string,
  status: QAQCStatus
): Promise<void> => {
  if (!buildingId) {
    throw new Error('Missing building id for QA/QC status update');
  }

  const url = `${QAQC_BUILDING_ENDPOINT}/${encodeURIComponent(
    buildingId
  )}/status?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: '*/*',
    },
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));

  }
};


