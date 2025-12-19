import { API_BASE_URL, getAuthHeaders } from '../constants/api';

const BUILDINGS_ENDPOINT = `${API_BASE_URL}/api/buildings`;

type JsonRecord = Record<string, unknown>;

export interface BuildingCoordinate {
  longitude: number;
  latitude: number;
}

export interface BuildingFormRequest {
  parcelId: string;
  buildingType: string;
  houseNumber: string;
  roadWidth: number;
  buildingName: string;
  numberOfProperties: number;
  noOfFloorsExcludingGroundCellar: number;
  noOfCellars: number;
  noOfFormCollected: number;
  plantationArea: number;
  numberOfPits: number;
  propertyStatus: string;
  sendToQaqc: boolean;
  buildingArea: number;
  lift?: boolean;
  countOfLift?: number;
  isParkingArea?: boolean;
  parkingArea?: number;
  parkingAreaDescription?: string;
  fireSafety?: boolean;
  facilitiesOfFireSafety?: string;
  rainWaterHarvesting?: boolean;
  sewerageConnection?: boolean;
  solarPanel?: boolean;
  solarPanelArea?: number;
  buildingPermissionNumber?: string;
  buildingPermissionDate?: string;
  coordinates: BuildingCoordinate[];
}

export interface BuildingFormResponse extends JsonRecord {
  buildingId?: string;
  building_id?: string;
  building_row_id?: string;
  buildingRowId?: string;
  id?: string;
}

const buildErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `Building API request failed (${response.status})`;
  try {
    const data = await response.json();
    if (data && typeof data === 'object') {
      if (typeof (data as JsonRecord).message === 'string') {
        return (data as JsonRecord).message as string;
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
      /* noop */
    }
  }
  return fallback;
};

const requestJson = async <T>(url: string, body: unknown): Promise<T> => {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: '*/*',
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  if (response.status === 204) {
    return null as T;
  }

  try {
    return (await response.json()) as T;
  } catch {
    return null as T;
  }
};

export const createBuilding = async (
  payload: BuildingFormRequest
): Promise<BuildingFormResponse | null> => requestJson<BuildingFormResponse | null>(BUILDINGS_ENDPOINT, payload);

export interface BuildingAttachmentPayload {
  buildingPhoto?: File | null;
  permitPhoto?: File | null;
  permitCertificate?: File | null;
}

const getBuildingAttachmentsEndpoint = (buildingId: string): string =>
  `${BUILDINGS_ENDPOINT}/${encodeURIComponent(buildingId)}/upload-attachments`;

export const uploadBuildingAttachments = async (
  buildingId: string,
  attachments: BuildingAttachmentPayload
): Promise<JsonRecord | null> => {
  const formData = new FormData();
  if (attachments.buildingPhoto) {
    formData.append('buildingPhoto', attachments.buildingPhoto);
  } else {
    formData.append('buildingPhoto', '');
  }

  if (attachments.permitPhoto) {
    formData.append('permitPhoto', attachments.permitPhoto);
  } else {
    formData.append('permitPhoto', '');
  }

  if (attachments.permitCertificate) {
    formData.append('permitCertificate', attachments.permitCertificate);
  } else {
    formData.append('permitCertificate', '');
  }

  const response = await fetch(getBuildingAttachmentsEndpoint(buildingId), {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
    },
    body: formData
  });

  if (!response.ok) {
    throw new Error(await buildErrorMessage(response));
  }

  try {
    return (await response.json()) as JsonRecord;
  } catch {
    return null;
  }
};

export const extractBuildingId = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const candidates = [
    (payload as JsonRecord).buildingId,
    (payload as JsonRecord).building_id,
    (payload as JsonRecord).building_row_id,
    (payload as JsonRecord).buildingRowId,
    (payload as JsonRecord).id
  ];

  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null) {
      const value = String(candidate).trim();
      if (value.length > 0) {
        return value;
      }
    }
  }
  return null;
};


