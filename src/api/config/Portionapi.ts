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
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch portion: ${response.status} ${response.statusText}`),
        'Unable to load portion details. Please try again.'
      )
    );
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
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to update portion: ${response.status} ${response.statusText}`),
        'Unable to update portion details. Please try again.'
      )
    );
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
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to create portion: ${response.status} ${response.statusText}`),
        'Unable to create portion. Please try again.'
      )
    );
  }

  return await response.json();
};

/**
 * POST /api/portions/{portionId}/upload-attachments
 * Upload portion images after portion is created (portionId from first save).
 * API expects: propertyImage1, propertyImage2, surveyImage (multipart/form-data).
 */
export const uploadPortionAttachments = async (
  portionId: string,
  portionImage1?: File | null,
  portionImage2?: File | null,
  surveyImage?: File | null
): Promise<Response> => {
  const url = `${API_BASE_URL}/api/portions/${encodeURIComponent(portionId)}/upload-attachments`;

  const formData = new FormData();
  formData.append('propertyImage1', portionImage1 ?? '');
  formData.append('propertyImage2', portionImage2 ?? '');
  formData.append('surveyImage', surveyImage ?? '');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to upload portion attachments: ${response.status} ${response.statusText}`),
        'Unable to upload portion attachments. Please try again.'
      )
    );
  }

  return response;
};

