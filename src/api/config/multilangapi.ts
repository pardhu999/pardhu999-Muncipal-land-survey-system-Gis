import { API_BASE_URL, getAuthHeaders, getFriendlyApiError } from '../../constants/api';

export type UiLabelsResponse = Record<string, string>;
export type UiLanguageCode = 'en' | 'hi' | 'te' | 'ta';
export type GeometryType = 'Polygon' | 'MultiPolygon';

export interface BuildingsPageRequest {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface ParcelsPageRequest {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface PortionsPageRequest {
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface BuildingPageItem {
  bldId: string;
  pclId?: string | null;
  bldType?: string | null;
  photoId?: string | null;
  bldName?: string | null;
  tassmNo?: string | null;
  tflor?: number | null;
  totpAr?: number | null;
  liftF?: string | null;
  parkFac?: string | null;
  parkingAr?: string | null;
  ffFac?: string | null;
  rwhs?: string | null;
  solar?: string | null;
  powBu?: string | null;
  bldHgt?: string | null;
  bldAge?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  distCode?: string | null;
  ulbCode?: string | null;
  timeSt?: string | null;
  gisId?: string | null;
  tpArGf?: number | null;
  tsRAr?: number | null;
  tsNrAr?: number | null;
  sewCon?: string | null;
  sewNo?: string | null;
  noMembers?: string | null;
  remark?: string | null;
  coordinates?: unknown;
  geometry?: {
    type?: GeometryType;
    coordinates?: number[][][] | number[][][][];
  } | null;
  status?: string | null;
  recordStatus?: string | null;
  tnrAr?: number | null;
  trar?: number | null;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ParcelPageItem {
  pclId: string;
  locality?: string | null;
  revWard?: string | null;
  zoneNo?: string | number | null;
  landType?: string | null;
  photoId?: string | null;
  tpltAr?: number | null;
  rdName?: string | null;
  pinCode?: string | null;
  govtType?: string | null;
  deptName?: string | null;
  landmark?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  ulbCode?: string | null;
  timeSt?: string | null;
  landStype?: string | null;
  gisId?: string | null;
  prpUsg?: string | null;
  surveyNo?: string | null;
  eleWard?: string | number | null;
  oldHNo?: string | null;
  newHNo?: string | null;
  plotNo?: string | null;
  unauth?: string | null;
  othDep?: string | null;
  coordinates?: unknown;
  geometry?: {
    type?: GeometryType;
    coordinates?: number[][][] | number[][][][];
  } | null;
  status?: string | null;
  recordStatus?: string | null;
}

export interface PortionPageItem {
  portionId: string;
  pclId?: string | null;
  bldId?: string | null;
  assmNo?: string | null;
  ownName?: string | null;
  waterUsg?: string | null;
  wcnType?: string | null;
  photoId?: string | null;
  wcnTapNo?: string | null;
  elcNo?: string | null;
  photoId2?: string | null;
  floorNo?: string | null;
  occSt?: string | null;
  consType?: string | null;
  flUse?: string | null;
  flDet?: string | null;
  floorAr?: number | null;
  mobNo?: string | null;
  photoId3?: string | null;
  photoId4?: string | null;
  gisId?: string | null;
  guardian?: string | null;
  gender?: string | null;
  oaadharNo?: string | null;
  tenName?: string | null;
  buildPNo?: string | null;
  regDocNo?: string | null;
  regPlAr?: string | null;
  occDocNo?: string | null;
  propCat?: string | null;
  catDet?: string | null;
  citizen?: string | null;
  tradeLicNo?: string | null;
  company?: string | null;
  tradeOwner?: string | null;
  tradeMobile?: string | null;
  tradeCat?: string | null;
  tradeSubCat?: string | null;
  floorAge?: string | null;
  subPortionId?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  remarks?: string | null;
  status?: string | null;
  recordStatus?: string | null;
  emailId?: string | null;
}

/**
 * GET /api/ui-labels
 * Fetches UI labels for the requested language.
 */
export const getUiLabels = async (language: UiLanguageCode): Promise<UiLabelsResponse> => {
  // Prefer known API routes first. Calling `/ui-labels` directly may be interpreted
  // by backend static-resource handlers and can return 500 in some environments.
  const endpointCandidates = ['/api/ui-labels', '/api/ui/labels', '/ui-labels'];
  let lastError: unknown = null;

  for (const endpoint of endpointCandidates) {
    const url = `${API_BASE_URL}${endpoint}`;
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
      lastError = err;
      continue;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      lastError = new Error(text || `Failed to fetch labels: ${response.status} ${response.statusText}`);
      continue;
    }

    const data = (await response.json().catch(() => ({}))) as UiLabelsResponse;
    return data && typeof data === 'object' ? data : {};
  }

  throw new Error(
    getFriendlyApiError(lastError, 'Unable to load language labels.')
  );
};

/**
 * GET /api/buildings
 * Fetches paginated buildings with localization using Accept-Language.
 */
export const getBuildingsPage = async (
  language: UiLanguageCode,
  params: BuildingsPageRequest = {}
): Promise<PaginatedResponse<BuildingPageItem>> => {
  const query = new URLSearchParams({
    page: String(params.page ?? 0),
    size: String(params.size ?? 20),
    sortBy: params.sortBy ?? 'bldId',
    sortDir: params.sortDir ?? 'asc',
  });
  const url = `${API_BASE_URL}/api/buildings?${query.toString()}`;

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
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to the server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch buildings: ${response.status} ${response.statusText}`),
        'Unable to load buildings.'
      )
    );
  }

  const data = (await response.json().catch(() => null)) as PaginatedResponse<BuildingPageItem> | null;
  if (!data || !Array.isArray(data.content)) {
    return {
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: params.size ?? 20,
      number: params.page ?? 0,
      numberOfElements: 0,
      first: true,
      last: true,
      empty: true,
    };
  }

  return data;
};

/**
 * GET /api/parcels
 * Fetches paginated parcels with localization using Accept-Language.
 */
export const getParcelsPage = async (
  language: UiLanguageCode,
  params: ParcelsPageRequest = {}
): Promise<PaginatedResponse<ParcelPageItem>> => {
  const query = new URLSearchParams({
    page: String(params.page ?? 0),
    size: String(params.size ?? 20),
    sortBy: params.sortBy ?? 'pclId',
    sortDir: params.sortDir ?? 'asc',
  });
  const url = `${API_BASE_URL}/api/parcels?${query.toString()}`;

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
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to the server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch parcels: ${response.status} ${response.statusText}`),
        'Unable to load parcels.'
      )
    );
  }

  const data = (await response.json().catch(() => null)) as PaginatedResponse<ParcelPageItem> | null;
  if (!data || !Array.isArray(data.content)) {
    return {
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: params.size ?? 20,
      number: params.page ?? 0,
      numberOfElements: 0,
      first: true,
      last: true,
      empty: true,
    };
  }

  return data;
};

/**
 * GET /api/portions
 * Fetches paginated portions with localization using Accept-Language.
 */
export const getPortionsPage = async (
  language: UiLanguageCode,
  params: PortionsPageRequest = {}
): Promise<PaginatedResponse<PortionPageItem>> => {
  const query = new URLSearchParams({
    page: String(params.page ?? 0),
    size: String(params.size ?? 20),
    sortBy: params.sortBy ?? 'portionId',
    sortDir: params.sortDir ?? 'asc',
  });
  const url = `${API_BASE_URL}/api/portions?${query.toString()}`;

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
    throw new Error(
      getFriendlyApiError(err, 'Unable to connect to the server. Please try again.')
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(
      getFriendlyApiError(
        new Error(text || `Failed to fetch portions: ${response.status} ${response.statusText}`),
        'Unable to load portions.'
      )
    );
  }

  const data = (await response.json().catch(() => null)) as PaginatedResponse<PortionPageItem> | null;
  if (!data || !Array.isArray(data.content)) {
    return {
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: params.size ?? 20,
      number: params.page ?? 0,
      numberOfElements: 0,
      first: true,
      last: true,
      empty: true,
    };
  }

  return data;
};

