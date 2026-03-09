import { API_BASE_URL, getAuthHeaders } from '../../constants/api';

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
    throw new Error(`Failed to create portion: ${response.status} ${response.statusText}`);
  }

  return await response.json();
};

