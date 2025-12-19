import { API_BASE_URL, getAuthHeaders } from '../constants/api';

const PARCELS_ENDPOINT = `${API_BASE_URL}/api/parcels`;

type JsonRecord = Record<string, unknown>;

export interface ParcelCoordinate {
  longitude: number;
  latitude: number;
}

export interface ParcelFormRequest {
  parcelType: string;
  plotArea: number;
  circle: string;
  colony: string;
  zone: string;
  ward: string;
  docketNo: string;
  sendToQaqc: boolean;
  coordinates: ParcelCoordinate[];
}

export interface ParcelAttachmentPayload {
  plotPicture?: File;
  otherAttachments?: File[];
}

export interface ParcelSubmissionResult {
  parcelResponse: JsonRecord | null;
  attachmentResponse?: JsonRecord | null;
  parcelId?: string | null;
}

export interface ParcelFormResponse {
  parcelId?: string;
  parcel_id?: string;
  parcel_row_id?: string;
  id?: string;
  parcelType?: string;
  parcel_type?: string;
  plotArea?: number;
  plot_area?: number;
  circle?: string;
  colony?: string;
  zone?: string;
  ward?: string;
  docketNo?: string;
  status?: string;
  sendToQaqc?: boolean;
  send_to_qaqc?: boolean;
  coordinates?: ParcelCoordinate[];
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

const buildErrorMessage = async (response: Response): Promise<string> => {
  const fallback = `Parcel API request failed (${response.status})`;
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

const requestJson = async <T>(
  url: string,
  method: 'GET' | 'POST' | 'PUT',
  body?: unknown
): Promise<T> => {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json, */*',
      ...getAuthHeaders(),
      ...(method !== 'GET' && body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(method !== 'GET' && body ? { body: JSON.stringify(body) } : {}),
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

const getAttachmentsEndpoint = (parcelId: string): string =>
  `${PARCELS_ENDPOINT}/${encodeURIComponent(parcelId)}/upload-attachments`;

export const extractParcelId = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const candidates = [
    (payload as JsonRecord).parcelId,
    (payload as JsonRecord).parcel_id,
    (payload as JsonRecord).parcel_row_id,
    (payload as JsonRecord).parcelRowId,
    (payload as JsonRecord).id,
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

export const createParcel = async (
  payload: ParcelFormRequest
): Promise<JsonRecord | null> =>
  requestJson<JsonRecord | null>(PARCELS_ENDPOINT, 'POST', payload);

export const submitParcelWithAttachments = async (
  payload: ParcelFormRequest,
  attachments?: ParcelAttachmentPayload
): Promise<ParcelSubmissionResult> => {
  const parcelResponse = await createParcel(payload);
  const parcelId = extractParcelId(parcelResponse);

  let attachmentResponse: JsonRecord | null | undefined;
  if (attachments && parcelId && attachments.plotPicture) {
    attachmentResponse = await uploadParcelAttachments(parcelId, attachments);
  }

  return {
    parcelResponse,
    attachmentResponse,
    parcelId,
  };
};

export const fetchParcels = async (): Promise<ParcelFormResponse[]> =>
  requestJson<ParcelFormResponse[]>(PARCELS_ENDPOINT, 'GET');

export const uploadParcelAttachments = async (
  parcelId: string,
  attachments: ParcelAttachmentPayload
): Promise<JsonRecord | null> => {
  if (!attachments.plotPicture) {
    return null;
  }

  const formData = new FormData();
  formData.append('plotPicture', attachments.plotPicture);

  if (attachments.otherAttachments && attachments.otherAttachments.length > 0) {
    attachments.otherAttachments.forEach((file) => {
      formData.append('otherAttachments', file);
    });
  } else {
    formData.append('otherAttachments', '');
  }

  const response = await fetch(getAttachmentsEndpoint(parcelId), {
    method: 'POST',
    headers: {
      ...getAuthHeaders(),
    },
    body: formData,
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


