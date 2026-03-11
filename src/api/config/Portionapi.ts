import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export interface PortionPayload {
  pclId: string;
  bldId: string;
  assmNo?: string;
  ownName?: string;
  waterUsg?: string;
  wcnType?: string;
  photoId?: string;
  wcnTapNo?: string;
  elcNo?: string;
  photoId2?: string;
  floorNo?: string;
  occSt?: string;
  consType?: string;
  flUse?: string;
  flDet?: string;
  floorAr?: number;
  mobNo?: string;
  photoId3?: string;
  photoId4?: string;
  gisId?: string;
  guardian?: string;
  gender?: string;
  oaadharNo?: string;
  tenName?: string;
  buildPNo?: string;
  regDocNo?: string;
  regPlAr?: string;
  occDocNo?: string;
  propCat?: string;
  catDet?: string;
  emailId?: string;
}

export interface PortionResponse extends PortionPayload {
  portionId: string;
}

/** GET /api/portions/{portionId} - fetch portion details by ID */
export type PortionDetailsResponse = PortionPayload & { portionId: string } & Record<string, unknown>;

/** Status values supported by GET /api/portions/by-status (align with QA/QC dropdown). */
export type PortionQaqcStatus = 'ACTIVE' | 'INACTIVE' | 'PENDING' | 'COMPLETED' | 'REJECTED';

/**
 * GET /api/portions/by-status?status={STATUS}
 * Returns a list of portions for QA/QC by workflow status.
 */
export const getPortionsByStatus = async (
  status: PortionQaqcStatus
): Promise<PortionDetailsResponse[]> => {
  const url = `${API_BASE_URL}/api/portions/by-status?status=${encodeURIComponent(status)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'Unable to load portions by status. Please try again.');
  }

  const data = await response.json().catch(() => []);
  if (!Array.isArray(data)) {
    return [];
  }
  return data as PortionDetailsResponse[];
};

export const getPortionById = async (portionId: string): Promise<PortionDetailsResponse> => {
  const url = `${API_BASE_URL}/api/portions/${encodeURIComponent(portionId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load portion details. Please try again.');
  }

  const json = await response.json().catch(() => ({}));
  return (json && typeof json === 'object' ? (json as PortionDetailsResponse) : ({ portionId } as PortionDetailsResponse)) as PortionDetailsResponse;
};

/** PUT /api/portions/{portionId} - update portion details */
export const updatePortion = async (portionId: string, payload: PortionPayload): Promise<PortionDetailsResponse> => {
  const url = `${API_BASE_URL}/api/portions/${encodeURIComponent(portionId)}`;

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
    throw new Error('Unable to load portion details. Please try again.');
  }

  const json = await response.json().catch(() => ({}));
  return (json && typeof json === 'object' ? (json as PortionDetailsResponse) : ({ portionId, ...payload } as PortionDetailsResponse)) as PortionDetailsResponse;
};

export const createPortion = async (payload: PortionPayload): Promise<PortionResponse> => {
  const url = `${API_BASE_URL}/api/portions`;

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
    throw new Error('Unable to create portion. Please try again.');
  }

  return await response.json();
};

/**
 * POST /api/portions/{portionId}/upload-attachments
 * Upload portion images (multipart/form-data).
 * API expects: propertyImage1, propertyImage2, surveyImage, solarPanelPhoto, fireSafetyPhoto, rainWaterHarvestingPhoto, parkingPhoto.
 */
export interface PortionUploadAttachmentsParams {
  propertyImage1?: File | null;
  propertyImage2?: File | null;
  surveyImage?: File | null;
  solarPanelPhoto?: File | null;
  fireSafetyPhoto?: File | null;
  rainWaterHarvestingPhoto?: File | null;
  parkingPhoto?: File | null;
}

export const uploadPortionAttachments = async (
  portionId: string,
  params: PortionUploadAttachmentsParams
): Promise<Response> => {
  const id = String(portionId).trim();
  const url = `${API_BASE_URL}/api/portions/${encodeURIComponent(id)}/upload-attachments`;

  const formData = new FormData();
  formData.append('propertyImage1', params.propertyImage1 ?? '');
  formData.append('propertyImage2', params.propertyImage2 ?? '');
  formData.append('surveyImage', params.surveyImage ?? '');
  formData.append('solarPanelPhoto', params.solarPanelPhoto ?? '');
  formData.append('fireSafetyPhoto', params.fireSafetyPhoto ?? '');
  formData.append('rainWaterHarvestingPhoto', params.rainWaterHarvestingPhoto ?? '');
  formData.append('parkingPhoto', params.parkingPhoto ?? '');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Unable to upload portion attachments. Please try again.');
  }

  return response;
};

