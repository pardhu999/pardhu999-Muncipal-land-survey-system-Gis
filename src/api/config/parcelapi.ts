import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';
import type { UiLanguageCode } from './multilangapi';

/** GeoJSON Polygon: coordinates are [longitude, latitude] per ring; first ring = exterior, must be closed */
export interface ParcelGeometry {
  type: 'Polygon';
  coordinates: number[][][]; // [[[lng, lat], [lng, lat], ...]]
}

export interface ParcelPayload {
  locality?: string;
  revWard?: string;
  zoneNo?: number;
  landType?: string;
  photoId?: string;
  tpltAr?: number;
  rdName?: string;
  pinCode?: string;
  govtType?: string;
  deptName?: string;
  landmark?: string;
  latitude?: string;
  longitude?: string;
  /** Parcel boundary as GeoJSON Polygon (drawn parcel coordinates) */
  geometry?: ParcelGeometry;
  /** Top-level coordinates (polygon ring: [[lng, lat], ...]) for APIs that expect/return this */
  coordinates?: number[][];
  ulbCode?: string;
  timeSt?: string;
  landStype?: string;
  gisId?: string;
  prpUsg?: string;
  surveyNo?: string;
  eleWard?: number;
  oldHNo?: string;
  newHNo?: string;
  plotNo?: string;
  unauth?: string;
  othDep?: string;
}

export interface ParcelResponse extends ParcelPayload {
  pclId: string;
}

/** DELETE /api/parcels/{parcelId} - delete parcel by ID */
export const deleteParcel = async (parcelId: string): Promise<void> => {
  const url = `${API_BASE_URL}/api/parcels/${encodeURIComponent(parcelId)}`;

  const response = await fetch(url, {
    method: 'DELETE',
    headers: {
      accept: '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to delete parcel. Please try again.');
  }
};

export const createParcel = async (payload: ParcelPayload): Promise<ParcelResponse> => {
  const url = `${API_BASE_URL}/api/parcels`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'accept': '*/*',
      ...getAuthHeaders(),
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error('Unable to create parcel. Please try again.');
  }

  return await response.json();
};

export const getParcelsWithStatusNew = async (): Promise<ParcelResponse[]> => {
  const url = `${API_BASE_URL}/api/parcels/status/new`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'accept': '*/*',
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load parcels. Please try again.');
  }
  return await response.json();
};

/** GET /api/parcels/{parcelId} - fetch single parcel details by ID (e.g. PA00014) */
export const getParcelById = async (
  parcelId: string,
  language?: UiLanguageCode
): Promise<ParcelResponse> => {
  const url = `${API_BASE_URL}/api/parcels/${encodeURIComponent(parcelId)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      accept: '*/*',
      ...(language ? { 'Accept-Language': language } : {}),
      ...getAuthHeaders(),
    },
  });

  if (!response.ok) {
    throw new Error('Unable to load parcel details. Please try again.');
  }

  return await response.json();
};

/** PUT /api/parcels/{parcelId} - update parcel by ID */
export const updateParcel = async (
  parcelId: string,
  payload: Partial<ParcelPayload>
): Promise<ParcelResponse> => {
  const url = `${API_BASE_URL}/api/parcels/${encodeURIComponent(parcelId)}`;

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
    throw new Error('Unable to load parcel details. Please try again.');
  }

  return await response.json();
};

/**
 * POST /api/parcels/{parcelId}/upload-attachments
 * Uploads attachments (e.g. plot picture) for an existing parcel.
 */
export const uploadParcelAttachments = async (
  parcelId: string,
  plotPicture: File | null,
  otherAttachments?: File | null
): Promise<Response> => {
  const url = `${API_BASE_URL}/api/parcels/${encodeURIComponent(parcelId)}/upload-attachments`;

  const formData = new FormData();
  // Backend expects the field to exist even if empty
  formData.append('plotPicture', plotPicture ?? '');
  // Backend expects the field to exist even if empty
  formData.append('otherAttachments', otherAttachments ?? '');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      accept: '*/*',
      // Important: do NOT set Content-Type here; the browser will set multipart boundary
      ...getAuthHeaders(),
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error('Unable to upload parcel attachments. Please try again.');
  }

  return response;
};

/**
 * POST /api/parcels/{parcelId}/upload-video
 * Uploads/updates parcel video.
 */
export const uploadParcelVideo = async (
  parcelId: string,
  video: File
): Promise<Response> => {
  const url = `${API_BASE_URL}/api/parcels/${encodeURIComponent(parcelId)}/upload-video`;

  const formData = new FormData();
  formData.append('video', video);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        accept: '*/*',
        // Important: do NOT set Content-Type here; the browser will set multipart boundary
        ...getAuthHeaders(),
      },
      body: formData,
    });
  } catch (err) {
    throw new Error(getFriendlyApiError(err, 'Unable to upload parcel video. Please try again.'));
  }

  if (!response.ok) {
    throw new Error('Unable to upload parcel video. Please try again.');
  }

  return response;
};
